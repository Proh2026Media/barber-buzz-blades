-- Somente em ensaio transacional e com reversão.
create function pg_temp.verifica(ok boolean, detalhe text) returns void language plpgsql as $$
begin
 if ok is distinct from true then raise exception 'FALHA %',detalhe; end if;
 raise notice 'PASS %',detalhe;
end $$;
do $$
declare
 l uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid(); gestor uuid:=gen_random_uuid(); parceiro uuid:=gen_random_uuid(); cliente uuid:=gen_random_uuid();
 f uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); priv uuid:=gen_random_uuid();
 v uuid:=gen_random_uuid(); r jsonb; dados jsonb:='{"versao":0,"recebido":3900,"desconto":100,"estorno":100,"extras":50,"repasse":400}';
 pendente uuid:=gen_random_uuid(); ag uuid:=gen_random_uuid(); premio uuid:=gen_random_uuid();
 d date:=current_date+2+((10-extract(isodow from current_date+2)::int)%7);
 h timestamptz:=(d::timestamp+interval '10 hours') at time zone 'America/Sao_Paulo';
begin
 insert into public.barbershops(id,name,slug) values(l,'Teste','teste-'||left(l::text,8)),(outra,'Outra','outra-'||left(l::text,8));
 insert into public.barbershop_settings(barbershop_id) values(l) on conflict do nothing;
 insert into auth.users(id,email,raw_user_meta_data) select id,id||'@example.invalid','{}' from unnest(array[gestor,parceiro,cliente]) id;
 insert into public.memberships(user_id,barbershop_id,role) values(cliente,l,'customer');
 insert into public.staff(barbershop_id,id,booking_slug,display_name,user_id) values(l,f,'um','Um',parceiro),(l,g,'gestor','Gestor',gestor);
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values(l,gestor,g,'owner',100),(l,parceiro,f,'associate',null);
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(s,l,'Corte',30,4500);
 insert into public.staff_services(staff_id,barbershop_id,service_id,price_cents,duration_minutes) values(f,l,s,4500,30);
 update estoque_aurset.liberacao set piloto=l;
 insert into estoque_aurset.opcoes(barbershop_id,compartilhado,individual,balcao,ofertas,comissoes,autor) values(l,true,true,true,true,true,gestor);
 insert into estoque_aurset.vendedores(barbershop_id,profissional,membro,usuario,habilitado,regra,taxa,autor)
 select l,f,id,parceiro,true,'fixa',400,gestor from public.shop_members where staff_id=f;
 insert into estoque_aurset.produtos(loja,id,nome,preco,custo,minimo,fisico,servicos,autor)
 values(l,p,'Pomada',4000,2000,1,4,array[s],gestor);
 insert into estoque_aurset.produtos(loja,id,nome,preco,custo,minimo,fisico,servicos,autor,dono,usuario,profissional)
 select l,priv,'Particular',6000,3500,1,3,array[s],parceiro,id,parceiro,f from public.shop_members where staff_id=f;
 insert into estoque_aurset.itens(id,loja,produto,nome,preco,custo,quantidade,estado,comissao,regra,taxa,finalizado) values(v,l,p,'Pomada',4000,2000,1,'vendido',400,'fixa',400,now());
 insert into estoque_aurset.movimentos(loja,produto,quando,motivo,unidades,saldo,reservado) values(l,p,now()-interval '3 days','entrada',5,5,0);
 insert into public.loyalty_redemptions(id,barbershop_id,user_id,reward_name,cost_points,status,resolved_at)
 values(premio,l,cliente,'Prêmio',100,'fulfilled',now());
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 perform pg_temp.verifica(public.inteligencia_resultados(l) is null,'desligado por padrão');
 insert into inteligencia.config(loja,produtos) values(l,true);
 perform pg_temp.verifica(not has_schema_privilege('authenticated','inteligencia','usage') and not has_function_privilege('anon','public.inteligencia_resultados(uuid,int,int)','execute'),'tabelas privadas');
 set local role authenticated;
 r:=public.inteligencia_resultados(l);
 perform pg_temp.verifica(r->>'escopo'='loja' and r#>>'{vendas,0,margem}'='1600' and r#>>'{estoque,0,cobertura}'='16.0' and jsonb_array_length(r->'estoque')=1,'margem e dias disponíveis da loja');
 perform public.inteligencia_conferir(l,'prazo',p,'{"dias":15,"folga":2}');
 perform public.inteligencia_conferir(l,'produto',v,dados);
 perform public.inteligencia_conferir(l,'premio',premio,'{"versao":0,"recebido":0,"desconto":0,"estorno":0,"extras":500,"repasse":0}');
 r:=public.inteligencia_resultados(l);
 perform pg_temp.verifica(r#>>'{vendas,0,liquido}'='3800' and r#>>'{vendas,0,repasse}'='400' and r#>>'{fidelidade,premios}'='500','estorno, repasse e custo do prêmio');
 begin perform public.inteligencia_conferir(l,'produto',v,dados); raise exception 'Duplicou'; exception when raise_exception then if sqlerrm<>'REVISE_CONFERENCIA' then raise; end if; end;
 begin perform public.inteligencia_conferir(l,'produto',v,dados||'{"versao":1,"estorno":4000}'); raise exception 'Estorno maior'; exception when check_violation then null; end;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 r:=public.inteligencia_resultados(l);
 perform pg_temp.verifica(r->>'escopo'='proprio' and r#>>'{estoque,0,nome}'='Particular' and r->>'total'='0' and r#>>'{estoque,0,cobertura}' is null,'carteira privada e previsão vazia');
 begin perform public.inteligencia_conferir(l,'produto',v,dados); raise exception 'Parceiro conferiu loja'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',cliente::text,true);
 perform pg_temp.verifica(public.inteligencia_resultados(l) is null and public.inteligencia_resultados(outra) is null,'cliente sem acesso');
 perform set_config('request.headers','{"x-client-info":"aurset/ofertas-v1"}',true);
 r:=public.produtos_ofertas(l,s,'um');
 perform pg_temp.verifica(jsonb_array_length(r)>0 and not (r->0 ? 'medir'),'sem aceite, catálogo normal sem sinal de medição');
 perform public.inteligencia_oferta_vista(l,'um',s,h,array[p]);
 reset role;
 perform pg_temp.verifica(not exists(select from inteligencia.vistas_produto where loja=l),'sem autorização, sem exposição');
 insert into public.customer_privacy(user_id,analytics) values(cliente,true) on conflict(user_id) do update set analytics=true;
 perform public.inteligencia_oferta_vista(l,'um',s,h,array[p]);
 perform pg_temp.verifica(exists(select from inteligencia.vistas_produto where loja=l),'exposição consentida');
 perform pg_temp.verifica(public.produtos_ofertas(l,s,'um')#>>'{0,medir}'='true','sinal explícito da loja e do cliente');
 update inteligencia.config set produtos=false where loja=l;
 perform pg_temp.verifica(not (public.produtos_ofertas(l,s,'um')->0 ? 'medir'),'sem sinal com módulo desativado');
 perform pg_temp.verifica(not exists(select from inteligencia.vistas_produto where loja=l),'desligar o módulo apaga as exposições sem reserva');
 update inteligencia.config set produtos=true where loja=l;
 perform public.inteligencia_oferta_vista(l,'um',s,h,array[p]);
 perform set_config('request.headers','{}',true);
 perform pg_temp.verifica(not (public.produtos_ofertas(l,s,'um')->0 ? 'medir'),'contrato anterior mantido');
 set local role authenticated;
 r:=public.reserva_temporaria(l,gen_random_uuid(),'iniciar',s,h,f);
 perform set_config('request.headers',jsonb_build_object('x-client-info','aurset//prazo/'||(r->>'id'))::text,true);
 perform public.agendar_com_produtos(
  jsonb_build_object('barbershop_id',l,'staff_id',f,'customer_id',cliente,'service_id',s,'starts_at',h,'ends_at',h+interval '30 minutes','booked_price_cents',4500),
  '{"tipo":"equipe"}',jsonb_build_array(jsonb_build_object('id',p,'preco',4000)));
 perform set_config('request.headers','{}',true);
 ag:=(public.minhas_retiradas(l)->0->>'agendamento')::uuid;
 reset role;
 perform pg_temp.verifica(exists(select from inteligencia.ofertas_produto where loja=l and reserva=ag and produto=p and vista),'exibição vinculada à reserva corretamente');
 -- O profissional só confirmará esta segunda reserva depois da escolha.
 perform public.inteligencia_oferta_vista(l,'um',s,h+interval '1 hour',array[p]);
 insert into public.appointments(id,barbershop_id,customer_id,staff_id,service_id,starts_at,ends_at,status,booked_price_cents)
 values(pendente,l,cliente,f,s,h+interval '1 hour',h+interval '90 minutes','pending',4500);
 perform pg_temp.verifica(exists(select from inteligencia.ofertas_produto where reserva=pendente and produto=p and vista),'exposição da reserva pendente');
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 update public.appointments set status='confirmed' where id=pendente;
 perform pg_temp.verifica((select count(*)=1 from inteligencia.ofertas_produto where reserva=pendente and produto=p and vista),'confirmar depois não duplica exposição');
 perform pg_temp.verifica(public.inteligencia_resultados(l)#>>'{visitas,elegiveis}'='0','exclui reservas sem presença');
 perform estoque_aurset.finalizar((select id from estoque_aurset.itens where agendamento=ag),true);
 -- Simula o transcurso de dois dias somente na base descartável.
 set local session_replication_role=replica;
 update public.appointments set starts_at=now()-interval '1 hour',ends_at=now()-interval '30 min',status='completed' where id=ag;
 insert into public.appointment_facts(appointment_id,finished_at,recorded_by) values(ag,now(),gestor)
  on conflict(appointment_id) do update set finished_at=now(),recorded_by=gestor;
 set local session_replication_role=origin;
 r:=public.inteligencia_resultados(l);
 perform pg_temp.verifica(r#>>'{visitas,elegiveis}'='1' and r#>>'{visitas,vistas}'='1' and r#>>'{visitas,retiradas}'='1' and r#>>'{visitas,margem100}'='160000','margem de retirada por 100 visitas sem venda avulsa');
 perform public.inteligencia_conferir(l,'servico',ag,dados);
 perform pg_temp.verifica(public.inteligencia_resultados(l)#>>'{caixa,recebido}'='7800','recebimento manual do atendimento separado da venda');
 update public.customer_privacy set analytics=false where user_id=cliente;
 perform pg_temp.verifica(not exists(select from inteligencia.vistas_produto where loja=l) and not exists(select from inteligencia.ofertas_produto where loja=l),'revogação apaga exposições');
end $$;
