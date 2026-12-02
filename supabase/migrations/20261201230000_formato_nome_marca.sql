-- A grafia do cadastro fica disponível para edição. O formato só afeta a apresentação.
alter table public.barbershop_settings add column brand_name_case text not null default 'original'
  check (brand_name_case in ('original', 'upper', 'initial', 'lower'));

-- Nas consultas que devolviam display_name nulo, o modo original preserva esse contrato.
create function public.nome_visual_da_loja(exibicao text, cadastro text, formato text)
returns text language sql immutable parallel safe set search_path = '' as $$
  select case formato
    when 'upper' then upper(nome)
    when 'lower' then minusculas
    when 'initial' then case when inicial > 0
      then overlay(minusculas placing upper(substr(minusculas, inicial, 1)) from inicial for 1)
      else minusculas end
    else exibicao end
  from (select coalesce(nullif(btrim(exibicao), ''), cadastro) as nome) base
  cross join lateral (select lower(nome) as minusculas) caixa
  cross join lateral (select regexp_instr(minusculas, '[[:alpha:]]') as inicial) letra
$$;
revoke all on function public.nome_visual_da_loja(text,text,text) from public;
-- As consultas públicas são SECURITY DEFINER e continuam a devolver só a loja solicitada.

-- Preserva assinaturas, permissões e regras instaladas. A atualização aborta por inteiro se
-- qualquer trecho esperado tiver mudado ou tiver outra quantidade de ocorrências.
create function pg_temp.ajustar_formato_nome(alvo regprocedure, antes text, depois text, ocorrencias integer default 1)
returns void language plpgsql as $$
declare definicao text := pg_get_functiondef(alvo);
begin
  if length(definicao) - length(replace(definicao, antes, '')) <> length(antes) * ocorrencias then
    raise exception 'Definição inesperada em %', alvo;
  end if;
  execute replace(definicao, antes, depois);
end $$;

select pg_temp.ajustar_formato_nome('public.shop_identity_fields()',
  $a$'header_font_style','corner_style'$a$, $a$'header_font_style','brand_name_case','corner_style'$a$);
select pg_temp.ajustar_formato_nome('public.settings_change_is_visual(public.barbershop_settings,public.barbershop_settings)',
  $a$'header_font_style','corner_style'$a$, $a$'header_font_style','brand_name_case','corner_style'$a$, 2);

select pg_temp.ajustar_formato_nome('public.get_public_shop_branding(text)',
  'b.id, b.name, s.display_name,', 'b.id, b.name, public.nome_visual_da_loja(s.display_name, b.name, s.brand_name_case),');
select pg_temp.ajustar_formato_nome('public.get_public_shop_branding_v2(text)',
  'b.id, b.name, s.display_name,', 'b.id, b.name, public.nome_visual_da_loja(s.display_name, b.name, s.brand_name_case),');
select pg_temp.ajustar_formato_nome('public.get_public_shop_landing(text,text)',
  's.display_name, s.tagline,', 'public.nome_visual_da_loja(s.display_name, b.name, s.brand_name_case) as display_name, s.tagline,');
select pg_temp.ajustar_formato_nome('public.consultar_agenda_publica(text,uuid,text,date)',
  $a$coalesce(nullif(trim(s.display_name), ''), b.name)$a$,
  $a$coalesce(public.nome_visual_da_loja(nullif(trim(s.display_name), ''), b.name, s.brand_name_case), b.name)$a$);
select pg_temp.ajustar_formato_nome('public.perfil_publico_profissional(text,text)',
  $a$coalesce(nullif(trim(cfg.display_name),''),b.name)$a$,
  $a$coalesce(public.nome_visual_da_loja(nullif(trim(cfg.display_name), ''), b.name, cfg.brand_name_case), b.name)$a$);
notify pgrst, 'reload schema';
