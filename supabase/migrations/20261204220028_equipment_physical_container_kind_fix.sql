do $migration$
declare
  definition text;
  revised text;
begin
  select pg_get_functiondef('studio_access_private.equipment_action(text,uuid,jsonb)'::regprocedure) into definition;
  revised := replace(definition,
    'set name=item.name,kind=kind,parent_id=item.container_id',
    'set name=item.name,kind=equipment_action.kind,parent_id=item.container_id');
  if revised = definition then
    raise exception 'Expected physical container update not found';
  end if;
  execute revised;
end
$migration$;
