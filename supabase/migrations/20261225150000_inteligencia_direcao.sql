-- Contabilidade gerencial interna. Sem integração com cobrança.
create table inteligencia.competencias(
 loja uuid references public.barbershops on delete cascade, mes date not null, versao integer not null,
 canal text not null check(canal in ('direto','indicacao','parceiro','anuncio','outro')),
 contratado bigint not null check(contratado between 0 and 999999999),
 recebido bigint not null check(recebido between 0 and 999999999),
 custos bigint not null check(custos between 0 and 999999999),
 aquisicao bigint not null check(aquisicao between 0 and 999999999),
 minutos int not null check(minutos between 0 and 44640), hora bigint not null check(hora between 0 and 99999999),
 autor uuid not null, registrado timestamptz not null default now(),primary key(loja,mes,versao)
);
alter table inteligencia.competencias enable row level security;
revoke all on inteligencia.competencias from public,anon,authenticated;
create function public.intel_direcao(p_mes date,p_loja uuid default null,p_registro jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare versao_atual integer; resultados jsonb;
begin
 if auth.uid() is null or public.is_platform_admin() is not true then raise insufficient_privilege; end if;
 if p_mes is null or extract(day from p_mes)<>1 or p_mes>current_date or p_mes<date '2025-01-01' then raise invalid_parameter_value; end if;
 if p_registro is not null then
   if p_loja is null then raise invalid_parameter_value; end if;
   perform pg_advisory_xact_lock(hashtextextended(p_loja::text||p_mes::text,741));
   select coalesce(max(versao),0) into versao_atual from inteligencia.competencias where loja=p_loja and mes=p_mes;
   if (p_registro->>'versao')::int is distinct from versao_atual then raise serialization_failure; end if;
   insert into inteligencia.competencias(loja,mes,versao,canal,contratado,recebido,custos,aquisicao,minutos,hora,autor)
    values(p_loja,p_mes,versao_atual+1,p_registro->>'canal',(p_registro->>'contratado')::bigint,
      (p_registro->>'recebido')::bigint,(p_registro->>'custos')::bigint,(p_registro->>'aquisicao')::bigint,
      (p_registro->>'minutos')::int,(p_registro->>'hora')::bigint,auth.uid());
 end if;
 with atos as (
  select loja,min(criada) primeira,min(inicio) filter(where presente) ativada,
   count(*) filter(where presente and inicio>=now()-interval '28 days') recentes,
   count(*) filter(where presente and inicio>=now()-interval '56 days' and inicio<now()-interval '28 days') anteriores
   from inteligencia.presencas group by loja
 ), itens as (
 select b.id,b.name nome,b.status::text estado,
  case when a.primeira is not null then greatest(0,extract(day from a.primeira-b.created_at)) end dias,
  a.ativada is not null ativada,coalesce(a.recentes,0) recentes,coalesce(a.anteriores,0) anteriores,
  (select count(*) from public.staff f where f.barbershop_id=b.id and f.active) equipe,
  (select count(*) from public.services f where f.barbershop_id=b.id and f.active) servicos,
  exists(select from public.business_hours h where h.barbershop_id=b.id and h.is_open) expediente,
  exists(select from public.google_staff_links h where h.shop_id=b.id and h.retired_at is null
     and (h.synced_at is null or h.synced_at<now()-interval '15 minutes')) falha,
  (select count(*) from public.email_outbox e where e.barbershop_id=b.id and e.status='failed' and e.created_at>=now()-interval '7 days') erros,
  (select count(*) from public.email_outbox e where e.barbershop_id=b.id and e.status='pending' and e.scheduled_at<now()-interval '10 minutes') atrasados,
  coalesce(c.diagnostico::int+c.encaixes::int+c.vitrine::int+c.retorno::int+c.produtos::int,0) modulos,
  (select count(*) from inteligencia.pedidos_encaixe e where e.loja=b.id and e.oferta>now()-interval '28 days') ofertas,
  (select count(*) from inteligencia.retornos e where e.loja=b.id and e.criado>now()-interval '28 days') lembretes,
  a.primeira is not null reservou,
  (select jsonb_agg(case when a.ativada is null or a.ativada+make_interval(weeks=>n)>now() then null else exists(
    select from inteligencia.presencas v where v.loja=b.id and presente
    and inicio>=a.ativada+make_interval(weeks=>n-1) and inicio<a.ativada+make_interval(weeks=>n)) end order by n)
    from unnest(array[4,8,12]) n) semanas,
  (select to_jsonb(m)-'autor'-'registrado'-'loja'-'mes'||jsonb_build_object('saldo',m.recebido-m.custos-m.aquisicao-round(m.minutos*m.hora/60.0))
    from inteligencia.competencias m where m.loja=b.id and mes=p_mes order by versao desc limit 1) registro
 from public.barbershops b left join atos a on a.loja=b.id left join inteligencia.config c on c.loja=b.id
 where (p_loja is null or b.id=p_loja)
 )
 select coalesce(jsonb_agg(to_jsonb(i) order by falha desc,nome,id),'[]') into resultados from itens i;
 return resultados;
end $$;
revoke all on function public.intel_direcao(date,uuid,jsonb) from public,anon;
grant execute on function public.intel_direcao(date,uuid,jsonb) to authenticated;

-- Desligar e religar um recurso não ressuscita pedidos ou mensagens.
create function inteligencia.ao_desligar() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.encaixes and not new.encaixes then
   update inteligencia.pedidos_encaixe set revogado=clock_timestamp()
   where loja=new.loja and revogado is null and reservado is null and expira>now();
 end if;
 if old.retorno and not new.retorno then
   update inteligencia.retornos set revogado=true
    where loja=new.loja and not revogado and criado>=now()-interval '1 hour';
 end if;
 if old.produtos and not new.produtos then
   delete from inteligencia.vistas_produto where loja=new.loja;
 end if;
 return null;
end $$;
revoke all on function inteligencia.ao_desligar() from public,anon,authenticated;
create trigger fechar_opcoes after update on inteligencia.config
 for each row execute function inteligencia.ao_desligar();

-- Estende a rotina já agendada. Não apaga reservas, comprovantes nem o caixa.
create or replace function public.purge_customer_usage() returns void language sql security definer set search_path='' as $$
 delete from public.customer_usage_events where received_at<now()-interval '90 days';
 delete from inteligencia.entradas where criada<now()-interval '90 days';
 delete from inteligencia.vistas_produto where vista<now()-interval '1 day';
 delete from inteligencia.ofertas_produto e using public.appointments a
 where a.id=e.reserva and a.barbershop_id=e.loja and a.ends_at<now()-interval '90 days';
 delete from inteligencia.retornos where criado<now()-interval '90 days';
 delete from inteligencia.pedidos_encaixe where expira<now()-interval '90 days';
 delete from inteligencia.liberacoes where upper(faixa)<now()-interval '180 days';
$$;
revoke all on function public.purge_customer_usage() from public,anon,authenticated;
notify pgrst,'reload schema';
