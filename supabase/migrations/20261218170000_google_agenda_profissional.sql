-- Agendas delegadas da Aurset. As credenciais permanecem em google_connections.
-- A conta que autorizou o Google é a única que lê os compromissos importados.
create table public.google_staff_links (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.google_connections(id) on delete cascade,
  shop_id uuid not null references public.barbershops(id) on delete cascade,
  staff_id uuid not null references public.staff(id) on delete cascade,
  calendar_id text not null unique check (btrim(calendar_id) <> '' and calendar_id <> 'primary'),
  calendar_name text not null,
  copy_bookings boolean not null default false,
  synced_at timestamptz,
  retired_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index google_staff_one_current on public.google_staff_links (shop_id, staff_id)
  where retired_at is null;
create index google_staff_by_connection on public.google_staff_links(connection_id);

create table public.google_staff_events (
  link_id uuid not null references public.google_staff_links(id) on delete cascade,
  event_id text not null,
  title text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  primary key (link_id, event_id)
);

-- Um destino imutável por tarefa. A troca de profissional retira a cópia antiga
-- e cria outra, sem reaproveitar o calendário nem o id do evento anterior.
create table public.google_staff_jobs (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.google_staff_links(id) on delete cascade,
  appointment_id uuid not null,
  remove_event boolean not null default false,
  status text not null default 'pending' check (status in ('pending','sending','done','failed')),
  attempts int not null default 0,
  revision bigint not null default 1,
  lease uuid,
  updated_at timestamptz not null default clock_timestamp(),
  unique(link_id, appointment_id)
);
create index google_staff_jobs_by_appointment on public.google_staff_jobs(appointment_id);
create index google_staff_jobs_pending on public.google_staff_jobs(updated_at) where status in ('pending','sending');

alter table public.google_staff_links enable row level security;
alter table public.google_staff_events enable row level security;
alter table public.google_staff_jobs enable row level security;
revoke all on public.google_staff_links,public.google_staff_events,public.google_staff_jobs from public,anon,authenticated;
grant select,insert,update,delete on public.google_staff_links,public.google_staff_events,public.google_staff_jobs to service_role;

-- Nenhuma chamada do navegador pode enviar o id de outro administrador.
-- Apenas a função de servidor, depois de validar a sessão, usa estas operações.
create function public.google_staff_allowed(p_actor uuid, p_shop uuid, p_staff uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.user_id=p_actor and m.role='platform_admin')
    and exists (select 1 from public.barbershops b where b.id=p_shop and b.status='active')
    and (p_staff is null or exists (
      select 1 from public.staff s where s.id=p_staff and s.barbershop_id=p_shop and s.active
    ));
$$;

-- Recusa uma cópia geral da loja ou pessoal para uma agenda já reservada.
-- Ao reconectar outra conta Google não se transferem os vínculos da anterior.
create function public.google_staff_protect_connection()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' and old.google_email is distinct from new.google_email and
    exists(select 1 from public.google_staff_links l where l.connection_id=old.id) then
    raise exception 'GOOGLE_ACCOUNT_IN_USE';
  end if;
  if new.push_scope <> 'off' and new.selected_calendar_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(new.selected_calendar_id,1729));
    if exists(select 1 from public.google_staff_links l where l.connection_id=new.id or l.calendar_id=new.selected_calendar_id) then
      raise exception 'GOOGLE_CALENDAR_IN_USE';
    end if;
  end if;
  return new;
end;
$$;
create trigger google_staff_protect_connection before insert or update of google_email,selected_calendar_id,push_scope
  on public.google_connections for each row execute function public.google_staff_protect_connection();

-- Preserva a reserva mesmo quando o serviço do Google está fora do ar.
create function public.google_staff_queue(p_appointment uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  select l.id into target from public.appointments a
    join public.google_staff_links l on l.shop_id=a.barbershop_id and l.staff_id=a.staff_id
    join public.google_connections c on c.id=l.connection_id
    where a.id=p_appointment and l.retired_at is null and l.copy_bookings
      and a.status in ('confirmed','pending','reschedule_requested')
      and a.ends_at>now() and public.google_staff_allowed(c.user_id,l.shop_id,l.staff_id);

  -- Uma tarefa em envio conserva sua reserva de processamento até o retorno.
  update public.google_staff_jobs set remove_event=true,revision=revision+1,attempts=0,
    status=case when status='sending' then 'sending' else 'pending' end,
    updated_at=case when status='sending' then updated_at else clock_timestamp() end
    where appointment_id=p_appointment and link_id is distinct from target and not remove_event;

  if target is not null then
    insert into public.google_staff_jobs as j(link_id,appointment_id)
      values(target,p_appointment)
    on conflict(link_id,appointment_id) do update set
      remove_event=false, revision=j.revision+1, attempts=0,
      status=case when j.status='sending' then 'sending' else 'pending' end,
      updated_at=case when j.status='sending' then j.updated_at else clock_timestamp() end;
  end if;
end;
$$;

create function public.google_staff_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' and new.status='completed' and new.staff_id=old.staff_id and new.barbershop_id=old.barbershop_id then
    return new;
  end if;
  if tg_op <> 'DELETE' and not exists (
      select 1 from public.google_staff_links l where l.shop_id=new.barbershop_id
      and l.staff_id=new.staff_id and l.retired_at is null and l.copy_bookings
    ) and not exists (select 1 from public.google_staff_jobs j where j.appointment_id=new.id) then
    return null;
  end if;
  perform public.google_staff_queue(case when tg_op='DELETE' then old.id else new.id end);
  return null;
exception when others then
  -- Uma falha na integração não pode impedir a reserva do cliente.
  raise warning 'GOOGLE_STAFF_QUEUE (%)', sqlstate;
  return null;
end;
$$;
create trigger google_staff_appointment after insert or delete or update of status,starts_at,ends_at,staff_id,barbershop_id,service_id
 on public.appointments for each row execute function public.google_staff_changed();

-- Atualização explícita, com identificação da versão que estava na tela.
create function public.google_staff_configure(
  p_actor uuid, p_connection uuid, p_shop uuid, p_staff uuid, p_expected uuid,
  p_calendar text, p_label text, p_copy boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  prev public.google_staff_links%rowtype;
  target uuid;
  item record;
begin
  if p_staff is null or not public.google_staff_allowed(p_actor,p_shop,p_staff) then
    raise exception 'GOOGLE_FORBIDDEN' using errcode='42501';
  end if;
  perform 1 from public.google_connections where id=p_connection and user_id=p_actor for update;
  if not found then raise exception 'GOOGLE_FORBIDDEN' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_staff::text,1728));
  select * into prev from public.google_staff_links
    where shop_id=p_shop and staff_id=p_staff and retired_at is null for update;
  if prev.id is distinct from p_expected or (prev.id is not null and prev.connection_id<>p_connection) then
    raise exception 'GOOGLE_STALE_BINDING';
  end if;
  if p_calendar is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_calendar,1729));
    if exists (select 1 from public.google_connections where push_scope<>'off' and (id=p_connection or selected_calendar_id=p_calendar))
      or exists (select 1 from public.google_staff_links where calendar_id=p_calendar and id is distinct from prev.id)
    then raise exception 'GOOGLE_CALENDAR_IN_USE'; end if;
  end if;

  if prev.id is not null and prev.calendar_id is distinct from p_calendar then
    update public.google_staff_links set copy_bookings=false, retired_at=now() where id=prev.id;
    delete from public.google_staff_events where link_id=prev.id;
  end if;
  if p_calendar is not null then
    if prev.calendar_id=p_calendar then
      update public.google_staff_links set copy_bookings=p_copy, calendar_name=p_label
        where id=prev.id returning id into target;
    else
      insert into public.google_staff_links(connection_id,shop_id,staff_id,calendar_id,calendar_name,copy_bookings)
        values (p_connection,p_shop,p_staff,p_calendar,p_label,p_copy) returning id into target;
      -- A seleção anterior da própria conta pode ser reaproveitada, inclusive a última
      -- leitura, sem atribuição por nome e sem copiar eventos de outras agendas.
      insert into public.google_staff_events(link_id,event_id,title,starts_at,ends_at,all_day)
        select target,e.google_event_id,e.title,e.starts_at,e.ends_at,e.all_day
        from public.google_calendar_events e join public.google_connections c on c.user_id=e.user_id
        where c.id=p_connection and c.selected_calendar_id=p_calendar and e.calendar_id=p_calendar
          and e.ends_at>now()-interval '7 days';
      update public.google_staff_links l set synced_at=c.last_calendar_sync_at
        from public.google_connections c where l.id=target and c.id=p_connection and c.selected_calendar_id=p_calendar
          and exists(select 1 from public.google_staff_events where link_id=target);
    end if;
  end if;
  if prev.copy_bookings is true or p_copy then
    for item in select a.id from public.appointments a
      where a.barbershop_id=p_shop and a.staff_id=p_staff and a.ends_at>now()
        and a.status in ('pending','confirmed','reschedule_requested')
    loop perform public.google_staff_queue(item.id); end loop;
  end if;
  -- Repetir o salvamento também recupera a retirada de cópias que falhou.
  if prev.id is not null then
    update public.google_staff_jobs set status='pending',attempts=0,updated_at=clock_timestamp()
    where link_id=prev.id and remove_event and status='failed';
  end if;
  if prev.id is not null and prev.id is distinct from target then
    delete from public.google_staff_jobs j where j.link_id=prev.id and j.status='done'
      and not exists (select 1 from public.appointments a where a.id=j.appointment_id and a.ends_at>now());
    delete from public.google_staff_links where id=prev.id and not exists
      (select 1 from public.google_staff_jobs where link_id=prev.id);
  end if;
  return target;
end;
$$;

create function public.google_staff_import(
  p_actor uuid, p_shop uuid, p_staff uuid, p_link uuid, p_started timestamptz, p_events jsonb
) returns int language plpgsql security definer set search_path = '' as $$
declare total int;
begin
  perform 1 from public.google_staff_links l
    join public.google_connections c on c.id=l.connection_id
    where l.id=p_link and l.shop_id=p_shop and l.staff_id=p_staff and c.user_id=p_actor
      and l.retired_at is null and (l.synced_at is null or l.synced_at<=p_started)
      and public.google_staff_allowed(p_actor,p_shop,p_staff) for update of l;
  if not found then raise exception 'GOOGLE_STALE_BINDING'; end if;
  if jsonb_typeof(p_events) is distinct from 'array' then raise exception 'GOOGLE_INCOMPLETE'; end if;
  delete from public.google_staff_events where link_id=p_link;
  insert into public.google_staff_events(link_id,event_id,title,starts_at,ends_at,all_day)
    select p_link,e.id,left(e.title,500),e.starts_at,e.ends_at,e.all_day
    from jsonb_to_recordset(p_events) as e(id text,title text,starts_at timestamptz,ends_at timestamptz,all_day boolean);
  get diagnostics total = row_count;
  update public.google_staff_links set synced_at=p_started where id=p_link;
  return total;
end;
$$;

create function public.google_staff_snapshot(p_actor uuid, p_shop uuid, p_link uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  conn uuid;
  v_link public.google_staff_links%rowtype;
begin
  select id into conn from public.google_connections where user_id=p_actor;
  if conn is null or not public.google_staff_allowed(p_actor,p_shop,null) then
    raise exception 'GOOGLE_FORBIDDEN' using errcode='42501';
  end if;
  if p_link is not null then
    select l.* into v_link from public.google_staff_links l where l.id=p_link and l.shop_id=p_shop
      and l.connection_id=conn and l.retired_at is null and public.google_staff_allowed(p_actor,p_shop,l.staff_id);
    if not found then raise exception 'GOOGLE_STALE_BINDING'; end if;
  end if;
  return jsonb_build_object(
    'timezone',(select coalesce(timezone,'America/Sao_Paulo') from public.barbershops where id=p_shop),
    'links',coalesce((select jsonb_agg(jsonb_build_object(
       'staff_id',l.staff_id,'locked',l.connection_id<>conn)
       || case when l.connection_id=conn then jsonb_build_object(
         'id',l.id,'calendar_id',l.calendar_id,'calendar_name',l.calendar_name,
         'copy',l.copy_bookings,'synced_at',l.synced_at,
         'pending',(select count(*) from public.google_staff_jobs j where j.link_id=l.id and j.status in ('pending','sending')),
         'failed',(select count(*) from public.google_staff_jobs j where j.link_id=l.id and j.status='failed')
       ) else '{}'::jsonb end)
       from public.google_staff_links l join public.staff s on s.id=l.staff_id and s.barbershop_id=l.shop_id
       where l.shop_id=p_shop and s.active and l.retired_at is null),'[]'::jsonb),
    'reserved',coalesce((select jsonb_agg(l.calendar_id) from public.google_staff_links l
       where l.connection_id=conn and (l.shop_id<>p_shop or l.retired_at is not null)),'[]'::jsonb),
    'events',coalesce((select jsonb_agg(x order by x.starts_at,x.id) from (
       select e.event_id as id,e.title,e.starts_at,e.ends_at,e.all_day from public.google_staff_events e
       where e.link_id=v_link.id and e.ends_at>now() order by e.starts_at,e.event_id limit 8
    ) x),'[]'::jsonb)
  );
end;
$$;

create function public.google_staff_claim(p_limit int default 12)
returns table(job uuid, ticket uuid, version bigint) language sql security definer set search_path = '' as $$
  with picked as (
    select j.id from public.google_staff_jobs j
      where (j.status='pending' or (j.status='sending' and j.updated_at<now()-interval '10 minutes'))
      order by j.updated_at limit greatest(1,least(p_limit,20)) for update skip locked
  )
  update public.google_staff_jobs j set status='sending', lease=gen_random_uuid(),
    attempts=j.attempts+1, updated_at=clock_timestamp()
    from picked where j.id=picked.id returning j.id,j.lease,j.revision;
$$;

-- Reconfere o dono da autorização, o vínculo, a loja e o profissional após a
-- retirada da fila. A identificação do cliente não é enviada ao calendário.
create function public.google_staff_prepare(p_job uuid,p_ticket uuid,p_version bigint)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'connection_id',l.connection_id,'calendar_id',l.calendar_id,'remove',j.remove_event,
    'event_id','bc'||replace(j.id::text,'-',''),'shop',b.name,'professional',s.display_name,
    'start',a.starts_at,'end',a.ends_at,'timezone',coalesce(b.timezone,'America/Sao_Paulo'))
  from public.google_staff_jobs j
    join public.google_staff_links l on l.id=j.link_id
    join public.google_connections c on c.id=l.connection_id
    join public.barbershops b on b.id=l.shop_id
    join public.staff s on s.id=l.staff_id and s.barbershop_id=l.shop_id
    left join public.appointments a on a.id=j.appointment_id and a.barbershop_id=l.shop_id and a.staff_id=l.staff_id
  where j.id=p_job and j.lease=p_ticket and j.revision=p_version and j.status='sending'
    and public.google_staff_allowed(c.user_id,l.shop_id,l.staff_id)
    and (j.remove_event or (l.retired_at is null and l.copy_bookings
      and a.status in ('pending','confirmed','reschedule_requested') and a.ends_at>now()));
$$;

create function public.google_staff_finish(p_job uuid,p_ticket uuid,p_version bigint,p_ok boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  j public.google_staff_jobs%rowtype;
begin
  select * into j from public.google_staff_jobs where id=p_job and lease=p_ticket and status='sending' for update;
  if not found then return; end if;
  if j.revision=p_version and p_ok and j.remove_event then
    delete from public.google_staff_jobs where id=j.id;
    delete from public.google_staff_links where id=j.link_id and retired_at is not null
      and not exists (select 1 from public.google_staff_jobs where link_id=j.link_id);
    return;
  end if;
  update public.google_staff_jobs set lease=null,updated_at=clock_timestamp(),
    status=case when revision<>p_version then 'pending' when p_ok then 'done'
      when attempts>=5 then 'failed' else 'pending' end where id=j.id;
end;
$$;

-- Não expor no PostgREST operações que recebem um ator já autenticado pelo servidor.
revoke all on function public.google_staff_protect_connection(), public.google_staff_changed(),
  public.google_staff_queue(uuid), public.google_staff_allowed(uuid,uuid,uuid),
  public.google_staff_configure(uuid,uuid,uuid,uuid,uuid,text,text,boolean),
  public.google_staff_import(uuid,uuid,uuid,uuid,timestamptz,jsonb),
  public.google_staff_snapshot(uuid,uuid,uuid), public.google_staff_claim(int),
  public.google_staff_prepare(uuid,uuid,bigint), public.google_staff_finish(uuid,uuid,bigint,boolean)
  from public,anon,authenticated;
grant execute on function public.google_staff_allowed(uuid,uuid,uuid),
  public.google_staff_configure(uuid,uuid,uuid,uuid,uuid,text,text,boolean),
  public.google_staff_import(uuid,uuid,uuid,uuid,timestamptz,jsonb),
  public.google_staff_snapshot(uuid,uuid,uuid), public.google_staff_claim(int),
  public.google_staff_prepare(uuid,uuid,bigint), public.google_staff_finish(uuid,uuid,bigint,boolean)
  to service_role;
notify pgrst,'reload schema';
