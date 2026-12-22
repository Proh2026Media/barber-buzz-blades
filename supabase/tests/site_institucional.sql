-- Dados fictícios. Executar em transação com rollback.
do $teste$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); nome text:='site-'||left(a::text,8);
 host text:=nome||'.'||public.app_platform_base_host(); outro text:='b'||host;
 dono uuid:=gen_random_uuid(); emp uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); par uuid:=gen_random_uuid();
 mino uuid:=gen_random_uuid(); cli uuid:=gen_random_uuid(); fora uuid:=gen_random_uuid();
 p uuid:=gen_random_uuid(); q uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); z uuid:=gen_random_uuid();
 v uuid:=gen_random_uuid(); serv uuid:=gen_random_uuid(); ap uuid:=gen_random_uuid();
 inicio timestamptz:= ((current_date+2+((10-extract(isodow from current_date+2)::int)%7))::timestamp+interval '10 hours') at time zone 'America/Sao_Paulo';
 motivo text; d jsonb; base jsonb; projeto jsonb; token jsonb; negativo jsonb; resumo jsonb; foto text:='data:image/jpeg;base64,/9j/'||repeat('A',48);
begin
 insert into public.barbershops(id,name,slug) values(a,'Estúdio A',nome),(b,'Estúdio B','b'||nome);
 insert into public.barbershop_settings(barbershop_id) values(a),(b) on conflict do nothing;
 insert into auth.users(id,email,raw_user_meta_data) select id,id||'@example.invalid','{}' from unnest(array[dono,emp,par,mino,cli,fora]) id;
 insert into public.staff(barbershop_id,id,user_id,booking_slug,display_name) values
   (a,t,dono,'gestor','Gestor'),(a,p,emp,'um','Um'),(a,q,par,'dois','Dois'),(a,r,mino,'tres','Três'),(a,z,null,'quatro','Quatro'),(b,v,fora,'um','Outra');
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values
   (a,dono,t,'owner',70),(a,mino,r,'owner',30),(a,emp,p,'employee',null),(a,par,q,'associate',null),
   (b,fora,v,'owner',100);
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(serv,a,'Corte',30,4500);
 insert into public.staff_services(staff_id,barbershop_id,service_id,price_cents,duration_minutes) values(p,a,serv,4800,30),(q,a,serv,4500,30);
 insert into public.memberships(user_id,barbershop_id,role) values(cli,a,'customer');
 if public.site_publico(host)->>'formato' is distinct from 'agenda' then raise exception 'Padrão da loja nova'; end if;
 update site_aurset.lojas set ativo=false where barbershop_id in(a,b);
 if public.site_publico(host) is not null or public.get_public_shop_landing(null,host) is null then raise exception 'Desligado'; end if;
 update site_aurset.lojas set ativo=true where barbershop_id=a;
 delete from public.shop_admin_notices where barbershop_id=a;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 if public.site_editor(a,p)->>'nivel' is distinct from 'aprovacao' or public.site_editor(a,q)->>'nivel'<>'autonomia'
   or public.site_editor(a,r)->>'nivel'<>'gestao' or public.site_editor(a,z)->>'nivel'<>'gestao'
   or public.site_editor(a,v) is not null then raise exception 'Padrão ou escopo'; end if;
 d:=public.site_salvar(a,null,'publicar',0,'{"formato":"site","equipeSite":false,"equipeAgenda":true,"extras":{"comodidades":["Café"]}}');
 if public.site_publico(host)#>>'{catalogo,0,centavos}' is distinct from '4500' or public.site_publico(host)#>>'{catalogo,0,centavos_max}' is distinct from '4800' or public.site_publico(host)::text like '%"slug"%' then raise exception 'Catálogo sem equipe'; end if;
 if d->>'versao'<>'1' or public.site_publico(host)->'equipe'<>'[]' or public.consultar_agenda_publica(host) is null
   or public.site_publico(outro) is not null or public.site_publico(host,'invalido') is not null then raise exception 'Visibilidade'; end if;
 perform public.site_salvar(a,null,'publicar',1,'{"formato":"integrado","equipeSite":true,"equipeAgenda":false,"extras":{}}');
 if public.consultar_agenda_publica(host) is not null or public.get_public_shop_landing(null,host)->'staff'<>'[]'
   or jsonb_array_length(public.site_publico(host)->'equipe')<>5 then raise exception 'Agenda oculta'; end if;
 begin perform public.site_salvar(a,null,'publicar',2,'{"formato":"site","modelo":"invalido","extras":{}}');
   raise exception 'Modelo desconhecido'; exception when invalid_parameter_value then null; end;
 perform public.site_salvar(a,null,'publicar',2,'{"formato":"integrado","modelo":"editorial","abertura":"agenda","equipeSite":true,"equipeAgenda":true,"extras":{}}');
 if public.site_publico(host,'um')->>'modelo' is distinct from 'editorial' then raise exception 'Modelo herdado'; end if;
 if public.site_publico(host,'um')->>'formato'<>'integrado' or public.site_publico(host,'um',true)->>'formato'<>'agenda'
   or public.site_publico(host,'um')#>>'{equipe,0,servicos,0,centavos}' is distinct from '4800'
   or public.site_publico(host,'dois')#>>'{equipe,0,servicos,0,centavos}' is distinct from '4500'
   or jsonb_array_length(public.site_publico(host,'um')->'equipe')<>1 then raise exception 'Herança, preço próprio ou equipe'; end if;
 perform set_config('request.jwt.claim.sub',emp::text,true);
 begin update public.staff set bio='sem autorização' where id=p; if found then raise exception 'Atualização direta'; end if;
 exception when insufficient_privilege then null; end;
 base:=public.site_editor(a,p);
 projeto:=jsonb_build_object('formato','site','modelo','scrooll','abertura','link','atualizado',base->'atualizado',
   'perfil',base->'perfil'||jsonb_build_object('bio','Revisada','foto',foto),
   'extras',jsonb_build_object('portfolio',jsonb_build_array(jsonb_build_object('foto',foto,'servico',serv,'autorizado',true))));
 begin perform public.site_salvar(a,p,'publicar',0,projeto); raise exception 'Publicação direta';
 exception when insufficient_privilege then null; end;
 begin perform public.site_salvar(a,p,'enviar',0,jsonb_set(projeto,'{extras,portfolio,0,servico}',to_jsonb(v))); raise exception 'Serviço incorreto';
 exception when invalid_parameter_value then null; end;
 perform public.site_salvar(a,p,'enviar',0,projeto);
 if public.site_publico(host)::text like '%Revisada%' or public.site_publico(host)::text like '%jpeg%' then raise exception 'Rascunho público'; end if;
 reset role;
 -- As notificações são coalescidas por transação. Isolar esta publicação na mesma transação de teste.
 delete from public.shop_admin_notices where barbershop_id=a;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',par::text,true);
 if public.site_editor(a,p) is not null then raise exception 'Rascunho de colega'; end if;
 d:=public.site_editor(a,q);
 perform public.site_salvar(a,q,'publicar',0,jsonb_build_object('formato','agenda','perfil',d->'perfil','extras','{}'::jsonb,'atualizado',d->'atualizado'));
 if public.site_publico(host,'dois')->>'formato'<>'agenda' then raise exception 'Exceção'; end if;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 perform public.site_salvar(a,p,'recusar',1,'{}');
 if public.site_editor(a,p)->>'rascunho' is not null then raise exception 'Rascunho recusado ainda exposto para revisão'; end if;
 if public.site_publico(host)::text like '%Revisada%' then raise exception 'Recusa'; end if;
 perform set_config('request.jwt.claim.sub',emp::text,true);
 perform public.site_salvar(a,p,'enviar',2,projeto);
 perform set_config('request.jwt.claim.sub',dono::text,true);
 perform public.site_salvar(a,p,'nivel',3,'{"nivel":"gestao"}');
 begin perform public.site_salvar(a,p,'aprovar',4,'{}'); raise exception 'Perda de autorização';
 exception when insufficient_privilege then null; end;
 perform public.site_salvar(a,p,'nivel',4,'{"nivel":null}');
 perform set_config('request.jwt.claim.sub',emp::text,true);
 perform public.site_salvar(a,p,'enviar',5,projeto);
 perform set_config('request.jwt.claim.sub',dono::text,true);
 perform public.site_salvar(a,p,'aprovar',6,'{}');
 if public.site_publico(host,'um',true)->>'formato' is distinct from 'site' or
    public.site_publico(host,'um',true)->>'modelo' is distinct from 'scrooll' or
    public.site_publico(host,null,true)->>'formato' is distinct from 'agenda' or
    public.site_publico(host)->>'modelo' is distinct from 'editorial' then raise exception 'PWA por link'; end if;
 if public.perfil_publico_profissional(host,'um')#>>'{profissional,bio}' is distinct from 'Revisada' or
    public.site_publico(host,'um')#>>'{equipe,0,extras,portfolio,0,servico}' is distinct from serv::text or
    public.consultar_agenda_publica(host)::text not like '%Revisada%' then raise exception 'Aprovação incompleta'; end if;
 reset role;
 perform set_config('request.jwt.claim.sub','',true);
 if not exists(select from public.shop_admin_notices where actor_id=par and barbershop_id=a) then raise exception 'Sem aviso'; end if;
 update public.staff_services set price_cents=5100 where staff_id=q;
 if public.site_publico(host,'dois')->>'formato'<>'agenda' or site_aurset.ofertas(a,q)#>>'{0,centavos}'<>'5100' then raise exception 'Preço'; end if;
 update public.staff_services set active=false where staff_id=p and service_id=serv;
 if public.site_publico(host,'um')#>'{equipe,0,extras,portfolio}'<>'[]' then raise exception 'Serviço retirado'; end if;
 update public.staff_services set active=true where staff_id=p and service_id=serv;
 set local role anon;
 begin perform 1 from site_aurset.paginas; raise exception 'Tabela exposta'; exception when insufficient_privilege then null; end;
 if public.site_visita(host,'abrir') is not null then raise exception 'Sem aceite'; end if;
 negativo:=public.site_visita(host,'abrir',null,'um',false,false,true);
 token:=public.site_visita(host,'abrir',null,'dois',false,false,true);
 if token is null or public.site_visita(outro,'iniciar',(token->>'id')::uuid) is not null then raise exception 'Isolamento'; end if;
 if public.site_visita(host,'profissional',(token->>'id')::uuid) is null then raise exception 'Etapa fixa não encerra visita'; end if;
 perform public.site_visita(host,'servico',(token->>'id')::uuid);
 perform public.site_visita(host,'identificacao',(token->>'id')::uuid);
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',cli::text,true);
 if public.site_visita(host,'retomar',(negativo->>'id')::uuid) is not null then raise exception 'Conflito'; end if;
 perform public.save_my_privacy(true,false,false);
 if public.site_visita(host,'retomar',(token->>'id')::uuid) is null then raise exception 'Retorno'; end if;
 perform public.site_visita(host,'confirmar',(token->>'id')::uuid);
 perform public.site_visita(host,'confirmar',(token->>'id')::uuid);
 d:=public.reserva_temporaria(a,gen_random_uuid(),'iniciar',serv,inicio,q);
 perform set_config('request.headers',jsonb_build_object('x-client-info','aurset/'||(token->>'referencia')||'/prazo/'||(d->>'id'))::text,true);
 ap:=public.create_direct_appointment(nome,'dois',serv,inicio,inicio+interval '30 minutes');
 reset role;
 if not exists(select from public.appointments where id=ap and barbershop_id=a and staff_id=q and service_id=serv
   and customer_id=cli and booked_price_cents=5100 and ends_at=inicio+interval '30 minutes') then raise exception 'Reserva em link pessoal'; end if;
 -- Em lojas sem confirmação automática, somente a transição para confirmada atribui a conversão.
 if exists(select from public.appointments where id=ap and status='pending') then
    if exists(select from site_aurset.reservas where id=ap and confirmada) then raise exception 'Pendente contabilizada'; end if;
    update public.appointments set status='confirmed' where id=ap;
 end if;
 update public.appointments set starts_at=inicio+interval '1 hour',ends_at=inicio+interval '90 minutes' where id=ap;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',par::text,true);
 resumo:=public.site_relatorio(a,current_date-1,current_date+1);
 if resumo#>>'{linhas,0,reservas}' is distinct from '1' or resumo#>>'{linhas,0,convertidas}' is distinct from '1' or
   resumo#>>'{linhas,0,visitas}' is distinct from '1' then raise exception 'Reservas %',resumo; end if;
 begin perform public.site_relatorio(a,current_date-1,current_date+1,p); raise exception 'Relatório alheio'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',emp::text,true);
 if public.site_relatorio(a,current_date-1,current_date+1)->'linhas'<>'[]' then raise exception 'Outro parceiro'; end if;
 perform set_config('request.jwt.claim.sub',cli::text,true);
 reset role;
 insert into public.appointments(id,barbershop_id,customer_id,service_id,staff_id,starts_at,ends_at,status,booked_price_cents)
   values(gen_random_uuid(),a,cli,serv,q,inicio+interval '2 hours',inicio+interval '150 minutes','confirmed',5100);
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 resumo:=public.site_relatorio(a,current_date-1,current_date+1);
 if resumo#>>'{linhas,0,reservas}' is distinct from '2' or resumo#>>'{linhas,0,convertidas}' is distinct from '1'
  or resumo#>>'{etapas,profissional}' is not null then raise exception 'Duplicação ou etapa pré-definida %',resumo; end if;
 perform set_config('request.jwt.claim.sub',fora::text,true);
 begin perform public.site_relatorio(a,current_date-1,current_date+1); raise exception 'Relatório entre lojas'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',cli::text,true);
 token:=public.site_visita(host,'abrir',null,null,true,false,true);
 perform public.site_visita(host,'dia',(token->>'id')::uuid);
 reset role;
 update site_aurset.visitas set ultima=now()-interval '31 minutes' where id=(token->>'id')::uuid;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 if not (public.site_relatorio(a,current_date-1,current_date+1)->'linhas' @> '[{"ambiente":"pwa","resultado_final":"dia","formato":"agenda"}]') then raise exception 'Saída presumida'; end if;
 foreach motivo in array array['retomar','sem_vagas','perdido','erro'] loop
   perform set_config('request.jwt.claim.sub',cli::text,true);
   perform public.site_visita(host,motivo,(token->>'id')::uuid);
   perform set_config('request.jwt.claim.sub',dono::text,true);
   resumo:=public.site_relatorio(a,current_date-1,current_date+1);
   if not exists(select from jsonb_array_elements(resumo->'linhas') l where l->>'ambiente'='pwa' and
      l->>'resultado_final'=case when motivo='retomar' then 'ativa' else motivo end)
      then raise exception 'Retomada ou motivo %',motivo; end if;
 end loop;
 perform set_config('request.jwt.claim.sub',cli::text,true);
 perform public.site_visita(host,'retirar',(token->>'id')::uuid);
 if public.site_visita(host,'retomar',(token->>'id')::uuid) is not null then raise exception 'Retirada'; end if;
 perform public.save_my_privacy(false,false,false);
 perform set_config('request.headers','{}',true);
 v:=public.create_direct_appointment(nome,'um',serv,inicio+interval '4 hours',inicio+interval '270 minutes');
 reset role;
 if not exists(select from public.appointments where id=v and staff_id=p and booked_price_cents=4800)
   or exists(select from site_aurset.reservas where id=v) then raise exception 'Reserva sem autorização de análise'; end if;
 if exists(select from site_aurset.visitas where loja=a) or not exists(select from public.appointments where id=ap) then raise exception 'Retirada'; end if;
 update site_aurset.lojas set ativo=false where barbershop_id=a;
 if public.site_publico(host) is not null or public.consultar_agenda_publica(host) is null then raise exception 'Retorno'; end if;
 update site_aurset.lojas set equipe_agenda=false,equipe_site=false where barbershop_id=a;
 if public.consultar_agenda_publica(host) is not null or public.perfil_publico_profissional(host,'um') is not null
    or public.get_public_shop_landing(null,host)->'staff'<>'[]' then raise exception 'Retorno reabriu equipe privada'; end if;
 raise notice 'PASS site, perfis, privacidade e reservas';
end $teste$;
