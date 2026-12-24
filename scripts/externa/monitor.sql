-- Estado agregado do leitor. As linhas nominativas da planilha nunca saem pelo painel.
create schema if not exists externa_monitor;
revoke all on schema externa_monitor from public, anon, authenticated;
create table if not exists externa_monitor.estado (
  loja uuid primary key references public.barbershops(id) on delete cascade,
  tentativa timestamptz not null default now(),
  sucesso timestamptz,
  mudanca timestamptz,
  assinatura text,
  erro text,
  totais jsonb not null default '{}'
);
create table if not exists externa_monitor.abas_complementares (
  gid text primary key,
  nome text not null,
  conteudo jsonb not null,
  presente boolean not null default true
);
revoke all on all tables in schema externa_monitor from public, anon, authenticated;
create or replace function public.platform_externa_sync_status(p_shop_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
-- Somente o administrador da plataforma vê os totais. Nunca retornar título,
-- identificador da agenda, contato, nome ou horário pessoal de um evento.
declare
  atrasadas int;
  coincidentes int;
  iguais int;
  conferidas int;
begin
  if public.is_platform_admin() is not true then raise insufficient_privilege; end if;
  if p_shop_id is distinct from 'a5c2b03b-1e30-4446-b013-8cb8a9d8c447'::uuid then return null; end if;
  select count(*) into atrasadas from public.google_staff_links l
    join public.staff s on s.id=l.staff_id and s.barbershop_id=l.shop_id and s.active
    where l.shop_id=p_shop_id and l.retired_at is null
      and (l.synced_at is null or l.synced_at<now()-interval '15 minutes');
  -- Uma reserva pode cruzar vários eventos. Contar a reserva uma só vez.
  with intervalos as (
    select l.staff_id,l.id vinculo,g.event_id,manutencao.externa_evento(g) assinatura,
      case when g.all_day then (g.starts_at at time zone 'UTC')::date::timestamp at time zone public.shop_tz(p_shop_id)
           else g.starts_at end as inicio,
      case when g.all_day then (g.ends_at at time zone 'UTC')::date::timestamp at time zone public.shop_tz(p_shop_id)
           else g.ends_at end as fim
    from public.google_staff_links l join public.google_staff_events g on g.link_id=l.id
    where l.shop_id=p_shop_id and l.retired_at is null and l.synced_at>=now()-interval '15 minutes'
  )
  select count(distinct a.id) filter(where r.reserva is null),
         count(distinct a.id) filter(where r.reserva is null and a.starts_at=g.inicio and a.ends_at=g.fim),
         count(distinct a.id) filter(where r.reserva is not null)
    into coincidentes,iguais,conferidas
    from public.appointments a join intervalos g on g.staff_id=a.staff_id and a.starts_at<g.fim and a.ends_at>g.inicio
    left join manutencao.espelho_externa_linhas p on p.agendamento_id=a.id and p.presente and p.situacao='vinculada'
       and p.origem_aplicada->>'service_id'=a.service_id::text and p.origem_aplicada->>'shop_client_id'=a.shop_client_id::text
       and p.origem_aplicada->>'staff_id'=a.staff_id::text
    -- O comprovante vale só para este par. Outros eventos sobre a mesma
    -- reserva continuam em revisão, mesmo que tenham horários idênticos.
    left join manutencao.externa_equivalencias r on r.reserva=a.id and r.chave=p.chave
       and r.origem=manutencao.externa_assinatura(p.registro-'linha') and r.vinculo=g.vinculo
       and r.evento=g.event_id and r.assinatura=g.assinatura and a.starts_at=g.inicio and a.ends_at=g.fim
    where a.barbershop_id=p_shop_id and a.starts_at>now() and a.status in ('pending','confirmed');
  return (select jsonb_build_object(
    'eventosConferidos',conferidas,'agendasAtrasadas',atrasadas,'coincidencias',coincidentes,'intervalosIguais',iguais,
    'tentativa',e.tentativa,'sucesso',e.sucesso,'mudanca',e.mudanca,
    'estado',case when e.erro is not null then 'erro'
      when e.sucesso is null or e.sucesso < now()-interval '15 minutes' then 'atrasado'
      when atrasadas>0 or coincidentes>0 or coalesce((e.totais->>'pendentes')::integer,0)>0 or exists(select from manutencao.externa_historico_revisao) then 'revisar' else 'ok' end,
    'linhas',e.totais->'linhas','vinculadas',e.totais->'vinculadas',
    'pendentes',e.totais->'pendentes','ausentes',e.totais->'ausentes',
    'excluidas',e.totais->'excluidas_da_agenda',
    'historicoVinculado',(select count(*) from manutencao.externa_historico_vinculado),
    'historicoRevisao',(select count(*) from manutencao.externa_historico_revisao),
    'revisao',(select coalesce(jsonb_agg(to_jsonb(p) order by p.linha),'[]'::jsonb)
      from (select (l.registro->>'linha')::integer linha,l.motivo
        from manutencao.espelho_externa_linhas l where l.presente and l.situacao='pendente'
        union select h.linha,h.motivo from manutencao.externa_historico_revisao h
        order by linha limit 20) p)
  ) from externa_monitor.estado e where e.loja=p_shop_id);
end $$;
revoke all on function public.platform_externa_sync_status(uuid) from public,anon;
grant execute on function public.platform_externa_sync_status(uuid) to authenticated;
notify pgrst,'reload schema';
