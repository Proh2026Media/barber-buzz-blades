-- Executar somente em banco de ensaio, em uma transação com reversão.
create function pg_temp.confere(ok boolean, texto text) returns void language plpgsql as $$
begin
 if ok is distinct from true then raise exception 'FALHA %',texto; end if;
 raise notice 'PASS %',texto;
end $$;
create function pg_temp.executar(loja uuid,acao text,dados jsonb) returns jsonb language sql as $$
 select public.produtos_loja(loja,acao,jsonb_build_object('chave',gen_random_uuid())||dados)
$$;
do $$
declare
 loja uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid(); dono uuid:=gen_random_uuid(); socio uuid:=gen_random_uuid();
 parceiro uuid:=gen_random_uuid(); empregado uuid:=gen_random_uuid(); cliente uuid:=gen_random_uuid(); outro uuid:=gen_random_uuid();
 f uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); serv uuid:=gen_random_uuid();
 d date:=current_date+2+((10-extract(isodow from current_date+2)::int)%7);
 h timestamptz:=(d::timestamp+interval '10 hours') at time zone 'America/Sao_Paulo';
 r jsonb; op jsonb:='{"compartilhado":true,"individual":true,"balcao":true,"ofertas":true,"comissoes":true}';
 p uuid; priv uuid; venda jsonb; dados jsonb; ag uuid; itens jsonb; ref uuid; slug text:='loja-'||left(loja::text,8);
begin
 insert into public.barbershops(id,name,slug) values(loja,'Loja Teste B',slug),(outra,'Segunda','outra-'||slug);
 insert into public.barbershop_settings(barbershop_id) values(loja),(outra) on conflict do nothing;
 insert into auth.users(id,email,raw_user_meta_data) select id,id||'@example.invalid','{}'
   from unnest(array[dono,socio,parceiro,empregado,cliente,outro]) id;
 insert into public.memberships(user_id,barbershop_id,role) values(cliente,loja,'customer'),(outro,loja,'customer');
 insert into public.staff(barbershop_id,id,booking_slug,display_name,user_id) values
   (loja,f,'um','Um',parceiro),(loja,g,'dois','Dois',empregado),(loja,s,'socio','Sócio',socio),(loja,k,'dono','Dono',dono);
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values
   (loja,dono,k,'owner',60),(loja,socio,s,'owner',40),(loja,parceiro,f,'associate',null),(loja,empregado,g,'employee',null);
 insert into public.services(id,barbershop_id,name,duration_minutes,price_cents) values(serv,loja,'Corte',30,4500);
 insert into public.staff_services(staff_id,barbershop_id,service_id,price_cents,duration_minutes)
   values(f,loja,serv,4500,30),(g,loja,serv,4500,30);
 perform pg_temp.confere(not has_schema_privilege('authenticated','estoque_aurset','usage') and
   not has_function_privilege('anon','public.produtos_loja(uuid,text,jsonb)','execute'),'sem leitura direta ou anônima');
 perform set_config('request.jwt.claim.sub',dono::text,true);
 perform pg_temp.confere(public.produtos_loja(loja,'acesso')='false','piloto não depende do nome público');
 update estoque_aurset.liberacao set piloto=loja;
 set local role authenticated;
 perform pg_temp.confere(public.produtos_loja(loja)->'opcoes'->>'ofertas'='false','tudo desligado no início');
 perform pg_temp.executar(loja,'opcoes',op);
 perform pg_temp.executar(loja,'autorizar',jsonb_build_object('profissional',f,'habilitado',true,'regra','margem','taxa',2000));
 perform pg_temp.executar(loja,'autorizar',jsonb_build_object('profissional',g,'habilitado',true,'regra','fixa','taxa',350));
 dados:=jsonb_build_object('nome','Pomada','preco',5000,'custo',3000,'minimo',2,'quantidade',3,'servicos',array[serv]);
 perform pg_temp.executar(loja,'salvar',dados);
 p:=(public.produtos_loja(loja)->'produtos'->0->>'id')::uuid;
 perform pg_temp.confere(public.produtos_loja(outra,'acesso')='false','segunda loja isolada');
 perform set_config('request.jwt.claim.sub',socio::text,true);
 perform pg_temp.confere(public.produtos_loja(loja)->>'gerente'='false','minoritário somente consulta');
 begin perform pg_temp.executar(loja,'opcoes',op); raise exception 'Minoritário editou'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',empregado::text,true);
 perform pg_temp.confere(not (public.produtos_loja(loja)->'produtos'->0 ? 'custo'),'vendedor sem custo da loja');
 venda:=jsonb_build_object('chave',gen_random_uuid(),'id',p,'preco',5000,'quantidade',2,'profissional',f);
 perform pg_temp.executar(loja,'vender',venda);
 perform pg_temp.executar(loja,'vender',venda);
 r:=public.produtos_loja(loja);
 perform pg_temp.confere((r->'produtos'->0->>'disponivel')::int=1 and (r->'vendas'->0->>'comissao')::int=700
   and jsonb_array_length(r->'vendas')=1,'repetição não duplica venda e vendedor não pode atribuir a outro');
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 perform pg_temp.executar(loja,'salvar',dados||'{"individual":true,"nome":"Óleo"}');
 select (a->>'id')::uuid into strict priv from jsonb_array_elements(public.produtos_loja(loja)->'produtos') a where a->>'individual'='true';
 perform pg_temp.executar(loja,'vender',jsonb_build_object('id',priv,'preco',5000,'quantidade',1));
 perform pg_temp.confere(public.produtos_loja(loja)->'vendas'->0->>'comissao'='0','estoque pessoal não paga comissão da loja');
 perform set_config('request.jwt.claim.sub',dono::text,true);
 perform pg_temp.confere(jsonb_array_length(public.produtos_loja(loja)->'produtos')=1,'gestão não vê carteira privada');
 begin perform pg_temp.executar(loja,'ajustar',jsonb_build_object('id',priv,'quantidade',1,'motivo','entrada'));
    raise exception 'Gestor alterou carteira de terceiro'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',cliente::text,true);
 perform pg_temp.confere(jsonb_array_length(public.produtos_ofertas(loja,serv,'um'))=2 and
   jsonb_array_length(public.produtos_ofertas(loja,serv,g::text))=1,'ofertas filtradas pelo profissional e pelo serviço');
 itens:=jsonb_build_array(jsonb_build_object('id',p,'preco',5000));
 dados:=jsonb_build_object('barbershop_id',loja,'staff_id',f,'customer_id',cliente,'service_id',serv,
   'starts_at',h,'ends_at',h+interval '30 min','booked_price_cents',4500);
 r:=public.reserva_temporaria(loja,gen_random_uuid(),'iniciar',serv,h,f);
 perform set_config('request.headers',jsonb_build_object('x-client-info','aurset//prazo/'||(r->>'id'))::text,true);
 begin
   perform public.agendar_com_produtos(dados,'{"tipo":"equipe"}',jsonb_build_array(jsonb_build_object('id',p,'preco',1)));
   raise exception 'Aceitou preço adulterado';
 exception when raise_exception then if sqlerrm<>'PRODUTO_INDISPONIVEL' then raise; end if; end;
 perform public.agendar_com_produtos(dados,'{"tipo":"equipe"}',itens);
 perform set_config('request.headers','{}',true);
 r:=public.minhas_retiradas(loja);
 ag:=(r->0->>'agendamento')::uuid; ref:=(r->0->>'id')::uuid;
 perform pg_temp.confere(ag is not null and public.produtos_ofertas(loja,serv,'dois')='[]','última unidade protegida na confirmação');
 perform set_config('request.jwt.claim.sub',outro::text,true);
 begin perform public.minhas_retiradas(loja,ref); raise exception 'Outro cliente retirou'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 begin perform pg_temp.executar(loja,'vender',jsonb_build_object('id',p,'quantidade',1,'preco',5000));
   raise exception 'Vendeu unidade reservada'; exception when raise_exception then if sqlerrm<>'PRODUTO_INDISPONIVEL' then raise; end if; end;
 perform pg_temp.confere(public.produtos_loja(loja)->'produtos'->0->>'fisico'='1','separar não dá baixa física');
 perform set_config('request.jwt.claim.sub',cliente::text,true);
 perform public.minhas_retiradas(loja,ref);
 perform pg_temp.confere(public.minhas_retiradas(loja)='[]' and exists(select from public.appointments where id=ag and status='confirmed'),
   'desistência preserva o horário');
 dados:=dados||jsonb_build_object('starts_at',h+interval '1 hour','ends_at',h+interval '90 min');
 perform public.agendar_com_produtos(dados,jsonb_build_object('tipo','direto','loja',slug,'profissional','um'),itens);
 ag:=(public.minhas_retiradas(loja)->0->>'agendamento')::uuid;
 reset role;
 update public.appointments set status='cancelled' where id=ag;
 perform pg_temp.confere((select reservado=0 from estoque_aurset.produtos where id=p),'link direto e devolução por cancelamento');
 dados:=dados||jsonb_build_object('starts_at',h+interval '2 hours','ends_at',h+interval '150 min');
 perform public.agendar_com_produtos(dados,'{"tipo":"equipe"}',itens);
 ag:=(public.minhas_retiradas(loja)->0->>'agendamento')::uuid;
 insert into public.appointment_facts(appointment_id,no_show_at,recorded_by) values(ag,now(),dono)
 on conflict (appointment_id) do update set no_show_at=now();
 perform pg_temp.confere((select reservado=0 from estoque_aurset.produtos where id=p),'falta libera a unidade');
 dados:=dados||jsonb_build_object('starts_at',h+interval '3 hours','ends_at',h+interval '210 min');
 perform public.agendar_com_produtos(dados,'{"tipo":"equipe"}',itens);
 ref:=(public.minhas_retiradas(loja)->0->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',dono::text,true);
 perform pg_temp.executar(loja,'autorizar',jsonb_build_object('profissional',f,'habilitado',true,'regra','percentual','taxa',3000));
 perform pg_temp.executar(loja,'entregar',jsonb_build_object('id',ref));
 perform pg_temp.confere((select comissao=400 and estado='vendido' from estoque_aurset.itens where id=ref)
  and (select fisico=0 and reservado=0 from estoque_aurset.produtos where id=p),'retirada única com taxa original sobre a margem');
 perform pg_temp.executar(loja,'ajustar',jsonb_build_object('id',p,'quantidade',2,'motivo','Reposição'));
 perform pg_temp.executar(loja,'vender',jsonb_build_object('id',p,'quantidade',1,'preco',5000,'profissional',f));
 perform pg_temp.confere((select sum(comissao)=2600 from estoque_aurset.itens where produto=p and estado='vendido'),'percentual novo vale nas próximas vendas');
 perform set_config('request.jwt.claim.sub',cliente::text,true);
 dados:=dados||jsonb_build_object('starts_at',h+interval '4 hours','ends_at',h+interval '270 min');
 perform public.agendar_com_produtos(dados,'{"tipo":"serie","serie":"weekday"}',itens);
 perform pg_temp.confere((select count(*)=1 from estoque_aurset.itens v join public.appointments a on a.id=v.agendamento
    where a.series_id is not null and v.produto=p),'produto apenas na primeira ocorrência');
 perform set_config('request.jwt.claim.sub',dono::text,true);
 begin perform pg_temp.executar(loja,'opcoes',op||'{"compartilhado":false}');
    raise exception 'Desativou com reserva'; exception when raise_exception then if sqlerrm<>'RETIRADAS_PENDENTES' then raise; end if; end;
 perform pg_temp.executar(loja,'opcoes',op||'{"balcao":false,"ofertas":false}');
 begin perform pg_temp.executar(loja,'vender',jsonb_build_object('id',p,'quantidade',1,'preco',5000));
   raise exception 'Vendeu com o balcão desligado'; exception when raise_exception then if sqlerrm<>'PRODUTO_INDISPONIVEL' then raise; end if; end;
 perform pg_temp.confere(public.produtos_ofertas(loja,serv,'um')='[]','recursos desligados na unidade');
 reset role;
 update estoque_aurset.liberacao set geral=true;
 perform set_config('request.jwt.claim.sub','',true);
 insert into public.staff(barbershop_id,display_name,user_id,booking_slug) values(outra,'Dono B',dono,'titular-b') returning id into k;
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values(outra,dono,k,'owner',100);
 perform set_config('request.jwt.claim.sub',dono::text,true);
 perform pg_temp.confere(public.produtos_loja(outra)->'opcoes'->>'compartilhado'='false','liberação geral não ativa lojas automaticamente');
 perform pg_temp.executar(outra,'opcoes',op);
 begin
   perform pg_temp.executar(outra,'vender',jsonb_build_object('id',p,'quantidade',1,'preco',5000));
   raise exception 'Venda cruzada';
 exception when raise_exception then if sqlerrm<>'PRODUTO_INDISPONIVEL' then raise; end if; end;
 perform pg_temp.confere(public.produtos_loja(outra)->'produtos'='[]' and public.produtos_loja(outra)->'totais'='[]','mesmo responsável, saldos e relatórios separados');
 perform set_config('request.jwt.claim.sub',cliente::text,true);
 perform pg_temp.confere(public.produtos_ofertas(loja,serv,'um')='[]','oferta desligada preserva a venda já separada');
end $$;
