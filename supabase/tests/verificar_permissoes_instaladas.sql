-- Apenas metadados. Rodar na transação de instalação ou em BEGIN READ ONLY ... ROLLBACK.
do $validacao$
declare
  tabela regclass;
  rotina regprocedure;
  permissao text;
  papel text;
begin
  foreach tabela in array array[
    'public.shop_member_access'::regclass,
    'public.shop_admin_notices'::regclass
  ] loop
    if not (select relrowsecurity from pg_class where oid=tabela) then
      raise exception 'Proteção de linhas desligada em %', tabela;
    end if;
    foreach papel in array array['anon','authenticated'] loop
      foreach permissao in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE'] loop
        if has_table_privilege(papel,tabela,permissao) then
          raise exception 'Acesso direto inesperado em % para %', tabela,papel;
        end if;
      end loop;
    end loop;
  end loop;
  foreach rotina in array array[
    'public.get_shop_member_permissions(uuid,uuid)'::regprocedure,
    'public.save_shop_member_permissions(uuid,uuid,jsonb,jsonb)'::regprocedure,
    'public.shop_admin_inbox(uuid,uuid[])'::regprocedure,
    'public.get_shop_day_schedule(uuid,timestamptz,timestamptz)'::regprocedure,
    'public.set_shop_appointment_status(uuid,uuid,public.appointment_status,public.appointment_status)'::regprocedure
  ] loop
    if has_function_privilege('anon',rotina,'EXECUTE') or
       not has_function_privilege('authenticated',rotina,'EXECUTE') then
      raise exception 'Permissão de chamada incorreta para %', rotina;
    end if;
  end loop;
  if has_function_privilege('authenticated','public.apply_shop_change(uuid,text,jsonb)','EXECUTE')
     or has_function_privilege('authenticated','public.shop_role_permission_value(uuid,public.shop_member_role,text)','EXECUTE')
     or has_table_privilege('authenticated','public.shop_members','INSERT,UPDATE,DELETE')
     or has_table_privilege('authenticated','public.shop_role_permissions','INSERT,UPDATE,DELETE') then
    raise exception 'Existe gravação direta ou leitura de regra interna';
  end if;
  if (select count(*) from pg_trigger where tgfoid='public.notify_shop_administration()'::regprocedure
      and not tgisinternal and tgenabled in ('O','A')) <> 14 then
    raise exception 'Conferir gatilhos de avisos administrativos';
  end if;
  if position('individual_access' in pg_get_functiondef('public.get_my_shop_permissions(uuid)'::regprocedure))=0 then
    raise exception 'Sem indicador de acesso individual';
  end if;
  raise notice 'PASS: permissões instaladas, tabelas privadas, funções e 14 gatilhos ativos.';
end $validacao$;
