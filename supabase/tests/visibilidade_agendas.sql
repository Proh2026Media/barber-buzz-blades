-- Somente em banco de ensaio isolado, dentro de BEGIN / ROLLBACK.
-- Duas lojas, duas contas parceiras e um profissional sem login.
do $test$
declare
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
  owner_id uuid:=gen_random_uuid(); alice uuid:=gen_random_uuid(); bob uuid:=gen_random_uuid();
  client_id uuid:=gen_random_uuid(); jo uuid:=gen_random_uuid();
  s1 uuid:=gen_random_uuid(); s2 uuid:=gen_random_uuid(); s3 uuid:=gen_random_uuid(); bx uuid:=gen_random_uuid();
  serv uuid:=gen_random_uuid(); ap uuid:=gen_random_uuid(); ap2 uuid:=gen_random_uuid();
  ma uuid; mb uuid; md uuid:=gen_random_uuid(); ctx jsonb; saved jsonb; j jsonb; r jsonb;
  t timestamptz:=date_trunc('day',now())+interval '2 days 15 hours';
begin
  insert into public.barbershops(id,name,slug) values (a,'Unidade A','a-'||a),(b,'Unidade B','b-'||b);
  insert into auth.users(id,email,raw_user_meta_data) select id,id||'@example.invalid','{}'
    from unnest(array[owner_id,alice,bob,client_id,jo]) id;
  update public.profiles set full_name='Cliente restrito' where id=client_id;
  insert into public.staff(id,barbershop_id,display_name,user_id,booking_slug) values
    (md,a,'Dono',owner_id,'dono'),(s1,a,'Ana',alice,'ana'),(s2,a,'Beto',bob,'beto'),(s3,a,'Cris',null,'cris'),(bx,b,'Beto',bob,'beto');
  insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(serv,a,'Exemplo',30,5000);
  insert into public.business_hours(barbershop_id,weekday,is_open,opens_at,closes_at)
    select a,d,true,'00:00','23:59' from generate_series(0,6) d
    on conflict (barbershop_id,weekday) do update set is_open=true, opens_at='00:00', closes_at='23:59';
  insert into public.memberships(user_id,barbershop_id,role) values (client_id,a,'customer'),(alice,a,'shop_admin');
  insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values
    (a,owner_id,md,'owner',100),(a,alice,s1,'associate',null),(a,bob,s2,'associate',null),
    (b,bob,bx,'owner',100);
  select id into strict ma from public.shop_members where staff_id=s1;
  select id into strict mb from public.shop_members where staff_id=s2;
  insert into public.appointments(id,barbershop_id,customer_id,service_id,staff_id,starts_at,ends_at,status,booked_price_cents)
    values(ap,a,client_id,serv,s2,t,t+interval '30 min','confirmed',5000),
      (ap2,a,client_id,serv,s1,t+interval '1h',t+interval '90min','confirmed',5000);
  insert into public.availability_blocks(barbershop_id,staff_id,starts_at,ends_at,reason)
    values(a,s2,t+interval '2h',t+interval '3h','Motivo privado');
  delete from public.shop_admin_notices where barbershop_id=a;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',alice::text,true);
  j:=public.get_shop_agenda_view(a,t,t+interval '1 day');
  r:=j#>'{appointments,0}';
  if j#>>array['levels',s2::text] is distinct from 'availability'
    or j#>>array['levels',s1::text] is distinct from 'manage'
    or j#>>array['levels',s3::text] is distinct from 'availability'
    or j#>>'{appointments,1,visibility}' is distinct from 'full' or r->>'visibility' is distinct from 'busy'
    or (r-array['staff_id','staff_name','starts_at','ends_at','visibility','status'])<>'{}'
    or (r->>'status')<>'confirmed' then raise exception 'Excesso na disponibilidade ou ausência de agenda própria'; end if;
  if exists(select from public.appointments where id=ap) or public.shop_can_act_on_appointment(a,s2)
    or not public.shop_can_act_on_appointment(a,s1)
    or exists(select from public.list_shop_blocks(a,t) where reason is not null)
    or not exists(select from public.list_shop_blocks(a,t) where staff_id=s2)
    then raise exception 'Disponibilidade concedeu ações ou revelou bloqueio'; end if;
  begin perform public.get_shop_agenda_view(b,t,t+interval '1h'); raise exception 'Outra unidade'; exception when insufficient_privilege then null; end;
  begin perform public.get_shop_member_permissions(a,mb); raise exception 'Par alterou as regras'; exception when insufficient_privilege then null; end;
  begin perform public.cancel_appointment(ap); raise exception 'Cancelamento indevido'; exception when raise_exception then if sqlerrm<>'Not allowed' then raise;end if; end;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  ctx:=public.get_shop_member_permissions(a,ma);
  if jsonb_array_length(ctx#>'{agenda,staff}')<>3 then raise exception 'Cadastro de alvos indevido'; end if;
  begin perform public.save_shop_member_permissions(a,ma,jsonb_build_object('agenda',jsonb_build_object('default',null,'levels',jsonb_build_object(bx,'manage'))),ctx);
    raise exception 'Alvo externo'; exception when insufficient_privilege then null; end;
  begin perform public.save_shop_member_permissions(a,ma,jsonb_build_object('agenda',jsonb_build_object('default',null,'levels',jsonb_build_object(s1,'manage'))),ctx);
    raise exception 'Própria agenda como alvo'; exception when insufficient_privilege then null; end;
  begin perform public.save_shop_member_permissions(a,ma,'{"agenda":{"default":"admin","levels":{}}}',ctx);
    raise exception 'Nível desconhecido'; exception when invalid_parameter_value then null; end;
  saved:=public.save_shop_member_permissions(a,ma,jsonb_build_object('agenda',
    jsonb_build_object('default','private','levels',jsonb_build_object(s2,'shared'))),ctx);
  begin perform public.save_shop_member_permissions(a,ma,'{}',ctx); raise exception 'Revisão obsoleta'; exception when serialization_failure then null; end;
  perform set_config('request.jwt.claim.sub',alice::text,true);
  j:=public.get_shop_agenda_view(a,t,t+interval '1 day');
  r:=j#>'{appointments,0}';
  if (j->'levels') ? s3::text or (j->'levels') ? bx::text or r->>'visibility' is distinct from 'shared'
    or r->>'customer_name' is distinct from 'Cliente restrito' or r->>'service_name' is distinct from 'Exemplo'
    or r ?| array['id','price_cents','customer_id','shop_client_id','series_id','customer_nickname']
    or public.shop_can_act_on_appointment(a,s2) then raise exception 'Compartilhado fora do escopo';end if;
  if not exists(select from jsonb_array_elements(public.shop_admin_inbox(a)) q where q->>'area'='access')
    then raise exception 'Aviso da própria permissão'; end if;
  begin perform public.set_shop_appointment_status(a,ap,'confirmed','completed'); raise exception 'Escrita com leitura'; exception when insufficient_privilege then null; end;
  begin perform public.book_for_client(a,s2,serv,t); raise exception 'Agendou em modo de leitura'; exception when insufficient_privilege then null; end;
  begin perform public.get_team_slots(a,s2,serv,t::date); raise exception 'Consultou grade de gestão em leitura'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',bob::text,true);
  if public.get_shop_agenda_view(a,t,t+interval '1 day')#>>array['levels',s1::text] is distinct from 'availability'
     or public.shop_can_act_on_appointment(a,s1) then raise exception 'Concedeu acesso recíproco'; end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  saved:=public.save_shop_member_permissions(a,ma,jsonb_build_object('agenda',
    jsonb_build_object('default','private','levels',jsonb_build_object(s2,'manage'))),saved);
  perform set_config('request.jwt.claim.sub',alice::text,true);
  r:=public.get_shop_agenda_view(a,t,t+interval '1 day')#>'{appointments,0}';
  if r->>'id' is distinct from ap::text or r->>'price_cents' is not null or r ? 'customer_id'
    or not public.shop_can_act_on_appointment(a,s2) or public.shop_can_act_on_appointment(a,s3)
    or public.can_view_full_shop(a) or exists(select from public.appointments where id=ap)
    then raise exception 'Gestão concedeu acesso geral, financeiro ou a outra agenda'; end if;
  perform public.get_team_slots(a,s2,serv,t::date);
  perform public.set_shop_appointment_status(a,ap,'confirmed','completed');
  r:=public.book_for_client(a,s2,serv,t+interval '4 hours',client_id);
  if r->>'appointment_id' is null then raise exception 'Não conseguiu marcar em gestão'; end if;
  perform public.cancel_appointment((r->>'appointment_id')::uuid,'schedule');
  if not exists (select from jsonb_array_elements(public.get_shop_day_schedule(a,t,t+interval '1 day')) q
                 where q->>'id'=r->>'appointment_id' and q->>'status'='cancelled' and q->>'staff_id'=s2::text)
    then raise exception 'Gestão não cancelou na agenda autorizada'; end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  saved:=public.save_shop_member_permissions(a,ma,'{"view_agenda_all":true,"agenda":{"default":"private","levels":{}}}',saved);
  perform set_config('request.jwt.claim.sub',alice::text,true);
  j:=public.get_shop_agenda_view(a,t,t+interval '1 day');
  if (j->'levels') ? s2::text or jsonb_array_length(j->'appointments')<>1 or public.can_view_full_shop(a)
    or public.shop_can_act_on_appointment(a,s2) or exists(select from public.list_shop_blocks(a,t) where staff_id=s2)
    or exists(select from jsonb_array_elements(public.get_team_schedule(a,t,t+interval '1 day')) q where q->>'staff_id'=s2::text)
    or exists(select from public.appointments where id=ap)
    then raise exception 'Privado acessível após revogação'; end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  saved:=public.save_shop_member_permissions(a,ma,jsonb_build_object('agenda',
    jsonb_build_object('default',null,'levels',jsonb_build_object(s2,'manage'))),saved);
  reset role;
  perform set_config('request.jwt.claim.sub','',true);
  update public.staff set user_id=jo where id=s2;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',alice::text,true);
  if public.shop_can_act_on_appointment(a,s2) then raise exception 'Exceção sobreviveu à troca de pessoa'; end if;
  reset role;
  perform set_config('request.jwt.claim.sub','',true);
  update public.appointments set status='cancelled' where id=ap2;
  update public.shop_members set active=false where id=ma;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',alice::text,true);
  begin perform public.get_shop_agenda_view(a,t,t+interval '1 day'); raise exception 'Vínculo inativo'; exception when insufficient_privilege then null; end;
  reset role;
  raise notice 'PASS: agenda por par, quatro níveis, isolamento, revisão, revogação e suspensão';
end $test$;
