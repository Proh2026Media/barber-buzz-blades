-- Somente no banco de ensaio, em transação com rollback e dados fictícios.
create function pg_temp.check_cancel(ok boolean, descr text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FALHA %',descr; end if;
  raise notice 'PASS %',descr;
end $$;
do $$
declare
  adm uuid:=gen_random_uuid(); cliente uuid:=gen_random_uuid(); pessoa uuid:=gen_random_uuid();
  loja uuid:=gen_random_uuid(); titular uuid:=gen_random_uuid(); colega uuid:=gen_random_uuid();
  servico uuid:=gen_random_uuid(); reserva uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid();
  conexao uuid; vinculo uuid; j record; p record; info jsonb;
  hora timestamptz:=date_trunc('day',now())+interval '3 days 14 hours';
  chave text:=repeat('1',64); nova text:=repeat('2',64);
  h text:=encode(sha256(convert_to(chave,'UTF8')),'hex');
  hn text:=encode(sha256(convert_to(nova,'UTF8')),'hex');
begin
  perform pg_temp.check_cancel(not has_table_privilege('anon','public.google_cancel_keys','select')
    and not has_table_privilege('authenticated','public.google_cancel_keys','select')
    and not has_function_privilege('anon','public.google_event_for_delivery(uuid,uuid,bigint,uuid,text,text)','execute')
    and not has_function_privilege('authenticated','public.google_professional_copy(uuid,uuid)','execute')
    and has_function_privilege('anon','public.google_cancel_via_link(text,boolean)','execute'),'chaves e emissão privadas');
  insert into auth.users(id,email,raw_user_meta_data)
    select id,id||'@example.invalid','{}' from unnest(array[adm,cliente,pessoa]) id;
  update public.profiles set full_name='Nome do cliente' where id=cliente;
  insert into public.memberships(user_id,role) values(adm,'platform_admin');
  insert into public.barbershops(id,name,slug) values(loja,'Loja A','a-'||loja);
  insert into public.staff(id,barbershop_id,display_name,user_id) values
    (titular,loja,'Profissional A',pessoa),(colega,loja,'Profissional B',null);
  insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(servico,loja,'Corte',30,1500);
  insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values(loja,pessoa,titular,'owner',100);
  insert into public.google_connections(user_id,access_token) values(adm,'teste') returning id into conexao;
  vinculo:=public.google_staff_configure(adm,conexao,loja,titular,null,'agenda-a','A',false);
  perform public.google_staff_import(adm,loja,titular,vinculo,clock_timestamp(),'[]'::jsonb);
  insert into public.appointments(id,barbershop_id,staff_id,customer_id,service_id,status,starts_at,ends_at)
    values(reserva,loja,titular,cliente,servico,'confirmed',hora,hora+interval '30 minutes'),
      (outra,loja,colega,cliente,servico,'confirmed',hora+interval '2h',hora+interval '150 minutes');
  perform pg_temp.check_cancel(not exists(select from public.google_staff_jobs),'só leitura não gera cópias');
  vinculo:=public.google_staff_configure(adm,conexao,loja,titular,vinculo,'agenda-a','A',true);
  select * into strict j from public.google_staff_claim();
  perform pg_temp.check_cancel(public.google_event_for_delivery(j.job,j.ticket,j.version,null,'agenda-b',h) is null
    and public.google_event_for_delivery(j.job,gen_random_uuid(),j.version,null,'agenda-a',h) is null,'destino diferente ou lote alheio');
  info:=public.google_event_for_delivery(j.job,j.ticket,j.version,null,'agenda-a',h);
  perform pg_temp.check_cancel(info->>'customer'='Nome do cliente' and info->>'service'='Corte'
    and (info->>'can_cancel')::boolean,'cliente e serviço no evento individual');
  perform public.google_staff_finish(j.job,j.ticket,j.version,true);
  set local role anon;
  info:=public.google_cancel_via_link(chave,false);
  if info->>'status' is distinct from 'ready' or info::text ilike '%Nome do cliente%'
    or info::text like '%'||cliente::text||'%' then raise exception 'Prévia inválida %',info;end if;
  perform set_config('request.method','GET',true);
  if public.google_cancel_via_link(chave,true)->>'status'<>'unavailable' then raise exception 'GET cancelou';end if;
  perform set_config('request.method','POST',true);
  reset role;
  perform pg_temp.check_cancel(public.google_cancel_via_link(repeat('0',64),true)->>'status'='unavailable'
    and (select status='confirmed' from public.appointments where id=reserva),'abrir, GET e chave desconhecida preservam a reserva');
  update public.appointments set starts_at=hora+interval '15 min',ends_at=hora+interval '45 min' where id=reserva;
  perform pg_temp.check_cancel(public.google_cancel_via_link(chave,true)->>'status'='unavailable','remarcação invalida o link antigo');
  select * into strict j from public.google_staff_claim();
  perform public.google_event_for_delivery(j.job,j.ticket,j.version,null,'agenda-a',hn);
  perform public.google_staff_finish(j.job,j.ticket,j.version,true);
  update public.google_cancel_keys set expires_at=clock_timestamp()-interval '1 min' where digest=hn;
  perform pg_temp.check_cancel(public.google_cancel_via_link(nova,true)->>'status'='unavailable','prazo vencido');
  update public.google_cancel_keys set expires_at=hora+interval '15 min' where digest=hn;
  update public.google_staff_links set copy_bookings=false where id=vinculo;
  perform pg_temp.check_cancel(public.google_cancel_via_link(nova,true)->>'status'='unavailable','cópia desativada revoga o acesso');
  update public.google_staff_links set copy_bookings=true where id=vinculo;
  set local role anon;
  info:=public.google_cancel_via_link(nova,true);
  reset role;
  perform pg_temp.check_cancel(info->>'status'='cancelled' and public.google_cancel_via_link(nova,true)->>'status'='unavailable'
    and exists(select from public.appointment_cancellations where appointment_id=reserva and recorded_by is null and google_link and source='shop')
    and exists(select from public.google_staff_jobs where appointment_id=reserva and remove_event)
    and exists(select from public.appointments where id=outra and status='confirmed'),'um cancelamento, sem atribuir login e sem afetar o colega');
  insert into public.google_connections(user_id,access_token,selected_calendar_id,push_scope)
    values(pessoa,'teste','pessoal','shop');
  perform public.queue_google_calendar_push(outra);
  select * into strict p from public.claim_google_calendar_pushes() where appointment_id=outra;
  info:=public.google_event_for_delivery(null,null,null,p.id,'pessoal',h);
  perform pg_temp.check_cancel(info->>'can_cancel'='false' and not exists(select from public.google_cancel_keys),'gestão não recebe chave para cancelar pelo colega');
  perform public.complete_google_calendar_push(p.id,true,'pessoal','teste',null);
  update public.appointments set staff_id=titular where id=outra;
  select * into strict p from public.claim_google_calendar_pushes() where appointment_id=outra;
  info:=public.google_event_for_delivery(null,null,null,p.id,'pessoal',h);
  perform pg_temp.check_cancel(info->>'can_cancel'='true' and public.google_cancel_via_link(chave)->>'status'='ready','agenda pessoal vinculada ao barbeiro');
  update public.appointments set staff_id=colega where id=outra;
  perform pg_temp.check_cancel(public.google_cancel_via_link(chave,true)->>'status'='unavailable','troca de barbeiro revoga a chave');
end $$;
