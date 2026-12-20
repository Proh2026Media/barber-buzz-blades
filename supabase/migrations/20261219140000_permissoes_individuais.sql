-- Acesso por vínculo. A ausência de uma chave acompanha o papel, inclusive em alterações futuras.
-- As duas tabelas são privadas. O painel só opera pelas funções com checagem de loja e destinatário.
create table public.shop_member_access (
  member_id uuid primary key references public.shop_members(id) on delete cascade,
  overrides jsonb not null check (jsonb_typeof(overrides) = 'object'),
  revision uuid not null default gen_random_uuid(),
  updated_by uuid not null,
  updated_at timestamptz not null default clock_timestamp()
);
create table public.shop_admin_notices (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  recipient_id uuid not null references public.shop_members(id) on delete cascade,
  actor_id uuid,
  area text not null,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  change_tx bigint not null default txid_current(),
  unique (recipient_id, change_tx, area)
);
create index shop_admin_notices_inbox on public.shop_admin_notices(recipient_id, created_at desc);
alter table public.shop_member_access enable row level security;
alter table public.shop_admin_notices enable row level security;
revoke all on public.shop_member_access, public.shop_admin_notices from public, anon, authenticated;

-- Só existe acesso administrativo legado quando não há vínculo moderno, mesmo nas políticas
-- anteriores da agenda, dos clientes e dos bloqueios. O cadastro como cliente é independente.
create or replace function public.has_shop_role(p_shop_id uuid, p_roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.memberships m
    where m.user_id = auth.uid()
      and m.barbershop_id = p_shop_id
      and m.role = any (p_roles)
      and (m.role <> 'shop_admin' or not exists (
        select 1 from public.shop_members sm where sm.barbershop_id=p_shop_id and sm.user_id=m.user_id
      ))
  );
$$;

create or replace function public.shop_legacy_access(p_shop_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.has_shop_role(p_shop_id,array['shop_admin']::public.app_role[])
$$;

-- No modelo de maioria, só quem detém mais de metade administra a rotina da loja.
-- Em participações iguais nenhum dono é classificado como minoritário.
create or replace function public.shop_member_minority(m public.shop_members)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce(m.role in ('owner','partner') and public.shop_governance_mode(m.barbershop_id)='majority'
    and coalesce(m.ownership_percent,0)<=50,false)
$$;
revoke all on function public.shop_member_minority(public.shop_members) from public,anon,authenticated;

create or replace function public.shop_permission_granted(p_shop_id uuid, p_permission text)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare m public.shop_members; flag boolean;
begin
  if auth.uid() is null or p_shop_id is null or p_permission is null then return false; end if;
  if p_permission <> 'receive_admin_notices' and not exists (
    select from public.shop_permission_catalog() c where c.permission=p_permission
  ) then return false; end if;
  if public.is_platform_admin() then return true; end if;
  m := public.current_shop_member(p_shop_id);
  if m.id is null then
    return p_permission not in ('receive_admin_notices','manage_permissions') and public.shop_legacy_access(p_shop_id);
  end if;
  if left(p_permission,7)='manage_' and public.shop_member_minority(m) then return false; end if;
  if p_permission='manage_permissions' then
    return m.role in ('owner','partner') and public.can_apply_protected_change(p_shop_id);
  end if;
  if p_permission='receive_admin_notices' and m.role in ('owner','partner') then return true; end if;
  select (a.overrides->>p_permission)::boolean into flag from public.shop_member_access a where a.member_id=m.id;
  if flag is not null then return flag; end if;
  if p_permission='receive_admin_notices' then return m.role='associate'; end if;
  if m.role='employee' and p_permission in ('manage_operations','manage_services','manage_team') then return false; end if;
  return coalesce(public.shop_role_permission_value(p_shop_id,m.role,p_permission),false);
end $$;

create or replace function public.can_view_full_shop(p_shop_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select public.shop_permission_granted(p_shop_id,'view_agenda_all')
$$;

create or replace function public.shop_is_team(p_shop_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select auth.uid() is not null and p_shop_id is not null and (
    public.is_platform_admin() or public.current_shop_role(p_shop_id) is not null or public.shop_legacy_access(p_shop_id))
$$;

create or replace function public.get_my_shop_permissions(p_shop_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare m public.shop_members; entries jsonb; platform boolean:=public.is_platform_admin();
begin
  m := public.current_shop_member(p_shop_id);
  if auth.uid() is null or (m.id is null and not platform) then
    raise exception 'Acesso indisponível' using errcode='42501';
  end if;
  select jsonb_object_agg(c.permission, public.shop_permission_granted(p_shop_id,c.permission))
    into entries from public.shop_permission_catalog() c;
  return jsonb_build_object('member_id',m.id,'staff_id',m.staff_id,'role',m.role,'platform_admin',platform,
    'permissions',entries || jsonb_build_object(
      'receive_admin_notices', public.shop_permission_granted(p_shop_id,'receive_admin_notices'),
      'individual_access',true,
      'minority_read_only',not platform and public.shop_member_minority(m),
      'routine_direct',platform or (not public.shop_member_minority(m) and not public.is_account_manager_of(p_shop_id))));
end $$;

create or replace function public.get_shop_member_permissions(p_shop_id uuid, p_member_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare m public.shop_members; base jsonb; a public.shop_member_access;
begin
  if not public.shop_permission_granted(p_shop_id,'manage_permissions') then
    raise exception 'Sem permissão para administrar acessos' using errcode='42501';
  end if;
  select * into m from public.shop_members where barbershop_id=p_shop_id and id=p_member_id and active;
  if m.id is null or m.user_id=auth.uid() then
    raise exception 'Escolha outro profissional ativo desta loja' using errcode='42501';
  end if;
  select jsonb_object_agg(c.permission,case
    when left(c.permission,7)='manage_' and public.shop_member_minority(m) then false
    when m.role='employee' and c.permission in ('manage_operations','manage_team','manage_services') then false
    else public.shop_role_permission_value(p_shop_id,m.role,c.permission) end)
    into base from public.shop_permission_catalog() c where c.permission<>'manage_permissions';
  select * into a from public.shop_member_access where member_id=m.id;
  return jsonb_build_object('member_id',m.id,'role',m.role,'revision',a.revision,
    'staff_id',m.staff_id,'user_id',m.user_id,'ownership_percent',m.ownership_percent,
    'minority',public.shop_member_minority(m),
    'defaults',base || jsonb_build_object('receive_admin_notices',m.role in ('owner','partner','associate')),
    'overrides',coalesce(a.overrides,'{}'::jsonb));
end $$;

create or replace function public.save_shop_member_permissions(
  p_shop_id uuid, p_member_id uuid, p_overrides jsonb, p_expected jsonb
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare before_save jsonb; k text;
begin
  if not public.shop_permission_granted(p_shop_id,'manage_permissions') then
    raise exception 'Sem permissão para administrar acessos' using errcode='42501';
  end if;
  perform 1 from public.barbershops where id=p_shop_id for update;
  perform 1 from public.shop_members where barbershop_id=p_shop_id and id=p_member_id and active for update;
  before_save:=public.get_shop_member_permissions(p_shop_id,p_member_id);
  if before_save is distinct from p_expected then
    raise exception 'Os acessos mudaram. Atualize e confira novamente.' using errcode='40001';
  end if;
  if jsonb_typeof(p_overrides) is distinct from 'object' then
    raise exception 'Escolhas inválidas' using errcode='22023';
  end if;
  for k in select jsonb_object_keys(p_overrides) loop
    if not ((before_save->'defaults') ? k) or jsonb_typeof(p_overrides->k)<>'boolean'
       or (left(k,7)='manage_' and (before_save->>'minority')::boolean)
       or (k='receive_admin_notices' and before_save->>'role' in ('owner','partner')) then
      raise exception 'Permissão protegida ou inválida' using errcode='22023';
    end if;
  end loop;
  if p_overrides is distinct from before_save->'overrides' then
    insert into public.shop_member_access(member_id,overrides,updated_by)
      values(p_member_id,p_overrides,auth.uid())
      on conflict(member_id) do update set overrides=excluded.overrides,updated_by=auth.uid(),
        revision=gen_random_uuid(),updated_at=clock_timestamp();
  end if;
  return public.get_shop_member_permissions(p_shop_id,p_member_id);
end $$;

-- Um retorno, troca de papel, de cartão ou de conta começa sem exceções nem avisos antigos.
create or replace function public.reset_member_access()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if (old.role,old.ownership_percent,old.active,old.staff_id,old.user_id,old.barbershop_id)
      is distinct from (new.role,new.ownership_percent,new.active,new.staff_id,new.user_id,new.barbershop_id) then
    delete from public.shop_member_access where member_id=old.id;
    delete from public.shop_admin_notices where recipient_id=old.id;
  end if;
  return new;
end $$;
create trigger reset_individual_access before update on public.shop_members
  for each row execute function public.reset_member_access();

revoke all on function public.reset_member_access() from public,anon,authenticated;
revoke all on function public.shop_legacy_access(uuid), public.get_shop_member_permissions(uuid,uuid),
  public.save_shop_member_permissions(uuid,uuid,jsonb,jsonb) from public,anon;
grant execute on function public.shop_legacy_access(uuid), public.get_shop_member_permissions(uuid,uuid),
  public.save_shop_member_permissions(uuid,uuid,jsonb,jsonb) to authenticated;


-- Caixa interna. O aviso é parte da mesma transação da gravação. Nenhum conteúdo da ficha,
-- segredo de integração ou valor financeiro entra no aviso. Agrupa salvamentos em lote.
create or replace function public.notify_shop_administration()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare
  kind text:=tg_argv[0]; sid uuid; target uuid; actor uuid:=auth.uid();
  after_data jsonb:=to_jsonb(new); before_data jsonb:=to_jsonb(old);
  data jsonb:=coalesce(after_data,before_data);
  ignored text[]:=array['updated_at','updated_by','synced_at','materialized_until','welcome_seen_at','revision'];
begin
  if tg_op='UPDATE' and after_data-ignored=before_data-ignored then return null; end if;
  if tg_table_name='shop_members' and tg_op='UPDATE' then
    if (old.role,old.user_id,old.active,old.ownership_percent,old.staff_id,old.barbershop_id)
      is not distinct from
      (new.role,new.user_id,new.active,new.ownership_percent,new.staff_id,new.barbershop_id)
      then return null; end if;
  end if;
  if tg_table_name='shop_member_access' then
    if tg_op='DELETE' then return null; end if;
    target:=(data->>'member_id')::uuid;
    select barbershop_id into sid from public.shop_members where id=target;
  elsif tg_table_name='barbershops' then sid:=(data->>'id')::uuid;
  elsif tg_table_name='google_staff_links' then sid:=(data->>'shop_id')::uuid;
  else sid:=(data->>'barbershop_id')::uuid;
  end if;
  if sid is null or not exists(select from public.barbershops where id=sid) then return null; end if;
  if tg_table_name='shop_members' then target:=(data->>'id')::uuid; end if;
  if tg_table_name='barbershop_settings' and tg_op='UPDATE' then
    if public.settings_change_is_visual(old,new) then kind:='brand'; end if;
  end if;

  insert into public.shop_admin_notices(barbershop_id,recipient_id,actor_id,area)
    select sid, m.id, actor, case when m.id=target then 'access' else kind end
    from public.shop_members m left join public.shop_member_access a on a.member_id=m.id
    where m.barbershop_id=sid and m.active and m.user_id is distinct from actor
      and (m.id=target or m.role in ('owner','partner') or coalesce((a.overrides->>'receive_admin_notices')::boolean,m.role='associate'))
    on conflict (recipient_id, change_tx, area) do nothing;
  return null;
end $$;
revoke all on function public.notify_shop_administration() from public,anon,authenticated;

do $$
declare r record;
begin
  for r in select * from (values
    ('services','services'), ('staff_services','services'), ('staff','team'),
    ('business_hours','hours'), ('availability_blocks','hours'), ('availability_block_rules','hours'),
    ('barbershops','shop'), ('barbershop_settings','settings'), ('shop_members','members'),
    ('shop_member_access','permissions'), ('shop_role_permissions','permissions'),
    ('google_staff_links','calendar'), ('loyalty_programs','loyalty'), ('loyalty_rewards','loyalty')
  ) as subjects(tbl,area) loop
    execute format('create trigger notice_after_change after insert or update or delete on public.%I
      for each row execute function public.notify_shop_administration(%L)',r.tbl,r.area);
  end loop;
end $$;

create or replace function public.shop_admin_inbox(p_shop_id uuid, p_read_ids uuid[] default '{}')
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare m public.shop_members; subscribed boolean;
begin
  m:=public.current_shop_member(p_shop_id);
  if m.id is null then raise exception 'Sem vínculo ativo' using errcode='42501'; end if;
  subscribed:=m.role in ('owner','partner') or coalesce((select (a.overrides->>'receive_admin_notices')::boolean
    from public.shop_member_access a where a.member_id=m.id),m.role='associate');
  if cardinality(p_read_ids)>0 then
    update public.shop_admin_notices n set read_at=clock_timestamp()
      where n.recipient_id=m.id and n.barbershop_id=p_shop_id and n.id=any(p_read_ids)
        and n.read_at is null and (subscribed or n.area='access');
  end if;
  return coalesce((select jsonb_agg(to_jsonb(items) order by items.unread desc,items.created_at desc)
    from (select n.id,n.created_at,n.area,n.read_at is null as unread,
        case when n.area<>'access' or subscribed then s.display_name end as actor
      from public.shop_admin_notices n
      left join public.shop_members am on am.barbershop_id=p_shop_id and am.user_id=n.actor_id and am.active
      left join public.staff s on s.barbershop_id=p_shop_id and s.id=am.staff_id
      where n.recipient_id=m.id and n.barbershop_id=p_shop_id and (subscribed or n.area='access')
      order by (n.read_at is null) desc,n.created_at desc,n.id limit 30) items),'[]'::jsonb);
end $$;
revoke all on function public.shop_admin_inbox(uuid,uuid[]) from public,anon;
grant execute on function public.shop_admin_inbox(uuid,uuid[]) to authenticated;

-- Agenda. O mesmo contrato filtrado serve à agenda diária, aos cancelados e à API anterior.
-- Ver o movimento da equipe não dá acesso às receitas dos colegas.
CREATE OR REPLACE FUNCTION public.get_shop_day_schedule(p_shop_id uuid, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  mine uuid;
  full_access boolean;
  show_money boolean;
  all_money boolean;
begin
  if auth.uid() is null or not (
    public.is_platform_admin()
    or public.has_shop_member_role(
      p_shop_id,
      array['owner', 'partner', 'associate', 'employee']::public.shop_member_role[]
    )
    or public.shop_legacy_access(p_shop_id)
  ) then
    raise exception 'Not allowed';
  end if;
  mine := public.current_staff_id(p_shop_id);
  show_money := public.shop_permission_granted(p_shop_id,'view_money');
  all_money := public.shop_can_view_financials(p_shop_id);
  full_access := public.can_view_full_shop(p_shop_id);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id,
      'staff_id', a.staff_id,
      'staff_name', st.display_name,
      'starts_at', a.starts_at,
      'ends_at', a.ends_at,
      'status', case when full_access or a.staff_id=mine then a.status else 'confirmed' end,
      'series_id', case when full_access or a.staff_id=mine then a.series_id end,
      'is_own', a.staff_id = mine,
      'customer_id', case when full_access or a.staff_id = mine then a.customer_id else null end,
      'customer_name', case when full_access or a.staff_id = mine
        then coalesce(p.full_name, sc.full_name) else null end,
      'service_name', case when full_access or a.staff_id = mine then s.name else null end,
      'price_cents', case when show_money and ((full_access and all_money) or a.staff_id=mine) then coalesce(a.booked_price_cents, s.price_cents) else null end,
      'visibility', case when full_access or a.staff_id = mine then 'full' else 'busy' end,
      -- Novos (20261016130000): cliente do balcão, apelido e recorrência.
      'shop_client_id', case when full_access or a.staff_id = mine then a.shop_client_id else null end,
      'customer_nickname', case when full_access or a.staff_id = mine
        then coalesce(scp.nickname, sc.nickname) else null end,
      'has_account', case when full_access or a.staff_id = mine then
          case when a.customer_id is not null then true
               when a.shop_client_id is not null then false
               else null end
        else null end,
      'booked_by_team', case when full_access or a.staff_id = mine
        then a.booked_by is not null and a.booked_by is distinct from a.customer_id else null end,
      'series_kind', case when full_access or a.staff_id = mine then bs.kind else null end,
      'series_interval_days', case when full_access or a.staff_id = mine then bs.interval_days else null end,
      'customer_recurring', case when full_access or a.staff_id = mine then (
        a.customer_id is not null and exists (
          select 1 from public.booking_series b2
          where b2.barbershop_id = a.barbershop_id and b2.customer_id = a.customer_id and b2.active and (full_access or b2.staff_id=mine)))
        else null end
    ) order by a.starts_at)
    from public.appointments a
    join public.staff st on st.id = a.staff_id
    join public.services s on s.id = a.service_id
    -- Cliente que excluiu a conta: o atendimento fica, sem nome.
    left join public.profiles p on p.id = a.customer_id
    left join public.shop_clients sc on sc.id = a.shop_client_id
    left join public.shop_clients scp
      on a.customer_id is not null and scp.barbershop_id = a.barbershop_id and scp.profile_id = a.customer_id
    left join public.booking_series bs on bs.id = a.series_id
    where a.barbershop_id = p_shop_id
      and a.starts_at >= p_from
      and a.starts_at < p_to
      and (a.status <> 'cancelled' or full_access or a.staff_id=mine)
  ), '[]'::jsonb);
end;
$function$;

revoke all on function public.get_shop_day_schedule(uuid,timestamptz,timestamptz) from public,anon;
grant execute on function public.get_shop_day_schedule(uuid,timestamptz,timestamptz) to authenticated;

create or replace function public.get_team_schedule(p_shop_id uuid,p_from timestamptz,p_to timestamptz)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce(jsonb_agg(item order by ord),'[]'::jsonb)
  from jsonb_array_elements(public.get_shop_day_schedule(p_shop_id,p_from,p_to))
    with ordinality t(item,ord) where item->>'status'<>'cancelled'
$$;

-- Impede obter preço e ficha através de consultas diretas à tabela. As reservas pessoais do
-- consumidor continuam disponíveis na própria conta.
create policy appointments_financial_scope on public.appointments as restrictive for select to authenticated
  using (customer_id=auth.uid() or public.is_platform_admin() or
    (public.shop_permission_granted(barbershop_id,'view_money') and
      (staff_id=public.current_staff_id(barbershop_id) or
       (public.can_view_full_shop(barbershop_id) and public.shop_can_view_financials(barbershop_id)))));
create policy series_by_professional on public.booking_series as restrictive for select to authenticated
  using (customer_id=auth.uid() or public.can_view_full_shop(barbershop_id)
    or staff_id=public.current_staff_id(barbershop_id));

-- Um profissional sem acesso ao preço ainda confirma ou conclui a própria reserva. A ação exige
-- loja, atendimento e estado anterior, e não retorna a linha com dados financeiros.
create or replace function public.set_shop_appointment_status(p_shop_id uuid, p_id uuid,
  p_expected public.appointment_status, p_status public.appointment_status)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or not coalesce(
    (p_status='completed' and p_expected='confirmed')
    or (p_status='confirmed' and p_expected in ('pending','reschedule_requested')),false) then
    raise exception 'Ação indisponível' using errcode='42501';
  end if;
  update public.appointments set status=p_status where id=p_id and barbershop_id=p_shop_id
    and status=p_expected and public.shop_can_act_on_appointment(barbershop_id,staff_id);
  if not found then raise exception 'Atendimento indisponível' using errcode='42501'; end if;
end $$;
revoke all on function public.set_shop_appointment_status(uuid,uuid,public.appointment_status,public.appointment_status) from public,anon;
grant execute on function public.set_shop_appointment_status(uuid,uuid,public.appointment_status,public.appointment_status) to authenticated;


-- Ficha e relatórios. O histórico, os intervalos, o serviço favorito e os totais usam
-- o mesmo conjunto de atendimentos autorizados.
create or replace function public.shop_can_view_financials(p_shop_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select public.shop_permission_granted(p_shop_id,'view_money')
     and public.shop_permission_granted(p_shop_id,'view_financial_all')
$$;
CREATE OR REPLACE FUNCTION public.shop_can_view_reports(p_shop_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(auth.uid() is not null and p_shop_id is not null and (
    public.is_platform_admin()
    or public.shop_legacy_access(p_shop_id)
    or public.shop_permission_granted(p_shop_id, 'view_reports_global')
    or public.shop_can_view_financials(p_shop_id)
    or public.shop_permission_granted(p_shop_id, 'view_reports_anonymized')
  ), false)
$function$;
CREATE OR REPLACE FUNCTION public.get_business_insights(p_shop_id uuid, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare result jsonb; rating_sample bigint; improvement_sample bigint; cancellation_sample bigint;
begin
  if auth.uid() is null or not (is_platform_admin() or (p_shop_id is not null and (public.shop_can_view_financials(p_shop_id)))) then raise exception 'Not allowed'; end if;
  if p_to<=p_from or p_to-p_from>interval '366 days' then raise exception 'Invalid period'; end if;
  select jsonb_build_object(
    'bookings',count(*),'customers',count(distinct coalesce(a.customer_id, a.shop_client_id)),
    'completed',count(*) filter(where a.status='completed'),
    'cancelled',count(*) filter(where a.status='cancelled' and f.no_show_at is null),
    'no_shows',count(*) filter(where f.no_show_at is not null),
    'quoted_completed_cents',coalesce(sum(f.quoted_price_cents) filter(where a.status='completed'),0),
    'missing_price',count(*) filter(where f.quoted_price_cents is null),
    'wait_sample',count(*) filter(where f.arrived_at is not null and f.started_at is not null),
    'mean_wait_minutes',avg(extract(epoch from(f.started_at-f.arrived_at))/60) filter(where f.started_at is not null)
  ) into result from appointments a left join appointment_facts f on f.appointment_id=a.id
  where (p_shop_id is null or a.barbershop_id=p_shop_id) and a.starts_at>=p_from and a.starts_at<p_to;

  select count(*) into rating_sample from customer_surveys s join appointments a on a.id=s.appointment_id
  where s.question='satisfaction' and s.state='answered' and s.answer in ('1','2','3','4','5')
    and (p_shop_id is null or a.barbershop_id=p_shop_id) and a.starts_at>=p_from and a.starts_at<p_to;
  select count(*) into improvement_sample from customer_surveys s join appointments a on a.id=s.appointment_id
  where s.question='improvement' and s.state='answered' and s.answer<>'skip'
    and (p_shop_id is null or a.barbershop_id=p_shop_id) and a.starts_at>=p_from and a.starts_at<p_to;
  select count(*) into cancellation_sample from appointment_cancellations c join appointments a on a.id=c.appointment_id
  where c.reason is not null and (p_shop_id is null or a.barbershop_id=p_shop_id) and a.starts_at>=p_from and a.starts_at<p_to;

  return result || jsonb_build_object(
    'usage',coalesce((select jsonb_object_agg(event,total) from(select event,count(*) total from customer_usage_events where(p_shop_id is null or barbershop_id=p_shop_id)and received_at>=p_from and received_at<p_to group by event)counts),'{}'::jsonb),
    'rating_sample',rating_sample,
    'rating_average',case when rating_sample>=5 then(select round(avg(s.answer::numeric),2) from customer_surveys s join appointments a on a.id=s.appointment_id where s.question='satisfaction' and s.state='answered' and s.answer in('1','2','3','4','5')and(p_shop_id is null or a.barbershop_id=p_shop_id)and a.starts_at>=p_from and a.starts_at<p_to)else null end,
    'rating_distribution',case when rating_sample>=5 then coalesce((select jsonb_object_agg(answer,total)from(select s.answer,count(*) total from customer_surveys s join appointments a on a.id=s.appointment_id where s.question='satisfaction'and s.state='answered'and s.answer in('1','2','3','4','5')and(p_shop_id is null or a.barbershop_id=p_shop_id)and a.starts_at>=p_from and a.starts_at<p_to group by s.answer)ratings),'{}'::jsonb)else '{}'::jsonb end,
    'improvement_sample',improvement_sample,
    'improvement_counts',case when improvement_sample>=5 then coalesce((select jsonb_object_agg(answer,total)from(select s.answer,count(*) total from customer_surveys s join appointments a on a.id=s.appointment_id where s.question='improvement'and s.state='answered'and s.answer<>'skip'and(p_shop_id is null or a.barbershop_id=p_shop_id)and a.starts_at>=p_from and a.starts_at<p_to group by s.answer)improvements),'{}'::jsonb)else '{}'::jsonb end,
    'cancellation_reason_sample',cancellation_sample,
    'cancellation_reason_counts',case when cancellation_sample>=5 then coalesce((select jsonb_object_agg(reason,total)from(select c.reason,count(*) total from appointment_cancellations c join appointments a on a.id=c.appointment_id where c.reason is not null and(p_shop_id is null or a.barbershop_id=p_shop_id)and a.starts_at>=p_from and a.starts_at<p_to group by c.reason)cancellations),'{}'::jsonb)else '{}'::jsonb end
  );
end $function$;
CREATE OR REPLACE FUNCTION public.get_professional_insights(p_shop_id uuid, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare mine uuid; member_role public.shop_member_role; full_access boolean;
  show_money boolean; show_anonymized boolean;
begin
  if p_to<=p_from or p_to-p_from>interval '366 days' then raise exception 'Invalid period' using errcode='22023'; end if;
  select sm.staff_id,sm.role into mine,member_role from public.shop_members sm
  where sm.barbershop_id=p_shop_id and sm.user_id=auth.uid() and sm.active limit 1;
  full_access:=public.shop_permission_granted(p_shop_id,'view_reports_global');
  if not full_access and (mine is null or not public.shop_permission_granted(p_shop_id,'view_own_score')) then raise exception 'Not allowed' using errcode='42501'; end if;
  show_money:=public.shop_permission_granted(p_shop_id,'view_money');
  show_anonymized:=public.shop_permission_granted(p_shop_id,'view_reports_anonymized');
  return jsonb_build_object(
    'scope',case when full_access then 'shop' when show_anonymized then 'own_with_global' else 'own_score' end,
    'own',coalesce((select jsonb_build_object(
      'bookings',count(*),'completed',count(*) filter(where status='completed'),
      'cancelled',count(*) filter(where status='cancelled'),
      'customers',count(distinct coalesce(customer_id, shop_client_id)),
      'quoted_cents',case when show_money and (not full_access or public.shop_can_view_financials(p_shop_id))
        then coalesce(sum(booked_price_cents) filter(where status='completed'),0) else null end
    ) from public.appointments where barbershop_id=p_shop_id and starts_at>=p_from and starts_at<p_to
      and (full_access or staff_id=mine)),'{}'::jsonb),
    'global',case when not full_access and show_anonymized then coalesce((select jsonb_build_object(
      'bookings',count(*),'completed',count(*) filter(where status='completed'),
      'cancelled',count(*) filter(where status='cancelled'),
      'no_show_rate',round(100.0*count(*) filter(where f.no_show_at is not null)/nullif(count(*),0),1)
    ) from public.appointments a left join public.appointment_facts f on f.appointment_id=a.id
      where a.barbershop_id=p_shop_id and a.starts_at>=p_from and a.starts_at<p_to
      having count(*)>=5),'{}'::jsonb) else null end
  );
end $function$;
CREATE OR REPLACE FUNCTION public.get_partner_wallet(p_shop_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare mine uuid;
begin
  if auth.uid() is null then raise exception 'Not allowed' using errcode='42501'; end if;
  mine := public.current_staff_id(p_shop_id);
  if not public.shop_permission_granted(p_shop_id,'view_money') or (mine is null and not public.is_platform_admin()) then
    raise exception 'Not allowed' using errcode='42501';
  end if;

  return jsonb_build_object(
    'total_completed_cents', coalesce((
      select sum(coalesce(a.booked_price_cents, s.price_cents))
      from public.appointments a
      left join public.services s on s.id = a.service_id
      where a.barbershop_id = p_shop_id and a.status = 'completed'
        and (mine is not null and a.staff_id = mine)
    ), 0),
    'completed_count', (
      select count(*) from public.appointments a
      where a.barbershop_id = p_shop_id and a.status = 'completed'
        and (mine is not null and a.staff_id = mine)
    ),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'appointment_id', a.id,
        'starts_at', a.starts_at,
        'customer_name', coalesce(p.full_name, sc.full_name),
        'service_name', s.name,
        'amount_cents', coalesce(a.booked_price_cents, s.price_cents)
      ) order by a.starts_at desc)
      from public.appointments a
      join public.services s on s.id = a.service_id
      left join public.profiles p on p.id = a.customer_id
      left join public.shop_clients sc on sc.id = a.shop_client_id
      where a.barbershop_id = p_shop_id and a.status = 'completed'
        and (mine is not null and a.staff_id = mine)
    ), '[]'::jsonb)
  );
end $function$;
CREATE OR REPLACE FUNCTION public.get_partner_rhythm(p_shop_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare mine uuid; result jsonb; tz text;
begin
  if auth.uid() is null then raise exception 'Not allowed' using errcode='42501'; end if;
  mine := public.current_staff_id(p_shop_id);
  if mine is null then raise exception 'Not allowed' using errcode='42501'; end if;
  if not public.shop_permission_granted(p_shop_id,'view_own_score') then
    return jsonb_build_object('sample',0);
  end if;
  tz := public.shop_tz(p_shop_id);

  select jsonb_build_object(
    'sample', count(distinct appt_id),
    'avg_return_days', percentile_cont(0.5) within group (order by interval_days),
    'preferred_weekday', mode() within group (order by dow),
    'preferred_hour', mode() within group (order by hour),
    'top_service', (
      select s.name from public.appointments a2 join public.services s on s.id=a2.service_id
      where a2.barbershop_id=p_shop_id and a2.staff_id=mine and a2.status='completed'
      group by s.name order by count(*) desc limit 1
    ),
    'avg_spend_cents', case when public.shop_permission_granted(p_shop_id,'view_money') then round(avg(coalesce(booked_price_cents, price_cents))) end
  ) into result
  from (
    select
      a.id as appt_id,
      -- Retorno de cada cliente (conta ou ficha do balcão); sem nenhum dos dois, não entra.
      extract(epoch from (a.starts_at - lag(a.starts_at) over (
        partition by coalesce(a.customer_id, a.shop_client_id) order by a.starts_at)))/86400 as interval_days,
      extract(dow from (a.starts_at at time zone tz)) as dow,
      extract(hour from (a.starts_at at time zone tz)) as hour,
      a.booked_price_cents, sv.price_cents
    from public.appointments a
    left join public.services sv on sv.id = a.service_id
    where a.barbershop_id = p_shop_id and a.staff_id = mine and a.status = 'completed'
      and coalesce(a.customer_id, a.shop_client_id) is not null
  ) intervals
  where intervals.interval_days is not null;

  if result is null or (result->>'sample')::int = 0 then
    return jsonb_build_object('sample', 0);
  end if;
  return result;
end $function$;
CREATE OR REPLACE FUNCTION public.get_partner_clients(p_shop_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare mine uuid; full_access boolean; can_read_points boolean; show_money boolean;
begin
  if auth.uid() is null then raise exception 'Not allowed' using errcode='42501'; end if;
  mine := public.current_staff_id(p_shop_id);
  full_access := public.is_platform_admin() or public.can_view_full_shop(p_shop_id);
  if mine is null and not full_access then
    raise exception 'Not allowed' using errcode='42501';
  end if;

  show_money:=public.shop_permission_granted(p_shop_id,'view_money')
    and (not full_access or public.shop_can_view_financials(p_shop_id));
  -- Mesmas permissões da política de leitura de loyalty_accounts (20260923160000).
  can_read_points := public.is_platform_admin()
    or public.shop_legacy_access(p_shop_id)
    or public.has_shop_member_role(p_shop_id, array['owner','partner','associate']::public.shop_member_role[]);

  return coalesce((
    select jsonb_agg(c order by c->>'last_visit' desc)
    from (
      select jsonb_build_object(
        'customer_id', g.customer_id,
        'customer_name', coalesce(p.full_name, sc.full_name),
        'visits', g.visits,
        'total_spent_cents', case when show_money then g.total_spent_cents end,
        'last_visit', g.last_visit,
        'whatsapp', coalesce(p.whatsapp_e164, sc.whatsapp_e164),
        -- Novos (20261016130000).
        'shop_client_id', g.shop_client_id,
        'nickname', coalesce(scp.nickname, sc.nickname),
        'has_account', case when g.customer_id is not null then true
                            when g.shop_client_id is not null then false
                            else null end
      ) || case when can_read_points then jsonb_build_object(
        'points', case when g.customer_id is not null then coalesce(la.points, 0) else null end
      ) else '{}'::jsonb end as c
      from (
        select a.customer_id,
          case when a.customer_id is null then a.shop_client_id end as shop_client_id,
          count(*) as visits,
          sum(coalesce(a.booked_price_cents, s.price_cents)) as total_spent_cents,
          max(a.starts_at) as last_visit
        from public.appointments a
        join public.services s on s.id = a.service_id
        where a.barbershop_id = p_shop_id and a.status = 'completed'
          and (full_access or a.staff_id = mine)
        group by a.customer_id, case when a.customer_id is null then a.shop_client_id end
      ) g
      left join public.loyalty_accounts la
        on la.user_id = g.customer_id and la.barbershop_id = p_shop_id
      left join public.profiles p on p.id = g.customer_id
      left join public.shop_clients sc on sc.id = g.shop_client_id
      left join public.shop_clients scp
        on g.customer_id is not null and scp.barbershop_id = p_shop_id and scp.profile_id = g.customer_id
    ) clients
  ), '[]'::jsonb);
end $function$;
CREATE OR REPLACE FUNCTION public.get_shop_client(p_shop_id uuid, p_shop_client_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_client public.shop_clients%rowtype;
  v_full boolean;
  v_mine uuid;
  v_result jsonb;
  show_money boolean;
begin
  if auth.uid() is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_client from public.shop_clients sc
  where sc.id = p_shop_client_id and sc.barbershop_id = p_shop_id;
  if v_client.id is null then
    raise exception 'Cliente não encontrado nesta barbearia.' using errcode = 'P0002';
  end if;
  if not public.shop_client_visible(p_shop_id, v_client.profile_id, v_client.id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  v_full := public.is_platform_admin() or public.can_view_full_shop(p_shop_id);
  v_mine := public.current_staff_id(p_shop_id);
  show_money:=public.shop_permission_granted(p_shop_id,'view_money')
    and (not v_full or public.shop_can_view_financials(p_shop_id));

  select jsonb_build_object(
    'shop_client_id', v_client.id,
    'customer_id', v_client.profile_id,
    'has_account', v_client.profile_id is not null,
    'name', coalesce((select p.full_name from public.profiles p where p.id = v_client.profile_id),
                     v_client.full_name),
    'nickname', v_client.nickname,
    'whatsapp', case when v_client.profile_id is null then v_client.whatsapp_e164 else null end,
    'notify_whatsapp', v_client.notify_whatsapp,
    'created_at', v_client.created_at,
    'visits', count(*) filter (where a.status = 'completed'),
    'total_spent_cents', case when show_money then coalesce(sum(coalesce(a.booked_price_cents, s.price_cents))
                                  filter (where a.status = 'completed'), 0) end,
    'last_visit', max(a.starts_at) filter (where a.status = 'completed'),
    'history', coalesce(jsonb_agg(jsonb_build_object(
        'appointment_id', a.id,
        'starts_at', a.starts_at,
        'service_name', s.name,
        'staff_name', st.display_name,
        'status', a.status,
        'amount_cents', case when show_money then coalesce(a.booked_price_cents, s.price_cents) end
      ) order by a.starts_at desc) filter (where a.id is not null), '[]'::jsonb)
  ) into v_result
  from public.shop_clients sc
  left join public.appointments a
    on a.barbershop_id = p_shop_id
   and (a.shop_client_id = sc.id or (sc.profile_id is not null and a.customer_id = sc.profile_id))
   and (v_full or a.staff_id = v_mine)
  left join public.services s on s.id = a.service_id
  left join public.staff st on st.id = a.staff_id
  where sc.id = v_client.id;

  return v_result;
end;
$function$;
CREATE OR REPLACE FUNCTION public.get_client_profile(p_shop_id uuid, p_customer_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  mine uuid;
  full_access boolean;
  served boolean;
  show_money boolean;
  result jsonb;
  profile_name text;
  profile_avatar text;
  tz text;
  extra jsonb;
begin
  if auth.uid() is null then raise exception 'Not allowed' using errcode='42501'; end if;
  mine := public.current_staff_id(p_shop_id);
  full_access := public.is_platform_admin() or public.can_view_full_shop(p_shop_id);
  if mine is null and not full_access then
    raise exception 'Not allowed' using errcode='42501';
  end if;
  show_money:=public.shop_permission_granted(p_shop_id,'view_money')
    and (not full_access or public.shop_can_view_financials(p_shop_id));
  if full_access and not public.shop_has_customer(p_shop_id,p_customer_id) and not exists (
    select 1 from public.appointments where barbershop_id=p_shop_id and customer_id=p_customer_id
  ) then raise exception 'Cliente indisponível' using errcode='42501'; end if;
  tz := public.shop_tz(p_shop_id);

  -- Sem acesso completo, o profissional só abre clientes que já atendeu.
  if not full_access then
    select exists(
      select 1 from public.appointments a
      where a.barbershop_id = p_shop_id and a.staff_id = mine and a.customer_id = p_customer_id
    ) into served;
    if not served then raise exception 'Not allowed' using errcode='42501'; end if;
  end if;

  select p.full_name, p.avatar_url into profile_name, profile_avatar
  from public.profiles p where p.id = p_customer_id;

  -- Novos (20261016130000): apelido da equipe e horário recorrente ativo.
  extra := jsonb_build_object(
    'nickname', (
      select sc.nickname from public.shop_clients sc
      where sc.barbershop_id = p_shop_id and sc.profile_id = p_customer_id),
    'recurring', exists (
      select 1 from public.booking_series bs
      where bs.barbershop_id = p_shop_id and bs.customer_id = p_customer_id and bs.active and (full_access or bs.staff_id=mine))
  );

  select jsonb_build_object(
    'customer_id', p_customer_id,
    'customer_name', profile_name,
    'avatar_url', profile_avatar,
    'visits', count(*),
    'total_spent_cents', case when show_money then coalesce(sum(coalesce(a.booked_price_cents, s.price_cents)), 0) end,
    'first_visit', min(a.starts_at),
    'last_visit', max(a.starts_at)
  ) into result
  from public.appointments a
  join public.services s on s.id = a.service_id
  where a.barbershop_id = p_shop_id and (full_access or a.staff_id=mine) and a.customer_id = p_customer_id and a.status = 'completed';

  if result is null then
    return jsonb_build_object(
      'customer_id', p_customer_id, 'customer_name', profile_name,
      'avatar_url', profile_avatar, 'visits', 0, 'total_spent_cents', case when show_money then 0 end,
      'first_visit', null, 'last_visit', null, 'rhythm', jsonb_build_object('sample', 0),
      'history', '[]'::jsonb
    ) || extra;
  end if;

  result := result || extra || jsonb_build_object(
    'rhythm', coalesce((
      select jsonb_build_object(
        'sample', count(distinct appt_id),
        'avg_return_days', percentile_cont(0.5) within group (order by interval_days),
        'preferred_weekday', mode() within group (order by dow),
        'preferred_hour', mode() within group (order by hour),
        'top_service', (
          select s2.name from public.appointments a2 join public.services s2 on s2.id = a2.service_id
          where a2.barbershop_id = p_shop_id and (full_access or a2.staff_id=mine) and a2.customer_id = p_customer_id and a2.status = 'completed'
          group by s2.name order by count(*) desc limit 1
        ),
        'avg_spend_cents', case when show_money then round(avg(coalesce(booked_price_cents, price_cents))) end
      )
      from (
        select
          a.id as appt_id,
          extract(epoch from (a.starts_at - lag(a.starts_at) over (order by a.starts_at)))/86400 as interval_days,
          extract(dow from (a.starts_at at time zone tz)) as dow,
          extract(hour from (a.starts_at at time zone tz)) as hour,
          a.booked_price_cents, sv.price_cents
        from public.appointments a
        left join public.services sv on sv.id = a.service_id
        where a.barbershop_id = p_shop_id and (full_access or a.staff_id=mine) and a.customer_id = p_customer_id and a.status = 'completed'
      ) intervals
      where intervals.interval_days is not null
    ), jsonb_build_object('sample', 0)),
    'history', coalesce((
      select jsonb_agg(h order by h->>'starts_at' desc)
      from (
        select jsonb_build_object(
          'appointment_id', a.id,
          'starts_at', a.starts_at,
          'service_name', s.name,
          'staff_name', st.display_name,
          'status', a.status,
          'amount_cents', case when show_money then coalesce(a.booked_price_cents, s.price_cents) end
        ) as h
        from public.appointments a
        join public.services s on s.id = a.service_id
        left join public.staff st on st.id = a.staff_id
        where a.barbershop_id = p_shop_id and (full_access or a.staff_id=mine) and a.customer_id = p_customer_id
      ) history
    ), '[]'::jsonb)
  );

  return result;
end $function$;


-- Os procedimentos de gestão são o único caminho para gravar vínculos e a matriz.
revoke insert,update,delete on public.shop_role_permissions,public.shop_members from public,anon,authenticated;
create policy team_details_for_society on public.shop_members as restrictive for select to authenticated
 using (user_id=auth.uid() or public.is_platform_admin() or public.is_account_manager_of(barbershop_id)
   or public.has_shop_member_role(barbershop_id,array['owner','partner']::public.shop_member_role[]));
create policy legacy_shop_updates on public.barbershops as restrictive for update to authenticated
 using (public.is_platform_admin() or public.shop_legacy_access(id)) with check (public.is_platform_admin() or public.shop_legacy_access(id));
create policy protected_memberships on public.memberships as restrictive for select to authenticated
 using ((user_id=auth.uid() and role<>'shop_admin') or public.is_platform_admin() or public.shop_legacy_access(barbershop_id));

-- Os papéis definem o padrão. Não apagar e reinserir uma regra idêntica ao salvar outra.
CREATE OR REPLACE FUNCTION public.save_shop_permissions(p_shop_id uuid, p_matrix jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  role_name text;
  entry jsonb;
  permission_name text;
  flag boolean;
  target_role public.shop_member_role;
  touched public.shop_member_role[] := '{}';
begin
  if not (
    public.is_platform_admin()
    or public.shop_permission_granted(p_shop_id,'manage_permissions')
  ) then
    raise exception 'Not allowed' using errcode='42501';
  end if;
  perform 1 from public.barbershops where id=p_shop_id for update;
  if p_matrix is null or jsonb_typeof(p_matrix) <> 'object' then
    raise exception 'Matriz inválida' using errcode='22023';
  end if;

  if p_matrix ? 'owner' and (p_matrix->'owner') ? 'manage_permissions'
     and coalesce((p_matrix->'owner'->>'manage_permissions')::boolean, false) is not true then
    raise exception 'O dono precisa manter a gestão de permissões' using errcode='22023';
  end if;

  for role_name, entry in select r.key, r.value from jsonb_each(p_matrix) r loop
    if role_name not in ('owner','partner','associate','employee') then
      raise exception 'Papel inválido: %', role_name using errcode='22023';
    end if;
    if jsonb_typeof(entry) <> 'object' then
      raise exception 'Permissões inválidas para o papel %', role_name using errcode='22023';
    end if;
    for permission_name in select p.key from jsonb_each(entry) p loop
      if not exists (select 1 from public.shop_permission_catalog() c where c.permission = permission_name) then
        raise exception 'Permissão desconhecida: %', permission_name using errcode='22023';
      end if;
      if jsonb_typeof(entry -> permission_name) <> 'boolean' then
        raise exception 'Valor inválido para %', permission_name using errcode='22023';
      end if;
    end loop;
    touched := touched || role_name::public.shop_member_role;
  end loop;

  delete from public.shop_role_permissions
    where barbershop_id = p_shop_id and role = any (touched)
      and (not ((p_matrix->(role::text)) ? permission)
        or (p_matrix->(role::text)->>permission)::boolean = public.shop_permission_default(role,permission)
        or (role='employee' and permission in ('manage_services','manage_operations','manage_team','manage_permissions')));

  for role_name, entry in select r.key, r.value from jsonb_each(p_matrix) r loop
    target_role := role_name::public.shop_member_role;
    for permission_name in select p.key from jsonb_each(entry) p loop
      flag := (entry ->> permission_name)::boolean;
      -- O banco só aplica mudanças da loja de dono ou sócio: para o Contratado essas ficam
      -- desligadas (a tela já trava as células; decisão 8 do plano de ambientes).
      if target_role = 'employee'
         and permission_name in ('manage_services', 'manage_operations', 'manage_team', 'manage_permissions') then
        flag := false;
      end if;
      if flag is distinct from public.shop_permission_default(target_role, permission_name) then
        insert into public.shop_role_permissions(barbershop_id, role, permission, allowed)
        values (p_shop_id, target_role, permission_name, flag)
        on conflict (barbershop_id,role,permission) do update set allowed=excluded.allowed,updated_at=now()
        where shop_role_permissions.allowed is distinct from excluded.allowed;
      end if;
    end loop;
  end loop;

  return public.get_shop_permissions(p_shop_id);
end $function$;
CREATE OR REPLACE FUNCTION public.list_shop_team_members(p_shop_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  founder uuid;
begin
  if not (
    public.is_platform_admin()
    or public.is_account_manager_of(p_shop_id)
    or public.has_shop_member_role(
      p_shop_id, array['owner', 'partner']::public.shop_member_role[]
    )
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select founded_by_user_id into founder from public.barbershops where id = p_shop_id;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id,
      'user_id', m.user_id,
      'staff_id', m.staff_id,
      'role', m.role,
      'ownership_percent', m.ownership_percent,
      'active', m.active,
      'display_name', coalesce(s.display_name, p.full_name, u.email, 'Profissional'),
      'email', u.email,
      'is_founder', (founder is not null and m.user_id = founder),
      'created_at', m.created_at
    ) order by
      case when founder is not null and m.user_id = founder then 0 else 1 end,
      case m.role when 'owner' then 0 when 'partner' then 1 when 'associate' then 2 else 3 end,
      coalesce(m.ownership_percent, 0) desc,
      coalesce(s.display_name, p.full_name, '')
    )
    from public.shop_members m
    left join public.staff s on s.id = m.staff_id
    left join public.profiles p on p.id = m.user_id
    left join auth.users u on u.id = m.user_id
    where m.barbershop_id = p_shop_id
  ), '[]'::jsonb);
end;
$function$;
CREATE OR REPLACE FUNCTION public.shop_add_member(p_shop_id uuid, p_user_id uuid, p_role shop_member_role, p_ownership_percent numeric DEFAULT NULL::numeric, p_display_name text DEFAULT NULL::text, p_staff_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  mode text;
  memberid uuid;
  request_id uuid;
  is_override boolean;
  can_propose boolean;
begin
  is_override := public.is_platform_admin() or public.is_account_manager_of(p_shop_id);

  if not is_override and not public.shop_can_manage_team(p_shop_id) then
    raise exception 'Sem permissão para mudar a equipe' using errcode='42501';
  end if;
  if not is_override
     and not public.has_shop_member_role(
       p_shop_id, array['owner', 'partner']::public.shop_member_role[]
     ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  mode := public.shop_governance_mode(p_shop_id);

  if is_override or public.can_apply_protected_change(p_shop_id) then
    memberid := public.apply_add_shop_member(
      p_shop_id, p_user_id, p_role, p_ownership_percent, p_display_name, p_staff_id
    );
    return jsonb_build_object('status', 'applied', 'member_id', memberid);
  end if;

  -- A sociedade igualitária decide a mudança de vínculo em conjunto.
  can_propose := mode in ('equal', 'majority');
  if not can_propose then
    raise exception 'Somente quem aplica mudanças protegidas pode convidar nesta sociedade'
      using errcode = '42501';
  end if;

  insert into public.shop_change_requests (
    barbershop_id, requested_by, kind, payload, source, checklist
  ) values (
    p_shop_id,
    auth.uid(),
    'member.add',
    jsonb_build_object(
      'user_id', p_user_id,
      'role', p_role,
      'ownership_percent', p_ownership_percent,
      'display_name', p_display_name,
      'staff_id', p_staff_id,
      'summary', coalesce(nullif(trim(p_display_name), ''), 'Novo membro')
    ),
    'society',
    jsonb_build_array(jsonb_build_object(
      'kind', 'member.add',
      'summary', coalesce(nullif(trim(p_display_name), ''), 'Convidar membro')
    ))
  )
  returning id into request_id;

  return jsonb_build_object('status', 'pending', 'request_id', request_id);
end;
$function$;
CREATE OR REPLACE FUNCTION public.shop_update_member(p_shop_id uuid, p_member_id uuid, p_role shop_member_role DEFAULT NULL::shop_member_role, p_ownership_percent numeric DEFAULT NULL::numeric, p_active boolean DEFAULT NULL::boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  mode text;
  memberid uuid;
  request_id uuid;
  is_override boolean;
  target public.shop_members;
begin
  is_override := public.is_platform_admin() or public.is_account_manager_of(p_shop_id);

  if not is_override and not public.shop_can_manage_team(p_shop_id) then
    raise exception 'Sem permissão para mudar a equipe' using errcode='42501';
  end if;
  if not is_override
     and not public.has_shop_member_role(
       p_shop_id, array['owner', 'partner']::public.shop_member_role[]
     ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select * into target
  from public.shop_members
  where id = p_member_id and barbershop_id = p_shop_id;

  if target.id is null then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;

  -- Bloqueio imediato do fundador (também na proposta).
  if public.is_shop_founder(p_shop_id, target.user_id) then
    if (p_role is not null and p_role not in ('owner', 'partner'))
       or p_active is false then
      raise exception 'O fundador não pode ser rebaixado ou desativado. Transfira a fundação antes.'
        using errcode = '42501';
    end if;
  end if;

  if is_override or public.can_apply_protected_change(p_shop_id) then
    memberid := public.apply_update_shop_member(
      p_shop_id, p_member_id, p_role, p_ownership_percent, p_active
    );
    return jsonb_build_object('status', 'applied', 'member_id', memberid);
  end if;

  mode := public.shop_governance_mode(p_shop_id);
  if mode not in ('equal', 'majority') then
    raise exception 'Somente quem aplica mudanças protegidas pode alterar papéis'
      using errcode = '42501';
  end if;

  insert into public.shop_change_requests (
    barbershop_id, requested_by, kind, payload, source, checklist
  ) values (
    p_shop_id,
    auth.uid(),
    'member.update',
    jsonb_build_object(
      'id', p_member_id,
      'role', p_role,
      'ownership_percent', p_ownership_percent,
      'active', p_active,
      'summary', 'Alterar papel ou participação'
    ),
    'society',
    jsonb_build_array(jsonb_build_object(
      'kind', 'member.update',
      'summary', 'Alterar papel ou participação societária'
    ))
  )
  returning id into request_id;

  return jsonb_build_object('status', 'pending', 'request_id', request_id);
end;
$function$;
CREATE OR REPLACE FUNCTION public.set_shop_custom_domain(p_shop_id uuid, p_domain text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  domain text := public.normalize_hostname(p_domain);
  base text := public.app_platform_base_host();
  token text;
  prev public.barbershops;
begin
  if auth.uid() is null then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not (
    public.is_platform_admin()
    or (public.has_shop_member_role(p_shop_id, array['owner', 'partner']::public.shop_member_role[])
        and public.shop_can_manage_operations(p_shop_id))
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if domain is null then
    raise exception 'Informe o domínio' using errcode = '22023';
  end if;
  if domain = base or domain like '%.' || base then
    raise exception 'Use um domínio próprio, não o subdomínio da plataforma' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.barbershops b
    where b.custom_domain = domain and b.id <> p_shop_id
  ) then
    raise exception 'Este domínio já está em uso por outra barbearia' using errcode = '23505';
  end if;

  select * into prev from public.barbershops where id = p_shop_id;
  if prev.id is null then raise exception 'Shop not found' using errcode = 'P0002'; end if;

  -- Same domain: keep existing token so DNS TXT already published keeps working.
  if prev.custom_domain = domain and coalesce(prev.domain_verify_token, '') <> '' then
    token := prev.domain_verify_token;
  else
    token := encode(gen_random_bytes(16), 'hex');
  end if;

  update public.barbershops set
    custom_domain = domain,
    custom_domain_status = case
      when prev.custom_domain = domain and prev.custom_domain_status = 'active' then 'active'::public.shop_domain_status
      else 'pending_dns'::public.shop_domain_status
    end,
    domain_verify_token = token,
    domain_verified_at = case
      when prev.custom_domain = domain and prev.custom_domain_status = 'active' then prev.domain_verified_at
      else null
    end,
    domain_last_error = null,
    updated_at = now()
  where id = p_shop_id;

  return public.get_shop_domain_settings(p_shop_id);
end;
$function$;
CREATE OR REPLACE FUNCTION public.clear_shop_custom_domain(p_shop_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not (
    public.is_platform_admin()
    or (public.has_shop_member_role(p_shop_id, array['owner', 'partner']::public.shop_member_role[])
        and public.shop_can_manage_operations(p_shop_id))
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  update public.barbershops set
    custom_domain = null,
    custom_domain_status = 'none',
    domain_verify_token = null,
    domain_verified_at = null,
    domain_last_error = null,
    updated_at = now()
  where id = p_shop_id;

  return public.get_shop_domain_settings(p_shop_id);
end;
$function$;
CREATE OR REPLACE FUNCTION public.loyalty_can_manage(p_shop_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select auth.uid() is not null and (
    public.is_platform_admin()
    or (public.has_shop_member_role(p_shop_id, array['owner', 'partner']::public.shop_member_role[])
        and public.shop_can_manage_operations(p_shop_id))
  )
$function$;

-- Cada operação tem um escopo explícito. Mudanças de participação e convites seguem
-- a decisão societária. Gerentes de conta continuam sujeitos à aprovação do dono.
create or replace function public.shop_routine_permission(p_kind text)
returns text language sql immutable set search_path=public,pg_temp as $$
  select case
    when p_kind in ('service.create','service.update','service.toggle','service.delete') then 'manage_services'
    when p_kind in ('staff.create','staff.update','staff.toggle','staff.delete') then 'manage_team'
    when p_kind in ('hours.replace','availability.create','availability.delete','settings.operational','shop.timezone') then 'manage_operations'
  end
$$;
revoke all on function public.shop_routine_permission(text) from public,anon,authenticated;

-- A autorização interna usada pelos gatilhos expira ao sair da função, inclusive em lote.
alter function public.apply_shop_change(uuid,text,jsonb) set app.approved_shop_change='on';
revoke all on function public.apply_shop_change(uuid,text,jsonb) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.request_shop_change(p_shop_id uuid, p_kind text, p_payload jsonb, p_source text DEFAULT 'society'::text, p_ttl_minutes integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  request_id uuid;
  mode text;
  ttl int;
  is_mgr boolean := false;
  required_key text:=public.shop_routine_permission(p_kind);
  checklist jsonb;
begin
  -- p_source fica na assinatura por compatibilidade, mas é ignorado: 'account_manager' só
  -- para o gerente de conta e 'majority_log' só no registro automático abaixo.
  is_mgr := public.is_account_manager_of(p_shop_id);
  if auth.uid() is null or p_shop_id is null or p_kind is null or
      (required_key is null and p_kind not in ('member.add','member.update')) then
    raise exception 'Alteração indisponível' using errcode='42501';
  end if;
  if not public.is_platform_admin() and not is_mgr then
    if not public.shop_permission_granted(p_shop_id,coalesce(required_key,'manage_team'))
      or (p_kind in ('member.add','member.update','shop.timezone') and
        not public.has_shop_member_role(p_shop_id,array['owner','partner']::public.shop_member_role[])) then
      raise exception 'Sem permissão nesta área' using errcode='42501';
    end if;
  end if;
  if p_kind='availability.create' and nullif(p_payload->>'staff_id','') is not null
    and not exists (select from public.staff where barbershop_id=p_shop_id and id=(p_payload->>'staff_id')::uuid) then
    raise exception 'Profissional de outra loja' using errcode='42501';
  end if;
  if p_kind='staff.delete' and exists (select from public.shop_members
    where barbershop_id=p_shop_id and active and staff_id=(p_payload->>'id')::uuid) then
    raise exception 'Primeiro encerre o vínculo na equipe' using errcode='42501';
  end if;

  mode := public.shop_governance_mode(p_shop_id);
  checklist := coalesce(p_payload->'checklist', jsonb_build_array(
    jsonb_build_object('kind', p_kind, 'summary', coalesce(p_payload->>'summary', p_kind))
  ));

  -- Gerente de conta sempre cria pedido com TTL 30 min.
  if is_mgr and not public.is_platform_admin() then
    ttl := coalesce(p_ttl_minutes, 30);
    insert into public.shop_change_requests(
      barbershop_id, requested_by, kind, payload, source, expires_at, checklist
    ) values (
      p_shop_id, auth.uid(), p_kind, p_payload, 'account_manager',
      now() + make_interval(mins => ttl), checklist
    ) returning id into request_id;
    return jsonb_build_object(
      'status', 'pending',
      'request_id', request_id,
      'expires_at', now() + make_interval(mins => ttl)
    );
  end if;

  if required_key is not null or public.can_apply_protected_change(p_shop_id) then
    perform public.apply_shop_change(p_shop_id, p_kind, p_payload);
    -- Guarda o registro sem transformar a edição de rotina em um pedido de aprovação.
    insert into public.shop_change_requests(
      barbershop_id, requested_by, kind, payload, status, source, checklist,
      decided_at, applied_at, approved_by
    ) values (
      p_shop_id, auth.uid(), p_kind, p_payload, 'approved', 'majority_log', checklist,
      now(), now(), auth.uid()
    );
    return jsonb_build_object('status', 'applied');
  end if;

  -- Mudanças protegidas da sociedade igualitária ainda requerem decisão dos outros donos.
  if mode not in ('equal', 'majority') then
    raise exception 'Somente o sócio majoritário pode realizar esta mudança' using errcode='42501';
  end if;

  ttl := p_ttl_minutes; -- sociedade sem TTL por padrão
  insert into public.shop_change_requests(
    barbershop_id, requested_by, kind, payload, source, expires_at, checklist
  ) values (
    p_shop_id, auth.uid(), p_kind, p_payload, 'society',
    case when ttl is null then null else now() + make_interval(mins => ttl) end,
    checklist
  ) returning id into request_id;

  return jsonb_build_object('status', 'pending', 'request_id', request_id);
end;
$function$;
CREATE OR REPLACE FUNCTION public.decide_shop_change(p_request_id uuid, p_approve boolean, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  req public.shop_change_requests;
  remaining int;
  result_status text;
  mode text;
begin
  select * into req from public.shop_change_requests where id = p_request_id for update;
  if req.id is null or req.status <> 'pending' then
    raise exception 'Pending request not found';
  end if;
  if auth.uid() is null or public.shop_member_minority(public.current_shop_member(req.barbershop_id)) then
    raise exception 'Sem permissão de decisão' using errcode='42501';
  end if;
  if req.requested_by = auth.uid() then
    raise exception 'O solicitante não pode aprovar o próprio pedido' using errcode='42501';
  end if;
  if not public.has_shop_member_role(
    req.barbershop_id, array['owner','partner']::public.shop_member_role[]
  ) then
    raise exception 'Not allowed' using errcode='42501';
  end if;

  if p_approve is null then
    raise exception 'Informe uma decisão' using errcode='22023';
  end if;
  if req.expires_at is not null and req.expires_at < now() then
    update public.shop_change_requests
      set status = 'expired', decided_at = now()
      where id = req.id;
    return jsonb_build_object('status', 'expired');
  end if;
  if not public.shop_permission_granted(req.barbershop_id,
      coalesce(public.shop_routine_permission(req.kind),case when req.kind='identity.update'
        then 'manage_operations' else 'manage_team' end)) then
    raise exception 'Sem permissão nesta área' using errcode='42501';
  end if;
  mode := public.shop_governance_mode(req.barbershop_id);

  -- Pedidos do gerente: qualquer dono/co-dono com poder de aplicar (ou majoritário) aprova.
  if req.source = 'account_manager' then
    if not public.can_apply_protected_change(req.barbershop_id)
       and mode = 'equal' then
      -- igualitário: qualquer outro co-dono pode aprovar (um basta para AM)
      null;
    elsif not public.can_apply_protected_change(req.barbershop_id) and mode <> 'equal' then
      raise exception 'Somente o sócio majoritário pode aprovar' using errcode='42501';
    end if;
  elsif mode = 'equal' then
    null; -- peer approve
  elsif mode = 'majority' then
    if not public.can_apply_protected_change(req.barbershop_id) then
      raise exception 'Somente o sócio majoritário pode aprovar' using errcode='42501';
    end if;
  else
    raise exception 'A sociedade não exige mais aprovação';
  end if;

  insert into public.shop_change_approvals(request_id, user_id, approved, note)
  values (req.id, auth.uid(), p_approve, nullif(trim(p_note), ''))
  on conflict (request_id, user_id) do update
    set approved = excluded.approved, note = excluded.note, decided_at = now();

  if not p_approve then
    update public.shop_change_requests
      set status = 'rejected', approved_by = auth.uid(),
          decision_note = nullif(trim(p_note), ''), decided_at = now()
      where id = req.id;
    return jsonb_build_object('status', 'rejected');
  end if;

  if req.source = 'account_manager' or mode = 'majority' then
    remaining := 0;
  else
    select count(*) into remaining from public.shop_members sm
    where sm.barbershop_id = req.barbershop_id and sm.active and sm.role in ('owner','partner')
      and sm.user_id <> req.requested_by
      and not exists (
        select 1 from public.shop_change_approvals a
        where a.request_id = req.id and a.user_id = sm.user_id and a.approved
      );
  end if;

  if remaining > 0 then
    return jsonb_build_object('status', 'pending', 'remaining_approvals', remaining);
  end if;

  if req.kind = 'identity.update' then
    perform public.apply_managed_brand_request(req);
  else
    perform public.apply_shop_change(req.barbershop_id, req.kind, req.payload);
  end if;
  result_status := 'approved';
  update public.shop_change_requests
    set status = 'approved', approved_by = auth.uid(),
        decision_note = nullif(trim(p_note), ''), decided_at = now(), applied_at = now()
    where id = req.id;
  return jsonb_build_object('status', result_status, 'remaining_approvals', 0);
end;
$function$;


alter function public.apply_add_shop_member(uuid,uuid,public.shop_member_role,numeric,text,uuid)
  set app.approved_shop_change='on';
alter function public.apply_update_shop_member(uuid,uuid,public.shop_member_role,numeric,boolean)
  set app.approved_shop_change='on';
revoke all on function public.apply_add_shop_member(uuid,uuid,public.shop_member_role,numeric,text,uuid),
  public.apply_update_shop_member(uuid,uuid,public.shop_member_role,numeric,boolean) from public,anon,authenticated;

-- Defesa complementar para gravação direta nas tabelas e operações de mais de uma linha.
create or replace function public.guard_protected_shop_change()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare
  sid uuid:=coalesce(new.barbershop_id,old.barbershop_id);
  mine uuid; subject uuid; required_key text; own_key text;
begin
  if auth.uid() is null or public.is_platform_admin()
    or current_setting('app.approved_shop_change',true)='on' then return coalesce(new,old); end if;
  if public.is_account_manager_of(sid) or (tg_op='UPDATE' and new.barbershop_id is distinct from old.barbershop_id)
     or public.shop_member_minority(public.current_shop_member(sid)) then
    raise exception 'Esta área permite apenas consulta' using errcode='42501';
  end if;
  mine:=public.current_staff_id(sid);
  if tg_table_name='staff' then
    if tg_op='UPDATE' and (new.id is distinct from old.id or new.user_id is distinct from old.user_id) then
      raise exception 'Vínculo protegido' using errcode='42501';
    end if;
    if tg_op='UPDATE' and old.id=mine and new.active=old.active then return new; end if;
    required_key:='manage_team';
  elsif tg_table_name in ('staff_services','availability_blocks','availability_block_rules') then
    subject:=coalesce(new.staff_id,old.staff_id);
    if subject is not null and tg_op<>'DELETE' and not exists (
        select from public.staff where id=subject and barbershop_id=sid) then
      raise exception 'Profissional de outra loja' using errcode='42501';
    end if;
    if tg_op='UPDATE' and new.staff_id is distinct from old.staff_id then
      raise exception 'Não é possível mover o vínculo' using errcode='42501';
    end if;
    if tg_table_name='staff_services' then
      if tg_op<>'DELETE' and not exists (
          select from public.services where id=new.service_id and barbershop_id=sid) then
        raise exception 'Serviço de outra loja' using errcode='42501';
      end if;
      own_key:='manage_own_services'; required_key:='manage_services';
    else
      own_key:='manage_own_blocks'; required_key:='manage_operations';
    end if;
    if subject=mine and public.shop_permission_granted(sid,own_key) then return coalesce(new,old); end if;
  elsif tg_table_name='services' then required_key:='manage_services';
  elsif tg_table_name in ('business_hours','barbershop_settings') then required_key:='manage_operations';
  end if;
  if required_key is null or not public.shop_permission_granted(sid,required_key) then
    raise exception 'Sem permissão nesta área' using errcode='42501';
  end if;
  return coalesce(new,old);
end $$;
create trigger guard_repeating_blocks before insert or update or delete on public.availability_block_rules
  for each row execute function public.guard_protected_shop_change();

-- Mantém a gravação de horários para o titular mesmo quando também tem o papel antigo.
-- A verificação olha a permissão atual, sem restaurar os demais poderes de shop_admin.
create policy business_hours_for_manager on public.business_hours for update to authenticated
  using (public.can_apply_protected_change(barbershop_id) and public.shop_can_manage_operations(barbershop_id))
  with check (public.can_apply_protected_change(barbershop_id) and public.shop_can_manage_operations(barbershop_id));

-- As pausas recorrentes do estabelecimento também aceitam os responsáveis autorizados.
create policy routine_blocks on public.availability_block_rules for all to authenticated
  using (public.shop_can_manage_operations(barbershop_id))
  with check (public.shop_can_manage_operations(barbershop_id));

CREATE OR REPLACE FUNCTION public.suggest_partner_catalog(p_shop_id uuid, p_service_id uuid, p_price_cents integer, p_duration_minutes integer, p_display_name text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  mine uuid;
  peer record;
  created int := 0;
begin
  mine := public.current_staff_id(p_shop_id);
  if mine is null or not public.shop_can_manage_own_services(p_shop_id) or not public.has_shop_member_role(
    p_shop_id, array['associate']::public.shop_member_role[]
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  for peer in
    select sm.staff_id
    from public.shop_members sm
    where sm.barbershop_id = p_shop_id
      and sm.active
      and sm.role = 'associate'
      and sm.staff_id <> mine
  loop
    insert into public.partner_catalog_suggestions (
      barbershop_id, from_staff_id, to_staff_id, service_id,
      proposed_price_cents, proposed_duration_minutes, proposed_display_name
    ) values (
      p_shop_id, mine, peer.staff_id, p_service_id,
      p_price_cents, p_duration_minutes, nullif(trim(p_display_name), '')
    );
    created := created + 1;
  end loop;

  return jsonb_build_object('ok', true, 'created', created);
end;
$function$;
CREATE OR REPLACE FUNCTION public.decide_partner_catalog_suggestion(p_suggestion_id uuid, p_accept boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  sug public.partner_catalog_suggestions%rowtype;
  mine uuid;
begin
  select * into sug from public.partner_catalog_suggestions where id = p_suggestion_id for update;
  if sug.id is null or sug.status <> 'pending' then
    raise exception 'Sugestão não encontrada' using errcode = 'P0002';
  end if;
  mine := public.current_staff_id(sug.barbershop_id);
  if mine is null or not public.shop_can_manage_own_services(sug.barbershop_id) or (sug.to_staff_id is not null and sug.to_staff_id <> mine) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if p_accept then
    insert into public.staff_services (
      barbershop_id, staff_id, service_id, display_name, duration_minutes, price_cents, active
    ) values (
      sug.barbershop_id, mine, sug.service_id, sug.proposed_display_name,
      sug.proposed_duration_minutes, sug.proposed_price_cents, true
    )
    on conflict (staff_id, service_id) do update
      set display_name = excluded.display_name,
          duration_minutes = excluded.duration_minutes,
          price_cents = excluded.price_cents,
          active = true,
          updated_at = now();
    update public.partner_catalog_suggestions
      set status = 'accepted', decided_at = now()
      where id = sug.id;
    return jsonb_build_object('status', 'accepted');
  end if;

  update public.partner_catalog_suggestions
    set status = 'dismissed', decided_at = now()
    where id = sug.id;
  return jsonb_build_object('status', 'dismissed');
end;
$function$;

-- Ao montar novas cópias da agenda no Google, conferir a permissão de quem as recebe,
-- inclusive quando a transação foi iniciada pelo cliente ou por outra pessoa da equipe.
CREATE OR REPLACE FUNCTION public.google_push_recipients(p_appointment_id uuid)
 RETURNS TABLE(user_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select distinct c.user_id
  from public.appointments a
  join public.google_connections c
    on c.push_scope in ('mine', 'shop')
   and coalesce(trim(c.selected_calendar_id), '') <> ''
  where a.id = p_appointment_id
    and exists (
      select 1
      from public.shop_members sm
      where sm.barbershop_id = a.barbershop_id
        and sm.user_id = c.user_id
        and sm.active
        and (
          sm.staff_id = a.staff_id
          or (c.push_scope = 'shop' and sm.role in ('owner', 'partner')
            and coalesce((select (ma.overrides->>'view_agenda_all')::boolean
              from public.shop_member_access ma where ma.member_id=sm.id),
              public.shop_role_permission_value(sm.barbershop_id,sm.role,'view_agenda_all')))
        )
    );
$function$;
CREATE OR REPLACE FUNCTION public.set_google_calendar_push(p_scope text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_queued int := 0;
  appt record;
begin
  if v_uid is null then
    raise exception 'Entre novamente para continuar.' using errcode = '42501';
  end if;
  if p_scope not in ('off', 'mine', 'shop') then
    raise exception 'Opção de cópia inválida.';
  end if;
  if p_scope = 'shop' and not exists (
    select 1 from public.shop_members
    where user_id = v_uid and active and role in ('owner', 'partner')
      and public.can_view_full_shop(barbershop_id)
  ) then
    raise exception 'Só dono ou sócio pode copiar todos os atendimentos da barbearia.' using errcode = '42501';
  end if;

  update public.google_connections
  set push_scope = p_scope, updated_at = now()
  where user_id = v_uid;
  if not found then
    raise exception 'Conecte o Google primeiro.';
  end if;

  -- Reavalia os horários futuros: entram os novos, saem os que deixaram de valer.
  for appt in
    select a.id
    from public.appointments a
    where a.starts_at > now()
      and (
        exists (
          select 1 from public.shop_members sm
          where sm.barbershop_id = a.barbershop_id and sm.user_id = v_uid and sm.active
        )
        or exists (
          select 1 from public.google_calendar_pushes p
          where p.appointment_id = a.id and p.user_id = v_uid
        )
      )
  loop
    perform public.queue_google_calendar_push(appt.id);
    v_queued := v_queued + 1;
  end loop;

  return jsonb_build_object('ok', true, 'push_scope', p_scope, 'reviewed', v_queued);
end;
$function$;

-- O valor orçado ficava também no registro de presença. Comparação explícita evita
-- autorizar terceiros quando o atendimento de balcão não tem conta de cliente.
create or replace function public.get_appointment_attendance(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public,pg_temp as $$
declare a public.appointments; facts jsonb;
begin
  select * into a from public.appointments where id=p_id;
  if auth.uid() is null or a.id is null or (a.customer_id is distinct from auth.uid()
        and not public.shop_can_act_on_appointment(a.barbershop_id,a.staff_id)) then
    raise exception 'Sem acesso ao atendimento' using errcode='P0001';
  end if;
  select to_jsonb(f) into facts from public.appointment_facts f where f.appointment_id=p_id;
  if a.customer_id is distinct from auth.uid() and
     (not public.shop_permission_granted(a.barbershop_id,'view_money') or
       (a.staff_id is distinct from public.current_staff_id(a.barbershop_id)
        and not public.shop_can_view_financials(a.barbershop_id))) then
    facts:=facts-'quoted_price_cents';
  end if;
  return coalesce(facts,'{}'::jsonb);
end $$;

revoke execute on function public.shop_role_permission_value(uuid,public.shop_member_role,text)
  from authenticated,anon,public;

-- A consulta de pontos usa a mesma carteira de clientes da agenda. A movimentação bruta
-- permanece com o próprio cliente e a equipe com acesso à loja inteira.
create policy loyalty_accounts_scope on public.loyalty_accounts as restrictive for select to authenticated
  using (user_id=auth.uid() or public.can_view_full_shop(barbershop_id));
create policy loyalty_ledger_scope on public.loyalty_ledger as restrictive for select to authenticated
  using (user_id=auth.uid() or public.can_view_full_shop(barbershop_id));
create policy loyalty_redemptions_scope on public.loyalty_redemptions as restrictive for select to authenticated
  using (user_id=auth.uid() or public.can_view_full_shop(barbershop_id));

create or replace function public.list_shop_loyalty_customers(
  p_shop_id uuid, p_search text default null, p_limit int default 50
) returns table (
  user_id uuid, full_name text, points int, lifetime_points int, updated_at timestamptz
)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not public.loyalty_can_staff(p_shop_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select la.user_id, coalesce(p.full_name, ''), la.points, la.lifetime_points, la.updated_at
    from public.loyalty_accounts la
    left join public.profiles p on p.id = la.user_id
    where la.barbershop_id = p_shop_id
      and public.shop_client_visible(p_shop_id,la.user_id,null)
      and (q is null or p.full_name ilike '%' || q || '%')
    order by la.lifetime_points desc, la.updated_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 200));
end $$;

revoke all on function public.list_shop_loyalty_customers(uuid, text, int) from public, anon;
grant execute on function public.list_shop_loyalty_customers(uuid, text, int) to authenticated;

create or replace function public.list_shop_loyalty_redemptions(
  p_shop_id uuid, p_status text default 'pending'
) returns table (
  id uuid, user_id uuid, full_name text, reward_name text, cost_points int, status text,
  created_at timestamptz, expires_at timestamptz, resolved_at timestamptz
)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.loyalty_can_staff(p_shop_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform public.loyalty_expire_redemptions(p_shop_id);
  return query
    select r.id, r.user_id, coalesce(p.full_name, ''), r.reward_name, r.cost_points, r.status,
      r.created_at, r.expires_at, r.resolved_at
    from public.loyalty_redemptions r
    left join public.profiles p on p.id = r.user_id
    where r.barbershop_id = p_shop_id
      and public.shop_client_visible(p_shop_id,r.user_id,null)
      and (p_status is null or r.status = p_status)
    order by r.created_at desc
    limit 200;
end $$;

revoke all on function public.list_shop_loyalty_redemptions(uuid, text) from public, anon;
grant execute on function public.list_shop_loyalty_redemptions(uuid, text) to authenticated;

create or replace function public.resolve_loyalty_redemption(p_redemption_id uuid, p_action text)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r public.loyalty_redemptions;
  is_staff boolean;
begin
  if auth.uid() is null then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into r from public.loyalty_redemptions where id = p_redemption_id for update;
  if r.id is null then raise exception 'Resgate não encontrado' using errcode = 'P0002'; end if;
  is_staff := public.loyalty_can_staff(r.barbershop_id)
    and public.shop_client_visible(r.barbershop_id,r.user_id,null)
    and not public.shop_member_minority(public.current_shop_member(r.barbershop_id));
  if p_action is null or p_action not in ('fulfill', 'cancel') then
    raise exception 'Ação inválida' using errcode = '22023';
  end if;
  if p_action = 'fulfill' and not is_staff then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_action = 'cancel' and not is_staff and r.user_id <> auth.uid() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if r.status <> 'pending' then
    return r.status;
  end if;
  if r.expires_at <= now() then
    perform public.loyalty_expire_redemptions(r.barbershop_id);
    return 'expired';
  end if;

  if p_action = 'fulfill' then
    update public.loyalty_redemptions
      set status = 'fulfilled', resolved_at = now(), resolved_by = auth.uid()
      where id = r.id;
    return 'fulfilled';
  end if;

  update public.loyalty_redemptions
    set status = 'cancelled', resolved_at = now(), resolved_by = auth.uid()
    where id = r.id;
  insert into public.loyalty_ledger (user_id, barbershop_id, delta, reason, redemption_id, actor_id, note)
  values (r.user_id, r.barbershop_id, r.cost_points, 'reward_refunded', r.id, auth.uid(), 'cancelled');
  update public.loyalty_accounts set points = points + r.cost_points, updated_at = now()
  where user_id = r.user_id and barbershop_id = r.barbershop_id;
  return 'cancelled';
end $$;

revoke all on function public.resolve_loyalty_redemption(uuid, text) from public, anon;
grant execute on function public.resolve_loyalty_redemption(uuid, text) to authenticated;

-- A busca por telefone também respeita a carteira. O novo atendimento ainda pode ser
-- registrado e associado pelo banco, sem revelar uma ficha de outra pessoa na consulta.
create or replace function public.find_shop_client(p_shop_id uuid, p_whatsapp text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_number text;
  v_profile_id uuid;
  v_profile_name text;
  v_client public.shop_clients%rowtype;
  v_full boolean;
  v_visible boolean;
begin
  if auth.uid() is null or not public.shop_is_team(p_shop_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  v_full := public.can_view_full_shop(p_shop_id);
  v_number := public.normalize_br_whatsapp(p_whatsapp);
  if v_number is null then
    raise exception 'Informe um WhatsApp válido com DDD' using errcode = '22023';
  end if;

  select p.id, p.full_name into v_profile_id, v_profile_name
  from public.profiles p
  where p.whatsapp_e164 = v_number
    and p.whatsapp_verified_at is not null
    and public.shop_has_customer(p_shop_id, p.id)
  limit 1;

  if v_profile_id is not null then
    select * into v_client from public.shop_clients sc
    where sc.barbershop_id = p_shop_id and sc.profile_id = v_profile_id;
    v_visible := v_full or public.shop_client_visible(p_shop_id, v_profile_id, null);
    if not v_visible then return jsonb_build_object('kind','none','whatsapp',v_number); end if;
    return jsonb_build_object(
      'kind', 'account',
      'customer_id', v_profile_id,
      'shop_client_id', v_client.id,
      'name', v_profile_name,
      'nickname', case when v_visible then v_client.nickname else null end,
      'whatsapp', v_number,
      'recurring', v_visible and exists (
        select 1 from public.booking_series bs
        where bs.barbershop_id = p_shop_id and bs.customer_id = v_profile_id and bs.active
          and (v_full or bs.staff_id=public.current_staff_id(p_shop_id))),
      'limited', not v_visible
    );
  end if;

  select * into v_client from public.shop_clients sc
  where sc.barbershop_id = p_shop_id and sc.whatsapp_e164 = v_number and sc.profile_id is null;
  if v_client.id is not null then
    v_visible := v_full or public.shop_client_visible(p_shop_id, null, v_client.id);
    if not v_visible then return jsonb_build_object('kind','none','whatsapp',v_number); end if;
    return jsonb_build_object(
      'kind', 'manual',
      'customer_id', null,
      'shop_client_id', v_client.id,
      'name', v_client.full_name,
      'nickname', case when v_visible then v_client.nickname else null end,
      'whatsapp', v_number,
      'notify_whatsapp', v_client.notify_whatsapp,
      'recurring', false,
      'limited', not v_visible
    );
  end if;

  return jsonb_build_object('kind', 'none', 'whatsapp', v_number);
end;
$$;
