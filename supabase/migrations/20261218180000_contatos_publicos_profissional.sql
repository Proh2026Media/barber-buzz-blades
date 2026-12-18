-- Dados opcionais da ficha nesta loja, preenchidos expressamente para divulgação.
-- Nenhum telefone, e-mail ou identificador da conta é copiado.
alter table public.staff
  add column public_whatsapp text
    constraint staff_whatsapp_publico_valido check (
      public_whatsapp ~ '^[+][1-9][0-9]{7,14}$'
      and (public_whatsapp not like '+55%' or public_whatsapp ~ '^[+]55[1-9][0-9]{9,10}$')
    ),
  add column public_instagram text
    constraint staff_instagram_publico_valido check (
      public_instagram ~ '^[a-z0-9_][a-z0-9_.]{0,29}$'
      and right(public_instagram,1) <> '.' and strpos(public_instagram,'..') = 0
    );

-- Preservar as demais operações, validações e permissões das funções instaladas.
-- Em pedidos antigos, a ausência da chave conserva o valor. Um nulo explícito o limpa.
do $migracao$
declare
  governanca text := pg_get_functiondef('public.apply_shop_change(uuid,text,jsonb)'::regprocedure);
  perfil text := pg_get_functiondef('public.perfil_publico_profissional(text,text)'::regprocedure);
  colunas constant text := 'avatar_url, cover_url, bio, booking_slug';
  valor constant text := $sql$nullif(p_payload->>'cover_url', ''),$sql$;
  edicao constant text := $sql$cover_url = case when p_payload ? 'cover_url' then nullif(p_payload->>'cover_url', '') else cover_url end,$sql$;
  titular constant text := $sql$'capa',p.cover_url,'bio',p.bio$sql$;
begin
  if cardinality(string_to_array(governanca,colunas)) <> 2
    or cardinality(string_to_array(governanca,valor)) <> 2
    or cardinality(string_to_array(governanca,edicao)) <> 2
    or cardinality(string_to_array(perfil,titular)) <> 2 then
    raise exception 'Confira as funções de governança e de perfil antes de incluir os contatos.';
  end if;
  governanca := replace(governanca,colunas,
    'avatar_url, cover_url, public_whatsapp, public_instagram, bio, booking_slug');
  governanca := replace(governanca,valor,valor || $sql$
        nullif(p_payload->>'public_whatsapp', ''),
        nullif(p_payload->>'public_instagram', ''),$sql$);
  governanca := replace(governanca,edicao,edicao || $sql$
        public_whatsapp = case when p_payload ? 'public_whatsapp' then nullif(p_payload->>'public_whatsapp', '') else public_whatsapp end,
        public_instagram = case when p_payload ? 'public_instagram' then nullif(p_payload->>'public_instagram', '') else public_instagram end,$sql$);
  execute governanca;
  -- O perfil já verifica o domínio canônico, a loja, a equipe pública e o titular ativo.
  execute replace(perfil,titular,titular || $sql$,'whatsapp',p.public_whatsapp,'instagram',p.public_instagram$sql$);
end $migracao$;

notify pgrst, 'reload schema';
