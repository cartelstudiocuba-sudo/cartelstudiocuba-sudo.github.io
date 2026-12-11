-- Fetch just the linked incident and equipment, using the same access policy as the inventory.
create function studio_access_private.incident_task_followup(p_incident uuid,p_task uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not coalesce((studio_access_private.equipment_caps()->>'access')::boolean,false) then
  raise exception 'Acceso no autorizado' using errcode='42501';
 end if;
 select jsonb_build_object('incident',to_jsonb(i),'equipment',jsonb_build_object(
  'id',p.id,'code',p.code,'name',p.name,'category',p.category,'unit_value',p.unit_value,
  'has_photo',nullif(p.photo,'') is not null))
 into result from studio_access_private.equipment_incidents i
 join studio_access_private.equipment_items p on p.id=i.item_id
 where i.id=p_incident and i.workflow_version=2 and exists(
  select 1 from jsonb_array_elements(i.obligations) o where o->>'task_id'=p_task::text);
 if result is null then raise exception 'La incidencia vinculada a esta tarea ya no está disponible'; end if;
 return result;
end $$;
revoke all on function studio_access_private.incident_task_followup(uuid,uuid) from public,anon,authenticated;
grant execute on function studio_access_private.incident_task_followup(uuid,uuid) to authenticated;
create function public.incident_task_followup(p_incident uuid,p_task uuid) returns jsonb
language sql stable security invoker set search_path='' as $$select studio_access_private.incident_task_followup(p_incident,p_task)$$;
revoke all on function public.incident_task_followup(uuid,uuid) from public,anon;
grant execute on function public.incident_task_followup(uuid,uuid) to authenticated;
