-- Save the new equipment and its initial incident in the same transaction.
create function studio_access_private.equipment_item_with_incident(p_item jsonb,p_incident jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare new_item uuid; incident_id uuid; item_req uuid; incident_req uuid;
begin
 if auth.uid() is null or not coalesce((studio_access_private.equipment_caps()->>'manage')::boolean,false) then
  raise exception 'Acceso no autorizado' using errcode='42501';
 end if;
 if jsonb_typeof(p_item) is distinct from 'object' or jsonb_typeof(p_incident) is distinct from 'object' then raise exception 'Datos inválidos';end if;
 item_req:=(p_item->>'operation_id')::uuid; incident_req:=(p_incident->>'operation_id')::uuid;
 if item_req is null or incident_req is null then raise exception 'Identificadores de operación obligatorios';end if;
 -- The complete incident draft is part of the item operation identity. A retry
 -- cannot change it after an ambiguous response, nor generate multiple incidents.
 new_item:=studio_access_private.equipment_action_once('item',null,(p_item-'initial_problem')||jsonb_build_object('initial_condition','good','initial_incident_draft',p_incident));
 incident_id:=studio_access_private.incident_v2_register(new_item,p_incident-'existing_incident');
 if new_item is null or incident_id is null then raise exception 'No se pudo registrar el equipo y la incidencia';end if;
 return new_item;
end $$;
revoke all on function studio_access_private.equipment_item_with_incident(jsonb,jsonb) from public,anon,authenticated;
grant execute on function studio_access_private.equipment_item_with_incident(jsonb,jsonb) to authenticated;
create function public.equipment_item_with_incident(p_item jsonb,p_incident jsonb) returns uuid
language sql security invoker set search_path='' as $$select studio_access_private.equipment_item_with_incident(p_item,p_incident)$$;
revoke all on function public.equipment_item_with_incident(jsonb,jsonb) from public,anon;
grant execute on function public.equipment_item_with_incident(jsonb,jsonb) to authenticated;
