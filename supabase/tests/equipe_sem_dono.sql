-- Executar dentro de uma transação isolada e encerrar com ROLLBACK.
do $$
declare
 loja uuid:=gen_random_uuid(); figura uuid:=gen_random_uuid(); adm uuid:=gen_random_uuid(); p uuid:=gen_random_uuid();
 outro uuid:=gen_random_uuid(); dono uuid:=gen_random_uuid(); gerente uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid();
begin
 set constraints all immediate;
 insert into public.barbershops(id,name,slug) values(loja,'Exemplo','ex-'||left(loja::text,8));
 insert into public.barbershop_settings(barbershop_id) values(loja) on conflict do nothing;
 insert into auth.users(id,email,raw_user_meta_data) values(adm,adm||'@example.invalid','{}'),(p,p||'@example.invalid','{"must_change_password":true}');
 insert into public.memberships(user_id,role) values(adm,'platform_admin');
 insert into public.staff(barbershop_id,id,booking_slug,display_name) values(loja,figura,'pessoa','Pessoa');
 insert into public.barbershops(id,name,slug) values(outra,'Outra','outra-'||left(outra::text,8));
 insert into auth.users(id,email,raw_user_meta_data) select i,i||'@example.invalid','{}' from unnest(array[outro,dono,gerente]) i;
 insert into public.memberships(user_id,role) values(gerente,'account_manager');
 insert into public.account_manager_shops(user_id,barbershop_id,assigned_by) values(gerente,loja,adm);
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',gerente::text,true);
 begin
   perform public.platform_add_shop_member(loja,p,'associate',null,null,figura);
   raise exception 'Gerente conseguiu cadastrar sem dono';
 exception when check_violation then
   if sqlerrm not like '%dono ativo%' then raise; end if;
 end;
 perform set_config('request.jwt.claim.sub',p::text,true);
 begin
   perform public.platform_add_shop_member(loja,p,'associate',null,null,figura);
   raise exception 'Cliente conseguiu conceder acesso';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',adm::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);

 begin
   perform public.platform_add_shop_member(outra,p,'associate',null,null,figura);
   raise exception 'Ficha de outra loja aceita';
 exception when invalid_parameter_value then null; end;

 set constraints all deferred;
 perform public.platform_add_shop_member(loja,p,'associate',null,null,figura);
 set constraints all immediate;
 reset role;
 if (select count(*) from public.staff where barbershop_id=loja)<>1 or not exists(
  select from public.staff s join public.shop_members m on m.staff_id=s.id and m.user_id=s.user_id
  where s.id=figura and s.user_id=p and s.display_name='Pessoa' and s.booking_slug='pessoa'
    and m.active and m.role='associate' and m.ownership_percent is null)
 then raise exception 'Vínculo incorreto ou duplicação da agenda'; end if;
 set local role authenticated;
 begin
   perform public.platform_add_shop_member(loja,outro,'employee',null,null,figura);
   raise exception 'Tomou a ficha de outra pessoa';
 exception when unique_violation then null; end;
 perform public.platform_add_shop_member(loja,outro,'employee',null,'Contratado');
 perform public.platform_add_shop_member(loja,dono,'owner',null,'Dono');
 reset role;
 if not exists(select from public.shop_members where barbershop_id=loja and user_id=dono and role='owner' and active and ownership_percent=100)
 then raise exception 'Primeiro dono sem 100 por cento'; end if;
 begin
   update public.shop_members set active=false where barbershop_id=loja and user_id=dono;
   raise exception 'Permitiu inativar o último dono';
 exception when check_violation then if sqlerrm not like '%dono ativo%' then raise; end if; end;
 begin
   delete from public.shop_members where barbershop_id=loja and user_id=dono;
   raise exception 'Permitiu excluir o último dono';
 exception when check_violation then if sqlerrm not like '%dono ativo%' then raise; end if; end;
 begin
   update public.shop_members set ownership_percent=50 where barbershop_id=loja and user_id=dono;
   raise exception 'Aceitou participação incompleta';
 exception when check_violation then if sqlerrm not like 'Active ownership%' then raise; end if; end;
end $$;
