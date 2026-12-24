-- Extensão opcional da medição já consentida. Nenhum URL, contato, código de
-- autenticação, chave de bloqueio ou evento externo é armazenado aqui.
create table inteligencia.entradas (
 visita uuid primary key references site_aurset.visitas(id) on delete cascade,
 criada timestamptz not null,
 canal text not null check (canal in ('sem_marcacao','instagram','google','indicacao','qr','whatsapp')),
 campanha text not null check (campanha in ('geral','a','b','c','d')),
 tela text not null check (tela in ('celular','tablet','computador')),
 modelo text not null, versao integer not null, versao_perfil integer,
 identificada boolean not null, acesso timestamptz, retorno timestamptz
);
create index intel_entradas_prazo on inteligencia.entradas(criada);
create table inteligencia.buscas (
 visita uuid references inteligencia.entradas on delete cascade,
 profissional uuid references public.staff on delete cascade,
 servico uuid references public.services on delete cascade,
 dia date not null, faixa text not null check(faixa in ('dia','manha','tarde','noite')),
 resultado text not null check(resultado in ('escolha','vazia','livre','erro','catalogo','protecao','cobertura','fechado')),
 primeira timestamptz not null default now(), voltou_livre boolean not null default false,
 primary key(visita,profissional,servico,dia,faixa)
);
create table inteligencia.protecoes (
 prazo uuid primary key, visita uuid not null references inteligencia.entradas on delete cascade,
 minutos smallint not null check(minutos in (5,8)), ate timestamptz not null,
 retomada boolean not null default false, liberada boolean not null default false,
 reserva uuid
);
create index intel_protecoes_visita on inteligencia.protecoes(visita);
alter table inteligencia.entradas enable row level security;
alter table inteligencia.buscas enable row level security;
alter table inteligencia.protecoes enable row level security;
revoke all on inteligencia.entradas,inteligencia.buscas,inteligencia.protecoes from public,anon,authenticated;

-- O modelo é congelado quando a análise é autorizada. A conta e o consentimento
-- ficam apenas na visita original. Revogar a permissão apaga os detalhes em cascata.
create function inteligencia.ver_entrada() returns trigger
language plpgsql security definer set search_path='' as $$
declare cab text; partes text[];
begin
 if tg_op='INSERT' then
   if inteligencia.ativa(new.loja,'vitrine') is not true then return null; end if;
   cab:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info';
   if cab is null or cab !~ '^vitrine/(instagram|google|indicacao|qr|whatsapp|sem_marcacao)/(geral|a|b|c|d)/(celular|tablet|computador)$'
     then return null; end if;
   partes:=string_to_array(cab,'/');
   insert into inteligencia.entradas(visita,criada,canal,campanha,tela,modelo,versao,versao_perfil,identificada)
   select new.id,new.criada,partes[2],case when partes[2]='sem_marcacao' then 'geral' else partes[3] end,partes[4],
     case when new.formato='agenda' then 'agenda' else coalesce(p.modelo,l.modelo) end,
     l.versao,p.versao,new.conta is not null
   from site_aurset.lojas l left join site_aurset.paginas p on p.barbershop_id=l.barbershop_id and p.staff_id=new.profissional
   where l.barbershop_id=new.loja and l.ativo;
 elsif (new.motivo='login' or (old.conta is null and new.conta is not null)) and inteligencia.ativa(new.loja,'vitrine') then
   update inteligencia.entradas set
    acesso=case when new.motivo='login' then coalesce(acesso,now()) else acesso end,
    retorno=case when new.conta is not null and acesso is not null then coalesce(retorno,now()) else retorno end
   where visita=new.id and not identificada;
 end if;
 return null;
exception when others then
 raise warning 'intel_entrada_indisponivel %',sqlstate;
 return null;
end $$;
create trigger intel_entrada after insert or update of conta,motivo on site_aurset.visitas
 for each row execute function inteligencia.ver_entrada();

-- A medição original mantém a API e todas as próprias verificações de consentimento.
-- Só visitas com a extensão ligada permitem chamadas extras de procura no navegador.
alter function public.site_visita(text,text,uuid,text,boolean,boolean,boolean) set schema site_aurset;
revoke all on function site_aurset.site_visita(text,text,uuid,text,boolean,boolean,boolean) from public,anon,authenticated;
create function public.site_visita(p_host text,p_acao text,p_visita uuid default null,p_slug text default null,
 p_instalado boolean default false,p_agenda boolean default false,p_aceite boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare resposta jsonb;
begin
 resposta:=site_aurset.site_visita(p_host,p_acao,p_visita,p_slug,p_instalado,p_agenda,p_aceite);
 if resposta is null or p_acao not in ('abrir','retomar') then return resposta; end if;
 if inteligencia.ativa((resposta->>'loja')::uuid,'vitrine') and
   exists(select from inteligencia.entradas where visita=(resposta->>'id')::uuid) then
  return resposta||jsonb_build_object('vitrine',true);
 end if;
 return resposta;
end $$;
revoke all on function public.site_visita(text,text,uuid,text,boolean,boolean,boolean) from public;
grant execute on function public.site_visita(text,text,uuid,text,boolean,boolean,boolean) to anon,authenticated;

-- A referência opaca liga a proteção à visita, independentemente da chave de
-- retomada. Uma liberação só conta como reserva se o banco confirmar esse vínculo.
create function inteligencia.ver_prazo() returns trigger
language plpgsql security definer set search_path='' as $$
declare ref text;
begin
 if inteligencia.ativa(case when tg_op='DELETE' then old.barbershop_id else new.barbershop_id end,'vitrine') is not true
   then return null; end if;
 if tg_op='INSERT' then
   ref:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info';
   if ref is null or ref !~ '^aurset/[0-9a-f-]{36}$' then return null; end if;
   insert into inteligencia.protecoes(prazo,visita,minutos,ate)
   select new.id,v.id,case when new.cliente is null then 8 else 5 end,new.ate
   from site_aurset.visitas v join inteligencia.entradas e on e.visita=v.id
   where v.referencia=substring(ref from 8)::uuid and v.loja=new.barbershop_id
    and v.conta is not distinct from auth.uid() and new.cliente is not distinct from v.conta
    and (v.conta is null or exists(select from public.customer_privacy c where c.user_id=v.conta and c.analytics))
    and (v.profissional is null or v.profissional=new.staff_id) and v.criada>=now()-interval '24 hours';
 elsif tg_op='UPDATE' and old.cliente is null and new.cliente is not null then
   if exists(select from public.customer_privacy c where c.user_id=new.cliente and c.analytics) then
     update inteligencia.protecoes set retomada=true where prazo=new.id;
   else delete from inteligencia.protecoes where prazo=new.id;
   end if;
 elsif tg_op='DELETE' and old.ate>clock_timestamp() then
   update inteligencia.protecoes set liberada=true where prazo=old.id;
 end if;
 return null;
exception when others then
 raise warning 'intel_prazo_indisponivel %',sqlstate;
 return null;
end $$;
create trigger intel_prazo after insert or update of cliente or delete on reserva_aurset.prazos
 for each row execute function inteligencia.ver_prazo();

create function inteligencia.consumir_prazo() returns trigger
language plpgsql security definer set search_path='' as $$
declare ref text:=nullif(current_setting('aurset.prazo_consumido',true),'');
begin
 if ref is not null then
  update inteligencia.protecoes z set reserva=new.id
  from site_aurset.visitas v where z.prazo=ref::uuid and z.visita=new.visita and v.id=z.visita
   and z.reserva is null and inteligencia.ativa(v.loja,'vitrine');
 end if;
 return null;
exception when others then
 raise warning 'intel_prazo_reserva_indisponivel %',sqlstate;
 return null;
end $$;
create trigger intel_consumiu after insert on site_aurset.reservas
 for each row execute function inteligencia.consumir_prazo();
revoke all on function inteligencia.ver_entrada(), inteligencia.ver_prazo(), inteligencia.consumir_prazo() from public,anon,authenticated;

-- Datas e turnos são ações diferentes. Só o toque na data procura o dia inteiro.
-- Registrar o horário escolhido como turno evita supor interesse nos demais.
create function public.intel_busca(p_visita uuid,p_loja uuid,p_slug text,p_servico uuid,p_dia date,p_resultado text,p_faixa text)
returns void language plpgsql security definer set search_path='' as $$
declare f uuid; fuso text; hoje date; n integer; motivo text:=p_resultado; de timestamptz; ate_dia timestamptz;
begin
 if p_dia is null or not isfinite(p_dia) or p_faixa is null or p_resultado is null or not (
  (p_faixa='dia' and p_resultado in ('erro','vazia','livre')) or
  (p_faixa in ('manha','tarde','noite') and p_resultado='escolha')
 ) then return; end if;
 -- Não revelar por resposta o conteúdo, a existência de vínculos ou a agenda.
 select s.id,public.shop_tz(v.loja),greatest(1,coalesce(b.booking_horizon_days,14)) into f,fuso,n
 from site_aurset.visitas v join inteligencia.entradas e on e.visita=v.id
 join public.staff s on s.barbershop_id=v.loja and s.active and s.booking_slug=p_slug
 join public.services x on x.id=p_servico and x.active and x.barbershop_id=s.barbershop_id
 join public.barbershop_settings b on b.barbershop_id=v.loja
 join site_aurset.lojas l on l.barbershop_id=v.loja and l.ativo and l.equipe_agenda
 where v.id=p_visita and v.loja=p_loja and v.criada>=now()-interval '24 hours'
   and v.conta is not distinct from auth.uid()
   and (v.profissional is null or v.profissional=s.id)
   and (v.conta is null or exists(select from public.customer_privacy c where c.user_id=v.conta and c.analytics))
   and inteligencia.ativa(v.loja,'vitrine') and site_aurset.ligado(v.loja)
 for update of e;
 if not found then return; end if;
 hoje:=(now() at time zone fuso)::date;
 if p_dia<hoje or p_dia>=hoje+n or (select count(*) from inteligencia.buscas where visita=p_visita)>=80 then return; end if;
 de:=p_dia::timestamp at time zone fuso;
 ate_dia:=(p_dia+1)::timestamp at time zone fuso;
 if not exists(select from public.staff_service_terms(f,p_servico)) then motivo:='catalogo';
 elsif p_resultado='vazia' then
   if exists(select from public.business_hours h where h.barbershop_id=p_loja and not h.is_open and h.weekday=extract(dow from p_dia)) then motivo:='fechado';
   elsif exists(select from public.google_staff_links l where l.shop_id=p_loja and l.staff_id=f and l.retired_at is null
       and (l.synced_at is null or l.synced_at<statement_timestamp()-interval '15 minutes' or l.synced_at+interval '1440 hours'<ate_dia)) then motivo:='cobertura';
   elsif exists(select from reserva_aurset.prazos r where r.barbershop_id=p_loja and r.staff_id=f and r.ate>now()
     and r.inicio<ate_dia and r.ocupado_ate>de and (r.cliente is null or r.cliente is distinct from auth.uid())) then motivo:='protecao';
   end if;
 end if;
 insert into inteligencia.buscas as anterior(visita,profissional,servico,dia,faixa,resultado)
 values(p_visita,f,p_servico,p_dia,p_faixa,motivo)
 on conflict(visita,profissional,servico,dia,faixa) do update set voltou_livre=true
 where anterior.resultado in ('vazia','protecao') and excluded.resultado='livre' and not anterior.voltou_livre;
end $$;
revoke all on function public.intel_busca(uuid,uuid,text,uuid,date,text,text) from public;
grant execute on function public.intel_busca(uuid,uuid,text,uuid,date,text,text) to anon,authenticated;

-- Uma visita vale no máximo uma conversão e uma presença. Tentativas ainda na
-- janela de atribuição e atendimentos pendentes não são ausências.
create function public.intel_vitrine(p_loja uuid,p_dias integer default 28)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare saida jsonb; fuso text;
begin
 if inteligencia.gestor(p_loja) is not true then raise insufficient_privilege; end if;
 if inteligencia.ativa(p_loja,'vitrine') is not true then return null; end if;
 if p_dias is null or p_dias not in (7,28,56,90) then raise invalid_parameter_value; end if;
 fuso:=public.shop_tz(p_loja);
 with base as materialized (
 select e.*,v.etapas,v.ambiente,v.profissional is null as escolhe_profissional,
    date_trunc('week',e.criada at time zone fuso)::date semana,
    e.criada<=now()-interval '24 hours' as madura,
    coalesce(r.confirmou,false) confirmou,coalesce(r.presente,false) presente,
    coalesce(r.aguarda,false) aguarda,coalesce(r.primeira,false) primeira,
    coalesce(r.segunda,false) segunda
 from site_aurset.visitas v join inteligencia.entradas e on e.visita=v.id
 cross join lateral (
   select bool_or(x.confirmada) confirmou, bool_or(x.confirmada and p.presente) presente,
    bool_or(p.status in ('confirmed','pending')) aguarda,
    bool_or(coalesce(y.primeira,false)) primeira,
    bool_or(coalesce(y.primeira,false) and exists(select from inteligencia.presencas z
     where z.loja=p_loja and z.conta=p.conta and z.presente and (z.inicio at time zone fuso)::date > (p.inicio at time zone fuso)::date)) segunda
   from site_aurset.reservas x join inteligencia.presencas p on p.id=x.id and p.loja=p_loja and p.conta=v.conta
   cross join lateral (select x.confirmada and p.presente and p.conta is not null and not exists(
    select from inteligencia.presencas z where z.loja=p_loja and z.conta=p.conta and z.presente and (z.inicio,z.id)<(p.inicio,p.id)
    ) as primeira) y
   where x.visita=v.id
 ) r
 where v.loja=p_loja and v.criada>=now()-make_interval(days=>p_dias)
  and (v.conta is null or exists(select from public.customer_privacy c where c.user_id=v.conta and c.analytics))
 ), grupos as (
  select tipo,nome,count(*) visitas,count(*) filter(where confirmou) confirmadas,
   count(*) filter(where presente) presencas,
   count(*) filter(where madura and (presente or not aguarda)) avaliaveis,
   count(*) filter(where madura and presente) realizadas,
   count(*) filter(where primeira) primeiras,count(*) filter(where segunda) segundas
  from base cross join lateral (values
   ('total','total'),('canal',canal),('campanha',canal||'/'||campanha),
   ('modelo',modelo),('versao',modelo||'/'||versao||coalesce('.'||versao_perfil,'')),
   ('ambiente',ambiente),('tela',tela),('semana',semana::text)
  ) as chave(tipo,nome)
  where tipo<>'campanha' or campanha<>'geral'
  group by tipo,nome having count(*)>=5
 ), etapas as (
  select passo,count(*) elegiveis,count(*) filter(where passou) visitas
  from base cross join lateral (values
    ('profissional',escolhe_profissional,'profissional'=any(etapas)),
    ('servico',true,'servico'=any(etapas)),
    ('dia',true,'dia'=any(etapas)),('hora',true,'hora'=any(etapas)),
    ('identificacao',not identificada,acesso is not null),
    ('retorno',acesso is not null,retorno is not null),
    ('revisao',true,'revisao'=any(etapas)),('confirmar',true,'confirmar'=any(etapas))
  ) as etapa(passo,elegivel,passou) where elegivel group by passo having count(*)>=5
 ), prazos as (
  select p.minutos,count(*) iniciadas,count(*) filter(where p.retomada) retomadas,
   count(*) filter(where p.reserva is null and not p.liberada and p.ate<=now()) expiradas,
   count(*) filter(where p.reserva is null and p.liberada) liberadas,
   count(*) filter(where r.confirmada) confirmadas
  from base b join inteligencia.protecoes p using(visita)
  left join site_aurset.reservas r on r.id=p.reserva and r.visita=p.visita
  group by p.minutos having count(distinct p.visita)>=5
 ), procuras as materialized (
  select q.*,s.name servico_nome,b.madura,
   exists(select from site_aurset.reservas r join inteligencia.presencas p on p.id=r.id and p.loja=p_loja
      where r.visita=q.visita and r.confirmada and p.criada>=q.primeira and p.servico=q.servico
      and (p.inicio at time zone fuso)::date<>q.dia) deslocada,
   exists(select from site_aurset.reservas r join inteligencia.presencas p on p.id=r.id and p.loja=p_loja
      where r.visita=q.visita and r.confirmada and p.criada>=q.primeira and p.servico=q.servico) agendou
  from base b join inteligencia.buscas q using(visita)
  join public.services s on s.id=q.servico and s.barbershop_id=p_loja
 ), demanda as (
  select servico_nome nome,count(*) buscas,count(*) filter(where resultado='livre') livres,
   count(*) filter(where resultado in ('erro','cobertura')) falhas,
   count(*) filter(where resultado='fechado') fechadas,
   count(*) filter(where resultado='catalogo') catalogo,
   count(*) filter(where resultado='protecao') protecao,
   count(*) filter(where voltou_livre) retornos,
   count(*) filter(where resultado='vazia' and deslocada) deslocadas,
   count(*) filter(where resultado='vazia' and madura and not agendou and not voltou_livre) sem_solucao,
   count(distinct date_trunc('week',dia::timestamp)) filter(where resultado='vazia' and madura and not agendou and not voltou_livre) semanas
  from procuras where faixa='dia' group by servico,servico_nome having count(distinct visita)>=5
 ), turnos as (
  select faixa,count(*) escolhas from procuras where resultado='escolha' group by faixa having count(distinct visita)>=5
 )
 select jsonb_build_object('site',public.shop_public_origin(p_loja),
  'grupos',coalesce((select jsonb_agg(g order by g.visitas desc,g.nome) from grupos g),'[]'),
  'etapas',coalesce((select jsonb_agg(e) from etapas e),'[]'),
  'prazos',coalesce((select jsonb_agg(p order by p.minutos) from prazos p),'[]'),
  'demanda',coalesce((select jsonb_agg(d order by d.sem_solucao desc,d.buscas desc) from demanda d),'[]'),
  'turnos',coalesce((select jsonb_object_agg(t.faixa,t.escolhas) from turnos t),'{}'))
 into saida;
 return saida;
end $$;
revoke all on function public.intel_vitrine(uuid,integer) from public,anon;
grant execute on function public.intel_vitrine(uuid,integer) to authenticated;
notify pgrst,'reload schema';
