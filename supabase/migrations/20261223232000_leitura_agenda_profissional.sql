-- Uma leitura por vínculo. Nunca reivindica tarefas de envio nem altera o destino.
alter table public.google_staff_links add column next_read_at timestamptz;
create index google_staff_next_read on public.google_staff_links(next_read_at nulls first)
  where retired_at is null;

create function public.google_staff_due_reads()
returns table(actor uuid, connection_id uuid, shop_id uuid, staff_id uuid, link_id uuid, calendar_id text)
language sql security definer set search_path='' as $$
  with fila as (
    select l.id, c.user_id from public.google_staff_links l
      join public.google_connections c on c.id=l.connection_id
    where l.retired_at is null and (l.next_read_at is null or l.next_read_at<=now())
      and public.google_staff_allowed(c.user_id,l.shop_id,l.staff_id)
    order by l.next_read_at nulls first, l.synced_at nulls first, l.id limit 12
    for update of l skip locked
  )
  update public.google_staff_links l set next_read_at=now()+interval '1 minute'
  from fila where fila.id=l.id
  returning fila.user_id,l.connection_id,l.shop_id,l.staff_id,l.id,l.calendar_id;
$$;
revoke all on function public.google_staff_due_reads() from public,anon,authenticated;
grant execute on function public.google_staff_due_reads() to service_role;

-- A leitura de todas as páginas terminou antes desta transação. Uma resposta
-- incompleta, atrasada ou de outro vínculo não deve apagar a última cópia válida.
create or replace function public.google_staff_import(
  p_actor uuid, p_shop uuid, p_staff uuid, p_link uuid, p_started timestamptz, p_events jsonb
) returns int language plpgsql security definer set search_path = '' as $$
declare
  anterior timestamptz;
  removidos int;
  gravados int;
begin
  if p_started is null or not isfinite(p_started) or p_started > clock_timestamp()+interval '1 minute'
      or jsonb_typeof(p_events) is distinct from 'array' then raise exception 'GOOGLE_INCOMPLETE'; end if;
  perform 1 from public.staff where id=p_staff and barbershop_id=p_shop for update;
  select l.synced_at into anterior from public.google_staff_links l
    join public.google_connections c on c.id=l.connection_id
    where l.id=p_link and l.shop_id=p_shop and l.staff_id=p_staff and c.user_id=p_actor
      and l.retired_at is null and (l.synced_at is null or l.synced_at<=p_started)
      and public.google_staff_allowed(p_actor,p_shop,p_staff) for update of l;
  if not found then raise exception 'GOOGLE_STALE_BINDING'; end if;
  if exists(select from jsonb_to_recordset(p_events) e(id text,starts_at timestamptz, ends_at timestamptz,all_day boolean)
     where nullif(btrim(e.id),'') is null or e.all_day is null or
       (isfinite(e.starts_at) and isfinite(e.ends_at) and e.ends_at>e.starts_at) is not true)
  then raise exception 'GOOGLE_INCOMPLETE'; end if;

  delete from public.google_staff_events a where a.link_id=p_link
    and not exists(select from jsonb_to_recordset(p_events) e(id text) where e.id=a.event_id);
  get diagnostics removidos=row_count;
  insert into public.google_staff_events as a(link_id,event_id,title,starts_at,ends_at,all_day)
    select p_link,e.id,left(e.title,500),e.starts_at,e.ends_at,e.all_day
    from jsonb_to_recordset(p_events) as e(id text,title text,starts_at timestamptz,ends_at timestamptz,all_day boolean)
    on conflict(link_id,event_id) do update set title=excluded.title, starts_at=excluded.starts_at,
      ends_at=excluded.ends_at, all_day=excluded.all_day
    where (a.title,a.starts_at,a.ends_at,a.all_day) is distinct from
      (excluded.title,excluded.starts_at,excluded.ends_at,excluded.all_day);
  get diagnostics gravados=row_count;
  update public.google_staff_links set synced_at=p_started,next_read_at=p_started+interval '1 minute' where id=p_link;
  if gravados+removidos>0 or anterior is null or anterior<now()-interval '15 minutes' then
    insert into public.availability_signals(barbershop_id,staff_id) values(p_shop,p_staff);
  end if;
  return jsonb_array_length(p_events);
end;
$$;
revoke all on function public.google_staff_import(uuid,uuid,uuid,uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.google_staff_import(uuid,uuid,uuid,uuid,timestamptz,jsonb) to service_role;
notify pgrst,'reload schema';
