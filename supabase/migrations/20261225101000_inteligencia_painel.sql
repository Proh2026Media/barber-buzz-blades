-- Escolha por estabelecimento e fotografia do intervalo original. Nada é retroativo.
create table inteligencia.alteracoes(
 id bigint generated always as identity primary key,
 barbershop_id uuid not null references public.barbershops on delete cascade,
 autor uuid, opcoes jsonb not null, criada timestamptz not null default now());
alter table inteligencia.alteracoes enable row level security;
create trigger inteligencia_avisar after insert on inteligencia.alteracoes
 for each row execute function public.notify_shop_administration('inteligencia');

create function public.intel_config(p_loja uuid,p_escolha jsonb default null,p_versao integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare g boolean:=inteligencia.gestor(p_loja); meu uuid:=inteligencia.meu_profissional(p_loja);
 editar boolean:=g and coalesce(public.shop_permission_granted(p_loja,'manage_operations'),false);
 atual inteligencia.config%rowtype;
begin
 if (not g and meu is null) or not exists(select from public.barbershops where id=p_loja and status='active')
 then raise insufficient_privilege; end if;
 if p_escolha is not null then
   if not editar or p_versao is null then raise insufficient_privilege; end if;
   if jsonb_typeof(p_escolha)<>'object' or (select count(*) from jsonb_each(p_escolha))<>5
     or exists(select from jsonb_each(p_escolha) where key not in ('diagnostico','retorno','produtos','vitrine','encaixes')
      or jsonb_typeof(value)<>'boolean') then raise invalid_parameter_value; end if;
   perform pg_advisory_xact_lock(hashtextextended(p_loja::text,827));
   select * into atual from inteligencia.config where loja=p_loja for update;
   if coalesce(atual.versao,0)<>p_versao then raise serialization_failure; end if;
   insert into inteligencia.config(loja,diagnostico,encaixes,retorno,vitrine,produtos)
    values(p_loja,(p_escolha->>'diagnostico')::boolean,(p_escolha->>'encaixes')::boolean,
      (p_escolha->>'retorno')::boolean,(p_escolha->>'vitrine')::boolean,(p_escolha->>'produtos')::boolean)
    on conflict(loja) do update set diagnostico=excluded.diagnostico,encaixes=excluded.encaixes,
     retorno=excluded.retorno,vitrine=excluded.vitrine,produtos=excluded.produtos,versao=inteligencia.config.versao+1;
   insert into inteligencia.alteracoes(barbershop_id,autor,opcoes) values(p_loja,auth.uid(),p_escolha);
 end if;
 select * into atual from inteligencia.config where loja=p_loja;
 return jsonb_build_object('resultados',case when atual.produtos then inteligencia.acesso_resultados(p_loja) is not null else false end,'gestor',g,'editar',editar,'versao',coalesce(atual.versao,0),
   'opcoes',jsonb_build_object('diagnostico',coalesce(atual.diagnostico,false),'encaixes',coalesce(atual.encaixes,false),
    'retorno',coalesce(atual.retorno,false),'produtos',coalesce(atual.produtos,false),'vitrine',g and coalesce(atual.vitrine,false)));
end $$;

create table inteligencia.liberacoes (
 id bigint generated always as identity primary key,
 loja uuid not null references public.barbershops on delete cascade, profissional uuid not null,
 origem uuid not null, faixa tstzrange not null, movida boolean not null, instante timestamptz not null default now());
alter table inteligencia.liberacoes enable row level security;
create index intel_liberadas on inteligencia.liberacoes(loja,profissional,instante);
create function inteligencia.liberar() returns trigger language plpgsql security definer set search_path='' as $$
declare resto tstzmultirange;
begin
 if old.status not in ('confirmed','pending') or old.starts_at<=now() or
   (new.status<>'cancelled' and (new.staff_id,new.starts_at,new.ends_at) is not distinct from (old.staff_id,old.starts_at,old.ends_at))
   or not inteligencia.ativa(old.barbershop_id,'diagnostico') then return new; end if;
 resto:=tstzmultirange(tstzrange(old.starts_at,old.ends_at,'[)'));
 if new.status<>'cancelled' and new.staff_id=old.staff_id then
   resto:=resto-tstzmultirange(tstzrange(new.starts_at,new.ends_at,'[)'));
 end if;
 insert into inteligencia.liberacoes(loja,profissional,origem,faixa,movida)
 select old.barbershop_id,old.staff_id,old.id,fi,new.status<>'cancelled' from unnest(resto) fi;
 return new;
exception when others then
 raise warning 'intel_intervalo_indisponivel'; return new;
end $$;
create trigger intel_registra_vaga after update of starts_at,ends_at,status,staff_id on public.appointments
 for each row execute function inteligencia.liberar();

-- União por cadeira, inclusive em cancelamentos sucessivos da mesma faixa.
create function inteligencia.reocupacao(p_loja uuid,p_id uuid,p_de timestamptz,p_ate timestamptz)
returns jsonb language sql stable set search_path='' as $$
 with aberturas as materialized (
  select profissional,origem,faixa * tstzrange(p_de,p_ate,'[)') faixa
  from inteligencia.liberacoes where loja=p_loja and (p_id is null or profissional=p_id)
    and faixa && tstzrange(p_de,p_ate,'[)') and upper(faixa)<=now()
 ), faltas as (
  select profissional,range_agg(faixa) livre from aberturas group by profissional
 ), uso as (
  select l.profissional,range_agg(l.faixa * tstzrange(p.inicio,p.fim,'[)')) ocupada
   from aberturas l join inteligencia.presencas p on p.loja=p_loja and p.profissional=l.profissional
   and p.presente and p.fim>lower(l.faixa) and p.inicio<upper(l.faixa) and p.id<>l.origem
   group by l.profissional
 ), resumo as (
  select (select sum(extract(epoch from upper(x)-lower(x))) from unnest(f.livre) x) liberado,
    (select sum(extract(epoch from upper(x)-lower(x))) from unnest(f.livre*u.ocupada) x) usado
  from faltas f left join uso u using(profissional)
 )
 select jsonb_build_object('liberados',coalesce(round(sum(liberado)/60),0),'reocupados',coalesce(round(sum(usado)/60),0)) from resumo
$$;
create function public.intel_resumo(p_loja uuid,p_dias integer default 30)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare g boolean:=inteligencia.gestor(p_loja); meu uuid:=case when not g then inteligencia.meu_profissional(p_loja) end;
 tz text:=public.shop_tz(p_loja); hoje date:=(now() at time zone tz)::date; de timestamptz; r jsonb;
begin
 if not inteligencia.ativa(p_loja,'diagnostico') or (not g and meu is null) then raise insufficient_privilege; end if;
 if p_dias is null or p_dias not in (7,30,90) then raise invalid_parameter_value; end if;
 de:=(hoje-p_dias+1)::timestamp at time zone tz;
 with agenda as materialized (
 select a.*,coalesce(a.conta,c.profile_id,a.ficha) pessoa from inteligencia.presencas a
 left join public.shop_clients c on c.id=a.ficha and c.barbershop_id=a.loja
 where a.loja=p_loja and (meu is null or a.profissional=meu)
 and a.inicio>=de and a.fim<=now()
 ), ciclos as (
   select pessoa,min(dia) primeira,(array_agg(dia order by dia))[2] volta from (
     select distinct coalesce(p.conta,c.profile_id,p.ficha) pessoa, (p.inicio at time zone tz)::date dia
     from inteligencia.presencas p left join public.shop_clients c on c.id=p.ficha and c.barbershop_id=p.loja
     where p.loja=p_loja and (meu is null or p.profissional=meu) and p.presente
   ) dias where pessoa is not null group by pessoa
 )
 select jsonb_build_object(
  'total',count(*),'atendidos',count(*) filter(where presente),
  'faltas',count(*) filter(where falta),'cancelados',count(*) filter(where status='cancelled' and not falta),
  'incertos',count(*) filter(where not presente and not falta and status<>'cancelled'),
  'porCliente',count(*) filter(where status='cancelled' and not falta and c.source='customer'),
  'porLoja',count(*) filter(where status='cancelled' and not falta and c.source='shop'),
  'rodizio',case when g and not public.agenda_escolha_pessoal(p_loja) then (
     select jsonb_agg(to_jsonb(x) order by x.nome) from (
       select f.id, f.display_name nome, count(*) aceites, count(*) filter(where v.presente) presencas
       from public.aceites_rodizio_agenda ar join agenda v on v.id=ar.reserva and v.profissional=ar.profissional
       join public.staff f on f.id=ar.profissional and f.barbershop_id=p_loja
       where ar.loja=p_loja group by f.id,f.display_name
     ) x) end,
  'tardios',count(*) filter(where not falta and status='cancelled' and recorded_at between inicio-interval '2 hours' and inicio),
  'esperaAmostra',count(*) filter(where presente and iniciado>=chegada),
  'espera',round((percentile_cont(.5) within group(order by extract(epoch from iniciado-chegada)/60)
     filter(where presente and iniciado>=chegada))::numeric,1),
  'p90',round((percentile_cont(.9) within group(order by extract(epoch from iniciado-chegada)/60)
     filter(where presente and iniciado>=chegada))::numeric,1),
  'precos',case when g or public.shop_permission_granted(p_loja,'view_money') then sum(cotado) filter(where presente) end,
  'semPreco',count(*) filter(where presente and cotado is null),
  'clientes',count(distinct pessoa) filter(where presente),'primeiras',(select count(*) from ciclos where primeira>=hoje-p_dias+1),
  'retencao',(select jsonb_agg(jsonb_build_object('dias',d,'base',base,'voltas',voltas) order by d)
    from (select d,count(c.pessoa) base,count(c.pessoa) filter(where c.volta<=c.primeira+d) voltas
       from unnest(array[30,60,90]) d left join ciclos c on c.primeira between hoje-d-p_dias and hoje-d-1 group by d) coortes),
  'duracao',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
    select s.name servico,count(*) amostra,
      round((percentile_cont(.5) within group(order by extract(epoch from z.encerrado-z.iniciado)/60))::numeric) minutos,
      round((percentile_cont(.9) within group(order by extract(epoch from z.encerrado-z.iniciado)/60))::numeric) p90
    from agenda z join public.services s on s.id=z.servico and s.barbershop_id=p_loja
    where z.presente and z.encerrado>z.iniciado group by s.id,s.name having count(*)>=5 order by count(*) desc limit 10) q),
  'agendaram',count(*) filter(where presente and pessoa is not null and exists(select from public.appointments b
    where b.barbershop_id=p_loja and b.staff_id=a.profissional and b.customer_id=a.conta and b.starts_at>a.fim
    and b.created_at between a.inicio and (((a.inicio at time zone tz)::date+1)::timestamp at time zone tz)
    and b.series_id is null and b.status<>'cancelled')),
  'comConta',count(*) filter(where presente and conta is not null),
  'fila',(select count(*) from public.slot_waits w where w.barbershop_id=p_loja and (meu is null or w.staff_id=meu)
    and w.starts_at>=de and w.ends_at<=now() and w.claimed_appointment_id is not null),
  'filaPresentes',(select count(*) from agenda z join public.slot_waits w on z.id=w.claimed_appointment_id and z.profissional=w.staff_id
    where w.barbershop_id=p_loja and z.presente and z.inicio=w.starts_at and w.starts_at>=de and w.ends_at<=now()),
  'google',(select count(*) from public.google_staff_links l join public.staff s on s.id=l.staff_id and s.active and s.barbershop_id=l.shop_id
   where l.shop_id=p_loja and l.retired_at is null and (meu is null or l.staff_id=meu)
    and (l.synced_at is null or l.synced_at<now()-interval '15 minutes'))
 ) into r from agenda a left join public.appointment_cancellations c on c.appointment_id=a.id;
 return r || inteligencia.reocupacao(p_loja,meu,de,now());
end $$;
revoke all on all tables in schema inteligencia from public,anon,authenticated;
revoke all on all functions in schema inteligencia from public,anon,authenticated;
revoke execute on function public.intel_resumo(uuid,integer),public.intel_config(uuid,jsonb,integer) from public,anon;
grant execute on function public.intel_resumo(uuid,integer),public.intel_config(uuid,jsonb,integer) to authenticated;
