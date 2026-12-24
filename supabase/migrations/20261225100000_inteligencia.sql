-- Indicadores privados. Nenhuma loja começa em campanha ou em plano pago.
create schema inteligencia;
revoke all on schema inteligencia from public,anon,authenticated;
alter default privileges in schema inteligencia revoke execute on functions from public;
create table inteligencia.config(
 loja uuid primary key references public.barbershops on delete cascade,
 diagnostico boolean not null default false,
 encaixes boolean not null default false,
 retorno boolean not null default false,
 vitrine boolean not null default false,
 produtos boolean not null default false,
 versao integer not null default 1
);
alter table inteligencia.config enable row level security;
create function inteligencia.ativa(p_loja uuid,p_recurso text) returns boolean
language sql stable set search_path='' as $$
 select exists(select from inteligencia.config c join public.barbershops b on b.id=c.loja
 where c.loja=p_loja and b.status='active' and case p_recurso
 when 'diagnostico' then c.diagnostico when 'encaixes' then c.encaixes when 'retorno' then c.retorno
 when 'vitrine' then c.vitrine when 'produtos' then c.produtos else false end)
$$;
create function inteligencia.gestor(p_loja uuid) returns boolean
language sql stable set search_path='' as $$
 select auth.uid() is not null and p_loja is not null and coalesce(public.is_platform_admin() or
  (public.shop_permission_granted(p_loja,'view_reports_global')
  and public.can_view_full_shop(p_loja) and public.shop_can_view_financials(p_loja)),false)
$$;
create function inteligencia.meu_profissional(p_loja uuid) returns uuid
language sql stable set search_path='' as $$
 select s.id from public.staff s where s.id=public.current_staff_id(p_loja)
 and s.barbershop_id=p_loja and s.active and auth.uid() is not null
 and public.shop_permission_granted(p_loja,'view_own_score')
$$;
-- Se a loja conectou o Google, só sugerir horários cobertos por leitura recente.
create function inteligencia.coberta(p_loja uuid,p_profissional uuid,p_inicio timestamptz) returns boolean
language sql stable set search_path='' as $$
 select not exists(select from public.google_staff_links l where l.shop_id=p_loja and l.staff_id=p_profissional
 and l.retired_at is null and (l.synced_at is null or l.synced_at<statement_timestamp()-interval '15 minutes'
 or l.synced_at+interval '1440 hours'<p_inicio))
$$;
-- Uma conclusão importada com o fim previsto, sem baixa identificada, não atesta presença.
create view inteligencia.presencas as
 select a.id,a.barbershop_id loja,a.staff_id profissional,a.service_id servico,
 a.starts_at inicio,a.ends_at fim,a.customer_id conta,a.shop_client_id ficha,
 a.created_at criada,a.series_id serie,a.status,
 coalesce(a.status='completed' and a.starts_at<=now() and f.no_show_at is null
   and f.recorded_by is not null and f.finished_at between a.starts_at and now(),false) presente,
 f.no_show_at is not null falta, f.arrived_at chegada,f.started_at iniciado,f.finished_at encerrado,
 f.quoted_price_cents cotado
 from public.appointments a left join public.appointment_facts f on f.appointment_id=a.id;
revoke all on all tables in schema inteligencia from public,anon,authenticated;
revoke all on all functions in schema inteligencia from public,anon,authenticated;
