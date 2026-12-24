-- Uso exclusivo do lote administrativo, após instalar e conciliacao. Na mesma
-- transação, executar finalizar-eventos.sql depois de sincronizar.sql.
create temporary table ext_validador_original on commit drop as
select pg_get_functiondef('reserva_aurset.validar()'::regprocedure) as definicao;

-- O único caso de reencontro é a importação administrativa do PRÓPRIO evento,
-- com UUID pré-atribuído, conferido na mesma transação. Nenhuma abertura de
-- vaga, alteração na cópia local, escrita no Google ou dispensa de validação
-- de expediente, prazo temporário, bloqueio e demais restrições.
create or replace function manutencao.externa_mesmo_evento(a public.appointments,limite timestamptz)
returns boolean language sql stable set search_path='' as $$
 select exists(
   select from manutencao.externa_equivalencias r
   join manutencao.espelho_externa_linhas p on p.chave=r.chave and p.presente
     and p.agendamento_id is null and p.situacao='pendente' and p.motivo='horario_ocupado'
     and r.origem=manutencao.externa_assinatura(p.registro-'linha')
   join public.google_staff_links l on l.id=r.vinculo and l.retired_at is null
     and not l.copy_bookings and l.shop_id=a.barbershop_id and l.staff_id=a.staff_id
     and l.synced_at>=clock_timestamp()-interval '5 minutes' and limite<=l.synced_at+interval '1440 hours'
   join public.google_staff_events e on e.link_id=l.id and e.event_id=r.evento
     and not e.all_day and r.assinatura=manutencao.externa_evento(e)
   join public.staff s on s.id=a.staff_id and s.barbershop_id=l.shop_id and s.active
   join public.services v on v.id=a.service_id and v.barbershop_id=l.shop_id and v.active
   join public.shop_clients f on f.id=a.shop_client_id and f.barbershop_id=l.shop_id and f.profile_id is null
   where a.barbershop_id='a5c2b03b-1e30-4446-b013-8cb8a9d8c447' and a.status='confirmed'
     and a.id=r.reserva and r.transacao=pg_current_xact_id_if_assigned()
     and a.customer_id is null and a.booked_by is null and a.series_id is null
     and a.starts_at=e.starts_at and a.ends_at=e.ends_at
     and a.starts_at=(p.registro->>'inicio')::timestamp at time zone 'America/Sao_Paulo'
     and a.ends_at=(p.registro->>'fim')::timestamp at time zone 'America/Sao_Paulo'
     and a.created_at=(p.registro->>'criado')::timestamp at time zone 'America/Sao_Paulo'
     and s.booking_slug=p.registro->>'profissional' and lower(v.name)=lower(p.registro->>'servico')
     and f.whatsapp_e164=p.registro->>'telefone'
     and manutencao.nome_para_conciliacao(f.full_name)=manutencao.nome_para_conciliacao(p.registro->>'nome')
     and (select count(*) from reserva_aurset.google_ocupado(a.staff_id,a.starts_at,limite))=1
     and not exists(select from public.slot_waits w where w.staff_id=a.staff_id and w.state in ('holding','exclusive')
       and w.starts_at<limite and w.ends_at>a.starts_at and (w.hold_until>now() or w.claim_until>now()))
     and not exists(select from public.appointments o where o.barbershop_id=l.shop_id
       and o.status in ('pending','confirmed','completed') and (o.staff_id=a.staff_id or o.shop_client_id=a.shop_client_id)
       and o.starts_at<limite and o.ends_at+make_interval(mins=>public.service_prep_minutes(o.barbershop_id,o.service_id))>a.starts_at)
 )
$$;
revoke all on function manutencao.externa_mesmo_evento(public.appointments,timestamptz)
  from public,anon,authenticated,service_role;

-- A instalação falha se o contrato do validador da agenda tiver mudado.
do $instalar$
declare
 atual text:=pg_get_functiondef('reserva_aurset.validar()'::regprocedure);
 ponto text:='if new.ends_at>agora and exists(select from reserva_aurset.google_ocupado(new.staff_id,new.starts_at,limite_final)) then';
 regra text:=$regra$if new.ends_at>agora and exists(select from reserva_aurset.google_ocupado(new.staff_id,new.starts_at,limite_final))
    and not (case when tg_op='INSERT' and session_user='postgres' and u is null
      and new.barbershop_id='a5c2b03b-1e30-4446-b013-8cb8a9d8c447'
      and current_setting('aurset.espelho_externa',true)=new.barbershop_id::text
      then coalesce(manutencao.externa_mesmo_evento(new,limite_final),false)
      else false end) then$regra$;
begin
 if strpos(atual,regra)>0 then return; end if;
 if cardinality(string_to_array(atual,ponto))<>2 then raise exception 'Revisar contrato de disponibilidade'; end if;
 execute replace(atual,ponto,regra);
end $instalar$;
