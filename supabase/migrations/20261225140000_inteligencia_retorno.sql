-- Autorização específica para lembrete de retorno por e-mail nesta loja.
create table inteligencia.preferencias(
 loja uuid references public.barbershops on delete cascade,
 cliente uuid references public.profiles on delete cascade,
 aceite timestamptz not null default now(), primary key(loja,cliente));
create table inteligencia.retornos(
 origem uuid primary key references public.appointments on delete cascade,
 loja uuid not null references public.barbershops on delete cascade,
 cliente uuid not null references public.profiles on delete cascade,
 profissional uuid not null, servico uuid not null,
 revisor uuid not null, horario timestamptz not null, criado timestamptz not null default now(),
 mensagem uuid unique references public.email_outbox on delete set null, revogado boolean not null default false);
create index intel_retornos_loja on inteligencia.retornos(loja,profissional,criado);
create index intel_retornos_cliente on inteligencia.retornos(cliente,loja);
alter table inteligencia.preferencias enable row level security;
alter table inteligencia.retornos enable row level security;

create function inteligencia.revogar_retorno() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='customer_privacy' then
   delete from inteligencia.preferencias where cliente=old.user_id;
 else
   update inteligencia.retornos set revogado=true where cliente=old.cliente and loja=old.loja and not revogado;
 end if;
 return null;
end $$;
create trigger intel_fim_marketing after update of marketing on public.customer_privacy
 for each row when (old.marketing and not new.marketing) execute function inteligencia.revogar_retorno();
create trigger intel_fim_privacidade after delete on public.customer_privacy
 for each row execute function inteligencia.revogar_retorno();
create trigger intel_fim_retorno after delete on inteligencia.preferencias
 for each row execute function inteligencia.revogar_retorno();

create function public.intel_preferencia(p_loja uuid,p_permitir boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); ativa boolean:=inteligencia.ativa(p_loja,'retorno');
begin
 if u is null then raise insufficient_privilege; end if;
 if p_permitir then
   perform 1 from public.customer_privacy where user_id=u and marketing for update;
   if not found or not ativa or inteligencia.email_encaixe(p_loja,u) is null then raise insufficient_privilege; end if;
   insert into inteligencia.preferencias(loja,cliente) values(p_loja,u) on conflict do nothing;
 elsif p_permitir is false then
   delete from inteligencia.preferencias where loja=p_loja and cliente=u;
 end if;
 return jsonb_build_object('ativo',ativa,'permitido',inteligencia.email_encaixe(p_loja,u) is not null,
   'ligado',exists(select from inteligencia.preferencias where loja=p_loja and cliente=u));
end $$;

-- Uma data por visita. Sugestões exigem estabilidade e ao menos três presenças registradas.
create function inteligencia.ciclos(p_loja uuid,p_pessoa uuid,p_origem uuid default null)
returns table(origem uuid,cliente uuid,profissional uuid,servico uuid,ciclo int,hora int,amostra int)
language sql stable set search_path='' as $$
 with dias as (
  select p.conta,p.profissional,p.servico,(p.inicio at time zone public.shop_tz(p_loja))::date dia,
    min((p.inicio at time zone public.shop_tz(p_loja))::time) h,(array_agg(p.id order by p.inicio,p.id))[1] id
  from inteligencia.presencas p join inteligencia.preferencias z on z.cliente=p.conta and z.loja=p.loja
  join public.staff f on f.id=p.profissional and f.barbershop_id=p_loja and f.active
  join public.services s on s.id=p.servico and s.barbershop_id=p_loja and s.active
  where p.presente and p.loja=p_loja and (p_pessoa is null or p.profissional=p_pessoa)
   and (p_origem is null or p.conta=(select customer_id from public.appointments where id=p_origem and barbershop_id=p_loja))
   and p.inicio>now()-interval '2 years'
  group by 1,2,3,4
 ), amostra as (
  select *,row_number() over w pos,dia-lead(dia) over w intervalo,extract(hour from h)::int*60+extract(minute from h)::int minuto
  from dias window w as (partition by conta,profissional,servico order by dia desc)
 ), centro as (
  select conta,profissional,servico,max(dia) ultima,(array_agg(id order by pos))[1] id,count(*)::int n,
  percentile_cont(.5) within group(order by intervalo) filter(where pos<=6) med,
  percentile_cont(.5) within group(order by minuto) hr
  from amostra where pos<=7 group by 1,2,3 having count(*)>=3
 )
 select c.id,c.conta,c.profissional,c.servico,round(c.med)::int,round(c.hr)::int,c.n
 from centro c join lateral (
   select count(*) filter(where abs(a.minuto-c.hr)<=30) perto,
   percentile_cont(.5) within group(order by abs(a.intervalo-c.med)) filter(where pos<=6) desvio
   from amostra a where (a.conta,a.profissional,a.servico)=(c.conta,c.profissional,c.servico) and a.pos<=7
 ) x on true
 where x.perto>=3 and x.perto*2>c.n and x.desvio<=.25*c.med and c.med>=3
 and (p_origem is null or c.id=p_origem)
 and (now() at time zone public.shop_tz(p_loja))::date-(c.ultima+round(c.med)::int) between -2 and 7
 and inteligencia.email_encaixe(p_loja,c.conta) is not null
 and not exists(select from public.booking_series b where b.barbershop_id=p_loja and b.customer_id=c.conta and b.active)
 and not exists(select from public.appointments b where b.barbershop_id=p_loja and b.customer_id=c.conta
     and b.status in ('pending','confirmed') and b.ends_at>now())
 and not exists(select from public.appointments b left join public.appointment_facts af on af.appointment_id=b.id
    where b.barbershop_id=p_loja and b.customer_id=c.conta and b.starts_at>(c.ultima+1)::timestamp at time zone public.shop_tz(p_loja)
     and b.status='completed' and af.recorded_by is null)
$$;
create function inteligencia.opcoes_retorno(p_loja uuid,p_pessoa uuid,p_origem uuid default null)
returns table(origem uuid,cliente uuid,profissional uuid,servico uuid,ciclo int,amostra int,horario timestamptz,texto text)
language sql stable set search_path='' as $$
 with candidatos as materialized (
  select c.* from inteligencia.ciclos(p_loja,p_pessoa,p_origem) c
  where not exists(select from inteligencia.retornos r where r.origem=c.origem or
    (r.loja=p_loja and r.cliente=c.cliente and r.criado>now()-interval '7 days'))
   and not exists(select from public.staff_client_notices n where n.barbershop_id=p_loja
     and n.customer_id=c.cliente and n.created_at>now()-interval '30 minutes')
  order by c.amostra desc,c.origem limit 24
 )
 select c.origem,c.cliente,c.profissional,c.servico,c.ciclo,c.amostra,v.horario,
   'Faz um tempo desde sua última visita. Há uma opção de '||s.name||' com '||f.display_name||
   ' em '||to_char(v.horario at time zone public.shop_tz(p_loja),'DD/MM "às" HH24:MI')||
   '. Confira se ainda está livre. Você pode desativar esses avisos em Minha conta.'||chr(10)||chr(10)||
    public.shop_public_origin(p_loja)||'/app?tab=agendar&barber='||f.booking_slug||'&service='||s.id
    ||'&day='||to_char(v.horario at time zone public.shop_tz(p_loja),'YYYY-MM-DD')
    ||'&time='||to_char(v.horario at time zone public.shop_tz(p_loja),'HH24:MI')
 from candidatos c join public.staff f on f.id=c.profissional and f.booking_slug is not null
 join public.services s on s.id=c.servico
 cross join lateral (
    select h.starts_at horario from generate_series(1,7) d cross join lateral
       public.available_slots_internal(c.profissional,c.servico,(now() at time zone public.shop_tz(p_loja))::date+d) h
    where inteligencia.coberta(p_loja,c.profissional,h.ends_at) and abs(extract(epoch from (h.starts_at at time zone public.shop_tz(p_loja))::time)/60-c.hora)<=30
    order by h.starts_at limit 1
 ) v
$$;
create function public.intel_retornos(p_loja uuid,p_origem uuid default null,p_texto text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare g boolean:=inteligencia.gestor(p_loja); f uuid:=case when not g then inteligencia.meu_profissional(p_loja) end;
 escolhido record; chave text; msg uuid; lista jsonb; balanco jsonb;
begin
 if not inteligencia.ativa(p_loja,'retorno') or (not g and f is null) then raise insufficient_privilege; end if;
 if p_origem is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_origem::text,673));
    select * into escolhido from inteligencia.opcoes_retorno(p_loja,f,p_origem);
    if not found or p_texto is null or p_texto is distinct from escolhido.texto then raise invalid_parameter_value; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_loja::text||escolhido.cliente::text,116));
    if exists(select from public.staff_client_notices n where n.barbershop_id=p_loja
       and n.customer_id=escolhido.cliente and n.created_at>now()-interval '30 minutes')
      then raise invalid_parameter_value; end if;
    chave:='retorno-aurset-'||p_origem;
    if not public.reserve_client_communication(p_loja,escolhido.cliente,'return',chave) then raise insufficient_privilege; end if;
    msg:=public.enqueue_email_message(p_loja,inteligencia.email_encaixe(p_loja,escolhido.cliente),'notice.shop_hello',
     'Um horário para sua próxima visita',escolhido.texto,chave,jsonb_build_object('communication_key',chave,'retorno_id',escolhido.origem));
    if msg is null then raise invalid_parameter_value; end if;
    insert into public.staff_client_notices(barbershop_id,customer_id,sent_by,preset,channels)
      values(p_loja,escolhido.cliente,auth.uid(),'shop_hello',array['email']);
    insert into inteligencia.retornos(origem,loja,cliente,profissional,servico,revisor,horario,mensagem)
     values(escolhido.origem,p_loja,escolhido.cliente,escolhido.profissional,escolhido.servico,auth.uid(),escolhido.horario,msg);
    return jsonb_build_object('fila',true);
 end if;
 select coalesce(jsonb_agg(to_jsonb(q)),'[]') into lista from (
  select distinct on (r.cliente) r.origem,r.ciclo,r.amostra,r.texto,p.full_name nome from inteligencia.opcoes_retorno(p_loja,f) r
    join public.profiles p on p.id=r.cliente order by r.cliente,r.amostra desc,r.origem limit 10
 ) q;
 select jsonb_build_object('preparados',count(*),'enviados',count(e.sent_at),
   'voltaram',count(*) filter(where e.sent_at is not null and exists(select from inteligencia.presencas p
     where p.loja=p_loja and p.profissional=r.profissional and p.conta=r.cliente and p.servico=r.servico and p.presente
       and p.criada>=e.sent_at and p.inicio between e.sent_at and e.sent_at+interval '30 days')))
 into balanco from inteligencia.retornos r join public.email_outbox e on e.id=r.mensagem
 where r.loja=p_loja and (f is null or f=r.profissional) and r.criado>=now()-interval '30 days';
 return balanco||jsonb_build_object('lista',lista);
end $$;

create function inteligencia.validar_retorno() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from inteligencia.retornos r join lateral inteligencia.ciclos(r.loja,r.profissional,r.origem) c
     on c.cliente=r.cliente and c.profissional=r.profissional and c.servico=r.servico
   where r.mensagem=new.id and not r.revogado and r.loja=new.barbershop_id and inteligencia.ativa(r.loja,'retorno')
    and inteligencia.email_encaixe(r.loja,r.cliente)=new.to_email and r.criado>now()-interval '1 hour'
    and exists(select from public.available_slots_internal(r.profissional,r.servico,(r.horario at time zone public.shop_tz(r.loja))::date) h
      where h.starts_at=r.horario and inteligencia.coberta(r.loja,r.profissional,h.ends_at))) then
    -- Suprimir o início do SMTP. O registro separado da falha não atualiza smtp_started.
    update public.email_outbox set status='failed',error='Retorno vencido ou sem autorização'
     where id=old.id and status='sending' and smtp_started=false;
    return null;
 end if;
 return new;
end $$;
create trigger validar_retorno before update of smtp_started on public.email_outbox
for each row when (new.smtp_started and old.smtp_started is false and new.payload ? 'retorno_id')
 execute function inteligencia.validar_retorno();
revoke all on all tables in schema inteligencia from public,anon,authenticated;
revoke all on all functions in schema inteligencia from public,anon,authenticated;
revoke all on function public.intel_preferencia(uuid,boolean),public.intel_retornos(uuid,uuid,text) from public,anon;
grant execute on function public.intel_preferencia(uuid,boolean),public.intel_retornos(uuid,uuid,text) to authenticated;
