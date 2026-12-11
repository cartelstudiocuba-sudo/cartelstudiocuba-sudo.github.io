-- Project only inventory metadata before aggregating; never detoast/serialize the photographs here.
CREATE OR REPLACE FUNCTION studio_access_private.equipment_list_light()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare caps jsonb:=studio_access_private.equipment_caps();
begin
 if auth.uid() is null or not coalesce((caps->>'access')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 return jsonb_build_object('caps',caps,
 'kits',(select coalesce(jsonb_agg(to_jsonb(k) order by name),'[]') from studio_access_private.equipment_kits k),
 'items',(select coalesce(jsonb_agg(to_jsonb(t) order by name),'[]') from (select id,code,name,category,serial,brand_model,quantity,on_hand,retired,unit_value,container_id,shelf,location,condition,notes,created_at,updated_at,equipment_letter,accessory_parent_id,coalesce(octet_length(photo)>0,false) as has_photo from studio_access_private.equipment_items)t),
 'containers',(select coalesce(jsonb_agg(to_jsonb(t) order by code),'[]') from studio_access_private.equipment_containers t),
 'orders',(select coalesce(jsonb_agg(to_jsonb(t)||jsonb_build_object('lines',(select coalesce(jsonb_agg(to_jsonb(l) order by l.item_id),'[]') from studio_access_private.equipment_order_lines l where l.order_id=t.id)) order by created_at desc),'[]') from studio_access_private.equipment_orders t),
 'movements',(select coalesce(jsonb_agg(to_jsonb(t) order by occurred_at desc),'[]') from (select * from studio_access_private.equipment_movements order by occurred_at desc limit 500)t),
 'verifications',(select coalesce(jsonb_agg(to_jsonb(t) order by checked_at desc),'[]') from (select * from studio_access_private.equipment_verifications order by checked_at desc limit 200)t),
 'incidents',(select coalesce(jsonb_agg(to_jsonb(t) order by created_at desc),'[]') from studio_access_private.equipment_incidents t));
end $function$
;

