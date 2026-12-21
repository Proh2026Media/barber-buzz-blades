-- Depende de 20261219140000_permissoes_individuais.sql.
-- Sentido da regra: o vínculo que consulta → o profissional da agenda na mesma loja.
-- Nenhuma permissão de agenda delegada concede por si só o financeiro ou a carteira.
alter table public.shop_member_access
  add column agenda_default text check (agenda_default in ('private','availability','shared','manage')),
  add column agenda_levels jsonb not null default '{}' check (jsonb_typeof(agenda_levels)='object');

-- A função de resolução não é exposta à API. As chamadas públicas identificam a pessoa pelo JWT.
create function public.member_agenda_level(m public.shop_members, target uuid)
returns text language plpgsql stable security definer set search_path=public,pg_temp as $$
declare a public.shop_member_access; level_name text; legacy boolean;
begin
  if m.id is null or not m.active then return 'private'; end if;
  if target is not null and m.staff_id=target then return 'manage'; end if;
  select * into a from public.shop_member_access where member_id=m.id;
  legacy:=coalesce((a.overrides->>'view_agenda_all')::boolean,
    public.shop_role_permission_value(m.barbershop_id,m.role,'view_agenda_all'),false);
  level_name:=coalesce(a.agenda_levels->>target::text, a.agenda_default,
    case when legacy then 'manage'
         when m.role='associate' and not (coalesce(a.overrides,'{}') ? 'view_agenda_all') then 'availability'
         else 'private' end);
  if level_name='manage' and public.shop_member_minority(m) then return 'shared'; end if;
  return level_name;
end $$;
revoke all on function public.member_agenda_level(public.shop_members,uuid) from public,anon,authenticated;

-- O poder preexistente de ler fichas e agir sobre toda a loja cai quando há uma exceção
-- mais restritiva. Delegar gestão a uma ou mais agendas não concede acesso global.
create or replace function public.can_view_full_shop(p_shop_id uuid)
returns boolean language plpgsql stable security definer set search_path=public,pg_temp as $$
declare m public.shop_members;
begin
  if auth.uid() is null or p_shop_id is null then return false; end if;
  if public.is_platform_admin() or public.shop_legacy_access(p_shop_id) then return true; end if;
  m:=public.current_shop_member(p_shop_id);
  if m.id is null or not public.shop_permission_granted(p_shop_id,'view_agenda_all') then return false; end if;
  return public.member_agenda_level(m,null)='manage' and not exists(
    select from public.shop_member_access a cross join lateral jsonb_each_text(a.agenda_levels) x
    where a.member_id=m.id and x.value<>'manage');
end $$;

create or replace function public.shop_can_act_on_appointment(p_shop_id uuid,p_staff_id uuid)
returns boolean language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or p_shop_id is null then return false; end if;
  if p_staff_id is null then return public.can_view_full_shop(p_shop_id); end if;
  if not exists(select from public.staff s where s.barbershop_id=p_shop_id and s.id=p_staff_id
      and (s.active or s.id=public.current_staff_id(p_shop_id) or public.can_view_full_shop(p_shop_id)))
     then return false; end if;
  return public.is_platform_admin() or public.shop_legacy_access(p_shop_id)
    or public.member_agenda_level(public.current_shop_member(p_shop_id),p_staff_id)='manage';
end $$;

-- Invalida a escolha se o mesmo cartão for reatribuído a outra pessoa.
-- As exceções de quem consulta também são apagadas pelo gatilho reset_individual_access.
create function public.reset_agenda_target()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if tg_op='UPDATE' and (new.user_id,new.barbershop_id,new.active) is not distinct from
                         (old.user_id,old.barbershop_id,old.active) then return null; end if;
  update public.shop_member_access a
  set agenda_levels=agenda_levels-old.id::text,revision=gen_random_uuid(),updated_at=clock_timestamp()
  from public.shop_members m where m.id=a.member_id and m.barbershop_id=old.barbershop_id
    and a.agenda_levels ? old.id::text;
  return null;
end $$;
revoke all on function public.reset_agenda_target() from public,anon,authenticated;
create trigger reset_agenda_target after update of user_id,barbershop_id,active or delete on public.staff
  for each row execute function public.reset_agenda_target();

-- A configuração usa a mesma revisão, transação e caixa de avisos das demais permissões.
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
      'agenda_scopes',true,'view_agenda_all',public.can_view_full_shop(p_shop_id),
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
    'agenda',jsonb_build_object(
      'default',a.agenda_default, 'levels',coalesce(a.agenda_levels,'{}'::jsonb),
      'staff',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.display_name)
        order by s.display_name,s.id) from public.staff s where s.barbershop_id=p_shop_id
        and s.active and s.id is distinct from m.staff_id),'[]'::jsonb)),
    'defaults',base || jsonb_build_object('receive_admin_notices',m.role in ('owner','partner','associate')),
    'overrides',coalesce(a.overrides,'{}'::jsonb));
end $$;

create or replace function public.save_shop_member_permissions(
  p_shop_id uuid, p_member_id uuid, p_overrides jsonb, p_expected jsonb
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare before_save jsonb; k text; agenda jsonb; levels jsonb; base_level text;
  options constant text[]:=array['private','availability','shared','manage'];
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
  -- Painéis de versões anteriores preservam os níveis que não conhecem.
  agenda:=coalesce(p_overrides->'agenda',(before_save->'agenda')-'staff');
  p_overrides:=p_overrides-'agenda';
  levels:=agenda->'levels';
  base_level:=agenda->>'default';
  if jsonb_typeof(agenda) is distinct from 'object'
     or jsonb_typeof(levels) is distinct from 'object'
     or not (agenda ? 'default') or (agenda-'levels'-'default')<>'{}'::jsonb
     or base_level<>all(options) then
    raise exception 'Nível de agenda inválido' using errcode='22023';
  end if;
  -- Confere os alvos no cadastro atual, inclusive quando o painel está desatualizado.
  for k in select jsonb_object_keys(levels) order by 1 loop
    if (levels->>k) is null or levels->>k<>all(options) then
      raise exception 'Escolha de agenda inválida' using errcode='22023';
    end if;
    perform 1 from public.staff s where s.id::text=k and s.barbershop_id=p_shop_id
      and s.active and s.id::text is distinct from before_save->>'staff_id' for share;
    if not found then raise exception 'Agenda indisponível nesta loja' using errcode='42501'; end if;
  end loop;
  if (before_save->>'minority')::boolean and (base_level='manage'
      or exists(select from jsonb_each_text(levels) e where e.value='manage')) then
    raise exception 'Sócio sem maioria pode apenas consultar' using errcode='42501';
  end if;
  for k in select jsonb_object_keys(p_overrides) loop
    if not ((before_save->'defaults') ? k) or jsonb_typeof(p_overrides->k)<>'boolean'
       or (left(k,7)='manage_' and (before_save->>'minority')::boolean)
       or (k='receive_admin_notices' and before_save->>'role' in ('owner','partner')) then
      raise exception 'Permissão protegida ou inválida' using errcode='22023';
    end if;
  end loop;
  if p_overrides is distinct from before_save->'overrides'
      or agenda is distinct from ((before_save->'agenda')-'staff') then
    insert into public.shop_member_access(member_id,overrides,updated_by,agenda_default,agenda_levels)
      values(p_member_id,p_overrides,auth.uid(),base_level,levels)
      on conflict(member_id) do update set overrides=excluded.overrides,updated_by=auth.uid(),
        agenda_default=excluded.agenda_default,agenda_levels=excluded.agenda_levels,
        revision=gen_random_uuid(),updated_at=clock_timestamp();
  end if;
  return public.get_shop_member_permissions(p_shop_id,p_member_id);
end $$;


-- Uma linha por profissional, inclusive quando o dia está vazio. Usada também no filtro da tela.
create function public.visible_shop_agendas(p_shop_id uuid)
returns table(staff_id uuid, access_level text)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare m public.shop_members; unrestricted boolean;
begin
  if auth.uid() is null or not public.shop_is_team(p_shop_id) then
    raise exception 'Sem vínculo com a loja' using errcode='42501';
  end if;
  m:=public.current_shop_member(p_shop_id);
  unrestricted:=public.is_platform_admin() or public.shop_legacy_access(p_shop_id);
  return query with choices as materialized (
    select s.id, case when unrestricted then 'manage'
      else public.member_agenda_level(m,s.id) end as level_name
    from public.staff s where s.barbershop_id=p_shop_id
      and (s.active or s.id=m.staff_id or public.can_view_full_shop(p_shop_id))
  )
  select c.id,c.level_name from choices c where c.level_name<>'private';
end $$;
revoke all on function public.visible_shop_agendas(uuid) from public,anon,authenticated;

-- A projeção é feita no banco. Somente a própria agenda e a gestão podem receber
-- identificadores de atendimento. Compartilhar nomes não libera os contatos nem a ficha.
create or replace function public.get_shop_day_schedule(
  p_shop_id uuid, p_from timestamptz, p_to timestamptz
) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare mine uuid; global_access boolean; money boolean; finance boolean;
begin
  if auth.uid() is null or not public.shop_is_team(p_shop_id) then
    raise exception 'Sem vínculo com a loja' using errcode='42501';
  end if;
  mine:=public.current_staff_id(p_shop_id);
  global_access:=public.can_view_full_shop(p_shop_id);
  money:=public.shop_permission_granted(p_shop_id,'view_money');
  finance:=public.shop_can_view_financials(p_shop_id);

  return coalesce((
    with allowed as materialized (
      select v.*, (global_access or v.staff_id=mine) as client_access
      from public.visible_shop_agendas(p_shop_id) v
    )
    select jsonb_agg(
      jsonb_build_object('staff_id',a.staff_id,'staff_name',st.display_name,
        'starts_at',a.starts_at,'ends_at',a.ends_at) ||
      case when v.access_level='availability' then
        jsonb_build_object('visibility','busy','status','confirmed')
      else
        jsonb_build_object('status',a.status,'customer_name',coalesce(p.full_name,sc.full_name),
          'service_name',sv.name) ||
        case when v.access_level='shared' then jsonb_build_object('visibility','shared')
        else
          jsonb_build_object('visibility','full','id',a.id,'is_own',a.staff_id=mine,
            'price_cents',case when money and (a.staff_id=mine or finance)
              then coalesce(a.booked_price_cents,sv.price_cents) end) ||
          case when v.client_access then
            jsonb_build_object('series_id',a.series_id,'customer_id',a.customer_id,
              'shop_client_id',a.shop_client_id,'customer_nickname',coalesce(scp.nickname,sc.nickname),
              'has_account',case when a.customer_id is not null then true when a.shop_client_id is not null then false end,
              'booked_by_team',a.booked_by is not null and a.booked_by is distinct from a.customer_id,
              'series_kind',bs.kind,'series_interval_days',bs.interval_days,
              'customer_recurring',a.customer_id is not null and exists(
                select from public.booking_series x where x.barbershop_id=p_shop_id
                  and x.customer_id=a.customer_id and x.active and (global_access or x.staff_id=mine)))
          else '{}'::jsonb end
        end
      end order by a.starts_at,a.id)
    from allowed v join public.appointments a on a.staff_id=v.staff_id and a.barbershop_id=p_shop_id
    join public.staff st on st.id=a.staff_id and st.barbershop_id=p_shop_id
    join public.services sv on sv.id=a.service_id and sv.barbershop_id=p_shop_id
    left join public.profiles p on p.id=a.customer_id
    left join public.shop_clients sc on sc.id=a.shop_client_id and sc.barbershop_id=p_shop_id
    left join public.shop_clients scp on scp.barbershop_id=p_shop_id and scp.profile_id=a.customer_id
    left join public.booking_series bs on bs.id=a.series_id and bs.barbershop_id=p_shop_id
    where a.starts_at>=p_from and a.starts_at<p_to
      and (v.access_level='manage' or a.status<>'cancelled')
      and (v.access_level='manage' or a.status<>'reschedule_requested' or exists (
        select from public.slot_waits w where w.appointment_id=a.id and w.state in ('holding','exclusive')
          and (w.hold_until>now() or (w.customer_id is not null and w.claim_until>now()))))
  ),'[]'::jsonb);
end $$;

-- A API antiga get_team_schedule delega a get_shop_day_schedule. O painel atual recebe
-- escopo e horários no mesmo snapshot, inclusive nos dias sem reservas.
create function public.get_shop_agenda_view(p_shop_id uuid,p_from timestamptz,p_to timestamptz)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
  select jsonb_build_object(
    'levels',coalesce((select jsonb_object_agg(v.staff_id,v.access_level)
      from public.visible_shop_agendas(p_shop_id) v),'{}'::jsonb),
    'appointments',public.get_shop_day_schedule(p_shop_id,p_from,p_to))
$$;
revoke all on function public.get_shop_agenda_view(uuid,timestamptz,timestamptz) from public,anon;
grant execute on function public.get_shop_agenda_view(uuid,timestamptz,timestamptz) to authenticated;

-- Bloqueios privados não aparecem. Nos demais, só o responsável ou a gestão
-- geral recebem o motivo da pausa e o vínculo com a regra de repetição.
create or replace function public.list_shop_blocks(p_shop_id uuid,p_from timestamptz default now())
returns table (id uuid,barbershop_id uuid,staff_id uuid,starts_at timestamptz,ends_at timestamptz,
  reason text,created_at timestamptz,staff_display_name text,rule_id uuid)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_full boolean; v_own uuid;
begin
  if auth.uid() is null or not public.shop_is_team(p_shop_id) then
    raise exception 'Sem vínculo com a loja' using errcode='42501';
  end if;
  v_full:=public.can_view_full_shop(p_shop_id);
  v_own:=public.current_staff_id(p_shop_id);
  return query
    select b.id,b.barbershop_id,b.staff_id,b.starts_at,b.ends_at,
      case when v_full or b.staff_id is null or b.staff_id=v_own then b.reason end,
      b.created_at,case when v_full or b.staff_id=v_own then s.display_name end,
      case when v_full or b.staff_id is null or b.staff_id=v_own then b.rule_id end
    from public.availability_blocks b
    left join public.visible_shop_agendas(p_shop_id) v on v.staff_id=b.staff_id
    left join public.staff s on s.id=b.staff_id and s.barbershop_id=p_shop_id
    where b.barbershop_id=p_shop_id and b.ends_at>=coalesce(p_from,now())
      and (b.staff_id is null or v.staff_id is not null)
    order by b.starts_at;
end $$;

-- Mantém as regras de validação, prazo e vínculo de cliente instaladas em cada função.
-- A autorização para marcar pelo painel é por agenda. O restante do corpo continua com
-- o escopo de carteira original. Se a assinatura ou o trecho mudar, toda a migração aborta.
do $patch$
declare x record; original text; revised text;
begin
  for x in select * from (values
    ('public.book_for_client(uuid,uuid,uuid,timestamptz,uuid,uuid,text,text,text,boolean)'::regprocedure,
     'if v_staff is distinct from v_mine and not v_full then',
     'if not public.shop_can_act_on_appointment(p_shop_id,v_staff) then'),
    ('public.get_team_slots(uuid,uuid,uuid,date)'::regprocedure,
     'if not v_full and p_staff_id is distinct from public.current_staff_id(p_shop_id) then',
     'if p_staff_id is null or not public.shop_can_act_on_appointment(p_shop_id,p_staff_id) then')
  ) as edits(fn,expected,replacement) loop
    original:=pg_get_functiondef(x.fn);
    if array_length(string_to_array(original,x.expected),1)<>2 then
      raise exception 'Versão inesperada de %, interrompendo a instalação',x.fn;
    end if;
    revised:=replace(original,x.expected,x.replacement);
    execute replace(revised,'Você só pode marcar horários na sua própria agenda.',
      'Você não tem permissão para marcar nesta agenda.');
  end loop;
end $patch$;

-- Nem a cópia para um calendário Google já conectado pode recuperar uma agenda restrita.
create or replace function public.google_push_recipients(p_appointment_id uuid)
returns table(user_id uuid) language sql stable security definer set search_path=public,pg_temp as $$
  select distinct c.user_id
  from public.appointments a
  join public.google_connections c on c.push_scope in ('mine','shop')
    and coalesce(trim(c.selected_calendar_id),'')<>''
  join public.shop_members sm on sm.barbershop_id=a.barbershop_id and sm.user_id=c.user_id and sm.active
  left join public.shop_member_access ma on ma.member_id=sm.id
  where a.id=p_appointment_id and (
    sm.staff_id=a.staff_id or (c.push_scope='shop' and sm.role in ('owner','partner')
      and coalesce((ma.overrides->>'view_agenda_all')::boolean,
        public.shop_role_permission_value(sm.barbershop_id,sm.role,'view_agenda_all'))
      and public.member_agenda_level(sm,a.staff_id)='manage'))
$$;

-- Não expõe a lista operacional de espera de um colega a quem só consulta a agenda.
-- A participação do próprio cliente na fila continua independente do papel na equipe.
create or replace function public.get_waiting_state(p_shop_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare t timestamptz; result jsonb; team boolean;
begin
  if auth.uid() is null or not public.shop_can_see_booking(p_shop_id) then
    raise exception 'Sem acesso' using errcode='42501';
  end if;
  perform public.process_slot_waits();
  t:=clock_timestamp();
  team:=public.shop_is_team(p_shop_id);
  with permitted as materialized (
    select w.*, public.shop_can_act_on_appointment(w.barbershop_id,w.staff_id) as can_act
    from public.slot_waits w where w.barbershop_id=p_shop_id and w.state in ('holding','exclusive')
      and (w.hold_until>t or (w.customer_id is not null and w.claim_until>t))
  )
  select jsonb_build_object('server_now',t,'waits',coalesce(jsonb_agg(jsonb_build_object(
    'id',w.id,'appointment_id',case when w.can_act then w.appointment_id end,'staff_id',w.staff_id,
    'starts_at',w.starts_at,'ends_at',w.ends_at,'hold_until',w.hold_until,'claim_until',w.claim_until,
    'state',w.state,'mine',w.customer_id=auth.uid(),'has_interest',w.customer_id is not null,
    'service_id',case when w.customer_id=auth.uid() then w.service_id end,
    'restorable',w.can_act and w.restorable and w.hold_until>t
  )),'[]'::jsonb),'events',(select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at desc),'[]'::jsonb)
    from (select e.* from public.waiting_events e join public.slot_waits sw on sw.id=e.wait_id
      where e.user_id=auth.uid() and sw.barbershop_id=p_shop_id order by e.created_at desc limit 50) e))
  into result from permitted w
  where w.can_act or w.customer_id=auth.uid() or (
    not team and w.customer_id is null and w.hold_until>t
    and not exists(select from public.appointments a where a.id=w.appointment_id and a.customer_id=auth.uid())
  );
  return result;
end $$;

-- Mesmo com permissões de funcionamento, a consulta direta de uma pausa individual
-- exige gestão daquela agenda. As demais pessoas recebem apenas a faixa de ocupação.
create policy agenda_block_scope on public.availability_blocks as restrictive for select to authenticated
  using (staff_id is null or public.shop_can_act_on_appointment(barbershop_id,staff_id));
create policy agenda_rule_scope on public.availability_block_rules as restrictive for select to authenticated
  using (staff_id is null or public.shop_can_act_on_appointment(barbershop_id,staff_id));
notify pgrst, 'reload schema';
