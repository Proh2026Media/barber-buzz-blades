-- Não muda o papel de ninguém. A autorização é conferida no banco, inclusive no COMMIT.
create or replace function public.validate_shop_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare target uuid; total numeric; leaders int;
begin
  target := coalesce(new.barbershop_id, old.barbershop_id);

  -- Barbearia apagada (sócios removidos em cascata): nada a conferir.
  if not exists (select 1 from public.barbershops b where b.id = target) then
    return null;
  end if;

  select coalesce(sum(ownership_percent), 0),
         count(*) filter (where role in ('owner', 'partner'))
    into total, leaders
  from public.shop_members
  where barbershop_id = target and active and role in ('owner', 'partner');
  if leaders = 0 then
    -- Uma loja pode nascer sem dono cadastrado. Somente o admin da plataforma
    -- pode iniciar ou reativar um vínculo operacional nesse intervalo.
    -- Nunca dispensar a validação de uma saída, transferência ou troca de dono.
    if tg_op in ('INSERT','UPDATE') and new.active and new.role in ('associate','employee')
       and new.ownership_percent is null and public.is_platform_admin()
       and (tg_op='INSERT' or (not old.active and old.role in ('associate','employee')
          and old.barbershop_id=new.barbershop_id and old.user_id=new.user_id)) then
      return null;
    end if;
    raise exception 'A loja precisa de ao menos um dono ativo' using errcode = '23514';
  end if;
  if total <> 100 then
    raise exception 'Active ownership must total 100%% (current: %)', total using errcode = '23514';
  end if;
  return null;
end $$;
