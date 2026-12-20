-- Sempre dentro de BEGIN e ROLLBACK, em banco isolado. Não usa dados cadastrados.
do $teste$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
 dono uuid:=gen_random_uuid(); socio uuid:=gen_random_uuid(); parceiro uuid:=gen_random_uuid();
 pessoa uuid:=gen_random_uuid(); colega uuid:=gen_random_uuid(); cliente uuid:=gen_random_uuid();
 titular uuid:=gen_random_uuid(); menor uuid:=gen_random_uuid(); segunda uuid:=gen_random_uuid(); outro_dono uuid:=gen_random_uuid();
 p uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); outro uuid:=gen_random_uuid();
 serv uuid:=gen_random_uuid(); ficha uuid:=gen_random_uuid();
 m uuid; n uuid; outro_vinculo uuid; m_dono uuid; m_socio uuid; ap uuid:=gen_random_uuid();
 base jsonb; atual jsonb; dados jsonb; aviso uuid;
begin
 insert into public.barbershops(id,name,slug) values
   (a,'Ensaio A','acesso-'||a),(b,'Ensaio B','acesso-'||b);
 insert into auth.users(id,email,raw_user_meta_data) select id,id||'@example.invalid','{}'
   from unnest(array[dono,socio,parceiro,pessoa,colega,cliente]) id;
 insert into public.staff(id,barbershop_id,display_name,user_id,booking_slug) values
   (titular,a,'Gestão',dono,'gestao'),(menor,a,'Sócio',socio,'socio'),
   (p,a,'Profissional',pessoa,'pro'),(c,a,'Colega',colega,'colega'),(outro,a,'Independente',parceiro,'parceiro'),
   (segunda,b,'Profissional',pessoa,'pro'),(outro_dono,b,'Outro dono',colega,'dono');
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents)
   values(serv,a,'Amostra',30,5000);
 insert into public.memberships(user_id,barbershop_id,role) values (cliente,a,'customer'),(pessoa,a,'shop_admin');
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values
   (a,dono,titular,'owner',60),(a,socio,menor,'owner',40),(a,parceiro,outro,'associate',null),
   (a,pessoa,p,'employee',null),(a,colega,c,'employee',null),
   (b,pessoa,segunda,'employee',null),(b,colega,outro_dono,'owner',100);
 select id into strict m from public.shop_members where staff_id=p;
 select id into strict n from public.shop_members where staff_id=c;
 select id into strict m_socio from public.shop_members where staff_id=menor;
 select id into strict m_dono from public.shop_members where staff_id=titular;
 select id into strict outro_vinculo from public.shop_members where staff_id=segunda;
 insert into public.shop_clients(id,barbershop_id,full_name,profile_id)
   values(ficha,a,'Cliente da amostra',cliente) on conflict do nothing;
 select id into strict ficha from public.shop_clients where profile_id=cliente and barbershop_id=a;
 insert into public.appointments(id,barbershop_id,customer_id,service_id,staff_id,starts_at,ends_at,status,booked_price_cents)
   values(gen_random_uuid(),a,cliente,serv,p,'2030-01-08 15:00Z','2030-01-08 15:30Z','completed',5000),
         (gen_random_uuid(),a,cliente,serv,c,'2030-01-15 15:00Z','2030-01-15 15:30Z','completed',7000),
         (ap,a,cliente,serv,p,'2030-01-22 15:00Z','2030-01-22 15:30Z','confirmed',5000);
 insert into public.shop_clients(barbershop_id,full_name,whatsapp_e164,created_by)
   values(a,'Ficha sem autorização','+5511998877665',colega);
 insert into public.loyalty_accounts(barbershop_id,user_id,points,lifetime_points)
   values(a,cliente,10,10) on conflict do nothing;
 insert into public.appointment_facts(appointment_id,quoted_price_cents) values(ap,5000)
   on conflict (appointment_id) do update set quoted_price_cents=5000;
 delete from public.shop_admin_notices where barbershop_id in (a,b);
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 if public.get_appointment_attendance(ap)->>'quoted_price_cents' is distinct from '5000'
   or public.find_shop_client(a,'11998877665')->>'kind' is distinct from 'manual'
   then raise exception 'Titular sem dados autorizados'; end if;
 if public.is_platform_admin() or public.is_account_manager_of(a)
   or public.get_my_shop_permissions(a)#>>'{permissions,manage_team}' is distinct from 'true' then
    raise exception 'Pré-condição de convite inválida'; end if;
 base:=public.get_shop_member_permissions(a,m);
 if (base->'overrides') <> '{}'::jsonb then raise exception 'Exceções antecipadas'; end if;
 begin perform public.get_shop_member_permissions(a,outro_vinculo); raise exception 'Vínculo de outra loja'; exception when insufficient_privilege then null; end;
 begin perform public.get_shop_member_permissions(a,m_dono); raise exception 'Autoedição'; exception when insufficient_privilege then null; end;
 begin perform public.save_shop_member_permissions(a,m,'{"manage_permissions":true}',base); raise exception 'Escalada';
 exception when invalid_parameter_value then null; end;
 begin perform public.save_shop_member_permissions(a,m,'{"view_money":"sim"}',base); raise exception 'Valor inválido';
 exception when invalid_parameter_value then null; end;
 begin perform public.save_shop_member_permissions(a,m_socio,'{"manage_operations":true}',public.get_shop_member_permissions(a,m_socio));
   raise exception 'Exceção administrativa para minoritário'; exception when invalid_parameter_value then null; end;
 atual:=public.save_shop_member_permissions(a,m,'{"manage_services":true,"receive_admin_notices":true,"view_money":false}',base);
 begin perform public.save_shop_member_permissions(a,m,'{}',base); raise exception 'Edição obsoleta'; exception when serialization_failure then null; end;
 perform public.save_shop_permissions(a,'{"employee":{"view_money":true}}');
 perform set_config('request.jwt.claim.sub',pessoa::text,true);
 if public.can_view_full_shop(a) or public.shop_permission_granted(a,'view_money')
    or not public.shop_can_manage_services(a) or public.shop_can_manage_services(b)
    or public.get_my_shop_permissions(a)#>>'{permissions,view_money}'<>'false' then raise exception 'Precedência ou isolamento'; end if;
 begin perform public.get_shop_member_permissions(a,n); raise exception 'Sem poder administrativo'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.shop_member_access; raise exception 'Tabela privada'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.shop_admin_notices; raise exception 'Avisos privados'; exception when insufficient_privilege then null; end;
 begin perform public.get_partner_wallet(a); raise exception 'Carteira privada'; exception when insufficient_privilege then null; end;
 if exists(select from public.appointments where barbershop_id=a) then raise exception 'Leitura direta de preços'; end if;
 if exists(select from jsonb_array_elements(public.get_team_schedule(a,'2030-01-01','2030-02-01')) r
    where r->>'price_cents' is not null or (r->>'staff_id'=c::text and (r->>'customer_id' is not null or r->>'visibility'<>'busy')))
    then raise exception 'Vazamento de agenda'; end if;
 if public.get_appointment_attendance(ap) ? 'quoted_price_cents'
   or public.find_shop_client(a,'11998877665')->>'kind' is distinct from 'none'
   or public.has_shop_role(a,array['shop_admin']::public.app_role[])
   or not exists(select from public.list_shop_loyalty_customers(a) where user_id=cliente)
   then raise exception 'Presença, busca ou fidelidade fora do escopo'; end if;
 begin update public.shop_members set role='owner' where id=m;
   raise exception 'Mudança direta do papel'; exception when insufficient_privilege then null; end;
 dados:=public.get_client_profile(a,cliente);
 if dados->>'visits'<>'1' or jsonb_array_length(dados->'history')<>2 or dados->>'total_spent_cents' is not null
   or dados#>>'{history,0,amount_cents}' is not null then raise exception 'Ficha compartilhada'; end if;
 if public.get_shop_client(a,ficha)->>'total_spent_cents' is not null
   or public.get_partner_clients(a)#>>'{0,total_spent_cents}' is not null
   or public.get_professional_insights(a,'2030-01-01','2030-02-01')#>>'{own,quoted_cents}' is not null
   then raise exception 'Valores sem permissão'; end if;
 begin perform public.request_shop_change(a,'staff.update',jsonb_build_object('id',c,'display_name','Inválido'));
   raise exception 'Delegação de serviços autorizou a equipe'; exception when insufficient_privilege then null; end;
 perform public.set_shop_appointment_status(a,ap,'confirmed','completed');
 begin perform public.set_shop_appointment_status(b,ap,'confirmed','completed'); raise exception 'Atendimento de outra loja'; exception when insufficient_privilege then null; end;
 begin perform public.request_shop_change(a,'hours.replace','{}'); raise exception 'Alteração sem autorização'; exception when insufficient_privilege then null; end;
 begin perform public.request_shop_change(a,'member.update',jsonb_build_object('id',m,'role','owner')); raise exception 'Troca de papel'; exception when insufficient_privilege then null; end;
 perform public.request_shop_change(a,'service.update',jsonb_build_object('id',serv,'name','Outra amostra'));
 if exists(select from jsonb_array_elements(public.shop_admin_inbox(a)) i where i->>'area'='services') then raise exception 'Aviso para o autor'; end if;
 perform set_config('request.jwt.claim.sub',colega::text,true);
 if not public.shop_permission_granted(a,'view_money') or public.shop_can_manage_services(a)
   or public.shop_admin_inbox(a)<>'[]'::jsonb then raise exception 'Mistura de colegas'; end if;
 perform set_config('request.jwt.claim.sub',socio::text,true);
 select (i->>'id')::uuid into strict aviso from jsonb_array_elements(public.shop_admin_inbox(a)) i
   where i->>'area'='services' and (i->>'unread')::boolean and i->>'actor'='Profissional';
 begin perform public.request_shop_change(a,'service.toggle',jsonb_build_object('id',serv,'active',false)); raise exception 'Minoritário alterou'; exception when insufficient_privilege then null; end;
 begin update public.barbershop_settings set tagline='Teste' where barbershop_id=a;
   if found then raise exception 'Escrita direta do minoritário'; end if; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 begin perform public.get_appointment_attendance(ap); raise exception 'Leitura da presença do colega' using errcode='XX000';
 exception when sqlstate 'P0001' then null; end;
 if exists(select from public.list_shop_loyalty_customers(a) where user_id=cliente)
   or exists(select from public.loyalty_accounts where barbershop_id=a) then
   raise exception 'Saldo de cliente de outro profissional'; end if;
 if not exists(select from jsonb_array_elements(public.shop_admin_inbox(a,array[aviso])) i where i->>'area'='services') then raise exception 'Parceiro sem aviso'; end if;
 update public.staff set bio='Novo perfil' where id=outro;
 perform set_config('request.jwt.claim.sub',pessoa::text,true);
 if not exists(select from jsonb_array_elements(public.shop_admin_inbox(a)) i where i->>'area'='team')
   or public.shop_admin_inbox(b)<>'[]'::jsonb then raise exception 'Seleção de avisos cruzou lojas ou falhou'; end if;
 perform set_config('request.jwt.claim.sub',socio::text,true);
 if not exists(select from jsonb_array_elements(public.shop_admin_inbox(a)) i where i->>'id'=aviso::text and i->>'unread'='true') then raise exception 'Leitura por terceiro'; end if;
 if not exists(select from jsonb_array_elements(public.shop_admin_inbox(a,array[aviso])) i where i->>'id'=aviso::text and i->>'unread'='false') then raise exception 'Confirmação de leitura'; end if;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 perform public.save_shop_member_permissions(a,m,'{"view_agenda_all":true,"view_money":false}',public.get_shop_member_permissions(a,m));
 perform set_config('request.jwt.claim.sub',pessoa::text,true);
 if exists(select from jsonb_array_elements(public.shop_admin_inbox(a)) i where i->>'area'<>'access')
   or exists(select from public.shop_members where barbershop_id=a and id<>m)
   then raise exception 'Avisos retirados ou dados de sociedade expostos'; end if;
 if not public.can_view_full_shop(a) or public.shop_can_manage_services(a) or
   exists (select from jsonb_array_elements(public.get_shop_day_schedule(a,'2030-01-01','2030-02-01')) j where j->>'price_cents' is not null)
   or public.get_professional_insights(a,'2030-01-01','2030-02-01')#>>'{own,quoted_cents}' is not null
   then raise exception 'Ver equipe não concede caixa nem mantém gestão'; end if;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 perform public.save_shop_member_permissions(a,m,'{}',public.get_shop_member_permissions(a,m));
 perform set_config('request.jwt.claim.sub',pessoa::text,true);
 if public.can_view_full_shop(a) or not public.shop_permission_granted(a,'view_money') then raise exception 'Restauração do papel'; end if;
 reset role;
 perform set_config('request.jwt.claim.sub','',true);
 update public.shop_members set ownership_percent=50 where id in (m_dono,m_socio);
 update public.shop_members set active=false where id=m;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',pessoa::text,true);
 begin perform public.shop_admin_inbox(a); raise exception 'Vínculo pausado'; exception when insufficient_privilege then null; end;
 if exists(select from public.memberships where barbershop_id=a and role='shop_admin') then
    raise exception 'Sessão pausada recebeu vínculo legado'; end if;
 if public.can_view_full_shop(a) or public.has_shop_role(a,array['shop_admin']::public.app_role[]) then raise exception 'Vínculo antigo reativou gestão'; end if;
 perform set_config('request.jwt.claim.sub',socio::text,true);
 if public.request_shop_change(a,'hours.replace',
    '{"hours":[{"weekday":1,"is_open":true,"opens_at":"09:15","closes_at":"18:00"},{"weekday":2,"is_open":true,"opens_at":"09:15","closes_at":"18:00"}]}')->>'status'<>'applied'
    or public.shop_permission_granted(a,'manage_permissions') then raise exception 'Autonomia indevida na sociedade igualitária'; end if;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 begin
   perform public.request_shop_change(a,'service.update',jsonb_build_object('id',serv,'name','Mudança descartada'));
   raise exception 'Desfazer' using errcode='P0004';
 exception when sqlstate 'P0004' then null; end;
 if exists(select from jsonb_array_elements(public.shop_admin_inbox(a)) i where i->>'actor'='Gestão') then
   raise exception 'A própria alteração foi notificada'; end if;
 if (select count(*) from jsonb_array_elements(public.shop_admin_inbox(a)) i where i->>'area'='hours')<>1 then raise exception 'Aviso de horários duplicado'; end if;
 perform set_config('request.jwt.claim.sub',socio::text,true);
 if exists(select from jsonb_array_elements(public.shop_admin_inbox(a)) i where i->>'area'='services') then
   raise exception 'Alteração revertida gerou aviso'; end if;
 reset role;
 raise notice 'PASS: acessos individuais, duas lojas, isolamento financeiro, autonomia e caixa de avisos.';
end $teste$;
