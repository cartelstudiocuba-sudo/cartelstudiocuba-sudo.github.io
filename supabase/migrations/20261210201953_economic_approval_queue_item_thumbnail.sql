create or replace function studio_access_private.incident_economic_approval_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce((studio_access_private.incident_v2_caps()->>'economic_approve')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('incident_id',i.id,'item_id',p.id,'obligation_id',o->>'id','name',p.name,'code',p.code,'payer',o->>'payer','amount',o->>'amount','currency',o->>'currency','detected_on',i.detected_on) order by i.detected_on desc) from studio_access_private.equipment_incidents i join studio_access_private.equipment_items p on p.id=i.item_id cross join lateral jsonb_array_elements(i.obligations) o where i.archived_at is null and o->>'kind'='economic' and o->>'status'='approval'),'[]'::jsonb);
end $$;
