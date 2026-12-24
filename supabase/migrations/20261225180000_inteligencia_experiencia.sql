-- Agregados de uma janela fixa. Nunca atribuir à loja uma resposta geral da conta.
create index if not exists historico_consentimento_por_data on public.privacy_history(user_id,recorded_at desc);
create function public.intel_experiencia(p_loja uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 corte timestamptz:=now()-interval '90 days'; zona text; resultado jsonb;
begin
 if auth.uid() is null or inteligencia.ativa(p_loja,'diagnostico') is not true
   or inteligencia.gestor(p_loja) is not true then raise insufficient_privilege; end if;
 zona:=public.shop_tz(p_loja);
 with
 -- Exigir autorização atual e início documentado do período de adesão ainda vigente.
 contas as materialized (
   select distinct conta from inteligencia.presencas
   where loja=p_loja and presente and conta is not null and inicio>=corte
 ),
 autorizacoes as (
  select c.conta,p.surveys,
   min(h.recorded_at) filter(where h.analytics) primeira,
   max(h.recorded_at) filter(where not h.analytics) revogacao,
   min(h.recorded_at) filter(where h.surveys) pesquisa,
   max(h.recorded_at) filter(where not h.surveys) revogacao_pesquisa
  from contas c join public.customer_privacy p on p.user_id=c.conta and p.analytics
   join public.privacy_history h on h.user_id=c.conta and h.recorded_at<=now()
  group by c.conta,p.surveys
 ),
 -- Se houve revogação, contar apenas os eventos posteriores à nova autorização.
 adesao as (
  select a.conta,
   case when a.revogacao is null then a.primeira else (select min(h.recorded_at) from public.privacy_history h
    where h.user_id=a.conta and h.analytics and h.recorded_at>a.revogacao) end desde,
   case when a.surveys then case when a.revogacao_pesquisa is null then a.pesquisa else
    (select min(h.recorded_at) from public.privacy_history h where h.user_id=a.conta and h.surveys
      and h.recorded_at>a.revogacao_pesquisa) end end pesquisa
  from autorizacoes a
 ),
 visitas as materialized (
  select v.id,v.conta,v.profissional,v.inicio,v.chegada,v.iniciado,v.encerrado,a.pesquisa,
    (v.inicio at time zone zona)::date dia,
    case when extract(hour from v.inicio at time zone zona)<12 then 'morning'
      when extract(hour from v.inicio at time zone zona)<18 then 'afternoon' else 'evening' end periodo
  from inteligencia.presencas v join adesao a on a.conta=v.conta and a.desde<=v.inicio
  where v.loja=p_loja and v.presente and v.inicio>=corte
 ),
 -- Perguntas objetivas, com o mesmo cliente, visita e instante da reserva original.
 respostas as (
   select distinct on(v.conta,s.question) v.conta,s.question,s.source,
    case when s.question='frequency' and s.answer='undefined' then 'none' else s.answer end valor
   from visitas v join public.customer_surveys s on s.appointment_id=v.id and s.user_id=v.conta
     and s.appointment_starts_at=v.inicio and s.state='answered' and s.answered_at between v.encerrado and now()
     and s.shown_at>=v.pesquisa and s.answered_at>=s.shown_at
   where (s.source='customer_app' or (s.source='shop_staff' and s.recorded_by is not null))
   and case s.question
    when 'satisfaction' then s.answer in ('1','2','3','4','5')
    when 'improvement' then s.answer in ('result','punctuality','service','comfort','booking','none','other')
    when 'period' then s.answer in ('morning','afternoon','evening','varies')
    when 'professional' then s.answer in ('same','available','by_service','no_preference')
    when 'frequency' then s.answer in ('up_to_15','16_to_30','31_to_60','over_60','undefined','none')
    when 'service_interest' then s.answer in ('eyebrow','facial','hydration','coloring','manicure','massage','none','other')
    when 'discovery' then s.answer in ('referral','walk_by','google','instagram','other')
    else false end
   order by v.conta,s.question,s.answered_at desc,s.id
 ),
 notas as (
   select source origem,round(avg(valor::numeric),2) valor,count(*) n
   from respostas where question='satisfaction' group by source having count(*)>=5
 ),
 grupos as (
   select question pergunta,valor resposta,count(*) n from respostas where question<>'satisfaction'
   group by question,valor having count(*)>=5
 ),
 dias as (
   select distinct on(conta,dia) conta,dia,periodo,profissional from visitas order by conta,dia,inicio desc,id
 ),
 ultimas as (
   select conta,profissional,row_number() over(partition by conta order by dia desc) ordem from dias
 ),
 recorrentes as (
   select conta from ultimas where ordem<=3 group by conta having count(profissional)=3 and count(distinct profissional)=1
 ),
 turnos as (
   select conta,periodo,count(*) vezes,sum(count(*)) over(partition by conta) total
   from dias group by conta,periodo
 ),
 periodos as (
   select periodo,count(*) n from turnos where total>=3 and vezes*2>total group by periodo having count(*)>=5
 ),
 tempos as (
   select distinct on(v.conta,t.tipo) v.conta,t.tipo,extract(epoch from t.tempo)/60 minutos
   from visitas v cross join lateral (values ('tempo',v.iniciado-v.chegada),('duracao',v.encerrado-v.iniciado)) t(tipo,tempo)
   where v.iniciado<=v.encerrado and t.tempo between interval '0' and interval '12 hours'
    and (t.tipo='tempo' or t.tempo>interval '0')
   order by v.conta,t.tipo,v.inicio desc,v.id
 ),
 medidas as (
   select tipo,count(*) n,round((percentile_cont(0.5) within group(order by minutos))::numeric,1) valor
   from tempos group by tipo having count(*)>=5
   union all
   select 'pontos',count(distinct v.conta),round(avg(l.delta),1)
   from visitas v join public.loyalty_ledger l on l.barbershop_id=p_loja and l.user_id=v.conta and l.appointment_id=v.id
    and l.reason='appointment_completed' and l.delta>0 and l.created_at between v.inicio and now()
   having count(distinct v.conta)>=5
   union all
   select 'resgates',count(distinct a.conta),count(*) from adesao a join public.loyalty_redemptions r
    on r.user_id=a.conta and r.barbershop_id=p_loja and r.status='fulfilled' and r.resolved_at>=a.desde
      and r.resolved_at between corte and now()
   where exists(select from visitas v where v.conta=a.conta)
   having count(distinct a.conta)>=5
 )
 select jsonb_build_object(
  'notas',coalesce((select jsonb_agg(nota order by origem) from notas nota),'[]'),
  'grupos',coalesce((select jsonb_agg(g order by pergunta,n desc,resposta) from grupos g),'[]'),
  'periodos',coalesce((select jsonb_agg(p order by n desc,periodo) from periodos p),'[]'),
  'recorrentes',(select count(*) from recorrentes having count(*)>=5),
  'medidas',coalesce((select jsonb_agg(m order by tipo) from medidas m),'[]')
 ) into resultado;
 return resultado;
end $$;
revoke all on function public.intel_experiencia(uuid) from public,anon;
grant execute on function public.intel_experiencia(uuid) to authenticated;
notify pgrst,'reload schema';
