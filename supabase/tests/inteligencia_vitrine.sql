-- Somente em transação de teste, com reversão. Nenhum destinatário ou calendário real.
do $teste$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); nome text:='loja-'||left(a::text,8);
 host text:=nome||'.'||public.app_platform_base_host(); cli uuid:=gen_random_uuid();
 f uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); serv uuid:=gen_random_uuid();
 admin uuid; token jsonb; v uuid; painel jsonb; i int; chave uuid; teste_prazo jsonb;
 d date:=current_date+2+((10-extract(isodow from current_date+2)::int)%7);
 h timestamptz:=(d::timestamp+interval '10 hours') at time zone 'America/Sao_Paulo';
begin
 select user_id into strict admin from public.memberships where role='platform_admin' limit 1;
 insert into public.barbershops(id,name,slug) values(a,'Loja A',nome),(b,'Loja B','b'||nome);
 insert into public.barbershop_settings(barbershop_id) values(a),(b) on conflict do nothing;
 insert into auth.users(id,email,raw_user_meta_data) values(cli,cli||'@example.invalid','{}');
 insert into public.memberships(barbershop_id,user_id,role) values(a,cli,'customer');
 insert into public.staff(id,barbershop_id,booking_slug,display_name) values(f,a,'um','Um'),(g,b,'dois','Dois');
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(serv,a,'Corte',30,4500);
 insert into public.staff_services(staff_id,barbershop_id,service_id,price_cents,duration_minutes) values(f,a,serv,4500,30);
 update site_aurset.lojas set formato='site',modelo='galeria' where barbershop_id=a;
 perform set_config('request.headers','{"x-client-info":"vitrine/google/a/celular"}',true);
 token:=public.site_visita(host,'abrir',null,null,false,false,true);
 if token ? 'vitrine' or exists(select from inteligencia.entradas where visita=(token->>'id')::uuid) then raise exception 'Coleta antes de ativar';end if;
 insert into inteligencia.config(loja,vitrine) values(a,true),(b,true);
 perform set_config('request.headers','{"x-client-info":"vitrine/email-livre/a/celular"}',true);
 token:=public.site_visita(host,'abrir',null,null,false,false,true);
 if exists(select from inteligencia.entradas where visita=(token->>'id')::uuid) then raise exception 'Aceitou canal livre';end if;
 for i in 1..5 loop
  set local role anon;
  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('request.headers','{"x-client-info":"vitrine/google/a/celular"}',true);
  token:=public.site_visita(host,'abrir',null,null,false,false,true);
  if token->>'vitrine' is distinct from 'true' then raise exception 'Não habilitou a coleta consentida'; end if;
  v:=(token->>'id')::uuid;
  perform public.intel_busca(v,a,'um',serv,d,'vazia','dia');
  perform public.intel_busca(v,a,'um',serv,d,'livre','dia');
  perform public.intel_busca(v,b,'dois',serv,d,'erro','dia');
  perform public.intel_busca(v,a,'dois',serv,d,'erro','dia');
  perform public.intel_busca(v,a,'um',serv,d,'texto','manha');
  perform public.site_visita(host,'identificacao',v);
  chave:=gen_random_uuid();
  perform set_config('request.headers',jsonb_build_object('x-client-info','aurset/'||(token->>'referencia'))::text,true);
  teste_prazo:=public.reserva_temporaria(a,chave,'iniciar',serv,h,null,'um',host);
  perform public.reserva_temporaria(a,chave,'liberar');
  reset role;
  if (select count(*) from inteligencia.buscas where visita=v)<>1 then raise exception 'Perda, mistura ou repetição';end if;
 end loop;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',cli::text,true);
 begin perform public.intel_vitrine(a); raise exception 'Cliente leu relatório privado'; exception when insufficient_privilege then null; end;
 perform public.save_my_privacy(true,false,false);
 perform public.site_visita(host,'retomar',v);
 chave:=gen_random_uuid();
 teste_prazo:=public.reserva_temporaria(a,chave,'iniciar',serv,h,f);
 perform set_config('request.headers',jsonb_build_object('x-client-info','aurset/'||(token->>'referencia')||'/prazo/'||(teste_prazo->>'id'))::text,true);
 perform public.create_direct_appointment(nome,'um',serv,h,h+interval '30 minutes');
 reset role;
 if not exists(select from inteligencia.protecoes z join site_aurset.reservas r on r.id=z.reserva and r.visita=z.visita
   where z.prazo=(teste_prazo->>'id')::uuid and z.minutos=5 and z.visita=v)
   then raise exception 'O prazo consumido não foi atribuído à visita correta';end if;
 update public.appointments set status='confirmed' where id=(select reserva from inteligencia.protecoes where prazo=(teste_prazo->>'id')::uuid) and status='pending';
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',admin::text,true);
 painel:=public.intel_vitrine(a);
 if painel#>>'{demanda,0,retornos}' is distinct from '5' or painel#>>'{prazos,0,liberadas}' is distinct from '5'
   or not painel->'grupos' @> '[{"tipo":"modelo","nome":"galeria","visitas":5}]'::jsonb
   or not painel->'grupos' @> '[{"tipo":"canal","nome":"google","visitas":5,"confirmadas":1,"presencas":0}]'::jsonb
   or not painel->'etapas' @> '[{"passo":"retorno","visitas":1}]'::jsonb
   then raise exception 'Resumo divergente %', painel; end if;
 if public.intel_vitrine(b)->'grupos'<>'[]'::jsonb then raise exception 'Mistura de lojas'; end if;
 perform set_config('request.jwt.claim.sub',cli::text,true);
 perform public.save_my_privacy(false,false,false);
 reset role;
 if exists(select from inteligencia.entradas where visita=v) or exists(select from inteligencia.buscas where visita=v)
  or exists(select from inteligencia.protecoes where visita=v) then raise exception 'Revogação incompleta'; end if;
 perform set_config('request.jwt.claim.sub',admin::text,true);
 if public.intel_vitrine(a)->'grupos'<>'[]'::jsonb then raise exception 'Grupo pequeno exposto';end if;
end $teste$;
