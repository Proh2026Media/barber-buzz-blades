-- Usa a leitura da identidade já autorizada para este domínio. O editor emprega o
-- mesmo escopo da área da loja. Não há nova busca nem acesso direto às configurações.
do $$
declare
  alvo regprocedure := 'public.site_publico(text,text,boolean)'::regprocedure;
  original text := pg_get_functiondef(alvo);
  trecho text;
  leitura constant text := $a$select coalesce(landing,'{}') into l from public.barbershop_settings where barbershop_id=loja;$a$;
  retorno constant text := $a$return jsonb_build_object('loja',loja,'formato',modo,$a$;
begin
  foreach trecho in array array['liberada boolean; pode_agendar boolean;', leitura, retorno] loop
    if length(original) - length(replace(original,trecho,'')) <> length(trecho) then
      raise exception 'Versão inesperada da consulta da página pública';
    end if;
  end loop;
  original := replace(original,'liberada boolean; pode_agendar boolean;',
    'liberada boolean; pode_agendar boolean; escopo_fonte text;');
  original := replace(original, leitura,
    $a$select coalesce(landing,'{}'),font_scope into l,escopo_fonte from public.barbershop_settings where barbershop_id=loja;$a$);
  execute replace(original, retorno,
    $a$return jsonb_build_object('loja',loja,'formato',modo,'font_scope',escopo_fonte,$a$);
end $$;
