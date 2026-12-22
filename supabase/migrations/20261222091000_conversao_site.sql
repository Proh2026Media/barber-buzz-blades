-- Uma visita tem uma chave privada e uma referência separada para conferir a reserva.
create table site_aurset.visitas (
 id uuid primary key default gen_random_uuid(), referencia uuid unique not null default gen_random_uuid(),
 loja uuid not null references site_aurset.lojas on delete cascade,
 profissional uuid references public.staff on delete cascade, conta uuid references auth.users on delete cascade,
 formato text not null, ambiente text not null, criada timestamptz not null default now(),
 ultima timestamptz not null default now(), etapas text[] not null default '{}', motivo text
);
create index site_visitas_periodo on site_aurset.visitas(loja,criada);
create index site_visitas_conta on site_aurset.visitas(conta) where conta is not null;
create table site_aurset.reservas (
 id uuid primary key, visita uuid not null references site_aurset.visitas on delete cascade,
 confirmada boolean not null
);
create index site_reservas_visita on site_aurset.reservas(visita);
revoke all on site_aurset.visitas,site_aurset.reservas from public,anon,authenticated;

create function site_aurset.revogar() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or not new.analytics then delete from site_aurset.visitas where conta=old.user_id; end if;
 return null;
end $$;
create trigger site_revogar after update of analytics or delete on public.customer_privacy
 for each row execute function site_aurset.revogar();

create function public.site_visita(p_host text,p_acao text,p_visita uuid default null,p_slug text default null,
 p_instalado boolean default false,p_agenda boolean default false,p_aceite boolean default false)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare origem jsonb:=public.resolve_shop_by_host(p_host); sid uuid:=(origem->>'shop_id')::uuid;
 u uuid:=auth.uid(); v site_aurset.visitas; perfil uuid; pagina jsonb; permitido boolean:=false;
begin
 if sid is null or origem->>'canonical_host' is distinct from lower(p_host) then return null; end if;
 if p_visita is not null then
   select * into v from site_aurset.visitas where id=p_visita and loja=sid for update;
   if not found or (v.conta is not null and v.conta is distinct from u) then return null; end if;
   if p_acao='retirar' then delete from site_aurset.visitas where id=v.id; return null; end if;
 end if;
 if not site_aurset.ligado(sid) then return null; end if;
 if u is not null then
   select analytics into permitido from public.customer_privacy where user_id=u for share;
   if permitido is not true then
     delete from site_aurset.visitas where id=v.id;
     return null;
   end if;
 end if;
 if p_visita is null then
   if p_acao is distinct from 'abrir' or p_aceite is not true then return null; end if;
   pagina:=public.site_publico(p_host,p_slug,p_instalado or p_agenda);
   if pagina is null then return null; end if;
   if p_slug is not null then
     select id into perfil from public.staff where barbershop_id=sid and active and booking_slug=lower(trim(p_slug));
     if perfil is null then return null; end if;
   end if;
   insert into site_aurset.visitas(loja,profissional,conta,formato,ambiente)
    values(sid,perfil,u,case when p_agenda then 'agenda' else pagina->>'formato' end,case when p_instalado then 'pwa' else 'web' end) returning * into v;
 elsif v.criada<now()-interval '24 hours' then return null;
 elsif p_acao='retomar' then
   update site_aurset.visitas set conta=u,ultima=now(),motivo=case when u is not null and motivo='login' then null else motivo end
     where id=v.id returning * into v;
 elsif p_acao in ('iniciar','profissional','servico','dia','hora','identificacao','revisao','confirmar') then
   if v.profissional is not null and p_acao='profissional' then
     return jsonb_build_object('id',v.id,'referencia',v.referencia,'loja',sid);
   end if;
   update site_aurset.visitas set conta=u, ultima=now(),
     etapas=case when etapas[cardinality(etapas)]=p_acao then etapas
       else array_append(etapas[greatest(1,cardinality(etapas)-62):],p_acao) end,
     motivo=case when p_acao='identificacao' and u is null then 'login' end where id=v.id returning * into v;
 elsif p_acao in ('sem_vagas','perdido','erro') then
   update site_aurset.visitas set conta=u,ultima=now(),motivo=p_acao where id=v.id returning * into v;
 else return null;
 end if;
 return jsonb_build_object('id',v.id,'referencia',v.referencia,'loja',sid);
end $$;

-- A referência opaca no cabeçalho padrão do cliente Supabase não dá acesso à visita.
-- Registra somente INSERT do próprio cliente. Remarcar não cria outra conversão.
create function site_aurset.conferir() returns trigger language plpgsql security definer set search_path='' as $$
declare ref text; v uuid;
begin
 if tg_op='UPDATE' then
    if new.status='confirmed' and old.status='pending' then
      update site_aurset.reservas set confirmada=true where id=new.id;
    end if;
    return null;
 end if;
 if auth.uid() is null or new.customer_id is distinct from auth.uid() or new.status not in ('pending','confirmed')
   then return null; end if;
 ref:=split_part(current_setting('request.headers',true)::jsonb->>'x-client-info','/prazo/',1);
 if ref is null or ref !~ '^aurset/[0-9a-f-]{36}$' then return null; end if;
 select x.id into v from site_aurset.visitas x join public.customer_privacy c on c.user_id=x.conta and c.analytics
 where x.referencia=substring(ref from 8)::uuid and x.loja=new.barbershop_id and x.conta=auth.uid()
   and (x.profissional is null or x.profissional=new.staff_id) and x.criada>=now()-interval '24 hours'
   and site_aurset.ligado(x.loja);
 if v is not null then
   insert into site_aurset.reservas values(new.id,v,new.status='confirmed') on conflict do nothing;
   update site_aurset.visitas set ultima=now(),motivo=null,
    etapas=case when cardinality(etapas)=0 then array['confirmar'] else etapas end where id=v;
 end if;
 return null;
exception when others then
 -- Uma falha de medição jamais recusa a reserva. Sem dados pessoais nos registros.
 raise warning 'site_conversao_indisponivel %',sqlstate;
 return null;
end $$;
create trigger site_conferir after insert or update of status on public.appointments
 for each row execute function site_aurset.conferir();

create function public.site_relatorio(p_loja uuid,p_de date,p_ate date,p_pessoa uuid default null)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare completo boolean:=public.shop_permission_granted(p_loja,'view_reports_global'); proprio uuid;
 fuso text:=public.shop_tz(p_loja); resultado jsonb;
begin
 if auth.uid() is null or not site_aurset.ligado(p_loja) then return null; end if;
 if p_de is null or p_ate is null or p_ate<p_de or p_ate-p_de>365 then raise invalid_parameter_value; end if;
 if not coalesce(completo,false) then
   proprio:=public.current_staff_id(p_loja);
   if proprio is null or not coalesce(public.shop_permission_granted(p_loja,'view_own_score'),false)
     or (p_pessoa is not null and p_pessoa<>proprio) then raise insufficient_privilege; end if;
   p_pessoa:=proprio;
 end if;
 if p_pessoa is not null and not exists(select from public.staff where barbershop_id=p_loja and id=p_pessoa and active)
   then raise insufficient_privilege; end if;
 with medidas as (
   select v.*,r.total,case when r.total>0 then 'convertida'
     when v.motivo is not null then v.motivo
     when v.ultima>now()-interval '30 min' then 'ativa'
     else coalesce(v.etapas[cardinality(v.etapas)],'antes') end as resultado_final
   from site_aurset.visitas v cross join lateral
    (select count(*) as total from site_aurset.reservas x where x.visita=v.id and x.confirmada) r
   where v.loja=p_loja and (p_pessoa is null or v.profissional=p_pessoa)
     and v.criada>=p_de::timestamp at time zone fuso and v.criada<(p_ate+1)::timestamp at time zone fuso
     and (v.conta is null or exists(select from public.customer_privacy c where c.user_id=v.conta and c.analytics))
 ), grupos as (
   select coalesce(s.display_name,'') as profissional,s.booking_slug as link,m.formato,m.ambiente,m.resultado_final,
    count(*) as visitas,count(*) filter(where cardinality(m.etapas)>0) as inicios,
    count(*) filter(where m.total>0) as convertidas,sum(m.total) as reservas
   from medidas m left join public.staff s on s.id=m.profissional and s.barbershop_id=m.loja
   group by s.id,s.display_name,s.booking_slug,m.formato,m.ambiente,m.resultado_final
 )
 select jsonb_build_object('proprio',not completo,'linhas',coalesce(jsonb_agg(to_jsonb(g)),'[]'),
  'etapas',coalesce((select jsonb_object_agg(e,n) from (
     select e,count(distinct m.id) n from medidas m cross join lateral unnest(m.etapas) e group by e) t),'{}'))
 into resultado from grupos g;
 return resultado;
end $$;
revoke all on all functions in schema site_aurset from public,anon,authenticated;
revoke all on function public.site_visita(text,text,uuid,text,boolean,boolean,boolean),public.site_relatorio(uuid,date,date,uuid) from public,anon;
grant execute on function public.site_visita(text,text,uuid,text,boolean,boolean,boolean) to anon,authenticated;
grant execute on function public.site_relatorio(uuid,date,date,uuid) to authenticated;
