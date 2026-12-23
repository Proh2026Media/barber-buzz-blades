-- A ativação geral é uma operação separada, posterior ao ensaio da Loja Teste B.
-- As opções de cada unidade começam desativadas mesmo após a liberação.
create schema estoque_aurset;
revoke all on schema estoque_aurset from public, anon, authenticated;
create table estoque_aurset.liberacao(
  unica boolean primary key default true check(unica),
  piloto uuid references public.barbershops on delete set null, geral boolean not null default false
);
insert into estoque_aurset.liberacao(piloto) values ((select id from public.barbershops where slug='loja-teste-b'));

create function estoque_aurset.liberada(loja uuid) returns boolean
language sql stable set search_path='' as $$
  select exists (select from estoque_aurset.liberacao l join public.barbershops b on b.id=loja
    where b.status='active' and (l.geral or l.piloto=loja))
$$;

create table estoque_aurset.opcoes(
  barbershop_id uuid primary key references public.barbershops on delete cascade,
  compartilhado boolean not null default false, individual boolean not null default false,
  balcao boolean not null default false, ofertas boolean not null default false, comissoes boolean not null default false,
  autor uuid not null, atualizado timestamptz not null default now()
);
create table estoque_aurset.vendedores(
  barbershop_id uuid not null references public.barbershops on delete cascade,
  profissional uuid not null references public.staff on delete cascade,
  membro uuid, usuario uuid,
  habilitado boolean not null, regra text not null check(regra in ('nenhuma','fixa','percentual','margem')),
  taxa integer not null check(taxa between 0 and 10000000 and (regra='fixa' or taxa<=10000)),
  autor uuid not null, atualizado timestamptz not null default now(),
  primary key(barbershop_id,profissional)
);
create trigger avisar_opcoes after insert or update on estoque_aurset.opcoes
  for each row execute function public.notify_shop_administration('produtos');
create trigger avisar_regras after insert or update on estoque_aurset.vendedores
  for each row execute function public.notify_shop_administration('produtos');

-- Identidade da carteira individual congelada. Vincular outra conta à ficha não transfere o estoque.
create table estoque_aurset.produtos(
  id uuid primary key default gen_random_uuid(), loja uuid not null references public.barbershops on delete cascade,
  dono uuid, usuario uuid, profissional uuid,
  nome text not null check(length(nome) between 1 and 90), sku text check(length(sku)<=50),
  marca text check(length(marca)<=70), descricao text check(length(descricao)<=300),
  foto text check(length(foto)<=1500 and foto ~ '^https://'),
  preco integer not null check(preco between 1 and 10000000),
  custo integer not null check(custo between 0 and 10000000),
  minimo integer not null check(minimo between 0 and 1000000),
  fisico integer not null default 0 check(fisico between 0 and 1000000),
  reservado integer not null default 0 check(reservado between 0 and fisico),
  servicos uuid[] not null default '{}', ativo boolean not null default true,
  autor uuid not null, atualizado timestamptz not null default now(),
  check(num_nonnulls(dono,usuario,profissional) in (0,3)),
  unique(loja,id)
);
create unique index codigo_produto on estoque_aurset.produtos(loja,coalesce(dono,loja),lower(sku)) where sku is not null;
create table estoque_aurset.itens(
  id uuid primary key default gen_random_uuid(), loja uuid not null, produto uuid not null,
  agendamento uuid, cliente uuid, profissional uuid, vendedor uuid, usuario uuid, nome_vendedor text,
  nome text not null, preco integer not null, custo integer not null,
  quantidade integer not null check(quantidade between 1 and 999),
  regra text not null, taxa integer not null, comissao bigint not null default 0,
  estado text not null check(estado in ('reservado','liberado','vendido')),
  criado timestamptz not null default now(), finalizado timestamptz, autor uuid,
  foreign key(loja,produto) references estoque_aurset.produtos(loja,id) on delete cascade,
  unique(agendamento,produto), check(estado='vendido' or (agendamento is not null and comissao=0))
);
create index recebimentos on estoque_aurset.itens(loja,estado,finalizado desc);
create index retiradas on estoque_aurset.itens(loja,cliente) where agendamento is not null;
create table estoque_aurset.movimentos(
  id bigint generated always as identity primary key, loja uuid not null, produto uuid not null,
  item uuid, autor uuid, quando timestamptz not null default clock_timestamp(),
  motivo text not null check(length(motivo) between 1 and 140),
  unidades integer not null, saldo integer not null, reservado integer not null,
  foreign key(loja,produto) references estoque_aurset.produtos(loja,id) on delete cascade
);
create index movimentos_loja on estoque_aurset.movimentos(loja,id desc);
create table estoque_aurset.operacoes(
  loja uuid references public.barbershops on delete cascade, autor uuid, chave uuid, pedido jsonb not null,
  criado timestamptz not null default now(), primary key(loja,autor,chave)
);

create function estoque_aurset.comissao(regra text,taxa integer,preco integer,custo integer,qtd integer) returns bigint
language sql immutable set search_path='' as $$
  select case regra when 'fixa' then taxa::bigint*qtd
    when 'percentual' then round(preco::numeric*qtd*taxa/10000)::bigint
    when 'margem' then round(greatest(preco-custo,0)::numeric*qtd*taxa/10000)::bigint
    else 0 end
$$;

create view estoque_aurset.equipe as
 select s.barbershop_id loja,s.id profissional,s.display_name nome,m.id membro,m.user_id usuario,
   coalesce(v.habilitado,false) habilitado,coalesce(v.regra,'nenhuma') regra,coalesce(v.taxa,0) taxa
 from public.staff s
 left join public.shop_members m on m.barbershop_id=s.barbershop_id and m.active and m.staff_id=s.id
 left join estoque_aurset.vendedores v on v.profissional=s.id and v.barbershop_id=s.barbershop_id
   and v.membro is not distinct from m.id and v.usuario is not distinct from m.user_id
 where s.active;

create function estoque_aurset.oferecidos(unidade uuid,servico uuid,pessoa uuid)
returns setof estoque_aurset.produtos language sql stable set search_path='' as $$
 select p from estoque_aurset.produtos p
 join estoque_aurset.opcoes o on o.barbershop_id=p.loja and o.ofertas
 join estoque_aurset.equipe e on e.loja=p.loja and e.profissional=pessoa
 join public.services s on s.id=servico and s.barbershop_id=p.loja and s.active
 where p.loja=unidade and p.ativo and p.fisico>p.reservado and servico=any(p.servicos)
   and exists(select from public.staff_service_terms(pessoa,servico))
   and estoque_aurset.liberada(unidade) and (
    (p.dono is null and o.compartilhado and e.habilitado)
    or (o.individual and p.dono=e.membro and p.usuario=e.usuario and p.profissional=pessoa
        and exists(select from public.shop_members m where m.id=e.membro and m.role='associate')))
$$;

create function public.produtos_ofertas(p_loja uuid,p_servico uuid,p_profissional text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome,'marca',p.marca,
   'foto',p.foto,'descricao',p.descricao,'preco',p.preco) order by p.nome,p.id),'[]')
 from public.staff s cross join lateral estoque_aurset.oferecidos(p_loja,p_servico,s.id) p
 where auth.uid() is not null and public.shop_can_see_booking(p_loja) and s.barbershop_id=p_loja and s.active
   and (s.booking_slug=p_profissional or s.id::text=p_profissional)
$$;

-- A operação normal continua sujeita às mesmas políticas de agendamento.
-- O gatilho consome a seleção uma única vez, na primeira ocorrência da série.
create function public.agendar_com_produtos(p_dados jsonb,p_origem jsonb,p_itens jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare
 a public.appointments:=jsonb_populate_record(null::public.appointments,p_dados);
begin
 if auth.uid() is null or a.customer_id is distinct from auth.uid() or
    jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) not between 1 and 5
    then raise exception 'PRODUTO_INDISPONIVEL'; end if;
 perform set_config('aurset.produtos',jsonb_build_object('loja',a.barbershop_id,'profissional',a.staff_id,
    'servico',a.service_id,'inicio',a.starts_at,'itens',p_itens)::text,true);
 case p_origem->>'tipo'
 when 'rodizio' then
   perform public.reservar_sugestao_agenda(a.barbershop_id,a.service_id,a.staff_id,a.starts_at,
     (p_origem->>'turno')::uuid,(p_origem->>'direto')::boolean,p_origem->>'serie',(p_origem->>'intervalo')::integer);
 when 'direto' then
   perform public.create_direct_appointment(p_origem->>'loja',p_origem->>'profissional',a.service_id,a.starts_at,a.ends_at);
 when 'serie' then
   perform public.create_booking_series(a.barbershop_id,a.service_id,a.staff_id,a.starts_at,p_origem->>'serie',(p_origem->>'intervalo')::integer);
 when 'equipe' then
   insert into public.appointments(barbershop_id,customer_id,staff_id,service_id,starts_at,ends_at,status,booked_price_cents)
   values(a.barbershop_id,auth.uid(),a.staff_id,a.service_id,a.starts_at,a.ends_at,'confirmed',a.booked_price_cents);
 else raise exception 'PRODUTO_INDISPONIVEL';
 end case;
 if nullif(current_setting('aurset.produtos',true),'') is not null then raise exception 'PRODUTO_INDISPONIVEL'; end if;
end $$;

create function estoque_aurset.separar() returns trigger language plpgsql security definer set search_path='' as $$
declare
 d jsonb:=nullif(current_setting('aurset.produtos',true),'')::jsonb;
 p estoque_aurset.produtos; o estoque_aurset.opcoes; e estoque_aurset.equipe; i record; item_id uuid;
begin
 if d is null then return null; end if;
 if new.customer_id is distinct from auth.uid() or auth.uid() is null or new.status<>'confirmed'
    or (new.barbershop_id,new.staff_id,new.service_id,new.starts_at) is distinct from
       ((d->>'loja')::uuid,(d->>'profissional')::uuid,(d->>'servico')::uuid,(d->>'inicio')::timestamptz)
    or new.starts_at<=now() then raise exception 'PRODUTO_INDISPONIVEL'; end if;
 perform set_config('aurset.produtos','',true);
 select * into o from estoque_aurset.opcoes where barbershop_id=new.barbershop_id for share;
 if not found or not o.ofertas then raise exception 'PRODUTO_INDISPONIVEL'; end if;
 select * into e from estoque_aurset.equipe where loja=new.barbershop_id and profissional=new.staff_id;
 for i in select * from jsonb_to_recordset(d->'itens') as x(id uuid,preco integer) order by id loop
   select * into p from estoque_aurset.produtos where loja=new.barbershop_id and id=i.id for update;
   if not found or p.preco is distinct from i.preco or p.fisico<=p.reservado
      or exists(select from estoque_aurset.itens where agendamento=new.id and produto=p.id)
      or not exists(select from estoque_aurset.oferecidos(new.barbershop_id,new.service_id,new.staff_id) x where x.id=p.id)
      then raise exception 'PRODUTO_INDISPONIVEL'; end if;
   update estoque_aurset.produtos set reservado=reservado+1 where id=p.id returning * into p;
   insert into estoque_aurset.itens(loja,produto,agendamento,cliente,profissional,vendedor,usuario,nome_vendedor,nome,preco,custo,quantidade,regra,taxa,estado)
   values(p.loja,p.id,new.id,new.customer_id,new.staff_id,e.membro,e.usuario,e.nome,p.nome,p.preco,p.custo,1,
      case when o.comissoes and p.dono is null then e.regra else 'nenhuma' end,e.taxa,'reservado') returning id into item_id;
   insert into estoque_aurset.movimentos(loja,produto,item,autor,motivo,unidades,saldo,reservado)
   values(p.loja,p.id,item_id,auth.uid(),'reserva',0,p.fisico,p.reservado);
 end loop;
 return null;
end $$;
create trigger reservar_produtos after insert on public.appointments for each row
 when (nullif(current_setting('aurset.produtos',true),'') is not null) execute function estoque_aurset.separar();

-- A retirada e a liberação disputam a mesma linha. Cancelar duas vezes não duplica o saldo.
create function estoque_aurset.finalizar(ref uuid,venda boolean) returns void language plpgsql set search_path='' as $$
declare i estoque_aurset.itens; p estoque_aurset.produtos;
begin
 update estoque_aurset.itens set estado=case when venda then 'vendido' else 'liberado' end,
   autor=auth.uid(),finalizado=now(),comissao=case when venda then estoque_aurset.comissao(regra,taxa,preco,custo,quantidade) else 0 end
 where id=ref and estado='reservado' returning * into i;
 if not found then raise exception 'PRODUTO_INDISPONIVEL'; end if;
 update estoque_aurset.produtos set reservado=reservado-i.quantidade,
   fisico=fisico-case when venda then i.quantidade else 0 end
 where id=i.produto returning * into p;
 insert into estoque_aurset.movimentos(loja,produto,item,autor,motivo,unidades,saldo,reservado)
 values(i.loja,p.id,i.id,auth.uid(),case when venda then 'retirada' else 'liberacao' end,
   case when venda then -i.quantidade else 0 end,p.fisico,p.reservado);
end $$;
create function estoque_aurset.devolver() returns trigger language plpgsql security definer set search_path='' as $$
declare ref uuid; i record;
begin
 if tg_table_name='appointment_facts' then ref:=new.appointment_id; else ref:=old.id; end if;
 for i in select id from estoque_aurset.itens where agendamento=ref and estado='reservado' order by produto for update loop
   perform estoque_aurset.finalizar(i.id,false);
 end loop;
 return null;
end $$;
create trigger devolver_produtos after update on public.appointments for each row
 when (new.status='cancelled' or (old.staff_id,old.service_id,old.customer_id,old.barbershop_id)
    is distinct from (new.staff_id,new.service_id,new.customer_id,new.barbershop_id)) execute function estoque_aurset.devolver();
create trigger apagar_produtos after delete on public.appointments for each row execute function estoque_aurset.devolver();
create trigger falta_produtos after insert or update on public.appointment_facts for each row
 when (new.no_show_at is not null) execute function estoque_aurset.devolver();

create function public.minhas_retiradas(p_loja uuid,p_desistir uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
 if p_desistir is not null then
   if not exists(select from estoque_aurset.itens i where i.id=p_desistir and i.loja=p_loja and i.cliente=auth.uid()
     and i.estado='reservado') then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
   perform estoque_aurset.finalizar(p_desistir,false);
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'nome',nome,'preco',preco,'agendamento',agendamento,'estado',estado) order by criado)
   from estoque_aurset.itens where loja=p_loja and cliente=auth.uid() and agendamento is not null and estado<>'liberado'),'[]');
end $$;

create function public.produtos_loja(p_loja uuid,p_acao text default 'painel',p_dados jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid(); m public.shop_members; o estoque_aurset.opcoes; eu estoque_aurset.equipe; e estoque_aurset.equipe;
  p estoque_aurset.produtos; i estoque_aurset.itens; socio boolean; gerente boolean; caixa boolean;
  proprio boolean; financeiro boolean; editar boolean; habilitado boolean; ativo boolean;
  id_prod uuid:=(p_dados->>'id')::uuid; pessoa uuid:=(p_dados->>'profissional')::uuid;
  q integer:=(p_dados->>'quantidade')::integer; motivo text; item_id uuid; servs uuid[];
  chave_op uuid:=(p_dados->>'chave')::uuid; dados_op jsonb; resposta jsonb; regra_venda text; taxa_venda integer;
begin
 if u is null or not estoque_aurset.liberada(p_loja) then
    if p_acao='acesso' then return 'false'; end if;
    raise exception 'SEM_ACESSO' using errcode='42501';
 end if;
 m:=public.current_shop_member(p_loja);
 socio:=coalesce(m.role in ('owner','partner'),false) or public.is_platform_admin();
 financeiro:=socio and public.shop_permission_granted(p_loja,'view_financial_all');
 gerente:=financeiro and public.shop_permission_granted(p_loja,'manage_operations')
     and public.shop_permission_granted(p_loja,'manage_services');
 if p_acao not in ('acesso','painel') then
   if m.id is null and not socio then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
   -- A chave vem do botão, é mantida em caso de falha de rede e nunca autoriza outra operação.
   if chave_op is null then raise exception 'CHAVE_OBRIGATORIA'; end if;
   dados_op:=jsonb_build_array(p_acao,p_dados);
   insert into estoque_aurset.operacoes(loja,autor,chave,pedido) values(p_loja,u,chave_op,dados_op)
     on conflict do nothing;
   if not found then
     if exists(select from estoque_aurset.operacoes t where t.loja=p_loja and t.autor=u and t.chave=chave_op and t.pedido=dados_op)
       then return 'true'; end if;
     raise exception 'CHAVE_REUTILIZADA';
   end if;
   if p_acao in ('opcoes','autorizar') then
     select * into o from estoque_aurset.opcoes where barbershop_id=p_loja for update;
   else
     select * into o from estoque_aurset.opcoes where barbershop_id=p_loja for share;
   end if;
 else
   select * into o from estoque_aurset.opcoes where barbershop_id=p_loja;
 end if;
 if o.barbershop_id is null then
   o:=row(p_loja,false,false,false,false,false,u,now());
 end if;
 select * into eu from estoque_aurset.equipe where loja=p_loja and membro=m.id and usuario=u and profissional=m.staff_id;
 proprio:=o.individual and eu.membro is not null and m.role='associate'
   and public.shop_permission_granted(p_loja,'manage_own_services');
 caixa:=o.compartilhado and coalesce(eu.habilitado,false) and not public.shop_member_minority(m);
 habilitado:=gerente or proprio or caixa or (socio and o.compartilhado);
 if p_acao='acesso' then return to_jsonb(habilitado); end if;
 if not habilitado then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
 if p_acao='painel' then
   with visiveis as (
     select a.*, (a.dono is not null or financeiro) custos, (a.dono is not null or gerente) edicao
     from estoque_aurset.produtos a where a.loja=p_loja and
        ((a.dono is null and o.compartilhado and (socio or (caixa and (a.ativo or a.reservado>0))))
          or (proprio and a.dono=m.id and a.usuario=u and a.profissional=eu.profissional))
   ), historico as (
     select v.*, z.dono is not null individual,z.custos, v.nome_vendedor vendedor_nome, a.starts_at horario
     from estoque_aurset.itens v join visiveis z on z.id=v.produto
     left join public.appointments a on a.id=v.agendamento and a.barbershop_id=p_loja
     where v.loja=p_loja and (z.custos or (v.vendedor=m.id and v.usuario=u and v.profissional=eu.profissional))
       and v.estado in ('reservado','vendido')
   )
   select jsonb_build_object(
    'gerente',gerente,'autoriza',gerente and public.shop_permission_granted(p_loja,'manage_team'),'proprio',proprio,'caixa',caixa,'financeiro',financeiro,'profissional',eu.profissional,
    'opcoes',to_jsonb(o)-array['autor','barbershop_id','atualizado'],
    'produtos',coalesce((select jsonb_agg(jsonb_build_object('id',z.id,'nome',z.nome,'marca',z.marca,'foto',z.foto,
       'descricao',z.descricao,'sku',z.sku,'preco',z.preco,'ativo',z.ativo,'individual',z.dono is not null,
       'disponivel',z.fisico-z.reservado,'editar',z.edicao,'vender',z.edicao or caixa)
       ||case when z.custos then jsonb_build_object('fisico',z.fisico,'reservado',z.reservado,'minimo',z.minimo,
         'custo',z.custo,'servicos',z.servicos) else '{}' end order by z.ativo desc,z.nome) from visiveis z),'[]'),
    'servicos',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'nome',s.name) order by s.name)
       from public.services s where s.active and s.barbershop_id=p_loja and (gerente or proprio)),'[]'),
    'equipe',coalesce((select jsonb_agg(to_jsonb(t)-array['loja','usuario','membro'] order by t.nome)
       from estoque_aurset.equipe t where t.loja=p_loja and financeiro),'[]'),
    'reservas',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'nome',h.nome,'preco',h.preco,
       'individual',h.individual,'profissional',h.vendedor_nome,'horario',h.horario,'referencia',left(h.agendamento::text,8),
       'operar',h.individual or gerente or caixa) order by h.horario)
       from historico h where h.estado='reservado'),'[]'),
    'vendas',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'nome',h.nome,'quantidade',h.quantidade,
       'individual',h.individual,'preco',h.preco,'profissional',h.vendedor_nome,'comissao',h.comissao,'data',h.finalizado,
       'balcao',h.agendamento is null) || case when h.custos then jsonb_build_object('custo',h.custo) else '{}' end
       order by h.finalizado desc) from (select * from historico where estado='vendido' order by finalizado desc limit 100) h),'[]'),
    'totais',coalesce((select jsonb_agg(to_jsonb(r)) from (
       select h.profissional,h.vendedor_nome nome,h.individual,sum(h.quantidade*h.preco::bigint) total,
         sum(h.comissao) comissao,sum(case when h.custos then h.quantidade*(h.preco-h.custo)::bigint-h.comissao end) margem
       from historico h where h.estado='vendido' group by h.profissional,h.vendedor_nome,h.individual) r),'[]'),
    'movimentos',coalesce((select jsonb_agg(to_jsonb(r)) from (
       select v.id,v.produto,v.quando,v.motivo,v.unidades,v.saldo,v.reservado from estoque_aurset.movimentos v
       join visiveis z on v.produto=z.id where v.loja=p_loja and z.custos order by v.id desc limit 100) r),'[]')
   ) into resposta;
   return resposta;
 elsif p_acao='opcoes' then
   if not gerente then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
   o.compartilhado:=(p_dados->>'compartilhado')::boolean;
   o.individual:=(p_dados->>'individual')::boolean;
   if exists(select from estoque_aurset.produtos x where x.loja=p_loja and x.reservado>0 and
     not case when x.dono is null then o.compartilhado else o.individual end) then raise exception 'RETIRADAS_PENDENTES'; end if;
   insert into estoque_aurset.opcoes as c(barbershop_id,compartilhado,individual,balcao,ofertas,comissoes,autor)
   values(p_loja,o.compartilhado,o.individual,(p_dados->>'balcao')::boolean,(p_dados->>'ofertas')::boolean,
     o.compartilhado and (p_dados->>'comissoes')::boolean,u)
   on conflict (barbershop_id) do update set compartilhado=excluded.compartilhado,individual=excluded.individual,
     balcao=excluded.balcao,ofertas=excluded.ofertas,comissoes=excluded.comissoes,autor=u,atualizado=now();
 elsif p_acao='autorizar' then
   if not gerente or not o.compartilhado or not public.shop_permission_granted(p_loja,'manage_team')
     then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
   select * into strict e from estoque_aurset.equipe where loja=p_loja and profissional=pessoa;
   insert into estoque_aurset.vendedores(barbershop_id,profissional,membro,usuario,habilitado,regra,taxa,autor)
   values(p_loja,pessoa,e.membro,e.usuario,(p_dados->>'habilitado')::boolean,p_dados->>'regra',(p_dados->>'taxa')::integer,u)
   on conflict (barbershop_id,profissional) do update set membro=excluded.membro,usuario=excluded.usuario,
      habilitado=excluded.habilitado,regra=excluded.regra,taxa=excluded.taxa,autor=u,atualizado=now();
 elsif p_acao in ('entregar','liberar') then
   select * into i from estoque_aurset.itens where id=id_prod and loja=p_loja and estado='reservado' for update;
   if not found then raise exception 'PRODUTO_INDISPONIVEL'; end if;
   select * into p from estoque_aurset.produtos where id=i.produto;
   if not coalesce(case when p.dono is null then gerente or (caixa and i.usuario=u and i.vendedor=m.id and i.profissional=eu.profissional)
      else proprio and p.dono=m.id and p.usuario=u and p.profissional=eu.profissional end,false)
      then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
   perform estoque_aurset.finalizar(i.id,p_acao='entregar');
 elsif p_acao in ('salvar','ajustar','vender') then
   if id_prod is not null then
     select * into p from estoque_aurset.produtos where loja=p_loja and id=id_prod for update;
     if not found then raise exception 'PRODUTO_INDISPONIVEL'; end if;
   elsif p_acao='salvar' then
     if (p_dados->>'individual')::boolean then
       if not proprio then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
       p.dono:=m.id; p.usuario:=u; p.profissional:=eu.profissional;
     end if;
   else raise exception 'PRODUTO_INDISPONIVEL';
   end if;
   editar:=coalesce(case when p.dono is null then gerente and o.compartilhado
      else proprio and p.dono=m.id and p.usuario=u and p.profissional=eu.profissional end,false);
   if not editar and not (p_acao='vender' and p.dono is null and caixa) then
     raise exception 'SEM_ACESSO' using errcode='42501'; end if;
   if p_acao='salvar' then
     servs:=array(select distinct jsonb_array_elements_text(p_dados->'servicos')::uuid);
     if cardinality(servs)<>(select count(*) from public.services where barbershop_id=p_loja and active and id=any(servs))
       then raise exception 'SERVICO_INVALIDO'; end if;
     ativo:=coalesce((p_dados->>'ativo')::boolean,true);
     if not ativo and p.reservado>0 then raise exception 'RETIRADAS_PENDENTES'; end if;
     q:=case when p.id is null then coalesce(q,0) else 0 end;
     motivo:=case when p.id is null then 'cadastro' else 'edicao' end;
     insert into estoque_aurset.produtos(id,loja,dono,usuario,profissional,nome,sku,marca,descricao,foto,preco,custo,minimo,fisico,ativo,servicos,autor)
     values(coalesce(p.id,gen_random_uuid()),p_loja,p.dono,p.usuario,p.profissional,btrim(p_dados->>'nome'),
       nullif(btrim(p_dados->>'sku'),''),btrim(p_dados->>'marca'),btrim(p_dados->>'descricao'),nullif(btrim(p_dados->>'foto'),''),
       (p_dados->>'preco')::integer,(p_dados->>'custo')::integer,(p_dados->>'minimo')::integer,q,ativo,servs,u)
     on conflict(id) do update set nome=excluded.nome,sku=excluded.sku,marca=excluded.marca,descricao=excluded.descricao,
       foto=excluded.foto,preco=excluded.preco,custo=excluded.custo,minimo=excluded.minimo,ativo=excluded.ativo,
       servicos=excluded.servicos,autor=u,atualizado=now() returning * into p;
   elsif p_acao='ajustar' then
     motivo:=nullif(btrim(p_dados->>'motivo'),'');
     if q=0 or q is null or motivo is null then raise exception 'AJUSTE_INVALIDO'; end if;
     if p.fisico+q<p.reservado then raise exception 'PRODUTO_INDISPONIVEL'; end if;
     motivo:='ajuste '||left(motivo,130);
     update estoque_aurset.produtos set fisico=fisico+q where id=p.id returning * into p;
   else
     if not o.balcao or not p.ativo or p.preco is distinct from (p_dados->>'preco')::integer
       or q is null or q not between 1 and 999 or p.fisico-p.reservado<q then raise exception 'PRODUTO_INDISPONIVEL'; end if;
     if p.dono is not null or not gerente then pessoa:=eu.profissional; end if;
     if pessoa is not null then
       select * into e from estoque_aurset.equipe where loja=p_loja and profissional=pessoa;
       if not found or (p.dono is null and not e.habilitado) then raise exception 'SEM_ACESSO' using errcode='42501'; end if;
     end if;
     regra_venda:=case when o.comissoes and p.dono is null and pessoa is not null then e.regra else 'nenhuma' end;
     taxa_venda:=coalesce(e.taxa,0);
     insert into estoque_aurset.itens(loja,produto,profissional,vendedor,usuario,nome_vendedor,nome,preco,custo,quantidade,regra,taxa,comissao,estado,finalizado,autor)
     values(p_loja,p.id,pessoa,e.membro,e.usuario,e.nome,p.nome,p.preco,p.custo,q,regra_venda,taxa_venda,
       estoque_aurset.comissao(regra_venda,taxa_venda,p.preco,p.custo,q),'vendido',now(),u) returning id into item_id;
     q:=-q; motivo:='balcao';
     update estoque_aurset.produtos set fisico=fisico+q where id=p.id returning * into p;
   end if;
   insert into estoque_aurset.movimentos(loja,produto,item,autor,motivo,unidades,saldo,reservado)
   values(p_loja,p.id,item_id,u,motivo,q,p.fisico,p.reservado);
 else raise exception 'ACAO_INVALIDA';
 end if;
 return 'true';
end $$;
revoke all on all tables in schema estoque_aurset from public,anon,authenticated;
revoke all on all functions in schema estoque_aurset from public,anon,authenticated;
revoke all on function public.produtos_loja(uuid,text,jsonb),public.produtos_ofertas(uuid,uuid,text),
 public.agendar_com_produtos(jsonb,jsonb,jsonb),public.minhas_retiradas(uuid,uuid) from public,anon;
grant execute on function public.produtos_loja(uuid,text,jsonb),public.produtos_ofertas(uuid,uuid,text),
 public.agendar_com_produtos(jsonb,jsonb,jsonb),public.minhas_retiradas(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
