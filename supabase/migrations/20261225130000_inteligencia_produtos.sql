-- Depende do núcleo de inteligência e do estoque híbrido. Sem cobrança ou alteração de saldo.
create table inteligencia.prazos_produto (
 loja uuid not null, produto uuid not null, dias integer not null check (dias between 0 and 365),
 folga integer not null check (folga between 0 and 365), autor uuid not null, atualizado timestamptz not null default now(),
 primary key (loja,produto), foreign key (loja,produto) references estoque_aurset.produtos(loja,id) on delete cascade
);
-- Cada revisão é uma fotografia completa em centavos. A chave impede que duas pessoas
-- sobrescrevam a mesma versão e as revisões anteriores permanecem para auditoria.
create table inteligencia.conferencias (
 loja uuid not null references public.barbershops on delete cascade, origem text not null check(origem in ('produto','servico','premio')),
 referencia uuid not null, versao integer not null check(versao>0), autor uuid not null, quando timestamptz not null default clock_timestamp(),
 recebido bigint not null check(recebido between 0 and 99999999999),
 estorno bigint not null check(estorno between 0 and recebido),
 desconto bigint not null check(desconto between 0 and 99999999999),
 repasse bigint not null check(repasse between 0 and 99999999999),
 extras bigint not null check(extras between 0 and 99999999999),
 primary key(loja,origem,referencia,versao)
);
-- Exposição opcional. Um único registro transitório por pessoa e produto até a confirmação.
create table inteligencia.vistas_produto (
 loja uuid not null, produto uuid not null, cliente uuid not null references public.profiles on delete cascade,
 profissional uuid not null, servico uuid not null, inicio timestamptz not null, vista timestamptz not null default now(),
 primary key(cliente,loja,produto), foreign key(loja,produto) references estoque_aurset.produtos(loja,id) on delete cascade
);
create index expirar_vistas_produto on inteligencia.vistas_produto(vista);
create table inteligencia.ofertas_produto (
 loja uuid not null, produto uuid not null, reserva uuid not null references public.appointments on delete cascade,
 profissional uuid not null, servico uuid not null, vista boolean not null,
 primary key(loja,reserva,produto), foreign key(loja,produto) references estoque_aurset.produtos(loja,id) on delete cascade
);
revoke all on inteligencia.vistas_produto,inteligencia.ofertas_produto,inteligencia.conferencias,inteligencia.prazos_produto from public,anon,authenticated;
alter table inteligencia.vistas_produto enable row level security;
alter table inteligencia.ofertas_produto enable row level security;
alter table inteligencia.conferencias enable row level security;
alter table inteligencia.prazos_produto enable row level security;

-- Mesmo contrato para os consumidores antigos. A versão nova só observa quando
-- recebe autorização explícita da loja e da conta junto das ofertas consultadas.
create or replace function public.produtos_ofertas(p_loja uuid,p_servico uuid,p_profissional text)
returns jsonb language sql stable security definer set search_path='' as $$
 with sinal as (
   select case when nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info'='aurset/ofertas-v1'
    and inteligencia.ativa(p_loja,'produtos')
    and exists(select from public.customer_privacy c where c.user_id=auth.uid() and c.analytics)
    then '{"medir":true}'::jsonb else '{}'::jsonb end as permissao
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome,'marca',p.marca,
   'foto',p.foto,'descricao',p.descricao,'preco',p.preco) || (select permissao from sinal)
   order by p.nome,p.id),'[]')
 from public.staff s cross join lateral estoque_aurset.oferecidos(p_loja,p_servico,s.id) p
 where auth.uid() is not null and public.shop_can_see_booking(p_loja) and s.barbershop_id=p_loja and s.active
   and (s.booking_slug=p_profissional or s.id::text=p_profissional)
$$;

create function public.inteligencia_oferta_vista(p_loja uuid,p_profissional text,p_servico uuid,p_inicio timestamptz,p_produtos uuid[])
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_inicio is null or p_inicio<=now() or coalesce(cardinality(p_produtos),0) not between 1 and 100
  or not coalesce(inteligencia.ativa(p_loja,'produtos'),false)
  or not coalesce(public.shop_can_see_booking(p_loja),false) then return; end if;
 if not exists(select from public.customer_privacy where user_id=auth.uid() and analytics for share) then return; end if;
 delete from inteligencia.vistas_produto where vista<now()-interval '30 minutes';
 insert into inteligencia.vistas_produto(loja,produto,cliente,profissional,servico,inicio)
 select p_loja,p.id,auth.uid(),s.id,p_servico,p_inicio from public.staff s
 cross join lateral estoque_aurset.oferecidos(p_loja,p_servico,s.id) p
 where s.active and s.barbershop_id=p_loja and (s.booking_slug=p_profissional or s.id::text=p_profissional)
  and p.id=any(p_produtos) order by p.id
 on conflict(cliente,loja,produto) do update set profissional=excluded.profissional,servico=excluded.servico,inicio=excluded.inicio,vista=now();
end $$;

create function inteligencia.esquecer_ofertas() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from inteligencia.vistas_produto where cliente=old.user_id;
 delete from inteligencia.ofertas_produto o using public.appointments a
  where a.id=o.reserva and a.customer_id=old.user_id;
 return null;
end $$;
create trigger revogar_ofertas after update of analytics on public.customer_privacy
 for each row when(old.analytics and not new.analytics) execute function inteligencia.esquecer_ofertas();
create trigger apagar_ofertas after delete on public.customer_privacy for each row execute function inteligencia.esquecer_ofertas();

-- Antes de reservar_produtos consumir a última unidade. Apenas escolhas próprias consentidas.
create function inteligencia.fotografar_ofertas() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is distinct from new.customer_id or not coalesce(inteligencia.ativa(new.barbershop_id,'produtos'),false)
   or not exists(select from public.customer_privacy where user_id=new.customer_id and analytics for share)
   then return null; end if;
 insert into inteligencia.ofertas_produto(loja,produto,reserva,profissional,servico,vista)
 select new.barbershop_id,p.id,new.id,new.staff_id,new.service_id,v.produto is not null
 from estoque_aurset.oferecidos(new.barbershop_id,new.service_id,new.staff_id) p
 left join inteligencia.vistas_produto v on v.loja=p.loja and v.produto=p.id and v.cliente=new.customer_id
  and v.profissional=new.staff_id and v.servico=new.service_id and v.inicio=new.starts_at and v.vista>=now()-interval '30 minutes';
 delete from inteligencia.vistas_produto where loja=new.barbershop_id and cliente=new.customer_id and inicio=new.starts_at;
 return null;
exception when others then
 -- Uma falha de medição nunca deve rejeitar uma reserva válida.
 raise warning 'Medição de oferta indisponível (%)',sqlstate;
 return null;
end $$;
create trigger medir_ofertas after insert on public.appointments for each row
 when(new.customer_id is not null and new.status in ('pending','confirmed')) execute function inteligencia.fotografar_ofertas();

-- Os dois escopos são mutuamente exclusivos. Nem o gestor vê o custo de outro estoque.
create function inteligencia.acesso_resultados(unidade uuid) returns text language plpgsql stable set search_path='' as $$
declare m public.shop_members;
begin
 if auth.uid() is null or not coalesce(inteligencia.ativa(unidade,'produtos'),false)
  or not coalesce(estoque_aurset.liberada(unidade),false) then return null; end if;
 m:=public.current_shop_member(unidade);
 if inteligencia.gestor(unidade) and public.shop_permission_granted(unidade,'view_financial_all')
    and (m.role in ('owner','partner') or public.is_platform_admin()) then return 'loja'; end if;
 if m.role='associate' and public.shop_permission_granted(unidade,'manage_own_services') and
   exists(select from estoque_aurset.equipe e join estoque_aurset.opcoes o on o.barbershop_id=e.loja
   where e.loja=unidade and e.membro=m.id and e.usuario=auth.uid() and e.profissional=m.staff_id and o.individual)
   then return 'proprio'; end if;
 return null;
end $$;
create function inteligencia.visiveis_produto(unidade uuid, escopo text) returns setof estoque_aurset.produtos language sql stable set search_path='' as $$
 select p from estoque_aurset.produtos p join estoque_aurset.opcoes o on o.barbershop_id=p.loja
 where p.loja=unidade and ((escopo='loja' and p.dono is null and o.compartilhado) or
   (escopo='proprio' and o.individual and p.usuario=auth.uid() and p.dono=(public.current_shop_member(unidade)).id
    and p.profissional=(public.current_shop_member(unidade)).staff_id))
$$;
create function inteligencia.fontes_resultados(unidade uuid,escopo text,de timestamptz,ate timestamptz)
returns table(origem text,referencia uuid,data timestamptz,nome text,vendedor text,valor bigint,custo bigint,comissao bigint,balcao boolean)
language sql stable set search_path='' as $$
 select 'produto',i.id,i.finalizado,i.nome,i.nome_vendedor,i.quantidade::bigint*i.preco,i.quantidade::bigint*i.custo,i.comissao,i.agendamento is null
 from estoque_aurset.itens i join inteligencia.visiveis_produto(unidade,escopo) p on p.id=i.produto
 where i.loja=unidade and i.estado='vendido' and i.finalizado>=de and i.finalizado<ate
 union all
 select 'servico',a.id,a.inicio,s.name,f.display_name,coalesce(a.cotado,b.booked_price_cents)::bigint,0,0,false
 from inteligencia.presencas a join public.appointments b on b.id=a.id and b.barbershop_id=a.loja
 left join public.services s on s.id=a.servico and s.barbershop_id=a.loja
 left join public.staff f on f.id=a.profissional and f.barbershop_id=a.loja
 where escopo='loja' and a.loja=unidade and a.presente and a.inicio>=de and a.inicio<ate
 union all
 select 'premio',r.id,r.resolved_at,r.reward_name,null,null,0,0,false
 from public.loyalty_redemptions r where escopo='loja' and r.barbershop_id=unidade and r.status='fulfilled' and r.resolved_at>=de and r.resolved_at<ate
$$;

create function public.inteligencia_conferir(p_loja uuid,p_origem text,p_id uuid,p_dados jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
 escopo text:=inteligencia.acesso_resultados(p_loja); f record;
 v int:=(p_dados->>'versao')::int; recebido bigint:=(p_dados->>'recebido')::bigint;
 desconto bigint:=(p_dados->>'desconto')::bigint; estorno bigint:=(p_dados->>'estorno')::bigint;
 extras bigint:=(p_dados->>'extras')::bigint; repasse bigint:=(p_dados->>'repasse')::bigint;
begin
 if escopo is null or (escopo='loja' and not coalesce(public.shop_permission_granted(p_loja,'manage_operations')
    and public.shop_permission_granted(p_loja,'manage_services')
    and not public.shop_member_minority(public.current_shop_member(p_loja)),false)) then
  raise exception 'SEM_ACESSO' using errcode='42501';
 end if;
 if p_origem='prazo' then
  if not exists(select from inteligencia.visiveis_produto(p_loja,escopo) where id=p_id) then
   raise exception 'SEM_ACESSO' using errcode='42501';
  end if;
  insert into inteligencia.prazos_produto(loja,produto,dias,folga,autor) values(p_loja,p_id,(p_dados->>'dias')::int,(p_dados->>'folga')::int,auth.uid())
  on conflict(loja,produto) do update set dias=excluded.dias,folga=excluded.folga,autor=excluded.autor,atualizado=now();
  return;
 end if;
 select * into f from inteligencia.fontes_resultados(p_loja,escopo,'-infinity',now()+interval '1 microsecond') where referencia=p_id and origem=p_origem;
 if not found then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
 if (p_origem='produto' and (recebido+desconto>f.valor or repasse>f.comissao))
   or (p_origem='premio' and (recebido<>0 or desconto<>0 or repasse<>0))
   or v is distinct from (select coalesce(max(versao),0) from inteligencia.conferencias where loja=p_loja and referencia=p_id and origem=p_origem)
   then raise exception 'REVISE_CONFERENCIA'; end if;
 insert into inteligencia.conferencias(loja,origem,referencia,versao,autor,recebido,desconto,estorno,repasse,extras)
 values(p_loja,p_origem,p_id,v+1,auth.uid(),recebido,desconto,estorno,repasse,extras);
end $$;

create function public.inteligencia_resultados(p_loja uuid,p_dias int default 30,p_pagina int default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 escopo text:=inteligencia.acesso_resultados(p_loja);
 zona text; hoje date; de timestamptz; ate timestamptz:=now()+interval '1 microsecond'; res jsonb;
begin
 if escopo is null then return null; end if;
 if p_dias is null or p_dias not in (7,30,90) or p_pagina is null or p_pagina not between 0 and 100000 then raise exception 'PERIODO_INVALIDO'; end if;
 select timezone into zona from public.barbershops where id=p_loja;
 hoje:=(now() at time zone zona)::date;
 de:=(hoje+1-p_dias)::timestamp at time zone zona;
 with produtos as materialized (select * from inteligencia.visiveis_produto(p_loja,escopo)),
 linhas as materialized (
   select f.*,coalesce(c.versao,0) versao,c.recebido,c.estorno,c.desconto,c.repasse,c.extras from inteligencia.fontes_resultados(p_loja,escopo,de,ate) f
   left join lateral (select * from inteligencia.conferencias c where c.loja=p_loja and c.origem=f.origem and c.referencia=f.referencia order by versao desc limit 1) c on true
 ),
 vendas as (
   select balcao,sum(valor) valor,sum(custo) custo,sum(comissao) comissao,sum(valor-custo-comissao) margem,
    sum(recebido-estorno) liquido,sum(repasse) repasse,count(*) filter(where versao=0) pendentes
   from linhas where origem='produto' group by balcao
 ),
 vendedores as (
   select max(l.vendedor) vendedor,sum(l.valor) valor,sum(l.comissao) comissao,sum(l.repasse) repasse,sum(l.recebido-l.estorno) liquido
   from linhas l join estoque_aurset.itens i on i.id=l.referencia and i.loja=p_loja
   where l.origem='produto' group by i.profissional,i.vendedor,i.usuario
 ),
 -- Por visita, mesmo que vários itens participem. Vendas avulsas não entram no funil.
 detalhes as (
   select a.id,p.id produto,p.nome,o.servico,o.vista,i.id is not null reservou,i.estado,
    (i.preco-i.custo)::bigint*i.quantidade-i.comissao margem
   from inteligencia.ofertas_produto o join produtos p on p.id=o.produto
   join inteligencia.presencas a on a.loja=o.loja and a.id=o.reserva and a.profissional=o.profissional and a.servico=o.servico and a.presente
   left join estoque_aurset.itens i on i.loja=o.loja and i.produto=o.produto and i.agendamento=a.id
   where o.loja=p_loja and a.inicio>=de and a.inicio<ate
 ),
 visitas as (
   select id,bool_or(vista) vista,bool_or(reservou) reservou,bool_or(estado='vendido') retirou,
    coalesce(sum(margem) filter(where estado='vendido'),0) margem
   from detalhes group by id
 ),
 por_servico as (
   select o.nome,s.name servico,count(*) elegiveis,count(*) filter(where vista) vistas,
    count(*) filter(where reservou) reservas,count(*) filter(where estado='liberado') liberadas,
    count(*) filter(where estado='vendido') retiradas,count(*) filter(where estado='vendido' and vista) vistas_retiradas
   from detalhes o left join public.services s on s.id=o.servico and s.barbershop_id=p_loja
   group by o.produto,o.nome,o.servico,s.name
 ),
 -- A mesma pessoa aparece uma vez. Comparação descritiva apenas entre visitas
 -- com autorização e uma janela completa de 30 dias para observar novo atendimento.
 base_fidelidade as (
   select a.conta,min(a.inicio) primeira from inteligencia.presencas a
    join public.customer_privacy pr on pr.user_id=a.conta and pr.analytics
    where escopo='loja' and a.loja=p_loja and a.presente and a.inicio>=de-interval '30 days' and a.inicio<ate-interval '30 days'
    group by a.conta
 ),
 frequencia as (
   select b.conta,exists(select from public.loyalty_redemptions r where r.barbershop_id=p_loja and r.user_id=b.conta
      and r.status='fulfilled' and r.resolved_at>=b.primeira-interval '30 days' and r.resolved_at<=b.primeira) premio,
      count(distinct (a.inicio at time zone zona)::date) dias
   from base_fidelidade b left join inteligencia.presencas a on a.loja=p_loja and a.conta=b.conta and a.presente
    and (a.inicio at time zone zona)::date>(b.primeira at time zone zona)::date and a.inicio<=b.primeira+interval '30 days'
   group by b.conta,b.primeira
 ),
 -- Conta dias com saldo vendável durante alguma parte do dia ou com venda.
 movimentos as (
   select m.produto,m.saldo>m.reservado livre,m.quando,
      lead(m.quando,1,ate) over(partition by m.produto order by m.quando,m.id) fim
   from estoque_aurset.movimentos m join produtos p on p.id=m.produto
   where m.loja=p_loja and m.quando<ate
 ),
 dias as (
   select produto,dia::date dia from movimentos m
   cross join lateral generate_series((greatest(m.quando,de) at time zone zona)::date::timestamp,
      ((m.fim-interval '1 microsecond') at time zone zona)::date::timestamp,interval '1 day') dia
   where m.livre and m.fim>de and m.fim>m.quando
   union
   select i.produto,(i.finalizado at time zone zona)::date from estoque_aurset.itens i join produtos p on p.id=i.produto
   where i.loja=p_loja and i.estado='vendido' and i.finalizado>=de and i.finalizado<ate
 ),
 cobertura as (
   select p.id,p.nome,p.fisico-p.reservado livre,r.dias,r.folga,
    case when giro.ultimo is not null then hoje-(giro.ultimo at time zone zona)::date end sem_giro,
    case when giro.ultimo<=now()-interval '30 days' then (p.fisico-p.reservado)::bigint*p.custo end parado,
    round((p.fisico-p.reservado)::numeric*d.n/nullif(v.q,0),1) cobertura
   from produtos p left join inteligencia.prazos_produto r on r.produto=p.id and r.loja=p.loja
   left join (select produto,count(*) n from dias group by produto) d on d.produto=p.id
   left join (select produto,sum(quantidade) q from estoque_aurset.itens where loja=p_loja and estado='vendido' and finalizado>=de and finalizado<ate group by produto) v on v.produto=p.id
   left join lateral (
     select max(m.quando) ultimo from estoque_aurset.movimentos m
     where m.loja=p_loja and m.produto=p.id and (m.unidades>0 or (m.unidades<0 and m.item is not null))
   ) giro on true
   where p.ativo
 )
 select jsonb_build_object(
  'escopo',escopo,'zona',zona,'editar',escopo='proprio' or coalesce(public.shop_permission_granted(p_loja,'manage_operations')
    and public.shop_permission_granted(p_loja,'manage_services') and not public.shop_member_minority(public.current_shop_member(p_loja)),false),
  'visitas',(select jsonb_build_object('elegiveis',count(*),'vistas',count(*) filter(where vista),'reservas',count(*) filter(where reservou),
    'retiradas',count(*) filter(where retirou),'margem100',round(100*sum(margem)/nullif(count(*),0))) from visitas),
  'ofertas',coalesce((select jsonb_agg(v order by servico,nome) from por_servico v),'[]'),
  'frequencia',case when escopo='loja' then coalesce((select jsonb_agg(v order by premio) from (
      select premio,count(*) base,count(*) filter(where dias>0) retornos from frequencia group by premio having count(*)>=5
   ) v),'[]') end,
  'fidelidade',case when escopo='loja' then (select jsonb_build_object('resgates',count(*),'premios',sum(extras),'pendentes',count(*) filter(where versao=0),
   'pontos',(select coalesce(sum(delta),0) from public.loyalty_ledger l where l.barbershop_id=p_loja and l.delta>0 and l.reason in ('appointment_completed','welcome_bonus') and l.created_at>=de and l.created_at<ate)) from linhas where origem='premio') end,
  'vendas',coalesce((select jsonb_agg(v order by balcao) from vendas v),'[]'),
  'vendedores',coalesce((select jsonb_agg(v order by vendedor) from vendedores v),'[]'),
  'estoque',coalesce((select jsonb_agg(c order by cobertura nulls last,nome) from cobertura c),'[]'),
  'total',(select count(*) from linhas),
  'caixa',(select jsonb_build_object('recebido',sum(recebido),'desconto',sum(desconto),'estorno',sum(estorno),'repasse',sum(repasse),'extras',sum(extras),'pendentes',count(*) filter(where versao=0)) from linhas),
  'linhas',coalesce((select jsonb_agg(l order by data desc,referencia) from (select * from linhas order by data desc,referencia limit 10 offset p_pagina*10) l),'[]')
 ) into res;
 return res;
end $$;

revoke all on function inteligencia.fotografar_ofertas(),inteligencia.esquecer_ofertas(),inteligencia.acesso_resultados(uuid),
 inteligencia.visiveis_produto(uuid,text),inteligencia.fontes_resultados(uuid,text,timestamptz,timestamptz) from public,anon,authenticated;
revoke all on function public.inteligencia_oferta_vista(uuid,text,uuid,timestamptz,uuid[]),public.inteligencia_conferir(uuid,text,uuid,jsonb),
 public.inteligencia_resultados(uuid,int,int) from public,anon;
grant execute on function public.inteligencia_oferta_vista(uuid,text,uuid,timestamptz,uuid[]),public.inteligencia_conferir(uuid,text,uuid,jsonb),
 public.inteligencia_resultados(uuid,int,int) to authenticated;
