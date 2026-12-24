-- Pedido individual de aviso por e-mail. Não cria exclusividade nem modifica a espera existente.
create table inteligencia.pedidos_encaixe(
 id uuid primary key default gen_random_uuid(),
 loja uuid not null references public.barbershops on delete cascade,
 cliente uuid not null references public.profiles on delete cascade,
 profissional uuid not null references public.staff on delete cascade,
 servico uuid not null references public.services on delete cascade,
 primeiro date not null, ultimo date not null,
 de time not null, ate time not null, antecedencia integer not null,
 canal text not null default 'email' check(canal='email'),
 autorizado timestamptz not null default clock_timestamp(), expira timestamptz not null,
 revogado timestamptz, revisor uuid references auth.users on delete set null,
 oferta timestamptz, inicio timestamptz, fim timestamptz, prazo timestamptz,
 mensagem uuid unique references public.email_outbox on delete set null,
 reservado timestamptz, agendamento uuid references public.appointments on delete set null,
 check(ultimo between primeiro and primeiro+6 and de<ate and antecedencia between 0 and 1440)
);
alter table inteligencia.pedidos_encaixe enable row level security;
revoke all on inteligencia.pedidos_encaixe from public,anon,authenticated;
create index encaixe_titular on inteligencia.pedidos_encaixe(cliente) where revogado is null and reservado is null;
create index encaixe_cliente on inteligencia.pedidos_encaixe(loja,cliente,expira desc);
create index encaixe_fila on inteligencia.pedidos_encaixe(loja,profissional,autorizado,id)
 where revogado is null and reservado is null;
create index encaixe_resumo on inteligencia.pedidos_encaixe(loja,autorizado desc);
create index encaixe_oferta on inteligencia.pedidos_encaixe(loja,profissional,prazo)
 where oferta is not null;

-- A retirada da preferência global também encerra pedidos antigos, mesmo que o aceite volte depois.
create function inteligencia.revogar_encaixes() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update inteligencia.pedidos_encaixe set revogado=clock_timestamp()
 where cliente=old.user_id and revogado is null and reservado is null and coalesce(prazo,expira)>now();
 return null;
end $$;
create trigger revogar_encaixe_marketing after update of marketing on public.customer_privacy
 for each row when (old.marketing and not new.marketing) execute function inteligencia.revogar_encaixes();
create trigger revogar_encaixe_privacidade after delete on public.customer_privacy
 for each row execute function inteligencia.revogar_encaixes();

-- Autorização do pedido é adicional às preferências gerais. Não altera o perfil.
create function inteligencia.email_encaixe(p_loja uuid,p_cliente uuid)
returns text language sql stable security definer set search_path='' as $$
 select lower(trim(u.email)) from auth.users u
 join public.customer_privacy p on p.user_id=u.id and p.marketing
 where u.id=p_cliente and u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=now())
 and exists(select from public.memberships m where m.user_id=u.id and m.barbershop_id=p_loja and m.role='customer')
$$;

create function public.meu_encaixe(p_loja uuid, p_acao text default 'ler',
 p_servico uuid default null,p_slug text default null,p_primeiro date default null,p_ultimo date default null,
 p_de time default null,p_ate time default null,p_antecedencia int default null,p_aceite boolean default false,
 p_pedido uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); f uuid; tz text; hoje date; horizonte int; limite timestamptz;
 ativo boolean:=coalesce(inteligencia.ativa(p_loja,'encaixes'),false);
 r inteligencia.pedidos_encaixe; pedido jsonb;
begin
 if u is null then raise insufficient_privilege; end if;
 if p_acao is distinct from 'ler' then
   perform pg_advisory_xact_lock(hashtextextended(p_loja::text||u::text,525));
   if p_acao='revogar' then
     update inteligencia.pedidos_encaixe set revogado=clock_timestamp()
       where id=p_pedido and cliente=u and loja=p_loja and revogado is null returning * into r;
     if not found then raise insufficient_privilege; end if;
     update public.email_outbox set status='failed',error='Autorização retirada'
       where id=r.mensagem and status='pending';
   elsif p_acao='pedir' and ativo and p_aceite is true
     and inteligencia.email_encaixe(p_loja,u) is not null then
     perform 1 from public.customer_privacy p where p.user_id=u and p.marketing for update;
     if not found then raise insufficient_privilege; end if;
     select s.id,public.shop_tz(s.barbershop_id),coalesce(b.booking_horizon_days,14)
       into f,tz,horizonte from public.staff s
       join public.barbershop_settings b on b.barbershop_id=s.barbershop_id
       join public.services v on v.barbershop_id=s.barbershop_id and v.id=p_servico and v.active
       where s.active and s.barbershop_id=p_loja and s.booking_slug=p_slug
         and exists(select from public.staff_service_terms(s.id,v.id));
     hoje:=(now() at time zone tz)::date;
     limite:=((p_ultimo+p_ate) at time zone tz) - make_interval(mins=>p_antecedencia);
     if f is null or not coalesce(p_primeiro>=hoje and p_ultimo<hoje+horizonte
         and p_ultimo between p_primeiro and p_primeiro+6 and p_de<p_ate and p_antecedencia between 0 and 1440
         and limite>now(),false) then raise exception 'Faixa inválida ou vencida' using errcode='22023'; end if;
     if exists(select from inteligencia.pedidos_encaixe e where e.loja=p_loja and e.cliente=u
          and e.revogado is null and e.reservado is null and e.expira>now() and coalesce(e.prazo,e.expira)>now())
       or exists(select from public.appointments a where a.barbershop_id=p_loja and a.customer_id=u
          and a.service_id=p_servico and a.status in ('pending','confirmed') and a.starts_at>now())
       or (select count(*) from inteligencia.pedidos_encaixe where loja=p_loja and cliente=u
           and autorizado>now()-interval '1 day')>=10
       then raise exception 'Pedido ou horário já registrado' using errcode='23505'; end if;
     insert into inteligencia.pedidos_encaixe(loja,cliente,profissional,servico,primeiro,ultimo,de,ate,antecedencia,expira)
       values(p_loja,u,f,p_servico,p_primeiro,p_ultimo,p_de,p_ate,p_antecedencia,limite);
   else raise insufficient_privilege;
   end if;
 end if;
 select jsonb_build_object('id',e.id,'nome',s.display_name,'servico',v.name,
   'faixa',to_char(e.primeiro,'DD/MM')||case when e.primeiro<>e.ultimo then ' – '||to_char(e.ultimo,'DD/MM') else '' end||
     ' · '||to_char(e.de,'HH24:MI')||' – '||to_char(e.ate,'HH24:MI'),
   'antecedencia',e.antecedencia,'oferta',case when ativo and e.oferta is not null and
     exists(select from public.email_outbox m where m.id=e.mensagem and m.barbershop_id=e.loja and m.status='sent') then
     to_char(e.inicio at time zone public.shop_tz(p_loja),'DD/MM HH24:MI') end)
 into pedido from inteligencia.pedidos_encaixe e
 join public.staff s on s.id=e.profissional and s.barbershop_id=e.loja
 join public.services v on v.id=e.servico and v.barbershop_id=e.loja
 where e.cliente=u and e.loja=p_loja and e.revogado is null and e.reservado is null
 and coalesce(e.prazo,e.expira)>now() order by e.autorizado desc limit 1;
 return jsonb_build_object('ativo',ativo,'aceito',inteligencia.email_encaixe(p_loja,u) is not null,'pedido',pedido);
end $$;

-- Uma única oferta por profissional em cada revisão. Para as restantes, reabrir a fila.
-- A grade é calculada uma vez por combinação profissional/serviço/dia, na hora local.
create function inteligencia.fila_encaixe(p_loja uuid,p_profissional uuid default null)
returns table(id uuid,profissional uuid,inicio timestamptz,fim timestamptz)
language sql stable security definer set search_path='' as $$
 with pedidos as materialized (
   select e.*,public.shop_tz(p_loja) tz from inteligencia.pedidos_encaixe e
   join public.staff s on s.id=e.profissional and s.barbershop_id=e.loja and s.active and s.booking_slug is not null
   join public.services v on v.id=e.servico and v.barbershop_id=e.loja and v.active
   where e.loja=p_loja and (p_profissional is null or e.profissional=p_profissional)
     and e.revogado is null and e.reservado is null and e.oferta is null and e.expira>now()
     and inteligencia.email_encaixe(e.loja,e.cliente) is not null
     and not exists(select from public.staff_client_notices n where n.barbershop_id=e.loja and n.customer_id=e.cliente
       and n.created_at>now()-interval '30 minutes')
     and (select count(*) from public.client_communication_budget b where b.customer_id=e.cliente
       and (b.attempted_at>now()-interval '7 days' or (b.attempted_at is null and b.expires_at>now())))<2
     and not exists(select from public.appointments a where a.barbershop_id=e.loja and a.customer_id=e.cliente
       and a.service_id=e.servico and a.status in ('pending','confirmed') and a.starts_at>now())
 ), dias as materialized (
   select distinct e.profissional,e.servico,e.primeiro+n dia from pedidos e
   cross join lateral generate_series(0,e.ultimo-e.primeiro) n
 ), vagas as materialized (
   select d.*,h.* from dias d cross join lateral public.available_slots_internal(d.profissional,d.servico,d.dia) h
 )
 select distinct on (e.profissional) e.id,e.profissional,h.starts_at,h.ends_at from pedidos e
 join vagas h on h.profissional=e.profissional and h.servico=e.servico and h.dia between e.primeiro and e.ultimo
 where inteligencia.coberta(e.loja,e.profissional,h.ends_at) and (h.starts_at at time zone e.tz)::time>=e.de and (h.starts_at at time zone e.tz)::time<e.ate
   and h.starts_at>clock_timestamp()+make_interval(mins=>greatest(e.antecedencia,public.shop_min_lead_minutes(e.loja)))
   and not exists(select from inteligencia.pedidos_encaixe o where o.loja=e.loja and o.profissional=e.profissional
      and o.prazo>now() and o.revogado is null and o.reservado is null
      and o.inicio<h.ends_at+make_interval(mins=>public.service_prep_minutes(e.loja,e.servico))
      and o.fim+make_interval(mins=>public.service_prep_minutes(o.loja,o.servico))>h.starts_at)
   and not exists(select from reserva_aurset.prazos r where r.staff_id=e.profissional and r.ate>now()
      and r.inicio<h.ends_at+make_interval(mins=>public.service_prep_minutes(e.loja,e.servico)) and r.ocupado_ate>h.starts_at)
   and not exists(select from public.appointments a where a.customer_id=e.cliente and a.barbershop_id=e.loja
      and a.status in ('pending','confirmed') and a.starts_at<h.ends_at and a.ends_at>h.starts_at)
 order by e.profissional,e.autorizado,e.id,h.starts_at
$$;
create function inteligencia.texto_encaixe(p_id uuid,p_inicio timestamptz,p_prazo timestamptz)
returns text language sql stable set search_path='' as $$
 select format(E'%s com %s em %s.\nConfira até %s, no horário da loja. A vaga pode ser ocupada antes de você confirmar.\n\n%s/app?tab=agendar&barber=%s&service=%s&day=%s&time=%s',
  v.name,s.display_name,to_char(p_inicio at time zone public.shop_tz(e.loja),'DD/MM/YYYY "às" HH24:MI'),
  to_char(p_prazo at time zone public.shop_tz(e.loja),'DD/MM HH24:MI'),public.shop_public_origin(e.loja),
  s.booking_slug,e.servico,to_char(p_inicio at time zone public.shop_tz(e.loja),'YYYY-MM-DD'),
  to_char(p_inicio at time zone public.shop_tz(e.loja),'HH24:MI'))
 from inteligencia.pedidos_encaixe e join public.staff s on s.id=e.profissional and s.barbershop_id=e.loja
 join public.services v on v.id=e.servico and v.barbershop_id=e.loja where e.id=p_id
$$;

create function public.painel_encaixes(p_loja uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 f uuid:=case when not inteligencia.gestor(p_loja) then inteligencia.meu_profissional(p_loja) end;
begin
 if not inteligencia.ativa(p_loja,'encaixes') or (f is null and not inteligencia.gestor(p_loja))
   then raise insufficient_privilege; end if;
 return jsonb_build_object('ofertas',coalesce((
   select jsonb_agg(jsonb_build_object('id',x.id,'inicio',x.inicio,'prazo',x.limite,
     'texto',inteligencia.texto_encaixe(x.id,x.inicio,x.limite)) order by x.inicio)
   from (select q.id,q.inicio,least(now()+interval '15 minutes',e.expira,
        q.inicio-make_interval(mins=>greatest(e.antecedencia,public.shop_min_lead_minutes(p_loja)))) limite
     from inteligencia.fila_encaixe(p_loja,f) q join inteligencia.pedidos_encaixe e on e.id=q.id) x
 ),'[]'::jsonb),'resumo',(
   select jsonb_build_object('pedidos',count(*),
     'pendentes',count(*) filter(where e.revogado is null and e.reservado is null and e.oferta is null and e.expira>now()),
     'retirados',count(*) filter(where e.revogado is not null),
     'enfileirados',count(*) filter(where m.status in ('pending','sending')),
     'enviados',count(*) filter(where m.status='sent'),
     'falhas',count(*) filter(where m.status='failed'),
     'agendados',count(*) filter(where m.status='sent' and a.id is not null),
     'presentes',count(*) filter(where m.status='sent' and a.presente))
   from inteligencia.pedidos_encaixe e
   left join public.email_outbox m on m.id=e.mensagem and m.barbershop_id=e.loja
   left join inteligencia.presencas a on a.id=e.agendamento and a.loja=e.loja and a.profissional=e.profissional
    and a.servico=e.servico and a.inicio=e.inicio and a.conta=e.cliente and a.status in ('confirmed','completed')
   where e.loja=p_loja and (f is null or e.profissional=f) and e.autorizado>=now()-interval '30 days'
 ));
end $$;

create function public.avisar_encaixe(p_loja uuid,p_pedido uuid,p_inicio timestamptz,p_prazo timestamptz,p_texto text)
returns void language plpgsql security definer set search_path='' as $$
declare
 e inteligencia.pedidos_encaixe; chave text:='encaixe:'||p_pedido; v_mensagem uuid; fim_vaga timestamptz;
begin
 if auth.uid() is null or not inteligencia.ativa(p_loja,'encaixes') then raise insufficient_privilege; end if;
 select * into e from inteligencia.pedidos_encaixe where id=p_pedido and loja=p_loja for update;
 if not found or (not inteligencia.gestor(p_loja) and e.profissional is distinct from inteligencia.meu_profissional(p_loja))
   then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(e.profissional::text,526));
 perform pg_advisory_xact_lock(hashtextextended(p_loja::text||e.cliente::text,116));
 select q.fim into fim_vaga from inteligencia.fila_encaixe(p_loja,e.profissional) q
   where q.id=e.id and q.inicio=p_inicio;
 if not found or p_prazo is null or p_prazo<=clock_timestamp() or p_prazo>least(now()+interval '15 minutes',e.expira,
        p_inicio-make_interval(mins=>greatest(e.antecedencia,public.shop_min_lead_minutes(p_loja))))
    or p_texto is distinct from inteligencia.texto_encaixe(e.id,p_inicio,p_prazo)
    then raise exception 'Revise a disponibilidade'; end if;
 if not public.reserve_client_communication(p_loja,e.cliente,'marketing',chave)
   then raise exception 'Aviso indisponível'; end if;
 update public.client_communication_budget set expires_at=p_prazo where event_key=chave;
 v_mensagem:=public.enqueue_email_message(p_loja,inteligencia.email_encaixe(e.loja,e.cliente),'notice.slot_open',
    'Abriu um horário na faixa que você pediu',p_texto,chave,
    jsonb_build_object('communication_key',chave,'encaixe_id',e.id));
 if v_mensagem is null then raise exception 'Não foi possível preparar o aviso'; end if;
 insert into public.staff_client_notices(barbershop_id,customer_id,sent_by,preset,channels)
   values(p_loja,e.cliente,auth.uid(),'slot_open',array['email']);
 update inteligencia.pedidos_encaixe set mensagem=v_mensagem,revisor=auth.uid(),oferta=clock_timestamp(),
   prazo=p_prazo,inicio=p_inicio,fim=fim_vaga where id=e.id;
end $$;

-- Última barreira, já dentro da fila. Um aviso vencido não consegue iniciar o SMTP.
create function inteligencia.validar_aviso_encaixe() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists (
   select from inteligencia.pedidos_encaixe e
   where e.mensagem=new.id and e.loja=new.barbershop_id and e.revogado is null and e.reservado is null
     and e.prazo>clock_timestamp() and inteligencia.ativa(e.loja,'encaixes')
     and inteligencia.email_encaixe(e.loja,e.cliente)=new.to_email
     and inteligencia.coberta(e.loja,e.profissional,e.fim)
     and inteligencia.texto_encaixe(e.id,e.inicio,e.prazo)=new.body
     and exists(select from public.available_slots_internal(e.profissional,e.servico,
       (e.inicio at time zone public.shop_tz(e.loja))::date) h where h.starts_at=e.inicio and h.ends_at=e.fim)
     and not exists(select from public.appointments a where a.barbershop_id=e.loja and a.customer_id=e.cliente
       and a.status in ('pending','confirmed') and a.starts_at<e.fim and a.ends_at>e.inicio)
 ) then
   -- Gravar somente a falha e suprimir o update externo para start_email_smtp devolver false.
   -- A gravação não cita smtp_started e, portanto, não dispara este gatilho de novo.
   update public.email_outbox set status='failed',error='Encaixe indisponível ou sem autorização'
    where id=old.id and status='sending' and smtp_started=false;
   return null;
 end if;
 return new;
end $$;
create trigger validar_aviso_encaixe before update of smtp_started on public.email_outbox
 for each row when (new.smtp_started and old.smtp_started is false and new.payload ? 'encaixe_id')
 execute function inteligencia.validar_aviso_encaixe();

-- Uma nova reserva do mesmo serviço encerra o pedido. Só atribuir o horário exato após envio.
create function inteligencia.encerrar_encaixe() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not inteligencia.ativa(new.barbershop_id,'encaixes') then return new; end if;
 update inteligencia.pedidos_encaixe e set reservado=clock_timestamp(),
   agendamento=case when e.profissional=new.staff_id and e.inicio=new.starts_at
     and e.prazo>clock_timestamp() and exists(select from public.email_outbox m where m.id=e.mensagem
       and m.status='sent' and m.barbershop_id=e.loja) then new.id end
 where e.loja=new.barbershop_id and e.cliente=new.customer_id and e.servico=new.service_id
    and e.revogado is null and e.reservado is null and e.expira>clock_timestamp()
    and new.starts_at>clock_timestamp();
 return new;
exception when others then
 raise warning 'intel_encerramento_indisponivel';
 return new;
end $$;
create trigger encerrar_encaixe after insert or update of status,staff_id,service_id,starts_at,customer_id on public.appointments
 for each row when (new.customer_id is not null and new.status in ('pending','confirmed'))
 execute function inteligencia.encerrar_encaixe();

revoke all on function inteligencia.revogar_encaixes(),inteligencia.email_encaixe(uuid,uuid),inteligencia.fila_encaixe(uuid,uuid),
 inteligencia.texto_encaixe(uuid,timestamptz,timestamptz),inteligencia.validar_aviso_encaixe(),
 inteligencia.encerrar_encaixe() from public,anon,authenticated;
revoke all on function public.meu_encaixe(uuid,text,uuid,text,date,date,time,time,integer,boolean,uuid),
 public.painel_encaixes(uuid),public.avisar_encaixe(uuid,uuid,timestamptz,timestamptz,text) from public,anon;
grant execute on function public.meu_encaixe(uuid,text,uuid,text,date,date,time,time,integer,boolean,uuid),
 public.painel_encaixes(uuid),public.avisar_encaixe(uuid,uuid,timestamptz,timestamptz,text) to authenticated;
notify pgrst,'reload schema';
