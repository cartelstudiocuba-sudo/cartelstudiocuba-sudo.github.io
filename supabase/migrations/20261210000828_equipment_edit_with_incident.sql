-- Atomic edit + incident declaration for previously registered equipment.
create function studio_access_private.equipment_edit_with_incident(p_id uuid,p_item jsonb,p_incident jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare saved_item uuid; incident_id uuid; item_req uuid; incident_req uuid; existing_notes text;
begin
 if auth.uid() is null or not coalesce((studio_access_private.equipment_caps()->>'manage')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if p_id is null or jsonb_typeof(p_item) is distinct from 'object' or jsonb_typeof(p_incident) is distinct from 'object' then raise exception 'Datos inválidos';end if;
 item_req:=(p_item->>'operation_id')::uuid; incident_req:=(p_incident->>'operation_id')::uuid;
 if item_req is null or incident_req is null then raise exception 'Identificadores de operación obligatorios';end if;
 select notes into existing_notes from studio_access_private.equipment_items where id=p_id for update;
 if not found then raise exception 'Equipo no disponible';end if;
 if nullif(btrim(existing_notes),'') is not null then raise exception 'El equipo tiene observaciones. Actualiza antes de continuar.';end if;
 saved_item:=studio_access_private.equipment_action_once('item',p_id,(p_item-'initial_problem'-'initial_condition')||jsonb_build_object('notes',coalesce(existing_notes,''),'initial_incident_draft',p_incident));
 incident_id:=studio_access_private.incident_v2_register(p_id,p_incident-'existing_incident');
 if saved_item is distinct from p_id or incident_id is null then raise exception 'No se pudo registrar la edición y la incidencia';end if;
 return saved_item;
end $$;
revoke all on function studio_access_private.equipment_edit_with_incident(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function studio_access_private.equipment_edit_with_incident(uuid,jsonb,jsonb) to authenticated;
create function public.equipment_edit_with_incident(p_id uuid,p_item jsonb,p_incident jsonb) returns uuid
language sql security invoker set search_path='' as $$select studio_access_private.equipment_edit_with_incident(p_id,p_item,p_incident)$$;
revoke all on function public.equipment_edit_with_incident(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.equipment_edit_with_incident(uuid,jsonb,jsonb) to authenticated;
