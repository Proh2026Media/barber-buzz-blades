-- Dados sintéticos. Rodar só em banco de teste descartável, dentro de transação com rollback.
do $$
declare
 l uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); g uuid:=gen_random_uuid();
 gestor uuid:=gen_random_uuid(); parceiro uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
 s uuid:=gen_random_uuid(); n integer; a uuid; b uuid; x jsonb; m uuid; h timestamptz;
begin
 insert into public.barbershops(id,name,slug) values(l,'Teste','teste-'||left(l::text,8)),(outra,'Outra','outra-'||left(l::text,8));
 insert into public.barbershop_settings(barbershop_id) values(l) on conflict do nothing;
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) select id,id||'@example.invalid',now(),'{}' from unnest(array[gestor,parceiro,c,d]) id;
 insert into public.memberships(user_id,barbershop_id,role) values(c,l,'customer'),(d,l,'customer');
 insert into public.staff(barbershop_id,id,booking_slug,display_name,user_id) values(l,f,'um','Um',parceiro),(l,g,'gestor','Gestor',gestor);
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values(l,gestor,g,'owner',100),(l,parceiro,f,'associate',null);
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(s,l,'Corte',30,4500);
 insert into public.staff_services(staff_id,barbershop_id,service_id,price_cents,duration_minutes) values(f,l,s,4500,30),(g,l,s,4500,30);
 insert into public.business_hours(barbershop_id,weekday,is_open,opens_at,closes_at)
 select l,i,true,'08:00','20:00' from generate_series(0,6)i on conflict(barbershop_id,weekday) do nothing;
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 begin perform public.intel_experimentos(l); raise exception 'Diagnóstico inativo'; exception when insufficient_privilege then null; end;
 insert into inteligencia.config(loja,diagnostico) values(l,true),(outra,true);
 begin perform public.intel_experimentos(outra); raise exception 'Outra loja'; exception when insufficient_privilege then null; end;
 h:=date_trunc('week',now() at time zone public.shop_tz(l)) at time zone public.shop_tz(l);
 x:=public.intel_experimentos(l,(h at time zone public.shop_tz(l))::date+7,array['Conferir presenças','Revisar fila','Avaliar procura'],0);
 if jsonb_array_length(x->0->'itens')<>3 or x#>>'{0,versao}'<>'1' then raise exception 'Plano'; end if;
 begin perform public.intel_experimentos(l,(x#>>'{0,inicio}')::date,'{}',0);
   raise exception 'Versão antiga'; exception when serialization_failure then null; end;
 begin perform public.intel_experimentos(l,(x#>>'{0,inicio}')::date,array['a','b','c','d'],1);
   raise exception 'Mais de três decisões'; exception when invalid_parameter_value then null; end;
 begin perform public.intel_experimentos(l,(x#>>'{2,inicio}')::date,array['a'],0);
   raise exception 'Decisão retroativa'; exception when invalid_parameter_value then null; end;
 alter table public.appointments disable trigger appointments_validate_booking_trg;
 foreach n in array array[0,1,7,9] loop
  insert into public.appointments(barbershop_id,customer_id,service_id,staff_id,starts_at,ends_at,status)
    values(l,c,s,g,h-make_interval(days=>n),h-make_interval(days=>n)+interval '30 minutes','completed') returning id into a;
  update public.appointment_facts set recorded_by=case when n<>9 then gestor end,finished_at=h-make_interval(days=>n)+interval '30 minutes' where appointment_id=a;
 end loop;
 alter table public.appointments enable trigger appointments_validate_booking_trg;
 x:=public.intel_experimentos(l);
 if x#>>'{2,presencas}'<>'2' or x#>>'{3,incertos}'<>'1' or x#>>'{1,base}'<>'0'
  then raise exception 'Semanas ou cobertura incorretas'; end if;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 begin perform public.intel_experimentos(l); raise exception 'Leitura do parceiro'; exception when insufficient_privilege then null; end;
 raise notice 'PASS decisões e períodos completos';
end $$;
