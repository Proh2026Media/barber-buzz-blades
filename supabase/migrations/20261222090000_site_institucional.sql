-- Implantação aditiva. A ausência de registro mantém a experiência da agenda.
create schema site_aurset;
revoke all on schema site_aurset from public,anon,authenticated;
create table site_aurset.lojas (
 barbershop_id uuid primary key references public.barbershops on delete cascade,
 ativo boolean not null default false,
 formato text not null default 'agenda' check(formato in ('agenda','site','integrado')),
 modelo text not null default 'continua' check (modelo in ('continua','scrooll','editorial','galeria')),
 abertura text not null default 'agenda' check (abertura in ('agenda','link')),
 equipe_site boolean not null default true, equipe_agenda boolean not null default true,
 extras jsonb not null default '{}', versao int not null default 0
);
create table site_aurset.paginas (
 staff_id uuid primary key references public.staff on delete cascade,
 barbershop_id uuid not null references public.barbershops on delete cascade,
 modelo text check (modelo in ('continua','scrooll','editorial','galeria')),
 abertura text check (abertura in ('agenda','link')),
 nivel text check(nivel in ('autonomia','aprovacao','gestao')),
 formato text check(formato in ('agenda','site','integrado')),
 extras jsonb not null default '{}', versao int not null default 0,
 rascunho jsonb, autor uuid references auth.users on delete set null,
 estado text check(estado in ('rascunho','pendente','recusado')), base timestamptz
);
create table site_aurset.historico (
 id bigint generated always as identity primary key, barbershop_id uuid not null,
 staff_id uuid, ator uuid, acao text not null, versao int, instante timestamptz not null default now()
);
create index site_paginas_loja on site_aurset.paginas(barbershop_id);
-- O acesso às tabelas é reservado às rotinas desta migração e ao operador do banco.
revoke all on all tables in schema site_aurset from public,anon,authenticated;

create function site_aurset.ligado(loja uuid) returns boolean language sql stable security definer
 set search_path='' as $$
 select exists(select 1 from site_aurset.lojas l join public.barbershops b on b.id=l.barbershop_id
    where l.barbershop_id=loja and l.ativo and b.status='active')
$$;
create function site_aurset.gestor(loja uuid, chave text) returns boolean language sql stable
 security definer set search_path='' as $$
 select coalesce(auth.uid() is not null and (public.is_platform_admin() or
    (not public.is_account_manager_of(loja) and public.shop_permission_granted(loja,chave))),false)
$$;
create function site_aurset.nivel(s public.staff, excecao text) returns text language sql stable
 security definer set search_path='' as $$
 select coalesce((select case when public.shop_member_minority(m) then 'gestao'
   else coalesce(excecao,case when m.role in ('owner','partner','associate') then 'autonomia'
    when m.role='employee' then 'aprovacao' else 'gestao' end) end
   from public.shop_members m where m.barbershop_id=s.barbershop_id and m.active and s.active
   and m.user_id=s.user_id and m.staff_id=s.id limit 1),'gestao')
$$;
create function site_aurset.perfil(s public.staff) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('nome',s.display_name,'bio',s.bio,'foto',s.avatar_url,'capa',s.cover_url,
   'instagram',s.public_instagram,'whatsapp',s.public_whatsapp)
$$;

-- A mesma proteção vale para o editor antigo, Equipe e atualizações diretas.
create function site_aurset.guardar() returns trigger language plpgsql security definer set search_path='' as $$
declare p site_aurset.paginas; proprio boolean;
begin
 if tg_op='UPDATE' and (old.user_id,old.active,old.barbershop_id) is distinct from
     (new.user_id,new.active,new.barbershop_id) then
   delete from site_aurset.paginas where staff_id=old.id and old.barbershop_id<>new.barbershop_id;
   update site_aurset.paginas set nivel=null,rascunho=null,autor=null,estado=null,base=null,versao=versao+1
    where staff_id=old.id;
 end if;
 if auth.uid() is null or public.is_platform_admin() or
    current_setting('app.approved_shop_change',true)='on' then return new; end if;
 if tg_op='UPDATE' and (site_aurset.perfil(old),old.booking_slug) is distinct from
     (site_aurset.perfil(new),new.booking_slug) then
   select * into p from site_aurset.paginas where staff_id=old.id;
   if not found and not exists(select from site_aurset.lojas where barbershop_id=old.barbershop_id and (ativo or versao>0)) then return new; end if;
   proprio:=coalesce(old.user_id=auth.uid() and old.id=public.current_staff_id(old.barbershop_id),false);
   if proprio then
     if site_aurset.nivel(old,p.nivel)<>'autonomia' or
         (new.booking_slug is distinct from old.booking_slug and not site_aurset.gestor(old.barbershop_id,'manage_team')) then
       raise exception 'Perfil sujeito a aprovação' using errcode='42501';
     end if;
   elsif not site_aurset.gestor(old.barbershop_id,'manage_team') then
     raise exception 'Publicação não autorizada' using errcode='42501';
   end if;
 end if;
 return new;
end $$;
create trigger site_guardar_perfil before update on public.staff for each row execute function site_aurset.guardar();

-- Arquivos novos são privados até a aprovação. Somente imagens comprimidas, sem links arbitrários.
create function site_aurset.imagem(valor text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(length(valor) between 50 and 220000 and valor ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$',false)
$$;
create function site_aurset.validar(extra jsonb, loja uuid, pessoa uuid) returns void language plpgsql
 set search_path='' as $$
declare item jsonb; k text; permitidas text[]:=case when pessoa is null then
 array['galeria','diferenciais','comodidades','perguntas'] else
 array['experiencia','especialidades','certificacoes','portfolio'] end;
begin
 if jsonb_typeof(extra) is distinct from 'object' or octet_length(extra::text)>1400000 or
    extra-permitidas<>'{}' then raise exception 'Complementos inválidos' using errcode='22023'; end if;
 for k in select jsonb_object_keys(extra) loop
   if k='experiencia' then
     if jsonb_typeof(extra->k)<>'string' or length(extra->>k)>600 then raise exception 'Experiência inválida'; end if;
     continue;
   end if;
   if jsonb_typeof(extra->k)<>'array' or jsonb_array_length(extra->k)> (case when k in ('galeria','portfolio') then 6 else 12 end)
    then raise exception 'Confira a lista' using errcode='22023'; end if;
   for item in select jsonb_array_elements(extra->k) loop
     if k in ('portfolio','galeria') then
       if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'legenda') not in ('string','null')
         or jsonb_typeof(item->'servico') not in ('string','null') or (k='galeria' and item ? 'servico')
         or not site_aurset.imagem(item->>'foto') or length(coalesce(item->>'legenda',''))>120 or
         item-array['foto','legenda','servico','autorizado']<>'{}' or item->'autorizado' is distinct from 'true'::jsonb
         then raise exception 'Confira a imagem e a autorização' using errcode='22023'; end if;
       if k='portfolio' and not exists(select from public.services v
         cross join lateral public.staff_service_terms(pessoa,v.id) t where v.barbershop_id=loja
         and v.active and v.id::text=item->>'servico' and t.duration_minutes>0 and t.price_cents>=0)
         then raise exception 'Serviço indisponível' using errcode='22023'; end if;
     elsif k='perguntas' then
       if item-array['pergunta','resposta']<>'{}' or jsonb_typeof(item->'pergunta') is distinct from 'string'
        or jsonb_typeof(item->'resposta') is distinct from 'string'
        or length(trim(item->>'pergunta')) not between 1 and 140 or length(trim(item->>'resposta')) not between 1 and 600
        then raise exception 'Confira a pergunta e a resposta' using errcode='22023'; end if;
     elsif jsonb_typeof(item)<>'string' or length(trim(item#>>'{}')) not between 1 and 100 then
       raise exception 'Confira os itens' using errcode='22023';
     end if;
   end loop;
 end loop;
end $$;

-- O preço e a duração são calculados na origem, em cada leitura.
create function site_aurset.ofertas(loja uuid,pessoa uuid) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'nome',s.name,'descricao',s.description,
   'minutos',t.duration_minutes,'centavos',t.price_cents,
   'icone',coalesce(ss.midia_secoes->>'profissional',s.midia_secoes->>'profissional',nullif(ss.icon,''),s.icon))
   order by s.name,s.id),'[]') from public.services s
   cross join lateral public.staff_service_terms(pessoa,s.id) t
   left join public.staff_services ss on ss.staff_id=pessoa and ss.barbershop_id=loja and ss.service_id=s.id and ss.active
   where s.barbershop_id=loja and s.active and t.duration_minutes>0 and t.price_cents>=0
$$;
create function site_aurset.apresentar(s public.staff,servicos boolean) returns jsonb language plpgsql stable
 set search_path='' as $$
declare extra jsonb; ofertas jsonb:='[]';
begin
 select p.extras into extra from site_aurset.paginas p where p.staff_id=s.id and p.barbershop_id=s.barbershop_id;
 if servicos then ofertas:=site_aurset.ofertas(s.barbershop_id,s.id); end if;
 return site_aurset.perfil(s)||jsonb_build_object('slug',s.booking_slug,'servicos',ofertas,
   'extras',coalesce(extra,'{}')||jsonb_build_object('portfolio',coalesce((
      select jsonb_agg(foto-'autorizado') from jsonb_array_elements(extra->'portfolio') foto
      where exists(select from jsonb_array_elements(ofertas) v where v->>'id'=foto->>'servico')),'[]')));
end $$;

-- Quando a equipe fica oculta o catálogo continua sem nomes, slugs ou valores atribuíveis a um perfil.
create function site_aurset.catalogo(loja uuid) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(f) order by f.nome,f.id),'[]'::jsonb) from (
   select s.id,s.name as nome,s.description as descricao,s.icon as icone,
     min(t.duration_minutes) as minutos, max(t.duration_minutes) as minutos_max,
     min(t.price_cents) as centavos, max(t.price_cents) as centavos_max
   from public.services s join public.staff p on p.barbershop_id=s.barbershop_id and p.active
   cross join lateral public.staff_service_terms(p.id,s.id) t
   where s.barbershop_id=loja and s.active and t.duration_minutes>0 and t.price_cents>=0
   group by s.id,s.name,s.description,s.icon
 ) f
$$;
create function public.site_publico(p_host text,p_slug text default null,p_agenda boolean default false)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare origem jsonb:=public.resolve_shop_by_host(p_host); loja uuid:=(origem->>'shop_id')::uuid;
 cfg site_aurset.lojas; l jsonb; titular public.staff; individual site_aurset.paginas; modo text; equipe jsonb:='[]';
 liberada boolean; pode_agendar boolean;
begin
 if origem->>'canonical_host' is distinct from lower(p_host) or not site_aurset.ligado(loja) then return null; end if;
 select * into strict cfg from site_aurset.lojas where barbershop_id=loja;
 select coalesce(landing,'{}') into l from public.barbershop_settings where barbershop_id=loja;
 if not found or not coalesce((l->>'enabled')::boolean,true) then return null; end if;
 liberada:=coalesce((l->>'show_staff')::boolean,true);
 pode_agendar:=liberada and cfg.equipe_agenda and coalesce((l->>'show_today')::boolean,true)
     and coalesce((l->>'show_services')::boolean,true);
 modo:=cfg.formato;
 if p_slug is not null then
   select * into titular from public.staff where barbershop_id=loja and active and booking_slug=lower(trim(p_slug));
   if not found or not liberada or not (cfg.equipe_site or cfg.equipe_agenda) then return null; end if;
   select * into individual from site_aurset.paginas where staff_id=titular.id and barbershop_id=loja;
   modo:=coalesce(individual.formato,modo);
 end if;
 if (p_agenda and coalesce(individual.abertura,cfg.abertura)='agenda') or (p_slug is not null and not cfg.equipe_site) then modo:='agenda'; end if;
 if modo<>'agenda' and liberada and cfg.equipe_site then
   select coalesce(jsonb_agg(site_aurset.apresentar(s,coalesce((l->>'show_services')::boolean,true))
     order by s.display_name,s.id),'[]') into equipe from public.staff s where s.active and s.barbershop_id=loja
     and s.booking_slug is not null and (p_slug is null or s.id=titular.id);
 end if;
 return jsonb_build_object('loja',loja,'formato',modo,'modelo',coalesce(individual.modelo,cfg.modelo),
  'abertura',coalesce(individual.abertura,cfg.abertura),'agenda',pode_agendar,'equipe',equipe,
  'catalogo',case when p_slug is null and equipe='[]' and modo<>'agenda' and coalesce((l->>'show_services')::boolean,true)
    then site_aurset.catalogo(loja) else '[]'::jsonb end,
  'extras',case when modo='agenda' then '{}'::jsonb else cfg.extras end);
end $$;
revoke all on function public.site_publico(text,text,boolean) from public;
grant execute on function public.site_publico(text,text,boolean) to anon,authenticated;


-- Mantém os contratos anteriores e as funções de disponibilidade, sem expor rotas alternativas.
alter function public.get_public_shop_landing(text,text) set schema site_aurset;
alter function public.consultar_agenda_publica(text,uuid,text,date) set schema site_aurset;
alter function public.perfil_publico_profissional(text,text) set schema site_aurset;
create function public.get_public_shop_landing(p_shop_ref text default null,p_host text default null)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d jsonb:=site_aurset.get_public_shop_landing(p_shop_ref,p_host); loja uuid:=(d#>>'{shop,id}')::uuid;
begin
 if exists(select from site_aurset.lojas where barbershop_id=loja and (ativo or versao>0) and not equipe_agenda) then
   d:=jsonb_set(jsonb_set(d,'{staff}','[]'),'{landing,show_staff}','false');
 end if;
 return d;
end $$;
create function public.consultar_agenda_publica(p_host text,p_servico uuid default null,p_profissional text default null,p_dia date default null)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if exists(select from site_aurset.lojas where (ativo or versao>0) and not equipe_agenda and
    barbershop_id=(public.resolve_shop_by_host(p_host)->>'shop_id')::uuid) then return null; end if;
 return site_aurset.consultar_agenda_publica(p_host,p_servico,p_profissional,p_dia);
end $$;
create function public.perfil_publico_profissional(p_host text,p_slug text)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if exists(select from site_aurset.lojas where (ativo or versao>0) and not equipe_agenda and (not equipe_site or not ativo) and
    barbershop_id=(public.resolve_shop_by_host(p_host)->>'shop_id')::uuid) then return null; end if;
 return site_aurset.perfil_publico_profissional(p_host,p_slug);
end $$;
revoke all on function public.get_public_shop_landing(text,text),public.consultar_agenda_publica(text,uuid,text,date),
 public.perfil_publico_profissional(text,text) from public;
grant execute on function public.get_public_shop_landing(text,text),public.consultar_agenda_publica(text,uuid,text,date),
 public.perfil_publico_profissional(text,text) to anon,authenticated;

create function public.site_editor(p_loja uuid,p_pessoa uuid default null) returns jsonb
 language plpgsql stable security definer set search_path='' as $$
declare cfg site_aurset.lojas; s public.staff; p site_aurset.paginas; nivel text;
 gestao boolean:=site_aurset.gestor(p_loja,'manage_team'); retorno jsonb; base jsonb;
begin
 if not site_aurset.ligado(p_loja) or auth.uid() is null then return null; end if;
 select * into strict cfg from site_aurset.lojas where barbershop_id=p_loja;
 if p_pessoa is null and not (gestao or site_aurset.gestor(p_loja,'manage_operations')) then return null; end if;
 if p_pessoa is not null then
   select * into s from public.staff where id=p_pessoa and active and barbershop_id=p_loja;
   if not found or not gestao and (s.user_id is distinct from auth.uid() or
     public.current_staff_id(p_loja) is distinct from s.id) then return null; end if;
 end if;
 base:=site_aurset.get_public_shop_landing(p_loja::text,null);
 retorno:=jsonb_build_object('loja',p_loja,'padrao',cfg.formato,'modeloPadrao',cfg.modelo,'aberturaPadrao',cfg.abertura,'gestao',gestao,
   'configura',site_aurset.gestor(p_loja,'manage_operations'),
   'permissoes',site_aurset.gestor(p_loja,'manage_permissions'),
   'marca',base->'shop','cadastro',base->'landing','horas',base->'hours',
   'equipeSite',cfg.equipe_site,'equipeAgenda',cfg.equipe_agenda);
 if p_pessoa is null then
   return retorno||jsonb_build_object('versao',cfg.versao,'extras',cfg.extras,'formato',cfg.formato,'modelo',cfg.modelo,'abertura',cfg.abertura,
    'catalogo',case when coalesce((base#>>'{landing,show_services}')::boolean,true)
      then site_aurset.catalogo(p_loja) else '[]'::jsonb end,
    'opcoes',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'nome',f.display_name,
      'estado',a.estado,'servicos',jsonb_array_length(site_aurset.ofertas(p_loja,f.id))) order by f.display_name)
      from public.staff f left join site_aurset.paginas a on a.staff_id=f.id and a.barbershop_id=p_loja
      where f.barbershop_id=p_loja and f.active),'[]'),
    'equipe',coalesce((select jsonb_agg(site_aurset.apresentar(f,coalesce((base#>>'{landing,show_services}')::boolean,true)) order by f.display_name,f.id)
       from public.staff f where f.active and f.barbershop_id=p_loja and f.booking_slug is not null),'[]'));
 end if;
 select * into p from site_aurset.paginas where staff_id=s.id and barbershop_id=p_loja;
 nivel:=site_aurset.nivel(s,p.nivel);
 return retorno||jsonb_build_object('pessoa',s.id,'nivel',nivel,'excecao',p.nivel,
   'fixo',site_aurset.nivel(s,null)='gestao','proprio',s.user_id=auth.uid(),
   'versao',coalesce(p.versao,0),'atualizado',s.updated_at,'formato',p.formato,'modelo',p.modelo,'abertura',p.abertura,'extras',coalesce(p.extras,'{}'),
   'perfil',site_aurset.perfil(s),'slug',s.booking_slug,'servicos',site_aurset.ofertas(p_loja,s.id),
   'estado',p.estado,'rascunho',case when (gestao and p.estado='pendente') or p.autor=auth.uid() then p.rascunho end,
   'complementos',cfg.extras);
end $$;

create function public.site_salvar(p_loja uuid,p_pessoa uuid,p_acao text,p_versao int,p_dados jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg site_aurset.lojas; p site_aurset.paginas; s public.staff; dados jsonb:=p_dados;
 nivel text; solicitante uuid:=auth.uid(); gestao boolean; proprio boolean; proxima int; perfil jsonb; campo text;
begin
 if solicitante is null or not site_aurset.ligado(p_loja) then raise insufficient_privilege; end if;
 select * into strict cfg from site_aurset.lojas where barbershop_id=p_loja and ativo for update;
 if p_acao is null or p_versao is null or jsonb_typeof(dados) is distinct from 'object' or
    octet_length(dados::text)>2000000 then raise invalid_parameter_value; end if;
 if dados->>'modelo' not in ('continua','scrooll','editorial','galeria')
   or dados->>'abertura' not in ('agenda','link') then raise invalid_parameter_value; end if;
 proxima:=p_versao+1;
 if p_pessoa is null then
   if p_acao<>'publicar' or not site_aurset.gestor(p_loja,'manage_operations') then raise insufficient_privilege; end if;
   if cfg.versao<>p_versao then raise serialization_failure; end if;
   perform site_aurset.validar(dados->'extras',p_loja,null);
   update site_aurset.lojas set modelo=coalesce(dados->>'modelo',cfg.modelo),
     abertura=coalesce(dados->>'abertura',cfg.abertura),formato=dados->>'formato',extras=dados->'extras',
     equipe_site=(dados->>'equipeSite')::boolean,equipe_agenda=(dados->>'equipeAgenda')::boolean,
     versao=proxima where barbershop_id=p_loja;
 else
   select * into s from public.staff where barbershop_id=p_loja and id=p_pessoa and active for update;
   if not found then raise insufficient_privilege; end if;
   proprio:=coalesce(s.user_id=solicitante and public.current_staff_id(p_loja)=s.id,false);
   gestao:=site_aurset.gestor(p_loja,'manage_team') and not proprio;
   if not (gestao or proprio) then raise insufficient_privilege; end if;
   insert into site_aurset.paginas(staff_id,barbershop_id) values(s.id,p_loja) on conflict do nothing;
   select * into strict p from site_aurset.paginas where barbershop_id=p_loja and staff_id=p_pessoa for update;
   if p.versao<>p_versao then raise serialization_failure; end if;
   nivel:=site_aurset.nivel(s,p.nivel);
   if p_acao='nivel' then
     if not site_aurset.gestor(p_loja,'manage_permissions') or proprio or
         (site_aurset.nivel(s,null)='gestao' and dados->>'nivel' is not null) then raise insufficient_privilege; end if;
     update site_aurset.paginas set nivel=dados->>'nivel',versao=proxima,
       estado=null,rascunho=null,autor=null,base=null where staff_id=s.id;
   elsif p_acao='recusar' then
     if not gestao or p.estado is distinct from 'pendente' or p.autor=solicitante then raise insufficient_privilege; end if;
     update site_aurset.paginas set estado='recusado',versao=proxima where staff_id=s.id;
   else
     if p_acao='aprovar' then
       if not gestao or p.estado is distinct from 'pendente' or p.autor is null or p.autor=solicitante or
           p.autor is distinct from s.user_id or nivel<>'aprovacao' then raise insufficient_privilege; end if;
       if p.base is distinct from s.updated_at then raise serialization_failure; end if;
       dados:=p.rascunho;
     elsif p_acao in ('publicar','enviar','rascunho') then
       if (dados->>'atualizado')::timestamptz is distinct from s.updated_at then raise serialization_failure; end if;
       if (p_acao='publicar' and (p.estado is not distinct from 'pendente' or not (gestao or (proprio and nivel='autonomia')))) or
          (p_acao in ('rascunho','enviar') and (not proprio or nivel='gestao')) or
          (p_acao='enviar' and nivel<>'aprovacao') then raise insufficient_privilege; end if;
     else raise invalid_parameter_value;
     end if;
     dados:=jsonb_build_object('modelo',p.modelo,'abertura',p.abertura)||dados;
     if dados->>'formato' not in ('agenda','site','integrado') then raise invalid_parameter_value; end if;
     perform site_aurset.validar(dados->'extras',p_loja,s.id);
     perfil:=dados->'perfil';
     if jsonb_typeof(perfil) is distinct from 'object' or perfil-array['nome','bio','foto','capa','instagram','whatsapp']<>'{}'
      or coalesce(length(trim(perfil->>'nome')),0) not between 1 and 100 or length(perfil->>'bio')>600
      or length(perfil->>'instagram')>30 or length(perfil->>'whatsapp')>16 then raise invalid_parameter_value; end if;
     foreach campo in array array['nome','bio','foto','capa','instagram','whatsapp'] loop
       if jsonb_typeof(perfil->campo) not in ('string','null') or
        (campo in ('foto','capa') and perfil->>campo is not null
          and perfil->>campo is distinct from site_aurset.perfil(s)->>campo
          and not site_aurset.imagem(perfil->>campo)) then raise invalid_parameter_value; end if;
     end loop;
     if p_acao in ('rascunho','enviar') then
       -- Armazenar somente as chaves do perfil, sem sobrepor os controles da gestão na prévia.
       dados:=jsonb_build_object('perfil',perfil,'modelo',dados->>'modelo','abertura',dados->>'abertura','formato',dados->>'formato','extras',dados->'extras','atualizado',s.updated_at);
       update site_aurset.paginas set rascunho=dados,autor=auth.uid(),base=s.updated_at,versao=proxima,
         estado=case when p_acao='enviar' then 'pendente' else 'rascunho' end where staff_id=s.id;
     else
       if perfil is distinct from site_aurset.perfil(s) then
         update public.staff set display_name=trim(perfil->>'nome'),bio=nullif(trim(perfil->>'bio'),''),
          avatar_url=perfil->>'foto',cover_url=perfil->>'capa',public_instagram=nullif(perfil->>'instagram',''),
          public_whatsapp=nullif(perfil->>'whatsapp','') where id=s.id and barbershop_id=p_loja;
       end if;
       update site_aurset.paginas set modelo=dados->>'modelo',abertura=dados->>'abertura',extras=dados->'extras',formato=dados->>'formato',versao=proxima,
          estado=null,rascunho=null,autor=null,base=null where staff_id=s.id;
     end if;
   end if;
 end if;
 insert into site_aurset.historico(barbershop_id,staff_id,ator,acao,versao) values(p_loja,p_pessoa,auth.uid(),p_acao,proxima);
 if p_acao<>'rascunho' then
   insert into public.shop_admin_notices(barbershop_id,recipient_id,actor_id,area)
     select p_loja,m.id,auth.uid(),case when p_pessoa is null then 'brand' else 'team' end
     from public.shop_members m left join public.shop_member_access a on a.member_id=m.id
     where m.barbershop_id=p_loja and m.active and m.user_id is distinct from auth.uid() and
      (m.role in ('owner','partner') or m.staff_id=p_pessoa or coalesce((a.overrides->>'receive_admin_notices')::boolean,m.role='associate'))
     on conflict(recipient_id,change_tx,area) do nothing;
 end if;
 return public.site_editor(p_loja,p_pessoa);
end $$;
revoke all on all functions in schema site_aurset from public,anon,authenticated;
revoke all on function public.site_editor(uuid,uuid),public.site_salvar(uuid,uuid,text,int,jsonb) from public,anon;
grant execute on function public.site_editor(uuid,uuid),public.site_salvar(uuid,uuid,text,int,jsonb) to authenticated;
