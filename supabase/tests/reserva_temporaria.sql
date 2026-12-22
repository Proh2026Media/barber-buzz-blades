-- Executar em transação com rollback. As contas e os horários são fictícios.
do $teste$
declare
 loja uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid(); slug text:='reserva-'||left(loja::text,8);
 host text:=slug||'.'||public.app_platform_base_host(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
 f uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); serv uuid:=gen_random_uuid(); k uuid:=gen_random_uuid();
 k2 uuid:=gen_random_uuid(); k3 uuid:=gen_random_uuid(); d date:=current_date+2+((10-extract(isodow from current_date+2)::int)%7);
 h timestamptz:=(d::timestamp+interval '10 hours') at time zone 'America/Sao_Paulo'; r jsonb; x jsonb; ap uuid;
begin
 insert into public.barbershops(id,name,slug) values(loja,'Teste de intervalos',slug),(outra,'Outra loja','outra'||slug);
 insert into public.barbershop_settings(barbershop_id) values(loja),(outra) on conflict do nothing;
 insert into auth.users(id,email,raw_user_meta_data) select id,id||'@example.invalid','{}' from unnest(array[a,b]) id;
 insert into public.memberships(user_id,barbershop_id,role) values(a,loja,'customer'),(b,loja,'customer');
 insert into public.staff(barbershop_id,id,booking_slug,display_name) values(loja,f,'um','Um'),(loja,g,'dois','Dois');
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(serv,loja,'Corte',30,4500);
 insert into public.staff_services(staff_id,barbershop_id,service_id,price_cents,duration_minutes)
    values(f,loja,serv,4800,30),(g,loja,serv,4500,30);
 set local role anon;
 begin perform public.reserva_temporaria(outra,k,'iniciar',serv,h,null,'um',host);
    raise exception 'Aceitou outro domínio'; exception when insufficient_privilege then null; end;
 begin perform public.reserva_temporaria(loja,k,'iniciar',serv,h,f);
    raise exception 'Visitante reservou sem link'; exception when insufficient_privilege then null; end;
 if not (public.consultar_agenda_publica(host,serv,'um',d) ? '10:00') then raise exception 'Grade inicial'; end if;
 r:=public.reserva_temporaria(loja,k,'iniciar',serv,h,null,'um',host);
 if r->>'profissional' is not null or (r->>'ate')::timestamptz-(r->>'agora')::timestamptz not between interval '479 sec' and interval '480 sec'
    then raise exception 'Prazo do visitante'; end if;
 if public.reserva_temporaria(loja,k,'iniciar',serv,h,null,'um',host)->>'ate' is distinct from r->>'ate' then raise exception 'Renovou'; end if;
 if (public.consultar_agenda_publica(host,serv,'um',d) ?| array['09:45','10:00','10:15']) or
   not (public.consultar_agenda_publica(host,serv,'dois',d) ? '10:00') then raise exception 'Conflito entre profissionais'; end if;
 reset role;
 if exists(select from public.appointments where barbershop_id=loja) then raise exception 'Criou agendamento antes de confirmar'; end if;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if public.reserva_temporaria(loja,k2,'retomar') is not null then raise exception 'Assumiu sem a chave'; end if;
 begin perform public.reserva_temporaria(loja,k2,'iniciar',serv,h+interval '15 min',f);
    raise exception 'Aceitou sobreposição'; exception when exclusion_violation then null; end;
 begin perform public.create_direct_appointment(slug,'um',serv,h,h+interval '30 min');
    raise exception 'Inserção burlou o bloqueio'; exception when exclusion_violation then null; end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 x:=public.reserva_temporaria(loja,k,'retomar');
 if x->>'id' is distinct from r->>'id' or x->>'ate' is distinct from r->>'ate' or x->>'profissional' is distinct from f::text
    then raise exception 'Retomada'; end if;
 if not exists(select from public.get_available_slots(loja,serv,d,f) s where s.starts_at=h) then raise exception 'Sumiu para o dono'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 begin perform public.reserva_temporaria(loja,k,'liberar'); raise exception 'Terceiro cancelou'; exception when insufficient_privilege then null; end;
 if exists(select from public.get_available_slots(loja,serv,d,f) s where s.starts_at=h) then raise exception 'Apareceu ao outro'; end if;
 perform set_config('request.headers',jsonb_build_object('x-client-info','aurset//prazo/'||(r->>'id'))::text,true);
 begin perform public.create_direct_appointment(slug,'um',serv,h,h+interval '30 min');
    raise exception 'Confirmou com a referência alheia'; exception when exclusion_violation then null; end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 begin perform public.create_direct_appointment(slug,'dois',serv,h,h+interval '30 min');
    raise exception 'Confirmou com outro profissional'; exception when exclusion_violation then null; end;
 ap:=public.create_direct_appointment(slug,'um',serv,h,h+interval '30 min');
 reset role;
 if exists(select from reserva_aurset.prazos where barbershop_id=loja)
 or not exists(select from public.appointments where id=ap and customer_id=a) then raise exception 'Não converteu'; end if;
 perform set_config('request.headers','{}',true);
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',b::text,true);
 r:=public.reserva_temporaria(loja,k2,'iniciar',serv,h,g);
 if (r->>'ate')::timestamptz-(r->>'agora')::timestamptz not between interval '299 sec' and interval '300 sec'
    then raise exception 'Prazo da conta'; end if;
 perform public.reserva_temporaria(loja,k2,'liberar');
 if public.reserva_temporaria(loja,k2,'retomar') is not null then raise exception 'Não liberou'; end if;
 r:=public.reserva_temporaria(loja,k3,'iniciar',serv,h,g);
 reset role;
 update reserva_aurset.prazos set ate=clock_timestamp()-interval '1 second' where chave=k3;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if not exists(select from public.get_available_slots(loja,serv,d,g) s where s.starts_at=h) then raise exception 'Expiração depende de limpeza'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform set_config('request.headers',jsonb_build_object('x-client-info','aurset//prazo/'||(r->>'id'))::text,true);
 begin perform public.create_direct_appointment(slug,'dois',serv,h,h+interval '30 min');
    raise exception 'Confirmou vencida'; exception when exclusion_violation then null; end;
 perform set_config('request.headers','{}',true);
 perform set_config('request.jwt.claim.sub',a::text,true);
 if public.reserva_temporaria(loja,gen_random_uuid(),'iniciar',serv,h,g) is null then raise exception 'Não recuperou'; end if;
 reset role;
 -- O preparo ocupa o intervalo depois do serviço, inclusive contra uma visita anterior.
 perform set_config('request.jwt.claim.sub','',true);
 update public.services set prep_minutes=15 where id=serv;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',b::text,true);
 r:=public.reserva_temporaria(loja,k2,'iniciar',serv,h+interval '75 minutes',g);
 perform set_config('request.jwt.claim.sub',a::text,true);
 if exists(select from public.get_available_slots(loja,serv,d,g) s
      where s.starts_at in (h+interval '45 min',h+interval '105 min'))
 or not exists(select from public.get_available_slots(loja,serv,d,g) s where s.starts_at=h+interval '120 min') then
    raise exception 'Não respeitou a borda do preparo'; end if;
 begin perform public.reserva_temporaria(loja,k,'iniciar',serv,h+interval '105 min',g);
    raise exception 'Invadiu o preparo'; exception when exclusion_violation then null; end;
 if public.reserva_temporaria(loja,k,'iniciar',serv,h+interval '120 min',g) is null then
    raise exception 'Bloqueou o horário adjacente'; end if;
 reset role;
end $teste$;
