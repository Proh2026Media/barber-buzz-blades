-- Cenários de conciliação com dados fictícios, dentro de teste.sql.
select pg_temp.conferir(not has_table_privilege('authenticated','manutencao.externa_identidades','select')
  and not has_table_privilege('anon','manutencao.externa_equivalencias','insert')
  and not has_table_privilege('service_role','manutencao.externa_decisoes','insert'),'comprovantes privados');

savepoint excecoes;
insert into manutencao.externa_decisoes(chave,origem,acao)
  select registro->>'chave',manutencao.externa_assinatura(registro-'linha'),'teste'
  from espelho_linhas where registro->>'linha'='4';
update espelho_linhas set registro=registro||'{"linha":40}' where registro->>'linha'='4';
select pg_temp.proximo();
\ir sincronizar.sql
select pg_temp.conferir(exists(select from manutencao.espelho_externa_linhas where registro->>'linha'='40'
 and situacao='excluida' and motivo='teste' and agendamento_id is null),'teste fora da carteira mesmo após mudar de posição');
update espelho_linhas set registro=registro||'{"nome":"Outro titular"}' where registro->>'linha'='40';
select pg_temp.proximo();
\ir sincronizar.sql
select pg_temp.conferir(exists(select from manutencao.espelho_externa_linhas where registro->>'linha'='40'
 and situacao='pendente' and motivo='telefone_invalido'),'a decisão não acompanha alteração de identidade');
rollback to excecoes;

savepoint prova_google;
\ir validar-eventos.sql
select gen_random_uuid() admin_teste, (current_date+7+((extract(dow from date '2099-02-03')::int-extract(dow from current_date)::int+7)%7))::date dia \gset
insert into auth.users(id,email,raw_user_meta_data) values(:'admin_teste',:'admin_teste'||'@example.invalid','{}');
insert into public.memberships(user_id,role) values(:'admin_teste','platform_admin');
insert into public.google_connections(user_id,access_token) values(:'admin_teste','teste') returning id as conta_teste \gset
select public.google_staff_configure(:'admin_teste',:'conta_teste',:'loja',:'st',null,'agenda-1','Fictícia',false) as vinculo_teste \gset
select jsonb_build_object('id','evento','all_day',false,'title','Corte','starts_at',:'dia'||' 10:00-03','ends_at',:'dia'||' 10:30-03')::text as evento \gset
select public.google_staff_import(:'admin_teste',:'loja',:'st',:'vinculo_teste',clock_timestamp(),jsonb_build_array(:'evento'::jsonb));
insert into espelho_linhas select registro||jsonb_build_object('linha',9,'chave',repeat('3',64),'legado_n',null,
  'nome',registro->>'nome_cliente','email','ensaio@example.invalid',
  'inicio',:'dia'||'T10:00:00','fim',:'dia'||'T10:30:00') from espelho_linhas where registro->>'linha'='5';
update espelho_meta set registro=registro||'{"total_linhas":6}';
select pg_temp.proximo();
\ir sincronizar.sql
select pg_temp.conferir(exists(select from manutencao.espelho_externa_linhas where chave=repeat('3',64) and motivo='horario_ocupado'),
 'o mesmo título e horário por si só nunca liberam a gravação');
insert into manutencao.externa_equivalencias(chave,origem,vinculo,evento,assinatura,reserva)
select p.chave,manutencao.externa_assinatura(p.registro-'linha'),g.link_id,g.event_id,manutencao.externa_evento(g),gen_random_uuid()
from manutencao.espelho_externa_linhas p cross join public.google_staff_events g where p.chave=repeat('3',64) and g.link_id=:'vinculo_teste';
savepoint com_prova;
select public.google_staff_import(:'admin_teste',:'loja',:'st',:'vinculo_teste',clock_timestamp(),jsonb_build_array(:'evento'::jsonb,
  :'evento'::jsonb||jsonb_build_object('id','outro','starts_at',:'dia'||' 10:25-03')));
select pg_temp.proximo();
\ir sincronizar.sql
select pg_temp.conferir(exists(select from manutencao.espelho_externa_linhas where chave=repeat('3',64)
  and motivo='horario_ocupado'),'o segundo evento mantém a proteção mesmo por cinco minutos');
rollback to com_prova;
select pg_temp.proximo();
\ir sincronizar.sql
select pg_temp.conferir(exists(select from manutencao.espelho_externa_linhas p join manutencao.externa_equivalencias r
  on r.chave=p.chave and r.reserva=p.agendamento_id where p.situacao='vinculada' and p.chave=repeat('3',64))
  and not exists(select from public.google_staff_jobs where link_id=:'vinculo_teste'),'mesmo atendimento com prova única, sem envios');
select pg_temp.proximo();
\ir sincronizar.sql
select pg_temp.conferir(resumo @> '{"criadas":0,"atualizadas":0}'::jsonb,'repetição mantendo a conciliação') from espelho_resultado;
\ir finalizar-eventos.sql
\ir monitor.sql
insert into externa_monitor.estado(loja,sucesso,totais) select :'loja',now(),resumo from espelho_resultado;
select set_config('request.jwt.claim.sub',:'admin_teste',true);
select pg_temp.conferir(public.platform_externa_sync_status(:'loja') @> '{"coincidencias":0,"eventosConferidos":1}',
    'par conferido deixa de ser divergência');
select public.google_staff_import(:'admin_teste',:'loja',:'st',:'vinculo_teste',clock_timestamp(),
   jsonb_build_array(:'evento'::jsonb||'{"title":"Mudou"}'::jsonb));
select pg_temp.conferir(public.platform_externa_sync_status(:'loja') @> '{"coincidencias":1,"eventosConferidos":0}',
    'alteração no evento reabre a revisão sem desfazer a reserva');
rollback to prova_google;
