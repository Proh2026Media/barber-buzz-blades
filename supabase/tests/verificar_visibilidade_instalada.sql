-- Só consulta metadados. Pode rodar na mesma transação da instalação.
do $verificar$
declare f regprocedure;
begin
  if (select count(*) from pg_attribute where attrelid='public.shop_member_access'::regclass
      and attname in ('agenda_default','agenda_levels') and not attisdropped) <> 2 then
    raise exception 'Configuração de visibilidade incompleta';
  end if;
  if not exists(select from pg_trigger where tgrelid='public.staff'::regclass
     and tgfoid='public.reset_agenda_target()'::regprocedure and tgenabled in ('O','A')) then
    raise exception 'Gatilho de troca de profissional desativado';
  end if;
  foreach f in array array[
    'public.member_agenda_level(public.shop_members,uuid)'::regprocedure,
    'public.visible_shop_agendas(uuid)'::regprocedure,
    'public.reset_agenda_target()'::regprocedure
  ] loop
    if has_function_privilege('anon',f,'EXECUTE') or has_function_privilege('authenticated',f,'EXECUTE')
      then raise exception 'Função interna exposta em %',f; end if;
  end loop;
  f:='public.get_shop_agenda_view(uuid,timestamptz,timestamptz)'::regprocedure;
  if has_function_privilege('anon',f,'EXECUTE') or not has_function_privilege('authenticated',f,'EXECUTE')
    then raise exception 'Acesso da API incorreto em %',f; end if;
  if (select count(*) from pg_policy p join pg_class c on c.oid=p.polrelid where
    (p.polrelid,p.polname) in (('public.availability_blocks'::regclass,'agenda_block_scope'),
      ('public.availability_block_rules'::regclass,'agenda_rule_scope'),
      ('public.appointments'::regclass,'appointments_financial_scope'))
    and c.relrowsecurity and not p.polpermissive and p.polcmd='r') <> 3 then
    raise exception 'Proteção de leitura de bloqueios ou atendimentos incompleta';
  end if;
  foreach f in array array[
    'public.book_for_client(uuid,uuid,uuid,timestamptz,uuid,uuid,text,text,text,boolean)'::regprocedure,
    'public.get_team_slots(uuid,uuid,uuid,date)'::regprocedure,
    'public.set_shop_appointment_status(uuid,uuid,public.appointment_status,public.appointment_status)'::regprocedure
  ] loop
    if position('shop_can_act_on_appointment' in pg_get_functiondef(f))=0 then
      raise exception 'Falta a validação de gestão em %',f;
    end if;
  end loop;
  if position('agenda_scopes' in pg_get_functiondef('public.get_my_shop_permissions(uuid)'::regprocedure))=0
    or position('visible_shop_agendas' in pg_get_functiondef(
      'public.get_shop_day_schedule(uuid,timestamptz,timestamptz)'::regprocedure))=0 then
    raise exception 'Painel e agenda aguardam as funções de escopo individual';
  end if;
  raise notice 'Metadados da visibilidade por profissional conferidos';
end $verificar$;
