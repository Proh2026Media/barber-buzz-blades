-- Envolver em BEGIN e ROLLBACK. Duas lojas e somente fichas fictícias.
do $teste$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  nome_a text := 'prova-' || left(md5(a::text),10);
  nome_b text := 'prova-' || left(md5(b::text),10);
  dominio text := nome_a || '.' || public.app_platform_base_host();
  outro text := nome_b || '.' || public.app_platform_base_host();
  profissional uuid;
  parceiro uuid := gen_random_uuid();
  linhas int;
  dados jsonb;
begin
  insert into public.barbershops(id,name,slug) values (a,'Amostra A',nome_a),(b,'Amostra B',nome_b);
  insert into public.barbershop_settings(barbershop_id) values (a),(b) on conflict do nothing;
  update public.barbershop_settings
    set landing='{"enabled":true,"show_staff":true,"address":"Rua da Amostra","instagram":"amostra"}'::jsonb
    where barbershop_id in (a,b);

  perform public.apply_shop_change(a,'staff.create',
    '{"display_name":"Primeiro","booking_slug":"primeiro","public_whatsapp":"+5511999990000","public_instagram":"perfil.um"}');
  select id into strict profissional from public.staff where barbershop_id=a and booking_slug='primeiro';
  insert into public.staff(barbershop_id,display_name,booking_slug,active)
    values (a,'Segundo','segundo',true),(b,'Primeiro','primeiro',true);
  dados := public.perfil_publico_profissional(dominio,'primeiro');
  if dados#>>'{profissional,whatsapp}' is distinct from '+5511999990000'
     or dados#>>'{profissional,instagram}' is distinct from 'perfil.um'
     or (dados->'profissional') ?| array['address','user_id','phone','email'] then
    raise exception 'O perfil deve expor apenas os contatos autorizados do titular.';
  end if;
  if public.perfil_publico_profissional(dominio,'segundo')#>>'{profissional,whatsapp}' is not null
    or public.perfil_publico_profissional(outro,'primeiro')#>>'{profissional,instagram}' is not null then
    raise exception 'Houve mistura de profissionais ou lojas.';
  end if;
  perform public.apply_shop_change(a,'staff.update',jsonb_build_object('id',profissional,'bio','Teste'));
  perform public.apply_shop_change(b,'staff.update',jsonb_build_object('id',profissional,'public_instagram','outro'));
  dados := public.perfil_publico_profissional(dominio,'primeiro');
  if dados#>>'{profissional,instagram}' is distinct from 'perfil.um'
    or dados#>>'{profissional,bio}' is distinct from 'Teste' then
    raise exception 'Pedido antigo ou enviado por outra loja mudou o contato.';
  end if;

  begin
    update public.staff set public_instagram='../../url' where id=profissional;
    raise exception 'Instagram inválido aceito.';
  exception when check_violation then null; end;
  begin
    update public.staff set public_whatsapp='contato-pessoal' where id=profissional;
    raise exception 'WhatsApp inválido aceito.';
  exception when check_violation then null; end;
  perform public.apply_shop_change(a,'staff.update',
    jsonb_build_object('id',profissional,'public_whatsapp',null,'public_instagram','novo.perfil'));
  dados := public.perfil_publico_profissional(dominio,'primeiro');
  if dados#>>'{profissional,instagram}' is distinct from 'novo.perfil'
    or dados#>>'{profissional,whatsapp}' is not null then
    raise exception 'Não foi possível retirar um contato e mudar o outro.';
  end if;
  insert into auth.users(id,email,raw_user_meta_data)
    values(parceiro,parceiro || '@example.invalid','{}'::jsonb);
  update public.staff set user_id=parceiro where id=profissional;
  insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent)
    values (a,parceiro,profissional,'associate',null);
  perform set_config('app.approved_shop_change','off',true);
  perform set_config('request.jwt.claim.sub',parceiro::text,true);
  set local role authenticated;
  update public.staff set public_instagram='meu.perfil' where id=profissional and barbershop_id=a;
  get diagnostics linhas = row_count;
  if linhas <> 1 then raise exception 'O parceiro não conseguiu editar o próprio perfil.'; end if;
  update public.staff set public_instagram='invasao' where (barbershop_id=a and booking_slug='segundo') or barbershop_id=b;
  get diagnostics linhas = row_count;
  if linhas <> 0 then raise exception 'O parceiro editou o perfil de um colega ou de outra loja.'; end if;
  reset role;
  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('app.approved_shop_change','on',true);
  update public.staff set active=false where id=profissional;
  if public.perfil_publico_profissional(dominio,'primeiro') is not null then
    raise exception 'Profissional inativo visível.';
  end if;
  update public.staff set active=true where id=profissional;
  update public.barbershop_settings set landing=landing || '{"show_staff":false}'::jsonb where barbershop_id=a;
  if public.perfil_publico_profissional(dominio,'primeiro') is not null then
    raise exception 'Equipe privada visível.';
  end if;
  if has_function_privilege('anon','public.apply_shop_change(uuid,text,jsonb)','execute')
     or has_function_privilege('authenticated','public.apply_shop_change(uuid,text,jsonb)','execute')
     or not has_function_privilege('anon','public.perfil_publico_profissional(text,text)','execute') then
    raise exception 'Confira as permissões das funções de governança e perfil.';
  end if;
  raise notice 'OK. Contatos, edição, privacidade, governança e isolamento por barbearia.';
end $teste$;
