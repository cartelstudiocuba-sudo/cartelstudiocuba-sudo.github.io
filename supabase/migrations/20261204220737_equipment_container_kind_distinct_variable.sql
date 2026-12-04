do $migration$
declare
  definition text;
  revised text;
  old_branch text := $old$select c.id,c.kind into container,kind from studio_access_private.equipment_containers c where c.equipment_item_id=v_id;
  if container is not null or p_data ? 'physical_container_kind' then
   kind:=coalesce(p_data->>'physical_container_kind',kind);
   if kind not in ('maleta','guacal','submaleta','pack') then raise exception 'Tipo de agrupación física inválido';end if;
   select * into item from studio_access_private.equipment_items where id=v_id;
   if container is null and item.quantity-item.retired<>1 then raise exception 'Registra una única unidad para cada contenedor físico';end if;
   if kind in ('submaleta','pack') and item.container_id is null then raise exception 'Selecciona la maleta o agrupación superior';end if;
   if kind in ('maleta','guacal') and item.container_id is not null then raise exception 'Para un contenedor interior selecciona Submaleta o Pack';end if;
   if container is not null and item.container_id is not null and exists(with recursive ancestors(id,parent_id) as (select id,parent_id from studio_access_private.equipment_containers where id=item.container_id union select c.id,c.parent_id from studio_access_private.equipment_containers c join ancestors a on c.id=a.parent_id) select 1 from ancestors where id=container) then raise exception 'El equipo no puede estar dentro de su propia agrupación';end if;
   if container is null then
    container:=studio_access_private.equipment_action('container',null,jsonb_build_object('code','AGR-'||v_id::text,'name',item.name,'kind',kind,'parent_id',item.container_id,'shelf',item.shelf,'location',item.location));
    update studio_access_private.equipment_containers set equipment_item_id=v_id where id=container;
   else
    update studio_access_private.equipment_containers set name=item.name,kind=equipment_action.kind,parent_id=item.container_id,shelf=item.shelf,location=item.location where id=container;
   end if;
  end if;$old$;
  new_branch text := $new$select c.id,c.kind into container,physical_kind from studio_access_private.equipment_containers c where c.equipment_item_id=v_id;
  if container is not null or p_data ? 'physical_container_kind' then
   physical_kind:=coalesce(p_data->>'physical_container_kind',physical_kind);
   if physical_kind not in ('maleta','guacal','submaleta','pack') then raise exception 'Tipo de agrupación física inválido';end if;
   select * into item from studio_access_private.equipment_items where id=v_id;
   if container is null and item.quantity-item.retired<>1 then raise exception 'Registra una única unidad para cada contenedor físico';end if;
   if physical_kind in ('submaleta','pack') and item.container_id is null then raise exception 'Selecciona la maleta o agrupación superior';end if;
   if physical_kind in ('maleta','guacal') and item.container_id is not null then raise exception 'Para un contenedor interior selecciona Submaleta o Pack';end if;
   if container is not null and item.container_id is not null and exists(with recursive ancestors(id,parent_id) as (select id,parent_id from studio_access_private.equipment_containers where id=item.container_id union select c.id,c.parent_id from studio_access_private.equipment_containers c join ancestors a on c.id=a.parent_id) select 1 from ancestors where id=container) then raise exception 'El equipo no puede estar dentro de su propia agrupación';end if;
   if container is null then
    container:=studio_access_private.equipment_action('container',null,jsonb_build_object('code','AGR-'||v_id::text,'name',item.name,'kind',physical_kind,'parent_id',item.container_id,'shelf',item.shelf,'location',item.location));
    update studio_access_private.equipment_containers set equipment_item_id=v_id where id=container;
   else
    update studio_access_private.equipment_containers set name=item.name,kind=physical_kind,parent_id=item.container_id,shelf=item.shelf,location=item.location where id=container;
   end if;
  end if;$new$;
begin
  select pg_get_functiondef('studio_access_private.equipment_action(text,uuid,jsonb)'::regprocedure) into definition;
  if position(old_branch in definition)=0 or position('kind text; line jsonb;' in definition)=0 then
    raise exception 'Expected physical container branch not found';
  end if;
  revised := replace(definition, old_branch, new_branch);
  revised := replace(revised, 'kind text; line jsonb;', 'kind text; physical_kind text; line jsonb;');
  execute revised;
end
$migration$;
