-- Lightweight inventory snapshot, with photos fetched only for requested items.
create function studio_access_private.equipment_list_light() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caps jsonb:=studio_access_private.equipment_caps();
begin
 if auth.uid() is null or not coalesce((caps->>'access')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 return jsonb_build_object('caps',caps,
 'kits',(select coalesce(jsonb_agg(to_jsonb(k) order by name),'[]') from studio_access_private.equipment_kits k),
 'items',(select coalesce(jsonb_agg((to_jsonb(t)-'photo')||jsonb_build_object('has_photo',nullif(t.photo,'') is not null) order by name),'[]') from studio_access_private.equipment_items t),
 'containers',(select coalesce(jsonb_agg(to_jsonb(t) order by code),'[]') from studio_access_private.equipment_containers t),
 'orders',(select coalesce(jsonb_agg(to_jsonb(t)||jsonb_build_object('lines',(select coalesce(jsonb_agg(to_jsonb(l) order by l.item_id),'[]') from studio_access_private.equipment_order_lines l where l.order_id=t.id)) order by created_at desc),'[]') from studio_access_private.equipment_orders t),
 'movements',(select coalesce(jsonb_agg(to_jsonb(t) order by occurred_at desc),'[]') from (select * from studio_access_private.equipment_movements order by occurred_at desc limit 500)t),
 'verifications',(select coalesce(jsonb_agg(to_jsonb(t) order by checked_at desc),'[]') from (select * from studio_access_private.equipment_verifications order by checked_at desc limit 200)t),
 'incidents',(select coalesce(jsonb_agg(to_jsonb(t) order by created_at desc),'[]') from studio_access_private.equipment_incidents t));
end $$;
create function studio_access_private.equipment_photos(p_ids uuid[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce((studio_access_private.equipment_caps()->>'access')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if p_ids is null or cardinality(p_ids)>16 then raise exception 'Selección de fotografías inválida';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'updated_at',i.updated_at,'photo',i.photo)),'[]') from studio_access_private.equipment_items i where i.id=any(p_ids));
end $$;
revoke all on function studio_access_private.equipment_list_light(),studio_access_private.equipment_photos(uuid[]) from public,anon;
grant execute on function studio_access_private.equipment_list_light(),studio_access_private.equipment_photos(uuid[]) to authenticated;
create function public.equipment_list_light() returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.equipment_list_light()$$;
create function public.equipment_photos(p_ids uuid[]) returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.equipment_photos(p_ids)$$;
revoke all on function public.equipment_list_light(),public.equipment_photos(uuid[]) from public,anon;
grant execute on function public.equipment_list_light(),public.equipment_photos(uuid[]) to authenticated;

