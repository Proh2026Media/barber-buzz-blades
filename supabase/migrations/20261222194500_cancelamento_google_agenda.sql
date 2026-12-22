-- A chave em texto só vai para o evento privado no Google. No banco fica o resumo SHA-256.
-- A origem da autorização é a cópia do profissional, nunca uma sessão presumida.
create table public.google_cancel_keys (
  digest text primary key check (digest ~ '^[0-9a-f]{64}$'),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  staff_job uuid unique references public.google_staff_jobs(id) on delete cascade,
  personal_push uuid unique references public.google_calendar_pushes(id) on delete cascade,
  connection_id uuid not null references public.google_connections(id) on delete cascade,
  calendar_id text not null,
  staff_user uuid,
  expires_at timestamptz not null,
  check (num_nonnulls(staff_job,personal_push)=1)
);
create index google_cancel_booking on public.google_cancel_keys(appointment_id);
create index google_cancel_expiry on public.google_cancel_keys(expires_at);
alter table public.google_cancel_keys enable row level security;
revoke all on public.google_cancel_keys from public,anon,authenticated,service_role;

-- O portador de um link não é necessariamente a pessoa que conectou a conta.
alter table public.appointment_cancellations
  add column google_link boolean not null default false,
  alter column recorded_by drop not null,
  add constraint cancellation_author check (
    (not google_link and recorded_by is not null) or
    (google_link and recorded_by is null and source='shop')
  ) not valid;

-- A remarcação invalida o endereço antigo mesmo que o atendimento volte ao horário original.
create function public.google_discard_cancel_key() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from public.google_cancel_keys where appointment_id=old.id;
  return null;
end $$;
revoke all on function public.google_discard_cancel_key() from public,anon,authenticated;
create trigger google_discard_cancel_key after update on public.appointments for each row
when ((old.barbershop_id,old.staff_id,old.service_id,old.starts_at,old.ends_at,old.customer_id,old.shop_client_id)
  is distinct from (new.barbershop_id,new.staff_id,new.service_id,new.starts_at,new.ends_at,new.customer_id,new.shop_client_id)
  or new.status not in ('pending','confirmed','reschedule_requested'))
execute function public.google_discard_cancel_key();

-- Revalidada na emissão, na abertura e depois de bloquear a reserva para confirmação.
create function public.google_professional_copy(p_job uuid,p_push uuid)
returns table(booking uuid,connection uuid,calendar text,professional_user uuid,own_calendar boolean)
language sql stable security definer set search_path='' as $$
  select a.id,c.id,l.calendar_id,s.user_id,true
  from public.google_staff_jobs j
  join public.google_staff_links l on l.id=j.link_id and l.retired_at is null and l.copy_bookings
  join public.google_connections c on c.id=l.connection_id
  join public.appointments a on a.id=j.appointment_id and a.barbershop_id=l.shop_id and a.staff_id=l.staff_id
  join public.staff s on s.id=l.staff_id and s.barbershop_id=l.shop_id and s.active
  where j.id=p_job and p_push is null and not j.remove_event
    and public.google_staff_allowed(c.user_id,l.shop_id,l.staff_id)
  union all
  select a.id,c.id,c.selected_calendar_id,s.user_id,s.id is not null and exists (
    select 1 from public.shop_members m where m.barbershop_id=a.barbershop_id and m.active
      and m.user_id=p.user_id and m.staff_id=a.staff_id)
  from public.google_calendar_pushes p
  join public.appointments a on a.id=p.appointment_id
  join public.barbershops b on b.id=a.barbershop_id and b.status='active'
  join public.google_connections c on c.user_id=p.user_id
  left join public.staff s on s.id=a.staff_id and s.barbershop_id=a.barbershop_id and s.active
  where p.id=p_push and p_job is null and p.op='upsert'
    and exists(select 1 from public.google_push_recipients(a.id) r where r.user_id=p.user_id)
$$;
revoke all on function public.google_professional_copy(uuid,uuid) from public,anon,authenticated;

-- Somente o despachante pode montar o evento e registrar a chave. Nenhum campo do
-- cliente define o destinatário. O primeiro envio e cada atualização usam chaves distintas.
create function public.google_event_for_delivery(p_job uuid,p_ticket uuid,p_version bigint,
  p_push uuid,p_calendar text,p_digest text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  a public.appointments;
  dest record;
  details jsonb;
  can_cancel boolean;
begin
  select x.* into a from public.appointments x join public.google_professional_copy(p_job,p_push) d
    on d.booking=x.id for update of x;
  if not found then return null; end if;
  select * into dest from public.google_professional_copy(p_job,p_push);
  if not found or dest.booking<>a.id or dest.calendar is distinct from p_calendar then return null; end if;
  if p_job is not null then
    if public.google_staff_prepare(p_job,p_ticket,p_version) is null then return null; end if;
  elsif not exists(select from public.google_calendar_pushes p where p.id=p_push
    and p.status='sending' and p.op='upsert') then return null;
  end if;

  can_cancel:=dest.own_calendar and a.staff_id is not null and
    a.status in ('pending','confirmed','reschedule_requested') and a.starts_at>clock_timestamp();
  select jsonb_build_object(
    'shop',b.name,'timezone',coalesce(b.timezone,'America/Sao_Paulo'),
    'start',a.starts_at,'end',a.ends_at,'pending',a.status in ('pending','reschedule_requested'),
    'professional',s.display_name,'service',sv.name,'can_cancel',can_cancel,
    'customer',coalesce(nullif(trim(p.full_name),''),nullif(trim(cl.full_name),''),'Cliente'),
    'nickname',nullif(trim(cl.nickname),''))
  into details from public.barbershops b
    left join public.staff s on s.id=a.staff_id and s.barbershop_id=b.id
    left join public.services sv on sv.id=a.service_id and sv.barbershop_id=b.id
    left join public.profiles p on p.id=a.customer_id
    left join public.shop_clients cl on cl.barbershop_id=b.id and
      (cl.id=a.shop_client_id or (a.shop_client_id is null and cl.profile_id=a.customer_id))
  where b.id=a.barbershop_id;
  if details is null then return null; end if;
  delete from public.google_cancel_keys where staff_job=p_job or personal_push=p_push;
  if can_cancel then
    delete from public.google_cancel_keys where digest in
      (select digest from public.google_cancel_keys where expires_at<=now() order by expires_at limit 20 for update skip locked);
    insert into public.google_cancel_keys(digest,appointment_id,staff_job,personal_push,connection_id,calendar_id,staff_user,expires_at)
      values(p_digest,a.id,p_job,p_push,dest.connection,dest.calendar,dest.professional_user,a.starts_at);
  end if;
  return details;
end $$;
revoke all on function public.google_event_for_delivery(uuid,uuid,bigint,uuid,text,text) from public,anon,authenticated;
grant execute on function public.google_event_for_delivery(uuid,uuid,bigint,uuid,text,text) to service_role;

-- A leitura não muda o estado da agenda. Não expor nome do cliente, contatos,
-- identificadores da reserva ou a razão de um link indisponível.
create function public.google_cancel_via_link(p_key text,p_confirm boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  k public.google_cancel_keys;
  a public.appointments;
  info jsonb;
  missing constant jsonb:='{"status":"unavailable"}';
begin
  if p_key is null or length(p_key)<>64 or p_key !~ '^[0-9a-f]{64}$' then return missing; end if;
  select * into k from public.google_cancel_keys
    where digest=encode(sha256(convert_to(p_key,'UTF8')),'hex') and expires_at>clock_timestamp();
  if not found then return missing; end if;
  if p_confirm is true then
    if coalesce(nullif(current_setting('request.method',true),''),'POST')<>'POST' then return missing; end if;
    select * into a from public.appointments where id=k.appointment_id for update;
    if not exists(select 1 from public.google_cancel_keys where digest=k.digest and expires_at>clock_timestamp()) then return missing; end if;
  else
    select * into a from public.appointments where id=k.appointment_id;
  end if;
  if a.id is null or a.status not in ('pending','confirmed','reschedule_requested')
     or a.starts_at<>k.expires_at or a.starts_at<=clock_timestamp()
     or not exists(select from public.google_professional_copy(k.staff_job,k.personal_push) d
       where d.booking=a.id and d.own_calendar and d.connection=k.connection_id and d.calendar=k.calendar_id
       and d.professional_user is not distinct from k.staff_user) then return missing; end if;
  if p_confirm is true then
    update public.appointments set status='cancelled' where id=a.id and starts_at>clock_timestamp();
    if not found then return missing; end if;
    insert into public.appointment_cancellations(appointment_id,source,recorded_by,google_link)
      values(a.id,'shop',null,true);
    return '{"status":"cancelled"}'::jsonb;
  end if;
  select jsonb_build_object('status','ready','shop',b.name,'professional',s.display_name,'service',sv.name,
    'start',a.starts_at,'timezone',coalesce(b.timezone,'America/Sao_Paulo'))
    into info from public.barbershops b
    join public.staff s on s.id=a.staff_id and s.barbershop_id=b.id and s.active
    join public.services sv on sv.id=a.service_id and sv.barbershop_id=b.id
    where b.id=a.barbershop_id;
  return coalesce(info,missing);
end $$;
revoke all on function public.google_cancel_via_link(text,boolean) from public,anon,authenticated;
grant execute on function public.google_cancel_via_link(text,boolean) to anon,authenticated;
notify pgrst,'reload schema';
