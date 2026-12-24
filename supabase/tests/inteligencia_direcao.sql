-- Ensaio local com dados fictícios e rollback externo.
do $$
declare u uuid:=gen_random_uuid(); outra uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
 mes1 date:=date_trunc('month',current_date)::date; r jsonb;
 dados jsonb:='{"versao":0,"contratado":9900,"recebido":9900,"custos":1200,"aquisicao":400,"minutos":30,"hora":6000,"canal":"direto"}';
begin
 insert into public.barbershops(id,name,slug) values(l,'Teste','teste-'||left(l::text,8));
 insert into auth.users(id,email,raw_user_meta_data) select id,id||'@example.invalid','{}' from unnest(array[u,outra]) id;
 insert into public.memberships(user_id,role) values(u,'platform_admin');
 perform set_config('request.jwt.claim.sub',outra::text,true);
 set local role authenticated;
 begin perform public.intel_direcao(mes1);raise exception 'Leitura fora da direção';exception when insufficient_privilege then null;end;
 begin perform public.intel_direcao(mes1,l,dados);raise exception 'Escrita fora da direção';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',u::text,true);
 r:=public.intel_direcao(mes1,l,dados);
 if r#>>'{0,registro,saldo}' is distinct from '5300' or r#>>'{0,registro,versao}' is distinct from '1'
 or r#>>'{0,semanas,0}' is not null then raise exception 'Contribuição ou coorte incorreta %',r;end if;
 begin perform public.intel_direcao(mes1,l,dados);raise exception 'Dupla gravação';exception when serialization_failure then null;end;
 begin perform public.intel_direcao(mes1+1,l);raise exception 'Data inválida';exception when invalid_parameter_value then null;end;
 r:=public.intel_direcao(mes1,l,dados||'{"versao":1,"recebido":0}');
 if r#>>'{0,registro,saldo}' is distinct from '-4600' then raise exception 'Perda ignorada';end if;
 reset role;
 perform public.purge_customer_usage();
end $$;
