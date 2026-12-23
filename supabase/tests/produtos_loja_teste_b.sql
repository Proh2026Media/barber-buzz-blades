-- Executar por psql somente entre BEGIN e ROLLBACK, na etapa exclusiva da Loja Teste B.
-- Sem envio, sem pagamento e sem exibir dados particulares. Ver roteiro em docs.
do $ensaio$
declare
 loja_b uuid; gestor uuid; parceiro uuid:=gen_random_uuid(); comprador uuid:=gen_random_uuid(); barbeiro uuid:=gen_random_uuid();
 serv uuid; preco_serv integer; inicio timestamptz; duracao integer; item_id uuid; produto_id uuid; pessoal uuid; ag uuid;
 cfg jsonb:='{"compartilhado":true,"individual":true,"balcao":true,"ofertas":true,"comissoes":true}';
 entrada jsonb; venda jsonb; dados jsonb; ofertas jsonb; itens jsonb; pedido jsonb; prazo jsonb;
begin
 select b.id into strict loja_b from public.barbershops b join estoque_aurset.liberacao l on l.piloto=b.id
  where b.slug='loja-teste-b' and b.status='active' and not l.geral;
 if exists(select from estoque_aurset.opcoes) or exists(select from estoque_aurset.produtos) or
    exists(select from public.barbershops where id<>loja_b and estoque_aurset.liberada(id))
    then raise exception 'Piloto já utilizado ou fora do escopo'; end if;
 select user_id into strict gestor from public.memberships where role='platform_admin' limit 1;
 select id,price_cents,duration_minutes into strict serv,preco_serv,duracao from public.services
  where barbershop_id=loja_b and active order by id limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select id,id||'@example.invalid','{}' from unnest(array[parceiro,comprador]) id;
 insert into public.memberships(user_id,barbershop_id,role) values(comprador,loja_b,'customer');
 insert into public.staff(id,barbershop_id,user_id,display_name,booking_slug)
  values(barbeiro,loja_b,parceiro,'Ensaio transacional','piloto-'||left(barbeiro::text,8));
 insert into public.shop_members(barbershop_id,user_id,staff_id,role,ownership_percent) values(loja_b,parceiro,barbeiro,'associate',null);
 insert into public.staff_services(barbershop_id,staff_id,service_id,duration_minutes,price_cents)
  values(loja_b,barbeiro,serv,duracao,preco_serv) on conflict do nothing;
 select h.starts_at into strict inicio from generate_series(2,14) n
   cross join lateral public.available_slots_internal(barbeiro,serv,current_date+n) h order by h.starts_at limit 1;
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 set local role authenticated;
 perform public.produtos_loja(loja_b,'opcoes',cfg||jsonb_build_object('chave',gen_random_uuid()));
 perform public.produtos_loja(loja_b,'autorizar',jsonb_build_object('chave',gen_random_uuid(),'profissional',barbeiro,'habilitado',true,'regra','percentual','taxa',1000));
 entrada:=jsonb_build_object('chave',gen_random_uuid(),'nome','Pomada de ensaio','preco',4500,'custo',2000,'minimo',1,'quantidade',2,'servicos',array[serv]);
 perform public.produtos_loja(loja_b,'salvar',entrada);
 produto_id:=(public.produtos_loja(loja_b)->'produtos'->0->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 perform public.produtos_loja(loja_b,'salvar',entrada||jsonb_build_object('chave',gen_random_uuid(),'individual',true,'nome','Óleo de ensaio'));
 select (a->>'id')::uuid into strict pessoal from jsonb_array_elements(public.produtos_loja(loja_b)->'produtos') a where a->>'individual'='true';
 venda:=jsonb_build_object('chave',gen_random_uuid(),'id',produto_id,'preco',4500,'quantidade',1);
 perform public.produtos_loja(loja_b,'vender',venda);
 perform public.produtos_loja(loja_b,'vender',venda);
 perform public.produtos_loja(loja_b,'vender',venda||jsonb_build_object('chave',gen_random_uuid(),'id',pessoal));
 perform set_config('request.jwt.claim.sub',gestor::text,true);
 dados:=public.produtos_loja(loja_b);
 if jsonb_array_length(dados->'produtos')<>1 or (dados->'produtos'->0->>'disponivel')::int<>1 or
    (dados->'vendas'->0->>'comissao')::int is distinct from 450 then raise exception 'Estoque híbrido ou venda divergente'; end if;
 raise notice 'PASS Loja Teste B, carteiras independentes, balcão e repetição sem duplicar';
 perform set_config('request.jwt.claim.sub',comprador::text,true);
 ofertas:=public.produtos_ofertas(loja_b,serv,barbeiro::text);
 if jsonb_array_length(ofertas)<>2 or ofertas->0 ? 'custo' then raise exception 'Ofertas fora do esperado'; end if;
 itens:=jsonb_build_array(jsonb_build_object('id',produto_id,'preco',4500));
 pedido:=jsonb_build_object('barbershop_id',loja_b,'staff_id',barbeiro,'customer_id',comprador,'service_id',serv,
   'starts_at',inicio,'ends_at',inicio+make_interval(mins=>duracao),'booked_price_cents',preco_serv);
 prazo:=public.reserva_temporaria(loja_b,gen_random_uuid(),'iniciar',serv,inicio,barbeiro);
 perform set_config('request.headers',jsonb_build_object('x-client-info','aurset//prazo/'||(prazo->>'id'))::text,true);
 perform public.agendar_com_produtos(pedido,'{"tipo":"equipe"}',itens);
 perform set_config('request.headers','{}',true);
 dados:=public.minhas_retiradas(loja_b);
 select (dados->0->>'id')::uuid,(dados->0->>'agendamento')::uuid into item_id,ag;
 if item_id is null or ag is null or jsonb_array_length(public.produtos_ofertas(loja_b,serv,barbeiro::text))<>1
   then raise exception 'Separação divergente'; end if;
 raise notice 'PASS Loja Teste B, prazo temporário, oferta, agendamento e última unidade';
 perform set_config('request.jwt.claim.sub',parceiro::text,true);
 begin
    perform public.produtos_loja(loja_b,'vender',venda||jsonb_build_object('chave',gen_random_uuid()));
    raise exception 'Venda de unidade indisponível';
 exception when raise_exception then if sqlerrm<>'PRODUTO_INDISPONIVEL' then raise; end if; end;
 perform public.produtos_loja(loja_b,'entregar',jsonb_build_object('chave',gen_random_uuid(),'id',item_id));
 reset role;
 if not exists(select from estoque_aurset.produtos where id=produto_id and reservado=0 and fisico=0)
   or (select sum(comissao) from estoque_aurset.itens where produto=produto_id) is distinct from 900::numeric
   or (select sum(comissao) from estoque_aurset.itens where produto=pessoal) is distinct from 0::numeric
   then raise exception 'Fechamento divergente'; end if;
 raise notice 'PASS Loja Teste B, retirada, baixa física e comissão apenas da loja';
end $ensaio$;
