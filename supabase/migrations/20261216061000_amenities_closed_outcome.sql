-- Classify a legacy closure without changing the date or recording a new repair.
do $correction$
declare
 previous studio_access_private.equipment_incidents%rowtype;
begin
 select i.* into previous from studio_access_private.equipment_incidents i
 join studio_access_private.equipment_items p on p.id=i.item_id
 where i.id='c01bd212-89dd-496b-a8f7-76f0e0bc8587' and p.code='EQ-0050'
 for update of i;
 if not found then return; end if;
 if previous.history @> '[{"action":"legacy_outcome_corrected","result":"repaired"}]'::jsonb then return; end if;
 if previous.workflow_version is distinct from 1 or previous.status is distinct from 'resolved'
    or previous.archived_at is not null or previous.operational_state is not null
    or previous.resulting_state is not null or md5(to_jsonb(previous)::text)<>'922469cfe74137b4a2690653aad03bc9'
 then raise exception 'Revisar el cierre de EQ-0050 antes de reclasificarlo'; end if;
 update studio_access_private.equipment_incidents
 set operational_state='active', resulting_state='repaired',
 history=previous.history||jsonb_build_array(jsonb_build_object(
  'at',now(),'action','legacy_outcome_corrected','actor_name','Administración',
  'note','Corrección del cierre anterior según la reparación de la tapa documentada el 05/12/2026.',
  'previous_state',previous.operational_state,'previous_result',previous.resulting_state,
  'state','active','result','repaired'))
 where id=previous.id;
end
$correction$;
