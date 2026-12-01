create table public.audiovisual_suppliers (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(btrim(name)) between 1 and 160),
 service text not null check (length(btrim(service)) between 1 and 200),
 mobile text not null default '',
 landline text not null default '',
 address text not null default '',
 notes text not null default '',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create function studio_access_private.audiovisual_suppliers_allowed() returns boolean language sql stable security definer set search_path='' as $$ select auth.uid() is not null and (studio_access_private.is_owner() or studio_access_private.inventory_order_role('jefe_audiovisuales') or studio_access_private.inventory_order_role('gestor_tecnico') or studio_access_private.inventory_order_role('gestor_operativo_audiovisual')) $$;
revoke all on function studio_access_private.audiovisual_suppliers_allowed() from public,anon;
grant execute on function studio_access_private.audiovisual_suppliers_allowed() to authenticated;
create function public.audiovisual_suppliers_access() returns boolean language sql stable security invoker set search_path='' as $$ select studio_access_private.audiovisual_suppliers_allowed() $$;
revoke all on function public.audiovisual_suppliers_access() from public,anon;
grant execute on function public.audiovisual_suppliers_access() to authenticated;
alter table public.audiovisual_suppliers enable row level security;
revoke all on public.audiovisual_suppliers from anon,authenticated;
grant select,insert,update on public.audiovisual_suppliers to authenticated;
create policy suppliers_read on public.audiovisual_suppliers for select to authenticated using ((select studio_access_private.audiovisual_suppliers_allowed()));
create policy suppliers_add on public.audiovisual_suppliers for insert to authenticated with check ((select studio_access_private.audiovisual_suppliers_allowed()));
create policy suppliers_edit on public.audiovisual_suppliers for update to authenticated using ((select studio_access_private.audiovisual_suppliers_allowed())) with check ((select studio_access_private.audiovisual_suppliers_allowed()));
create function studio_access_private.touch_audiovisual_supplier() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now(); return new; end; $$;
create trigger audiovisual_supplier_updated before update on public.audiovisual_suppliers for each row execute function studio_access_private.touch_audiovisual_supplier();