-- Disponibiliza a escolha sem mudar a página inicial das lojas ou reativar uma pausa.
create function site_aurset.iniciar_loja() returns trigger language plpgsql
security definer set search_path='' as $$
begin
 insert into site_aurset.lojas(barbershop_id,ativo) values(new.id,true)
 on conflict (barbershop_id) do nothing;
 return new;
end $$;
revoke all on function site_aurset.iniciar_loja() from public,anon,authenticated;
create trigger site_iniciar_loja after insert on public.barbershops
for each row execute function site_aurset.iniciar_loja();
insert into site_aurset.lojas(barbershop_id,ativo)
select id,true from public.barbershops on conflict (barbershop_id) do nothing;
