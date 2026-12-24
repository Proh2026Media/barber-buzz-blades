-- Quantos atendimentos do mesmo serviço ainda cabem na grade atual, por cadeira.
-- A função interna é a mesma usada por get_available_slots, sem disparar o
-- processamento de filas do invólucro público ao abrir um relatório.
create function public.intel_capacidade(p_loja uuid,p_servico uuid default null,p_dia date default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 geral boolean:=inteligencia.gestor(p_loja); meu uuid;
 fuso text; hoje date; ultimo date; dia date; serv uuid;
 opcoes jsonb; linhas jsonb:='[]'; f record; h record;
 v_preparo integer; livre_apos timestamptz; candidatas integer; cabem integer;
 primeiro timestamptz; fechado boolean; cobertura boolean; total integer:=0;
begin
 if auth.uid() is null or inteligencia.ativa(p_loja,'diagnostico') is not true
   or public.shop_can_see_booking(p_loja) is not true then raise insufficient_privilege; end if;
 if geral is not true then
   meu:=inteligencia.meu_profissional(p_loja);
   if meu is null then raise insufficient_privilege; end if;
 end if;
 fuso:=public.shop_tz(p_loja);
 hoje:=(now() at time zone fuso)::date;
 ultimo:=hoje+greatest(1,coalesce((select b.booking_horizon_days from public.barbershop_settings b
   where b.barbershop_id=p_loja),14))-1;
 dia:=coalesce(p_dia,hoje);
 if not isfinite(dia) or dia<hoje or dia>ultimo then raise invalid_parameter_value; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'nome',s.name) order by s.name,s.id),'[]') into opcoes
 from public.services s where s.barbershop_id=p_loja and s.active and exists(
   select from public.staff p cross join lateral public.staff_service_terms(p.id,s.id) t
   where p.barbershop_id=p_loja and p.active and (meu is null or p.id=meu) and t.duration_minutes>0
 );
 serv:=coalesce(p_servico,(opcoes#>>'{0,id}')::uuid);
 if serv is not null and not opcoes @> jsonb_build_array(jsonb_build_object('id',serv)) then
   raise invalid_parameter_value;
 end if;
 fechado:=not exists(select from public.business_hours b where b.barbershop_id=p_loja
   and b.weekday=extract(dow from dia) and b.is_open and b.opens_at<b.closes_at);
 if serv is not null then
  v_preparo:=public.service_prep_minutes(p_loja,serv);
  for f in select p.id,p.display_name,t.duration_minutes from public.staff p
    cross join lateral public.staff_service_terms(p.id,serv) t
    where p.barbershop_id=p_loja and p.active and (meu is null or p.id=meu) and t.duration_minutes>0
    order by p.display_name,p.id loop
    primeiro:=null; livre_apos:=null; candidatas:=0; cabem:=0;
    cobertura:=not exists(select from public.google_staff_links l where l.shop_id=p_loja and l.staff_id=f.id
      and l.retired_at is null and (l.synced_at is null or l.synced_at<statement_timestamp()-interval '15 minutes'
      or l.synced_at+interval '1440 hours'<((dia+1)::timestamp at time zone fuso)));
    if not fechado and cobertura then
      -- Selecionar a opção com menor término ocupado maximiza a quantidade
      -- compatível. Começar exatamente no fim do preparo anterior é válido.
      for h in select x.starts_at,x.ends_at+make_interval(mins=>v_preparo) as ate
        from public.available_slots_internal(f.id,serv,dia) x
        -- O titular pode retomar o próprio prazo. Para o público ele está ocupado.
        where not exists(select from reserva_aurset.prazos r where r.barbershop_id=p_loja
         and r.staff_id=f.id and r.cliente=auth.uid() and r.ate>clock_timestamp()
         and r.inicio<x.ends_at+make_interval(mins=>v_preparo) and r.ocupado_ate>x.starts_at)
        order by ate,x.starts_at loop
        candidatas:=candidatas+1;
        if livre_apos is null or h.starts_at>=livre_apos then
          primeiro:=coalesce(primeiro,h.starts_at);
          livre_apos:=h.ate;
          cabem:=cabem+1;
        end if;
      end loop;
    end if;
    total:=total+cabem;
    linhas:=linhas||jsonb_build_array(jsonb_build_object('nome',f.display_name,
      'duracao',f.duration_minutes,'inicios',candidatas,'cabem',cabem,
      'cobertura',cobertura,'primeiro',to_char(primeiro at time zone fuso,'HH24:MI')));
  end loop;
 end if;
 return jsonb_build_object('hoje',hoje,'ultimo',ultimo,'dia',dia,'servico',serv,'servicos',opcoes,
  'fechado',fechado,'preparo',v_preparo,'profissionais',linhas,'total',total);
end $$;
revoke all on function public.intel_capacidade(uuid,uuid,date) from public,anon;
grant execute on function public.intel_capacidade(uuid,uuid,date) to authenticated;
notify pgrst,'reload schema';
