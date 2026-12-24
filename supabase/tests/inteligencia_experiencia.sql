-- Banco descartável. O executor reverte toda a transação.
do $$
declare
 loja uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid(); gestor uuid:=gen_random_uuid();
 pessoa uuid; serv uuid:=gen_random_uuid(); prof uuid:=gen_random_uuid(); ag uuid; h timestamptz;
 x jsonb; titulares uuid[]:='{}';
begin
 insert into public.barbershops(id,name,slug) values(loja,'Loja','teste-'||left(loja::text,8)),(outra,'Outra','outra-'||left(outra::text,8));
 insert into auth.users(id,email,raw_user_meta_data) values(gestor,gestor||'@example.invalid','{}');
 insert into public.staff(id,barbershop_id,display_name,booking_slug,user_id) values(prof,loja,'Dono','dono',gestor);
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values(loja,gestor,prof,'owner',100);
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(serv,loja,'Teste',30,4000);
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 begin perform public.intel_experiencia(loja); raise exception 'Aceitou módulo desativado'; exception when insufficient_privilege then null; end;
 insert into inteligencia.config(loja,diagnostico) values(loja,true),(outra,true);
 if has_function_privilege('anon','public.intel_experiencia(uuid)','execute') then raise exception 'Exposição anônima';end if;
 for i in 1..6 loop
   pessoa:=gen_random_uuid();titulares:=array_append(titulares,pessoa);
   insert into auth.users(id,email,raw_user_meta_data) values(pessoa,pessoa||'@example.invalid','{}');
   insert into public.customer_privacy(user_id,analytics,surveys) values(pessoa,true,true)
    on conflict(user_id) do update set analytics=true,surveys=true;
   insert into public.privacy_history(user_id,analytics,surveys,marketing,recorded_at) values(pessoa,true,true,false,now()-interval '90 days');
   -- Três dias, mas uma pessoa por resposta. A sexta não está mais autorizada.
   set local session_replication_role=replica;
   for j in 1..3 loop
    ag:=gen_random_uuid();h:=((current_date-(i*4+j))+time '10:00') at time zone 'America/Sao_Paulo';
    insert into public.appointments(id,barbershop_id,staff_id,customer_id,service_id,starts_at,ends_at,status)
     values(ag,loja,prof,pessoa,serv,h,h+interval '30 min','completed');
    insert into public.appointment_facts(appointment_id,arrived_at,started_at,finished_at,recorded_by)
     values(ag,h-interval '10 minutes',h,h+interval '30 minutes',gestor);
    insert into public.customer_surveys(user_id,question,answer,state,shown_at,answered_at,appointment_id,appointment_starts_at)
     values(pessoa,'satisfaction',case when i=6 then '1' else '4' end,'answered',now(),now(),ag,h);
    insert into public.loyalty_ledger(user_id,barbershop_id,appointment_id,delta,reason)
     values(pessoa,loja,ag,50,'appointment_completed');
   end loop;
   set local session_replication_role=origin;
   insert into public.customer_surveys(user_id,question,answer,state,shown_at,answered_at,appointment_id,appointment_starts_at)
    values(pessoa,'improvement','comfort','answered',now(),now(),ag,h),
      (pessoa,'period','morning','answered',now(),now(),null,null),
      (pessoa,'frequency','up_to_15','answered',now(),now(),ag,h+interval '1 hour');
   if i=6 then update public.customer_privacy set analytics=false where user_id=pessoa; end if;
 end loop;
 set local role authenticated;
 x:=public.intel_experiencia(loja);
 if x#>>'{notas,0,n}' is distinct from '5' or (x#>>'{notas,0,valor}')::numeric is distinct from 4
   or jsonb_array_length(x->'grupos')<>1 or x#>>'{grupos,0,resposta}' is distinct from 'comfort'
   or x->>'recorrentes' is distinct from '5' or x#>>'{periodos,0,periodo}' is distinct from 'morning'
   or jsonb_array_length(x->'medidas')<>3 or x::text like '%'||pessoa::text||'%' then
  raise exception 'Medição inválida %',x; end if;
 begin perform public.intel_experiencia(outra);raise exception 'Acesso entre lojas';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',pessoa::text,true);
 begin perform public.intel_experiencia(loja);raise exception 'Cliente acessou resultados';exception when insufficient_privilege then null;end;
 reset role;
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 update public.customer_privacy set surveys=false where user_id=titulares[1];
 x:=public.intel_experiencia(loja);
 if x->'notas'<>'[]' or x->'grupos'<>'[]' or x->>'recorrentes' is distinct from '5' then raise exception 'Revogação de pesquisa ignorada';end if;
 insert into public.privacy_history(user_id,analytics,surveys,marketing,recorded_at)
  values(titulares[1],false,false,false,now()-interval '2 days'),(titulares[1],true,false,false,now()-interval '1 day');
 x:=public.intel_experiencia(loja);
 if x->'medidas'<>'[]' or x->'periodos'<>'[]' or x->>'recorrentes' is not null then raise exception 'Exibiu grupo pequeno';end if;
end $$;
