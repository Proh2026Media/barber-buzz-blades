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
 select l,i,true,'08:00','20:00' from generate_series(0,6)i on conflict(barbershop_id,weekday)
 do update set is_open=true,opens_at='08:00',closes_at='20:00';
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 if public.intel_config(l)->>'editar' is distinct from 'true' then raise exception 'Gestão da loja'; end if;
 x:=public.intel_config(l,'{"diagnostico":true,"retorno":true,"vitrine":false,"encaixes":true,"produtos":false}',0);
 begin perform public.intel_config(l,x->'opcoes',0); raise exception 'Sobrescreveu configuração'; exception when serialization_failure then null; end;
 begin perform public.intel_resumo(outra); raise exception 'Acesso a outra loja'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',c::text,true);
 begin perform public.intel_preferencia(l,true); raise exception 'Sem permissão de marketing'; exception when insufficient_privilege then null; end;
 insert into public.customer_privacy(user_id,marketing) values(c,true) on conflict(user_id) do update set marketing=true;
 perform public.intel_preferencia(l,true);
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 -- Histórico simulado com três datas reais e uma baixa automática da migração.
 h:=((now() at time zone public.shop_tz(l))::date+time '10:00') at time zone public.shop_tz(l);
 alter table public.appointments disable trigger appointments_validate_booking_trg;
 foreach n in array array[21,42,63,80]::int[] loop
   insert into public.appointments(barbershop_id,customer_id,service_id,staff_id,starts_at,ends_at,status,created_at)
    values(l,c,s,g,h-make_interval(days=>n),h-make_interval(days=>n)+interval '30 minutes','completed', h-make_interval(days=>n+1)) returning id into a;
   update public.appointment_facts set recorded_by=case when n<>80 then gestor end,finished_at=h-make_interval(days=>n)+interval '30 minutes'
     where appointment_id=a;
 end loop;
 alter table public.appointments enable trigger appointments_validate_booking_trg;
 insert into inteligencia.liberacoes(loja,profissional,origem,faixa,movida)
 select l,g,a,tstzrange(h-interval '21 days',h-interval '21 days'+interval '40 minutes'),false from generate_series(1,2);
 x:=public.intel_resumo(l,90);
 if x->>'atendidos' is distinct from '3' or x->>'incertos'<>'1' or x->>'reocupados'<>'30' or x->>'liberados'<>'40'
    then raise exception 'Presenças ou minutos incorretos %',x; end if;
 -- Restaurar a mesma reserva não constitui outra presença.
 update inteligencia.liberacoes set origem=(select id from public.appointments where barbershop_id=l and starts_at=h-interval '21 days') where loja=l;
 if public.intel_resumo(l,90)->>'reocupados'<>'0' then raise exception 'Restauração contada'; end if;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 if public.intel_resumo(l,90)->>'total'<>'0' or jsonb_array_length(public.intel_retornos(l)->'lista')<>0 then raise exception 'Carteira de colega'; end if;
 begin perform public.intel_config(l,'{}',1);raise exception 'Acesso indevido à configuração'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 x:=public.intel_retornos(l)#>'{lista,0}';
 if x is null or x->>'ciclo'<>'21' then raise exception 'Sem retorno sugerido %',x; end if;
 a:=(x->>'origem')::uuid;
 begin perform public.intel_retornos(l,a,'alterado');raise exception 'Texto alterado'; exception when invalid_parameter_value then null;end;
 insert into public.staff_client_notices(barbershop_id,customer_id,sent_by,preset,channels)
 values(l,c,gestor,'slot_open',array['email']);
 if jsonb_array_length(public.intel_retornos(l)->'lista')<>0 then raise exception 'Janela de 30 minutos'; end if;
 begin perform public.intel_retornos(l,a,x->>'texto');raise exception 'Aviso recente'; exception when invalid_parameter_value then null;end;
 update public.staff_client_notices set created_at=now()-interval '31 minutes' where barbershop_id=l;
 perform public.intel_retornos(l,a,x->>'texto');
 if (public.intel_retornos(l)->>'preparados')::int<>1 then raise exception 'Aviso ausente'; end if;
 begin perform public.intel_retornos(l,a,x->>'texto');raise exception 'Repetido'; exception when invalid_parameter_value then null;end;
 select mensagem into m from inteligencia.retornos where origem=a;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.intel_preferencia(l,false);
 update public.email_outbox set status='sending',smtp_started=false,attempts=1,claimed_at=now() where id=m;
 if public.start_email_smtp(m,1) then raise exception 'Revogação ignorada'; end if;
 if not exists(select from public.email_outbox where id=m and status='failed' and not smtp_started)
   then raise exception 'Retorno ficou preso após revogação'; end if;
 raise notice 'PASS painel, permissões, presenças, minutos, retorno e revogação';
end $$;
