-- A primeira abertura da loja, o ícone de instalação e o título obtêm a marca pelo domínio.
do $$
declare
  definicao text := pg_get_functiondef('public.get_public_shop_branding_by_host(text)'::regprocedure);
  antes constant text := 's.display_name,';
  depois constant text := 'public.nome_visual_da_loja(s.display_name, b.name, s.brand_name_case) as display_name,';
begin
  if length(definicao) - length(replace(definicao, antes, '')) <> length(antes) then
    raise exception 'Definição inesperada na identificação pública da loja pelo domínio';
  end if;
  execute replace(definicao, antes, depois);
end $$;
