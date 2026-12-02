create table studio_access_private.equipment_verifications (
 id uuid primary key default gen_random_uuid(), container_id uuid not null references studio_access_private.equipment_containers(id), actor uuid not null default auth.uid(), checked_at timestamptz not null default now(), items jsonb not null
);
alter table studio_access_private.equipment_verifications enable row level security;
revoke all on studio_access_private.equipment_verifications from public,anon,authenticated;
create function studio_access_private.equipment_verify(p_container uuid,p_counts jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare cid uuid; result uuid; expected jsonb; total_count integer;
begin
 if not (studio_access_private.equipment_caps()->>'manage')::boolean then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if jsonb_typeof(p_counts) is distinct from 'array' then raise exception 'Verificación inválida';end if;
 perform 1 from studio_access_private.equipment_containers where id=p_container for update;if not found then raise exception 'Agrupación no encontrada';end if;
 with recursive descendants(id) as (select p_container union select c.id from studio_access_private.equipment_containers c join descendants d on c.parent_id=d.id), entries as (select p.id,p.name,p.quantity-p.retired qty from studio_access_private.equipment_items p where p.container_id in(select id from descendants) and p.retired<p.quantity), counts as (select (x->>'item_id')::uuid id,(x->>'count')::integer qty from jsonb_array_elements(p_counts)x)
 select coalesce(jsonb_agg(jsonb_build_object('item_id',e.id,'name',e.name,'expected',e.qty,'checked',c.qty) order by e.name),'[]'),count(*) into expected,total_count from entries e join counts c on c.id=e.id where c.qty between 0 and 99999;
 if total_count<>jsonb_array_length(p_counts) or total_count<> (select count(distinct x->>'item_id') from jsonb_array_elements(p_counts)x) or total_count<>(with recursive descendants(id) as (select p_container union select c.id from studio_access_private.equipment_containers c join descendants d on c.parent_id=d.id) select count(*) from studio_access_private.equipment_items p where p.container_id in(select id from descendants) and p.retired<p.quantity) then raise exception 'La composición cambió. Actualiza e intenta de nuevo';end if;
 if total_count=0 then raise exception 'No hay equipos para verificar';end if;
 insert into studio_access_private.equipment_verifications(container_id,items) values(p_container,expected) returning id into result;return result;
end $$;
create function studio_access_private.equipment_code_unique() returns trigger language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(lower(btrim(new.code)),0));
 if tg_table_name='equipment_items' then
 if exists(select 1 from studio_access_private.equipment_containers where lower(code)=lower(new.code)) or exists(select 1 from studio_access_private.equipment_items where lower(code)=lower(new.code) and id<>new.id) then raise exception 'El código ya existe';end if;
 else
 if exists(select 1 from studio_access_private.equipment_items where lower(code)=lower(new.code)) or exists(select 1 from studio_access_private.equipment_containers where lower(code)=lower(new.code) and id<>new.id) then raise exception 'El código ya existe';end if;
 end if;
 return new;
end $$;
create trigger equipment_item_unique_code before insert or update of code on studio_access_private.equipment_items for each row execute function studio_access_private.equipment_code_unique();
create trigger equipment_container_unique_code before insert or update of code on studio_access_private.equipment_containers for each row execute function studio_access_private.equipment_code_unique();
revoke all on function studio_access_private.equipment_verify(uuid,jsonb) from public,anon;grant execute on function studio_access_private.equipment_verify(uuid,jsonb) to authenticated;
create function public.equipment_verify(p_container uuid,p_counts jsonb) returns uuid language sql security invoker set search_path='' as $$select studio_access_private.equipment_verify(p_container,p_counts)$$;
revoke all on function public.equipment_verify(uuid,jsonb) from public,anon;grant execute on function public.equipment_verify(uuid,jsonb) to authenticated;