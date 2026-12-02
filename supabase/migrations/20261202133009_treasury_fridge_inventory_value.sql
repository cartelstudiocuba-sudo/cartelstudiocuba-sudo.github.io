create or replace function studio_access_private.treasury_fridge_inventory_value()
returns numeric language plpgsql stable security definer set search_path='' as $$
begin
  if not studio_access_private.fridge_manager() then
    raise exception 'Acceso no autorizado' using errcode='42501';
  end if;
  return (select coalesce(sum(stock*cost),0) from studio_access_private.fridge_products where stock>0);
end;
$$;
revoke all on function studio_access_private.treasury_fridge_inventory_value() from public,anon,authenticated;
grant execute on function studio_access_private.treasury_fridge_inventory_value() to authenticated;
create or replace function public.treasury_fridge_inventory_value()
returns numeric language sql stable security invoker set search_path='' as $$
  select studio_access_private.treasury_fridge_inventory_value();
$$;
revoke all on function public.treasury_fridge_inventory_value() from public,anon,authenticated;
grant execute on function public.treasury_fridge_inventory_value() to authenticated;
