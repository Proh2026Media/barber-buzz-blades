-- Rodar com dados descartáveis em uma transação revertida.
do $$
declare
 l uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); g uuid:=gen_random_uuid();
 gestor uuid:=gen_random_uuid(); parceiro uuid:=gen_random_uuid(); cliente uuid:=gen_random_uuid();
 s uuid:=gen_random_uuid(); outro uuid:=gen_random_uuid(); x jsonb; d date; h timestamptz; k uuid:=gen_random_uuid();
begin
 insert into public.barbershops(id,name,slug) values(l,'Loja de teste','teste-'||left(l::text,8)),(outra,'Outra','outra-'||left(l::text,8));
 insert into public.barbershop_settings(barbershop_id) values(l) on conflict do nothing;
 update public.barbershop_settings set slot_mode='flexible',slot_step_minutes=15 where barbershop_id=l;
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) select id,id||'@example.invalid',now(),'{}' from unnest(array[gestor,parceiro,cliente]) id;
 insert into public.memberships(user_id,barbershop_id,role) values(cliente,l,'customer');
 insert into public.staff(barbershop_id,id,booking_slug,display_name,user_id) values(l,f,'ana','Ana',parceiro),(l,g,'bia','Bia',gestor);
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values(l,gestor,g,'owner',100),(l,parceiro,f,'associate',null);
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents,prep_minutes) values(s,l,'Corte',30,4500,0),(outro,l,'Barba',30,3500,0);
 insert into public.staff_services(staff_id,barbershop_id,service_id,price_cents,duration_minutes) values(f,l,s,4500,30),(g,l,s,4500,45),(g,l,outro,3500,30);
 d:=(now() at time zone public.shop_tz(l))::date+2;
 h:=(d+time '14:00') at time zone public.shop_tz(l);
 insert into public.business_hours(barbershop_id,weekday,is_open,opens_at,closes_at)
 select l,i,true,'14:00','15:00' from generate_series(0,6)i on conflict(barbershop_id,weekday)
 do update set is_open=true,opens_at='14:00',closes_at='15:00';
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 begin perform public.intel_capacidade(l,s,d);raise exception 'Diagnóstico desligado'; exception when insufficient_privilege then null;end;
 insert into inteligencia.config(loja,diagnostico) values(l,true),(outra,true);
 set local role authenticated;
 x:=public.intel_capacidade(l,s,d);
 if x->>'total' is distinct from '3' or x#>>'{profissionais,0,cabem}'<>'2' or x#>>'{profissionais,0,inicios}'<>'3'
   or x#>>'{profissionais,1,cabem}'<>'1' or x#>>'{profissionais,1,duracao}'<>'45'
   or x#>>'{profissionais,0,primeiro}'<>'14:00' or x::text like '%4500%'
   or (select count(*) from public.get_available_slots(l,s,d,f))<>3 then raise exception 'Grade ou sobreposição %',x; end if;
 begin perform public.intel_capacidade(outra,s,d);raise exception 'Acesso a outra loja'; exception when insufficient_privilege then null;end;
 begin perform public.intel_capacidade(l,s,d-5);raise exception 'Dia antigo';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 x:=public.intel_capacidade(l,null,d);
 if x->>'total' is distinct from '2' or x::text like '%Bia%' or x::text like '%Barba%' then raise exception 'Agenda de colega %',x;end if;
 begin perform public.intel_capacidade(l,outro,d);raise exception 'Catálogo de colega'; exception when invalid_parameter_value then null;end;
 perform public.reserva_temporaria(l,k,'iniciar',s,h,f);
 if public.intel_capacidade(l,s,d)->>'total'<>'1' then raise exception 'Ignorou proteção da própria conta';end if;
 perform public.reserva_temporaria(l,k,'liberar');
 -- Preparar cenários pelo mesmo papel usado para criar a loja fictícia.
 reset role;
 perform set_config('request.jwt.claim.sub','',true);
 update public.services set prep_minutes=5 where id=s;
 if not found then raise exception 'Cenário sem preparo';end if;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 x:=public.intel_capacidade(l,s,d);
 if x->>'total'<>'1' or x->>'preparo'<>'5' then raise exception 'Preparo omitido %',x; end if;
 reset role;
 perform set_config('request.jwt.claim.sub','',true);
 insert into public.availability_blocks(barbershop_id,staff_id,starts_at,ends_at,reason) values(l,f,h,h+interval '45 min','Teste privado');
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 x:=public.intel_capacidade(l,s,d);
 if x->>'total'<>'0' or x::text like '%privado%' then raise exception 'Bloqueio ou motivo exposto %',x;end if;
 perform set_config('request.jwt.claim.sub',cliente::text,true);
 begin perform public.intel_capacidade(l,s,d);raise exception 'Cliente recebeu relatório';exception when insufficient_privilege then null;end;
end $$;
