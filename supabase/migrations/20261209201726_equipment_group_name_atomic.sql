-- Extend only the existing authorized, idempotent group_members operation.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('studio_access_private.equipment_action(text,uuid,jsonb)'::regprocedure);
  start_at integer := strpos(definition, 'elsif p_action=''group_members'' then');
  stop_at integer;
  branch text;
  original_branch text;
  old_validation text := '  if jsonb_typeof(p_data->''changes'') is distinct from ''array'' or jsonb_array_length(p_data->''changes'') not between 1 and 250 then raise exception ''Cambios de agrupación inválidos'';end if;';
  new_validation text := $validation$
  if jsonb_typeof(p_data->'changes') is distinct from 'array' or jsonb_array_length(p_data->'changes') > 250 or (jsonb_array_length(p_data->'changes')=0 and not (p_data ? 'name')) then raise exception 'Cambios de agrupación inválidos';end if;
  if p_data ? 'name' then
   if jsonb_typeof(p_data->'name') is distinct from 'string' or length(btrim(p_data->>'name')) not between 1 and 160 or jsonb_typeof(p_data->'expected_name') is distinct from 'string' then raise exception 'Introduce un nombre de agrupación válido';end if;
   if not exists(select 1 from studio_access_private.equipment_containers c where c.id=p_id and c.name=p_data->>'expected_name') then raise exception 'El nombre de la agrupación cambió. Actualiza y vuelve a revisar';end if;
  end if;
$validation$;
  old_end text := '  v_id:=p_id;';
  new_end text := $rename$
  if p_data ? 'name' then
   update studio_access_private.equipment_items i set name=btrim(p_data->>'name'),updated_at=now()
    from studio_access_private.equipment_containers c where c.id=p_id and c.equipment_item_id=i.id;
   update studio_access_private.equipment_containers set name=btrim(p_data->>'name') where id=p_id;
  end if;
  v_id:=p_id;
$rename$;
BEGIN
  IF start_at=0 THEN RAISE EXCEPTION 'group_members branch missing'; END IF;
  stop_at:=start_at+strpos(substr(definition,start_at),'elsif p_action=''container'' then')-1;
  IF stop_at<=start_at THEN RAISE EXCEPTION 'group_members branch boundary missing'; END IF;
  original_branch:=substr(definition,start_at,stop_at-start_at);
  IF strpos(original_branch,old_validation)=0 OR strpos(original_branch,old_end)=0 OR
     strpos(left(definition,start_at), 'if not (caps->>''manage'')::boolean')=0 THEN
    RAISE EXCEPTION 'Unexpected equipment action definition; no changes applied';
  END IF;
  branch:=replace(replace(original_branch,old_validation,new_validation),old_end,new_end);
  EXECUTE left(definition,start_at-1)||branch||substr(definition,stop_at);
END
$migration$;
