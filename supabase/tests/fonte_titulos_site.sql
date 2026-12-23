-- Usar somente no ensaio transacional com rollback. Não chama serviços externos.
do $teste$
declare
 a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
 slug text := 'fonte-'||left(a::text,8);
 host text := slug||'.'||public.app_platform_base_host();
 outro text := 'b-'||host;
begin
 insert into public.barbershops(id,name,slug) values(a,'Estúdio A',slug),(b,'Estúdio B','b-'||slug);
 insert into public.barbershop_settings(barbershop_id) values(a),(b) on conflict do nothing;
 insert into public.staff(barbershop_id,display_name,booking_slug) values(a,'Profissional','teste');
 update public.barbershop_settings set font_scope='titles' where barbershop_id=a;
 set local role anon;
 if public.site_publico(host)->>'font_scope' is distinct from 'titles'
    or public.site_publico(host,'teste',true)->>'font_scope' is distinct from 'titles'
    or public.site_publico(outro)->>'font_scope' is distinct from 'header'
    or public.site_publico(outro,'teste') is not null then
    raise exception 'A preferência não está isolada por estabelecimento';
 end if;
 reset role;
 update site_aurset.lojas set equipe_agenda=false, formato='site',modelo='scrooll' where barbershop_id=a;
 if public.site_publico(host)->>'font_scope' is distinct from 'titles'
    or public.site_publico(host)->>'agenda' is distinct from 'false' then
    raise exception 'A fonte deve funcionar com a agenda oculta';
 end if;
 update public.barbershop_settings set font_scope='header' where barbershop_id=a;
 if public.site_publico(host)->>'font_scope' is distinct from 'header' then
    raise exception 'A página não acompanhou a escolha de somente cabeçalho';
 end if;
 update site_aurset.lojas set ativo=false where barbershop_id=a;
 if public.site_publico(host) is not null then raise exception 'A página pausada deve continuar oculta'; end if;
 raise notice 'PASS fonte do site, perfil, PWA, isolamento e página sem agenda';
end $teste$;
