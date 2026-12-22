-- Reserva curta da revisão. Não há agendamento, aviso ao barbeiro nem conversão antes da confirmação.
create schema reserva_aurset;
revoke all on schema reserva_aurset from public,anon,authenticated;
create table reserva_aurset.prazos(
 id uuid primary key default gen_random_uuid(), chave uuid unique not null,
 barbershop_id uuid not null references public.barbershops on delete cascade,
 staff_id uuid not null references public.staff on delete cascade,
 servico uuid not null references public.services on delete cascade,
 cliente uuid references auth.users on delete cascade,
 origem bigint, inicio timestamptz not null, fim timestamptz not null,
 preparo integer not null check(preparo>=0), ate timestamptz not null,
 ocupado_ate timestamptz not null,
 check (inicio<fim and fim<=ocupado_ate),
 unique(barbershop_id,cliente),
 exclude using gist(staff_id with =, tstzrange(inicio,ocupado_ate,'[)') with &&)
);
revoke all on reserva_aurset.prazos from public,anon,authenticated;
create index prazos_expiracao on reserva_aurset.prazos(ate);
create index prazos_origem on reserva_aurset.prazos(barbershop_id,origem) where cliente is null;
create trigger prazo_sinal after insert or delete on reserva_aurset.prazos
for each row execute function public.emit_availability_signal();

-- A consulta ignora prazos vencidos inclusive quando não há tarefas agendadas.
-- A mesma origem de ocupações atende o site, o app e o painel. Atualizar somente
-- o corpo conserva OID, dependências e permissões dos três caminhos existentes.

CREATE OR REPLACE FUNCTION public.staff_busy_prep_internal(p_staff_id uuid, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone, prep_minutes integer, is_appointment boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select a.starts_at, a.ends_at, public.service_prep_minutes(a.barbershop_id, a.service_id), true
  from public.appointments a
  where a.staff_id = p_staff_id and a.status in ('pending', 'confirmed', 'completed')
    and a.starts_at < p_to and a.ends_at + interval '30 minutes' > p_from
  union all
  select b.starts_at, b.ends_at, 0, false
  from public.availability_blocks b
  join public.staff s on s.id = p_staff_id
  where b.barbershop_id = s.barbershop_id and (b.staff_id is null or b.staff_id = p_staff_id)
    and b.starts_at < p_to and b.ends_at > p_from
  union all
  select w.starts_at, w.ends_at, 0, false
  from public.slot_waits w
  where w.staff_id = p_staff_id and w.state in ('holding', 'exclusive')
    and (w.hold_until > clock_timestamp() or (w.customer_id is not null and w.claim_until > clock_timestamp()))
    and w.starts_at < p_to and w.ends_at > p_from
  union all
  select r.inicio,r.fim,r.preparo,true
  from reserva_aurset.prazos r
  where r.staff_id=p_staff_id and r.ate>clock_timestamp() and r.inicio<p_to and r.ocupado_ate>p_from
   and (r.cliente is null or r.cliente is distinct from auth.uid())
$function$;

CREATE OR REPLACE FUNCTION public.staff_busy_internal(p_staff_id uuid, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select a.starts_at, a.ends_at
  from public.appointments a
  where a.staff_id = p_staff_id and a.status in ('pending', 'confirmed', 'completed')
    and a.starts_at < p_to and a.ends_at > p_from
  union all
  select b.starts_at, b.ends_at
  from public.availability_blocks b
  join public.staff s on s.id = p_staff_id
  where b.barbershop_id = s.barbershop_id and (b.staff_id is null or b.staff_id = p_staff_id)
    and b.starts_at < p_to and b.ends_at > p_from
  union all
  select w.starts_at, w.ends_at
  from public.slot_waits w
  where w.staff_id = p_staff_id and w.state in ('holding', 'exclusive')
    and (w.hold_until > clock_timestamp() or (w.customer_id is not null and w.claim_until > clock_timestamp()))
    and w.starts_at < p_to and w.ends_at > p_from
  union all
  select r.inicio,r.fim
  from reserva_aurset.prazos r
  where r.staff_id=p_staff_id and r.ate>clock_timestamp() and r.inicio<p_to and r.ocupado_ate>p_from
   and (r.cliente is null or r.cliente is distinct from auth.uid())
$function$;

CREATE OR REPLACE FUNCTION public.get_staff_busy_intervals(p_staff_id uuid, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone)
 RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
 perform process_slot_waits();
 return query select * from get_staff_busy_intervals_without_waits(p_staff_id,p_starts_at,p_ends_at);
 return query select w.starts_at,w.ends_at from slot_waits w where w.staff_id=p_staff_id and w.state in ('holding','exclusive')
  and (w.hold_until>clock_timestamp() or (w.customer_id is not null and w.claim_until>clock_timestamp()))
  and w.starts_at<p_ends_at and w.ends_at>p_starts_at;
 return query select r.inicio,r.fim from reserva_aurset.prazos r
 where r.staff_id=p_staff_id and r.ate>clock_timestamp() and r.inicio<p_ends_at and r.fim>p_starts_at
 and (r.cliente is null or r.cliente is distinct from auth.uid());
end $function$;
-- p_chave é um segredo aleatório da aba, enviado apenas no corpo da RPC.
-- O id devolvido é uma referência pública e nunca permite assumir a reserva.
create function public.reserva_temporaria(
 p_loja uuid, p_chave uuid, p_acao text, p_servico uuid default null, p_inicio timestamptz default null,
 p_profissional uuid default null, p_slug text default null, p_host text default null,
 p_preferido uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); f uuid:=p_profissional; prazo reserva_aurset.prazos;
 tz text; dia date; limite timestamptz; fim timestamptz; preparo integer;
 cab jsonb:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}');
 rede bigint; origem jsonb; agora timestamptz;
begin
 if p_acao is null or p_acao not in ('iniciar','retomar','liberar') or p_loja is null or p_chave is null then
    raise invalid_parameter_value;
 end if;
 -- Serializa o duplo toque da mesma aba e a transição de visitante para conta.
 perform pg_advisory_xact_lock(hashtextextended(p_chave::text,71));
 if u is not null then perform pg_advisory_xact_lock(hashtextextended(u::text||p_loja::text,72)); end if;
 select * into prazo from reserva_aurset.prazos where chave=p_chave and barbershop_id=p_loja;
 if found then
   if prazo.cliente is not null and prazo.cliente is distinct from u then raise insufficient_privilege; end if;
   if p_acao='liberar' or prazo.ate<=clock_timestamp() then
     delete from reserva_aurset.prazos where id=prazo.id;
     return null;
   end if;
   if p_acao='retomar' then
     if not public.shop_can_see_booking(p_loja) or u is null then raise insufficient_privilege; end if;
     if prazo.cliente is null then
       delete from reserva_aurset.prazos where barbershop_id=p_loja and cliente=u;
       update reserva_aurset.prazos set cliente=u,origem=null where id=prazo.id and cliente is null
         and ate>clock_timestamp() returning * into prazo;
       if not found then return null; end if;
     end if;
   elsif prazo.inicio is distinct from p_inicio or prazo.servico is distinct from p_servico
      or (f is not null and f<>prazo.staff_id)
      or (p_slug is not null and not exists(select from public.staff s where s.id=prazo.staff_id and s.booking_slug=p_slug))
   then raise invalid_parameter_value;
   end if;
 elsif p_acao<>'iniciar' then return null;
 else
   if p_servico is null or p_inicio is null or not isfinite(p_inicio) or p_inicio<=clock_timestamp() then
     raise invalid_parameter_value;
   end if;
   tz:=public.shop_tz(p_loja);
   dia:=(p_inicio at time zone tz)::date;
   if p_slug is not null then
     origem:=public.resolve_shop_by_host(p_host);
     if (origem->>'shop_id')::uuid is distinct from p_loja or origem->>'canonical_host' is distinct from lower(p_host)
       or p_host is null then raise insufficient_privilege; end if;
     select s.id into f from public.staff s where s.active and s.barbershop_id=p_loja and s.booking_slug=p_slug;
     if f is null or not coalesce(public.consultar_agenda_publica(p_host,p_servico,p_slug,dia)
          ? to_char(p_inicio at time zone tz,'HH24:MI'),false) then
        raise exception 'HORARIO_INDISPONIVEL' using errcode='23P01';
     end if;
   elsif u is null or not public.shop_can_see_booking(p_loja) then raise insufficient_privilege;
   elsif f is null then
     f:=public.pick_available_staff(p_loja,p_servico,p_inicio,null,p_preferido);
   end if;
   if u is null then
     -- A borda deve substituir X-Real-IP. Sem endereço, compartilha uma cota conservadora.
     rede:=hashtextextended(p_loja::text||coalesce(nullif(cab->>'x-real-ip',''),
           nullif(trim((string_to_array(cab->>'x-forwarded-for',','))[array_length(string_to_array(cab->>'x-forwarded-for',','),1)]),''),
           inet_client_addr()::text,'local'),73);
     perform pg_advisory_xact_lock(rede);
     if (select count(*) from reserva_aurset.prazos r where r.barbershop_id=p_loja and r.origem=rede
          and r.cliente is null and r.ate>clock_timestamp())>=3 then
       raise exception 'LIMITE_RESERVAS' using errcode='P0001';
     end if;
   end if;
   -- A mesma trava é adquirida pelo gatilho de gravação, inclusive nos fluxos antigos.
   perform 1 from public.staff where id=f and barbershop_id=p_loja and active for update;
   if not found then raise exception 'HORARIO_INDISPONIVEL' using errcode='23P01'; end if;
   delete from reserva_aurset.prazos where staff_id=f and ate<=clock_timestamp();
   delete from reserva_aurset.prazos where id in
       (select id from reserva_aurset.prazos where ate<=clock_timestamp() order by ate limit 20 for update skip locked);
   if u is not null then
     select * into prazo from reserva_aurset.prazos r where r.barbershop_id=p_loja and r.cliente=u;
     if found and prazo.staff_id=f and prazo.servico=p_servico and prazo.inicio=p_inicio and prazo.ate>clock_timestamp() then
        -- Outra aba da mesma conta pode continuar, sem ganhar tempo extra.
        update reserva_aurset.prazos set chave=p_chave where id=prazo.id;
     else
        delete from reserva_aurset.prazos where barbershop_id=p_loja and cliente=u;
        prazo:=null;
     end if;
   end if;
   if prazo.id is null then
     select s.ends_at into fim from public.available_slots_internal(f,p_servico,dia) s where s.starts_at=p_inicio;
     if fim is null then raise exception 'HORARIO_INDISPONIVEL' using errcode='23P01'; end if;
     preparo:=public.service_prep_minutes(p_loja,p_servico);
     limite:=least(p_inicio-make_interval(mins=>public.shop_min_lead_minutes(p_loja)),
                clock_timestamp()+case when u is null then interval '8 min' else interval '5 min' end);
     if limite<=clock_timestamp() then raise exception 'HORARIO_INDISPONIVEL' using errcode='23P01'; end if;
     insert into reserva_aurset.prazos(chave,barbershop_id,staff_id,servico,cliente,origem,inicio,fim,preparo,ate,ocupado_ate)
       values(p_chave,p_loja,f,p_servico,u,rede,p_inicio,fim,preparo,limite,fim+make_interval(mins=>preparo)) returning * into prazo;
   end if;
 end if;
 agora:=clock_timestamp();
 return jsonb_build_object('id',prazo.id,'inicio',prazo.inicio,'servico',prazo.servico,'ate',prazo.ate,
    'agora',agora,'profissional',case when u is not null then prazo.staff_id end);
end $$;
revoke all on function public.reserva_temporaria(uuid,uuid,text,uuid,timestamptz,uuid,text,text,uuid) from public;
grant execute on function public.reserva_temporaria(uuid,uuid,text,uuid,timestamptz,uuid,text,text,uuid) to anon,authenticated;

-- A baixa ocorre na transação do atendimento. Qualquer falha posterior desfaz a baixa.
create function reserva_aurset.validar() returns trigger language plpgsql security definer set search_path='' as $$
declare
 cab text:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info';
 ref text:=substring(cab from '/prazo/([0-9a-f-]{36})$'); u uuid:=auth.uid();
 prazo reserva_aurset.prazos; agora timestamptz; limite_final timestamptz;
begin
 if new.status not in ('pending','confirmed','completed') then return new; end if;
 if tg_op='UPDATE' and old.status in ('pending','confirmed','completed') and
    (old.starts_at,old.ends_at,old.staff_id,old.service_id,old.customer_id) is not distinct from
    (new.starts_at,new.ends_at,new.staff_id,new.service_id,new.customer_id) then return new; end if;
 perform 1 from public.staff where id=new.staff_id for update;
 agora:=clock_timestamp();
 if ref is not null and current_setting('aurset.prazo_consumido',true) is distinct from ref then
    delete from reserva_aurset.prazos r where r.id=ref::uuid and r.ate>agora and r.barbershop_id=new.barbershop_id
      and r.cliente=u and new.customer_id=u and r.staff_id=new.staff_id and r.servico=new.service_id
      and r.inicio=new.starts_at and r.fim=new.ends_at returning * into prazo;
    if not found then raise exception 'PRAZO_ENCERRADO' using errcode='23P01'; end if;
    -- Uma série pode inserir outras ocorrências nesta mesma transação.
    perform set_config('aurset.prazo_consumido',ref,true);
 end if;
 limite_final:=new.ends_at+make_interval(mins=>public.service_prep_minutes(new.barbershop_id,new.service_id));
 if exists(select from reserva_aurset.prazos r where r.staff_id=new.staff_id and r.ate>agora
      and r.inicio<limite_final and r.ocupado_ate>new.starts_at)
 then raise exception 'HORARIO_INDISPONIVEL' using errcode='23P01'; end if;
 return new;
end $$;
revoke all on function reserva_aurset.validar() from public,anon,authenticated;
create trigger zz_reserva_temporaria before insert or update of starts_at,ends_at,staff_id,service_id,customer_id,status
 on public.appointments for each row execute function reserva_aurset.validar();
