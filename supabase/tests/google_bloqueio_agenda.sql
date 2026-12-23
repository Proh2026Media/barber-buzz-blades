-- Executar em transação com rollback. As contas e os horários são fictícios.
do $teste$
declare
 loja uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid(); slug text:='reserva-'||left(loja::text,8);
 host text:=slug||'.'||public.app_platform_base_host(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
 f uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); serv uuid:=gen_random_uuid(); k uuid:=gen_random_uuid();
 k2 uuid:=gen_random_uuid(); k3 uuid:=gen_random_uuid(); d date:=current_date+2+((10-extract(isodow from current_date+2)::int)%7);
 h timestamptz:=(d::timestamp+interval '10 hours') at time zone 'America/Sao_Paulo'; r jsonb; x jsonb; ap uuid; c uuid; link uuid; lote jsonb; antes int;
begin
 insert into public.barbershops(id,name,slug) values(loja,'Teste de intervalos',slug),(outra,'Outra loja','outra'||slug);
 insert into public.barbershop_settings(barbershop_id) values(loja),(outra) on conflict do nothing;
 insert into auth.users(id,email,raw_user_meta_data) select id,id||'@example.invalid','{}' from unnest(array[a,b]) id;
 insert into public.memberships(user_id,barbershop_id,role) values(a,loja,'customer'),(b,loja,'customer');
 insert into public.staff(barbershop_id,id,booking_slug,display_name) values(loja,f,'um','Um'),(loja,g,'dois','Dois');
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(serv,loja,'Corte',30,4500);
 insert into public.staff_services(staff_id,barbershop_id,service_id,price_cents,duration_minutes)
    values(f,loja,serv,4800,30),(g,loja,serv,4500,30);

 insert into public.memberships(user_id,role) values (b,'platform_admin');
 insert into public.google_connections(user_id,access_token) values(b,'teste') returning id into c;
 link:=public.google_staff_configure(b,c,loja,f,null,'ocupado-'||loja,'Ensaio',false);
 if has_function_privilege('authenticated','public.google_staff_due_reads()','EXECUTE')
   or has_function_privilege('anon','reserva_aurset.google_ocupado(uuid,timestamptz,timestamptz)','EXECUTE')
   or not exists(select from public.google_staff_due_reads() where link_id=link and staff_id=f and actor=b)
   or exists(select from public.google_staff_due_reads() where link_id=link) then raise exception 'Fila ou permissões'; end if;
 if public.consultar_agenda_publica(host,serv,'um',d) ? '10:00' then raise exception 'Ainda sem primeira leitura'; end if;
 perform public.google_staff_import(b,loja,f,link,clock_timestamp(),'[]');
 set local role anon;
 r:=public.reserva_temporaria(loja,k,'iniciar',serv,h,null,'um',host);
 reset role;
 lote:=jsonb_build_array(jsonb_build_object('id','evento','title','Somente administrador','starts_at',h,'ends_at',h+interval '30 minutes','all_day',false));
 perform public.google_staff_import(b,loja,f,link,clock_timestamp(),lote);
 select count(*) into antes from public.availability_signals where staff_id=f;
 perform public.google_staff_import(b,loja,f,link,clock_timestamp(),lote);
 if (select count(*) from public.availability_signals where staff_id=f)<>antes then raise exception 'Aviso repetido'; end if;
 begin perform public.google_staff_import(b,loja,f,link,now()-interval '5 minutes','[]'); raise exception 'Leitura antiga aceita';
 exception when others then if sqlerrm<>'GOOGLE_STALE_BINDING' then raise; end if; end;
 begin perform public.google_staff_import(b,loja,f,link,clock_timestamp(),'[{"id":"faltou"}]'); raise exception 'Leitura parcial aceita';
 exception when others then if sqlerrm<>'GOOGLE_INCOMPLETE' then raise; end if; end;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if public.reserva_temporaria(loja,k,'retomar') is not null then raise exception 'Retomou prazo conflitante'; end if;
 if public.consultar_agenda_publica(host,serv,'um',d) ?| array['09:45','10:00','10:15']
   or not(public.consultar_agenda_publica(host,serv,'dois',d) ? '10:00') then raise exception 'Conflito ou mistura de agendas'; end if;
 if not exists(select from public.get_staff_busy_intervals(f,h,h+interval '15 minutes') where starts_at=h and ends_at=h+interval '15 minutes')
   then raise exception 'Ocupação do aplicativo'; end if;
 begin perform public.reserva_temporaria(loja,k2,'iniciar',serv,h,f);
   raise exception 'Criou prazo sobre evento'; exception when exclusion_violation then null; end;
 begin perform public.create_direct_appointment(slug,'um',serv,h,h+interval '30 minutes');
   raise exception 'Confirmou sobre evento'; exception when exclusion_violation then null; end;
 reset role;
 perform set_config('request.jwt.claim.sub','',true);
 update public.services set prep_minutes=15 where id=serv;
 if public.consultar_agenda_publica(host,serv,'um',d) ? '09:30' then raise exception 'Ignorou preparo'; end if;
 perform public.google_staff_import(b,loja,f,link,clock_timestamp(),jsonb_build_array(jsonb_build_object(
    'id','dia','starts_at',d::text||'T00:00:00Z','ends_at',(d+1)::text||'T00:00:00Z','all_day',true)));
 if exists(select from reserva_aurset.google_ocupado(f,h-interval '11 hours',h-interval '10 hours'))
    or not exists(select from reserva_aurset.google_ocupado(f,h+interval '13 hours',h+interval '14 hours'))
    or exists(select from reserva_aurset.google_ocupado(f,h+interval '14 hours',h+interval '15 hours'))
 then raise exception 'Dia civil e fim exclusivo'; end if;
 perform public.google_staff_import(b,loja,f,link,clock_timestamp(),'[]');
 if not (public.consultar_agenda_publica(host,serv,'um',d) ? '10:00') then raise exception 'Não devolveu horário'; end if;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',a::text,true);
 ap:=public.create_direct_appointment(slug,'um',serv,h,h+interval '30 minutes');
 reset role;
 perform set_config('request.jwt.claim.sub','',true);
 perform public.google_staff_import(b,loja,f,link,clock_timestamp(),lote);
 if not exists(select from public.appointments where id=ap and status in ('confirmed','pending')) then raise exception 'Desfez reserva'; end if;
 begin update public.appointments set starts_at=h+interval '15 minutes',ends_at=h+interval '45 minutes' where id=ap;
   raise exception 'Remarcou no evento'; exception when exclusion_violation then null; end;
 update public.google_staff_links set synced_at=now()-interval '16 minutes' where id=link;
 if public.consultar_agenda_publica(host,serv,'um',d) ? '11:00' or
    not(public.consultar_agenda_publica(host,serv,'dois',d) ? '11:00') then raise exception 'Leitura atrasada'; end if;
 if exists(select from public.google_staff_jobs where link_id=link) then raise exception 'Leitura gerou cópia'; end if;
end $teste$;
