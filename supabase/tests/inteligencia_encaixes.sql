-- Dados sintéticos. Rodar só em banco de teste descartável, dentro de transação com rollback.
do $$
declare
 l uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); g uuid:=gen_random_uuid();
 gestor uuid:=gen_random_uuid(); parceiro uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
 s uuid:=gen_random_uuid(); dia date:=current_date+3; a uuid; b uuid; x jsonb; m uuid; h timestamptz;
begin
 if has_schema_privilege('authenticated','inteligencia','usage') or
    has_function_privilege('anon','public.painel_encaixes(uuid)','execute') or
    has_function_privilege('anon','public.avisar_encaixe(uuid,uuid,timestamptz,timestamptz,text)','execute')
   then raise exception 'Permissões de acesso indevidas'; end if;
 insert into public.barbershops(id,name,slug) values(l,'Teste','teste-'||left(l::text,8)),(outra,'Outra','outra-'||left(l::text,8));
 insert into public.barbershop_settings(barbershop_id) values(l) on conflict do nothing;
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) select id,id||'@example.invalid',now(),'{}' from unnest(array[gestor,parceiro,c,d]) id;
 insert into public.memberships(user_id,barbershop_id,role) values(c,l,'customer'),(d,l,'customer');
 insert into public.staff(barbershop_id,id,booking_slug,display_name,user_id) values(l,f,'um','Um',parceiro),(l,g,'gestor','Gestor',gestor);
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values(l,gestor,g,'owner',100),(l,parceiro,f,'associate',null);
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(s,l,'Corte',30,4500);
 insert into public.staff_services(staff_id,barbershop_id,service_id,price_cents,duration_minutes) values(f,l,s,4500,30),(g,l,s,4500,30);
 insert into public.business_hours(barbershop_id,weekday,is_open) values(l,extract(dow from dia)::int,true) on conflict(barbershop_id,weekday) do update set is_open=true;
 perform set_config('request.jwt.claim.sub',c::text,true);
 if (public.meu_encaixe(l)->>'ativo')::boolean then raise exception 'Módulo ativo por padrão'; end if;
 insert into inteligencia.config(loja,encaixes) values (l,true),(outra,true);
 begin perform public.meu_encaixe(l,'pedir',s,'gestor',dia,dia,'10:00','10:30',30,true);
   raise exception 'Sem autorização geral'; exception when insufficient_privilege then null; end;
 insert into public.customer_privacy(user_id,marketing) values(c,true),(d,true) on conflict(user_id) do update set marketing=true;
 begin perform public.meu_encaixe(outra,'pedir',s,'gestor',dia,dia,'10:00','10:30',30,true);
   raise exception 'Pedido em outra loja'; exception when insufficient_privilege then null; end;
 begin perform public.meu_encaixe(l,'pedir',s,'gestor',dia,dia,'10:00','10:30',30,false);
   raise exception 'Sem aceite específico'; exception when insufficient_privilege then null; end;
 begin perform public.meu_encaixe(l,'pedir',s,'gestor',dia,dia,'12:00','09:00',30,true);
   raise exception 'Faixa inválida'; exception when invalid_parameter_value then null; end;
 begin perform public.painel_encaixes(l);
   raise exception 'Cliente obteve painel'; exception when insufficient_privilege then null; end;
 perform public.meu_encaixe(l,'pedir',s,'gestor',dia,dia,'10:00','10:30',30,true);
 update public.customer_privacy set marketing=false where user_id=c;
 update public.customer_privacy set marketing=true where user_id=c;
 if public.meu_encaixe(l)#>>'{pedido,id}' is not null then raise exception 'Pedido reativado indevidamente'; end if;
 a:=(public.meu_encaixe(l,'pedir',s,'gestor',dia,dia,'10:00','10:30',30,true)#>>'{pedido,id}')::uuid;
 begin perform public.meu_encaixe(l,'pedir',s,'gestor',dia,dia,'10:00','10:30',30,true);
   raise exception 'Pedido duplicado'; exception when unique_violation then null; end;
 perform set_config('request.jwt.claim.sub',d::text,true);
 begin perform public.meu_encaixe(l,'revogar',p_pedido=>a); raise exception 'Pedido alheio'; exception when insufficient_privilege then null; end;
 b:=(public.meu_encaixe(l,'pedir',s,'gestor',dia,dia,'10:00','10:30',30,true)#>>'{pedido,id}')::uuid;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 if jsonb_array_length(public.painel_encaixes(l)->'ofertas')<>0 then raise exception 'Fila de outro profissional'; end if;
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 begin
   insert into public.google_connections(user_id,access_token) values(gestor,'teste') returning id into m;
   insert into public.google_staff_links(connection_id,shop_id,staff_id,calendar_id,calendar_name,synced_at)
     select m,l,profissional,'teste-'||l,'Teste',now()-interval '16 minutes' from inteligencia.pedidos_encaixe where id=a;
   if jsonb_array_length(public.painel_encaixes(l)->'ofertas')>0 then raise exception 'Sincronização vencida'; end if;
   raise exception using errcode='A0022';
 exception when sqlstate 'A0022' then null; end;
 x:=public.painel_encaixes(l)#>'{ofertas,0}';
 if x->>'id' is distinct from a::text then raise exception 'Ordem de chegada ou agenda incorreta %',x; end if;
 h:=(x->>'inicio')::timestamptz;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 begin perform public.avisar_encaixe(l,a,h,(x->>'prazo')::timestamptz,x->>'texto');
   raise exception 'Outra carteira'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 begin perform public.avisar_encaixe(l,a,h,(x->>'prazo')::timestamptz,'Outro texto');
   raise exception 'Conteúdo substituído' using errcode='23514'; exception when raise_exception then null; end;
 begin perform public.avisar_encaixe(l,b,h,(x->>'prazo')::timestamptz,x->>'texto');
   raise exception 'Furou a fila' using errcode='23514'; exception when raise_exception then null; end;
 if x->>'texto' not like '%/app?tab=agendar&barber=gestor&service=%&day=%&time=%' then raise exception 'Link sem contexto'; end if;
 insert into public.client_communication_budget(event_key,customer_id,barbershop_id,kind)
 values(c||'a',c,l,'marketing'),(c||'b',c,l,'marketing');
 if public.painel_encaixes(l)#>>'{ofertas,0,id}' is distinct from b::text then raise exception 'Limite de frequência'; end if;
 delete from public.client_communication_budget where customer_id=c;
 insert into public.availability_blocks(barbershop_id,staff_id,starts_at,ends_at) values(l,g,h,h+interval '1 hour');
 begin perform public.avisar_encaixe(l,a,h,(x->>'prazo')::timestamptz,x->>'texto');
   raise exception 'Enviou com bloqueio' using errcode='23514'; exception when raise_exception then null; end;
 delete from public.availability_blocks where barbershop_id=l;
 perform public.avisar_encaixe(l,a,h,(x->>'prazo')::timestamptz,x->>'texto');
 if jsonb_array_length(public.painel_encaixes(l)->'ofertas')<>0 then raise exception 'Aviso concorrente'; end if;
 begin perform public.avisar_encaixe(l,a,h,(x->>'prazo')::timestamptz,x->>'texto');
   raise exception 'Repetição do aviso' using errcode='23514'; exception when raise_exception then null; end;
 if (select count(*) from public.email_outbox where barbershop_id=l and payload ? 'encaixe_id')<>1
   then raise exception 'Envio duplicado'; end if;
 select mensagem into m from inteligencia.pedidos_encaixe where id=a;
 update public.email_outbox set status='sending',smtp_started=false,attempts=1,claimed_at=now() where id=m;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.meu_encaixe(l,'revogar',p_pedido=>a);
 if public.start_email_smtp(m,1) then raise exception 'Aviso revogado'; end if;
 if not exists(select from public.email_outbox where id=m and status='failed' and not smtp_started)
   then raise exception 'Revogação ficou presa na fila'; end if;
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 x:=public.painel_encaixes(l)#>'{ofertas,0}';
 if x->>'id' is distinct from b::text then raise exception 'Fila não avançou'; end if;
 begin
   update inteligencia.config set encaixes=false where loja=l;
   update inteligencia.config set encaixes=true where loja=l;
   if exists(select from inteligencia.pedidos_encaixe where id=b and revogado is null) then raise exception 'Pedido reativado'; end if;
   raise exception using errcode='A0021';
 exception when sqlstate 'A0021' then null; end;
 perform public.avisar_encaixe(l,b,h,(x->>'prazo')::timestamptz,x->>'texto');
 select mensagem into m from inteligencia.pedidos_encaixe where id=b;
 update public.email_outbox set status='sending',smtp_started=false,attempts=1,claimed_at=now() where id=m;
 if not public.start_email_smtp(m,1) then raise exception 'Aviso válido recusado'; end if;
 update public.email_outbox set status='sent',sent_at=now() where id=m;
 insert into public.appointments(barbershop_id,customer_id,staff_id,service_id,starts_at,ends_at)
 values(l,d,g,s,h,h+interval '30 minutes');
 x:=public.painel_encaixes(l)->'resumo';
 if x->>'agendados'<>'1' or x->>'presentes'<>'0' then raise exception 'Desfecho incorreto %',x; end if;
 raise notice 'PASS encaixes, autorização, isolamento, fila, bloqueio, retirada e desfecho';
end $$;
