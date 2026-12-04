do $migration$
declare
  definition text;
  revised text;
  original text := 'm->>''kind''=''item'' and m->>''id''=v_id::text';
  replacement text := '((m->>''kind''=''item'' and m->>''id''=v_id::text) or (m->>''kind''=''container'' and exists(select 1 from studio_access_private.equipment_containers ec where ec.equipment_item_id=v_id and ec.id::text=m->>''id'')))';
  original_check text;
  original_remove text;
begin
  select pg_get_functiondef('studio_access_private.equipment_action(text,uuid,jsonb)'::regprocedure) into definition;
  original_check := 'where k.id=kit_id and ' || original || ') then';
  original_remove := 'where not(' || original || ')),';
  if position(original_check in definition)=0 or position(original_remove in definition)=0 then
    raise exception 'Could not locate direct kit member predicates';
  end if;
  revised := replace(definition,original_check,'where k.id=kit_id and ' || replacement || ') then');
  revised := replace(revised,original_remove,'where not(' || replacement || ')),');
  execute revised;
end
$migration$;
