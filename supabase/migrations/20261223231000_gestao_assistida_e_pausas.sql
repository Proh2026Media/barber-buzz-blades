-- Recupera os fluxos protegidos que antecedem as permissões por pessoa.
-- Atualiza apenas trechos conhecidos. Uma definição incompatível interrompe a migração.
alter policy routine_blocks on public.availability_block_rules
  using (staff_id is not null and public.shop_can_manage_operations(barbershop_id))
  with check (staff_id is not null and public.shop_can_manage_operations(barbershop_id));

-- A aplicação e o gatilho mantêm as validações de vínculo, versão e lista de campos.
do $gestao$
declare
  f text;
  antes text;
  depois text;
begin
  f := pg_get_functiondef('public.request_shop_change(uuid,text,jsonb,text,integer)'::regprocedure);
  antes := $a$  is_mgr := public.is_account_manager_of(p_shop_id);$a$;
  depois := $b$  if p_kind in ('weekly_break.create','weekly_break.delete') then
    return public.request_weekly_break_change(p_shop_id,split_part(p_kind,'.',2),p_payload);
  end if;
  is_mgr := coalesce(public.is_account_manager_of(p_shop_id),false);$b$;
  if strpos(f,antes)=0 then raise exception 'Revisar entrada de pedidos'; end if;
  f := replace(f,antes,depois);
  antes := $a$(required_key is null and p_kind not in ('member.add','member.update'))$a$;
  depois := $b$(required_key is null and p_kind not in ('member.add','member.update')
       and not (p_kind='identity.update' and is_mgr and not public.is_platform_admin()))$b$;
  if strpos(f,antes)=0 then raise exception 'Revisar autorização de identidade'; end if;
  execute replace(f,antes,depois);

  f := pg_get_functiondef('public.decide_shop_change(uuid,boolean,text)'::regprocedure);
  -- Administrador decide sobre a proposta de marca de outra pessoa, inclusive sem sócio local.
  antes := $a$  if not public.has_shop_member_role(
    req.barbershop_id, array['owner','partner']::public.shop_member_role[]$a$;
  depois := $b$  if not (req.source='account_manager' and req.kind='identity.update' and public.is_platform_admin())
    and not public.has_shop_member_role(
    req.barbershop_id, array['owner','partner']::public.shop_member_role[]$b$;
  if strpos(f,antes)=0 then raise exception 'Revisar aprovador de identidade'; end if;
  f:=replace(f,antes,depois);
  antes:=$a$case when req.kind='identity.update'$a$;
  if strpos(f,antes)=0 then raise exception 'Revisar permissão de decisão'; end if;
  f:=replace(f,antes,$b$case when req.kind in ('identity.update','weekly_break.create','weekly_break.delete')$b$);
  antes:='  insert into public.shop_change_approvals(';
  if strpos(f,antes)=0 then raise exception 'Revisar decisão de pausa'; end if;
  f:=replace(f,antes,$b$  if p_approve and req.kind in ('weekly_break.create','weekly_break.delete') then
    perform public.assert_weekly_break_version(req.barbershop_id, req.payload);
  end if;
$b$||antes);
  execute f;
end $gestao$;
notify pgrst, 'reload schema';
