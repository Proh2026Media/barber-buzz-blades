create schema if not exists aurset_marca;
revoke all on schema aurset_marca from public, anon, authenticated;
create table aurset_marca.manual (
  capitulo text primary key check (capitulo in ('identidade', 'cantos')),
  html text not null
);
revoke all on aurset_marca.manual from public, anon, authenticated;

create function public.ler_manual_da_marca(p_capitulo text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.is_platform_admin(), false) then
    raise insufficient_privilege;
  end if;
  return (select html from aurset_marca.manual where capitulo = p_capitulo);
end;
$$;
revoke all on function public.ler_manual_da_marca(text) from public, anon;
grant execute on function public.ler_manual_da_marca(text) to authenticated;
notify pgrst, 'reload schema';
