-- Somente em banco descartável, envolvido em BEGIN/ROLLBACK. Sem eventos reais.
create function pg_temp.confere_agenda(ok boolean, teste text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FALHA %',teste; end if;
  raise notice 'PASS %', teste;
end $$;
do $$
declare
  admin_id uuid:=gen_random_uuid(); outro uuid:=gen_random_uuid(); cliente uuid:=gen_random_uuid();
  loja uuid:=gen_random_uuid(); filial uuid:=gen_random_uuid();
  titular uuid:=gen_random_uuid(); parceiro uuid:=gen_random_uuid(); externo uuid:=gen_random_uuid();
  servico uuid:=gen_random_uuid(); servico_b uuid:=gen_random_uuid(); reserva uuid:=gen_random_uuid();
  conexao uuid; alheia uuid; la uuid; lb uuid; lc uuid; j record; k record;
  instante timestamptz:=((current_date+2+((10-extract(isodow from current_date+2)::int)%7))::timestamp+interval '10 hours') at time zone 'America/Sao_Paulo'; recurso jsonb; res jsonb; negado boolean;
begin
  insert into auth.users(id,email,raw_user_meta_data)
    select u,u||'@example.invalid','{}'::jsonb from unnest(array[admin_id,outro,cliente]) u;
  insert into public.memberships(user_id,role) values (admin_id,'platform_admin'),(outro,'platform_admin');
  insert into public.barbershops(id,name,slug) values(loja,'Loja A','a-'||loja),(filial,'Loja B','b-'||filial);
  insert into public.staff(id,barbershop_id,display_name,active) values
    (titular,loja,'Um',true),(parceiro,loja,'Dois',true),(externo,filial,'Um',true);
  insert into public.services(id,barbershop_id,name,duration_minutes,price_cents)
    values(servico,loja,'Teste',30,1500),(servico_b,filial,'Teste',30,1500);
  insert into public.google_connections(user_id,access_token,selected_calendar_id,last_calendar_sync_at)
    values (admin_id,'teste','agenda-a',now()) returning id into conexao;
  insert into public.google_connections(user_id,access_token) values(outro,'teste') returning id into alheia;
  insert into public.google_calendar_events(user_id,calendar_id,google_event_id,title,starts_at,ends_at)
    values (admin_id,'agenda-a','mesmo-id','Agenda A',instante+interval '3 hours',instante+interval '210 minutes'),
           (admin_id,'agenda-b','ignorar','Outra agenda',instante,instante+interval '30 minutes');
  perform pg_temp.confere_agenda(not has_table_privilege('authenticated','public.google_staff_events','select')
    and not has_function_privilege('authenticated','public.google_staff_snapshot(uuid,uuid,uuid)','execute')
    and not has_function_privilege('anon','public.google_staff_configure(uuid,uuid,uuid,uuid,uuid,text,text,boolean)','execute'),
    'sem acesso direto pelo navegador');
  perform pg_temp.confere_agenda(not public.google_staff_allowed(cliente,loja,titular)
    and not public.google_staff_allowed(admin_id,loja,externo),'cliente e profissional de outra loja recusados');
  la:=public.google_staff_configure(admin_id,conexao,loja,titular,null,'agenda-a','A',false);
  res:=public.google_staff_snapshot(admin_id,loja,la);
  perform pg_temp.confere_agenda(jsonb_array_length(res->'events')=1 and res#>>'{events,0,title}'='Agenda A',
    'reaproveita apenas os dados da agenda selecionada');
  negado:=false;
  begin perform public.google_staff_configure(admin_id,conexao,filial,externo,null,'agenda-a','A',false);
    exception when others then negado:=sqlerrm='GOOGLE_CALENDAR_IN_USE'; end;
  perform pg_temp.confere_agenda(negado,'a mesma agenda não pode atender duas lojas');
  negado:=false;
  begin perform public.google_staff_configure(outro,alheia,loja,titular,la,'agenda-y','Y',true);
    exception when others then negado:=sqlerrm='GOOGLE_STALE_BINDING'; end;
  perform pg_temp.confere_agenda(negado and public.google_staff_snapshot(outro,loja,null)#>>'{links,0,calendar_name}' is null,
    'outro administrador não assume nem vê a agenda privada');
  negado:=false;
  begin update public.google_connections set push_scope='shop' where id=conexao;
    exception when others then negado:=sqlerrm='GOOGLE_CALENDAR_IN_USE'; end;
  perform pg_temp.confere_agenda(negado,'cópia geral para destino delegado recusada');
  negado:=false;
  begin update public.google_connections set push_scope='mine', selected_calendar_id='agenda-distinta' where id=conexao;
    exception when others then negado:=sqlerrm='GOOGLE_CALENDAR_IN_USE'; end;
  perform pg_temp.confere_agenda(negado,'a conexão delegada não duplica reservas no modo pessoal');
  negado:=false;
  begin update public.google_connections set google_email='outra@example.invalid' where id=conexao;
    exception when others then negado:=sqlerrm='GOOGLE_ACCOUNT_IN_USE'; end;
  perform pg_temp.confere_agenda(negado,'troca de conta não transfere os vínculos da anterior');
  lb:=public.google_staff_configure(admin_id,conexao,loja,parceiro,null,'agenda-b','B',true);
  lc:=public.google_staff_configure(admin_id,conexao,filial,externo,null,'agenda-c','C',true);
  perform public.google_staff_import(admin_id,filial,externo,lc,clock_timestamp(),'[]'::jsonb);
  perform public.google_staff_import(admin_id,loja,parceiro,lb,now(),
    jsonb_build_array(jsonb_build_object('id','mesmo-id','title','Agenda B','starts_at',instante,
      'ends_at',instante+interval '1 hour','all_day',false)));
  perform pg_temp.confere_agenda(public.google_staff_snapshot(admin_id,loja,lb)#>>'{events,0,title}'='Agenda B'
    and public.google_staff_snapshot(admin_id,loja,la)#>>'{events,0,title}'='Agenda A'
    and public.google_staff_snapshot(admin_id,filial,lc)->'events'='[]'::jsonb,'mesmo id de evento, três agendas isoladas');
  negado:=false;
  begin perform public.google_staff_snapshot(admin_id,filial,la);
    exception when others then negado:=sqlerrm='GOOGLE_STALE_BINDING'; end;
  perform pg_temp.confere_agenda(negado,'não lê o vínculo trocando só o estabelecimento');
  insert into public.appointments(id,barbershop_id,staff_id,customer_id,service_id,status,starts_at,ends_at)
    values(reserva,loja,titular,cliente,servico,'confirmed',instante,instante+interval '30 minutes');
  perform pg_temp.confere_agenda(not exists(select 1 from public.google_staff_jobs),'apenas leitura não envia reservas');
  perform public.google_staff_configure(admin_id,conexao,loja,titular,la,'agenda-a','A',true);
  select * into strict j from public.google_staff_claim();
  recurso:=public.google_staff_prepare(j.job,j.ticket,j.version);
  perform pg_temp.confere_agenda(recurso->>'calendar_id'='agenda-a' and not (recurso->>'remove')::boolean,
    'somente agenda do profissional selecionado');
  update public.appointments set starts_at=instante+interval '1 hour',ends_at=instante+interval '90 minutes' where id=reserva;
  perform pg_temp.confere_agenda(public.google_staff_prepare(j.job,j.ticket,j.version) is null,'reserva alterada durante o envio invalida versão antiga');
  perform public.google_staff_finish(j.job,j.ticket,j.version,true);
  select * into strict k from public.google_staff_claim();
  res:=public.google_staff_prepare(k.job,k.ticket,k.version);
  perform pg_temp.confere_agenda(recurso->>'event_id'=res->>'event_id' and (res->>'start')::timestamptz=instante+interval '1 hour',
    'remarcação atualiza a mesma cópia');
  perform public.google_staff_finish(k.job,k.ticket,k.version,true);
  update public.appointments set staff_id=parceiro where id=reserva;
  perform pg_temp.confere_agenda((select count(*) from public.google_staff_jobs where status='pending')=2,
    'troca de barbeiro cria apenas remoção e inclusão');
  for j in select * from public.google_staff_claim() loop
    res:=public.google_staff_prepare(j.job,j.ticket,j.version);
    perform pg_temp.confere_agenda((res->>'calendar_id'='agenda-a' and (res->>'remove')::boolean)
      or (res->>'calendar_id'='agenda-b' and not (res->>'remove')::boolean),'cada ação no destino correto');
    perform public.google_staff_finish(j.job,j.ticket,j.version,true);
  end loop;
  update public.appointments set status='cancelled' where id=reserva;
  select * into strict j from public.google_staff_claim();
  res:=public.google_staff_prepare(j.job,j.ticket,j.version);
  perform pg_temp.confere_agenda(res->>'calendar_id'='agenda-b' and (res->>'remove')::boolean,'cancelamento só na nova agenda');
  perform public.google_staff_finish(j.job,j.ticket,j.version,true);
  perform public.google_staff_configure(admin_id,conexao,loja,parceiro,lb,null,null,false);
  perform pg_temp.confere_agenda(not exists(select 1 from public.google_staff_events where link_id=lb)
    and exists(select 1 from public.google_staff_links where id=la),'desvincular não afeta o colega');
  insert into public.appointments(barbershop_id,staff_id,customer_id,service_id,status,starts_at,ends_at)
    values (filial,externo,cliente,servico_b,'confirmed',instante,instante+interval '30 minutes');
  select * into strict j from public.google_staff_claim();
  perform pg_temp.confere_agenda(public.google_staff_prepare(j.job,j.ticket,j.version)->>'calendar_id'='agenda-c',
    'mesma conta em outra loja usa apenas sua agenda');
  delete from public.memberships where user_id=admin_id;
  perform pg_temp.confere_agenda(public.google_staff_prepare(j.job,j.ticket,j.version) is null,'perda de permissão impede o envio');
  delete from public.google_connections where id=conexao;
  perform pg_temp.confere_agenda(not exists(select 1 from public.google_staff_jobs)
    and not exists(select 1 from public.google_staff_events),'desconexão remove cópias locais e tarefas');
end $$;
