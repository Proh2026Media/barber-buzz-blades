-- Planejamento da próxima semana. As semanas encerradas são imutáveis para a equipe.
create table inteligencia.decisoes(
 loja uuid not null references public.barbershops on delete cascade,
 semana date not null check(extract(isodow from semana)=1),
 itens text[] not null check(cardinality(itens)<=3),
 autor uuid references auth.users on delete set null,
 versao integer not null,
 atualizado timestamptz not null default now(),
 primary key(loja,semana)
);
alter table inteligencia.decisoes enable row level security;
revoke all on inteligencia.decisoes from public,anon,authenticated;

create function public.intel_experimentos(p_loja uuid,p_semana date default null,
 p_decisoes text[] default null,p_versao integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 tz text:=public.shop_tz(p_loja); segunda date:=date_trunc('week',now() at time zone tz)::date;
 dados jsonb; plano inteligencia.decisoes; v_itens text[];
begin
 if not inteligencia.gestor(p_loja) or not inteligencia.ativa(p_loja,'diagnostico')
   then raise insufficient_privilege; end if;
 if p_decisoes is not null then
   if p_semana is distinct from segunda+7 or cardinality(p_decisoes)>3 or array_ndims(p_decisoes)>1
      or exists(select from unnest(p_decisoes) x where x is null or btrim(x)='' or length(x)>140 or x ~ '[[:cntrl:]]')
      or (select count(distinct lower(btrim(x))) from unnest(p_decisoes) x)<>cardinality(p_decisoes)
     then raise invalid_parameter_value; end if;
   v_itens:=array(select btrim(d) from unnest(p_decisoes) d);
   perform pg_advisory_xact_lock(hashtextextended(p_loja::text,871));
   select * into plano from inteligencia.decisoes where loja=p_loja and semana=p_semana;
   if p_versao is distinct from coalesce(plano.versao,0) then raise serialization_failure; end if;
   insert into inteligencia.decisoes(loja,semana,itens,autor,versao)
   values(p_loja,p_semana,v_itens,auth.uid(),p_versao+1)
   on conflict(loja,semana) do update set itens=excluded.itens,autor=excluded.autor,
    versao=excluded.versao,atualizado=now();
 end if;
 -- Treze semanas fechadas dão doze comparações de segunda a domingo no fuso da loja.
 with resultados as (
   select date_trunc('week',inicio at time zone tz)::date semana,count(*) base,
     count(*) filter(where presente) presencas,
     count(*) filter(where falta) faltas,
     count(*) filter(where status='cancelled' and not falta) cancelados,
     count(*) filter(where not presente and not falta and status<>'cancelled') incertos
   from inteligencia.presencas where loja=p_loja and inicio>=(segunda-91)::timestamp at time zone tz
     and inicio<segunda::timestamp at time zone tz and fim<=now()
   group by 1
 ), periodos as (
   select segunda-i*7 dia from generate_series(-1,13) i
 )
 select jsonb_agg(jsonb_build_object('inicio',p.dia,'rotulo',to_char(p.dia,'DD/MM')||' – '||to_char(p.dia+6,'DD/MM/YYYY'),
   'itens',coalesce(d.itens,'{}'),'versao',coalesce(d.versao,0),
   'base',coalesce(r.base,0),'presencas',coalesce(r.presencas,0),'faltas',coalesce(r.faltas,0),
   'cancelados',coalesce(r.cancelados,0),'incertos',coalesce(r.incertos,0)) order by p.dia desc)
 into dados from periodos p left join resultados r on r.semana=p.dia
 left join inteligencia.decisoes d on d.loja=p_loja and d.semana=p.dia;
 return dados;
end $$;
revoke all on function public.intel_experimentos(uuid,date,text[],integer) from public,anon;
grant execute on function public.intel_experimentos(uuid,date,text[],integer) to authenticated;
notify pgrst,'reload schema';
