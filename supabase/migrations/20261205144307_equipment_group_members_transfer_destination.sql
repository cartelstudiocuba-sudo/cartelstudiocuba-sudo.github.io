CREATE OR REPLACE FUNCTION studio_access_private.equipment_action(p_action text, p_id uuid, p_data jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare caps jsonb:=studio_access_private.equipment_caps(); item studio_access_private.equipment_items%rowtype; ord studio_access_private.equipment_orders%rowtype; ln studio_access_private.equipment_order_lines%rowtype; inc studio_access_private.equipment_incidents%rowtype; v_id uuid; qty integer; kind text; physical_kind text; line jsonb; container uuid; out_qty integer; reserved integer; p_order uuid; kit_id uuid; kit_names jsonb:='[]'; expanded jsonb;
begin
 if not (caps->>'access')::boolean then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if p_action='order' then
  if not (caps->>'order')::boolean then raise exception 'No puedes crear pedidos' using errcode='42501';end if;
  if p_data ? 'kit_ids' then
   if jsonb_typeof(p_data->'kit_ids') is distinct from 'array' or jsonb_array_length(p_data->'kit_ids')>100 then raise exception 'Selección de kits inválida';end if;
   if jsonb_array_length(p_data->'kit_ids')<>(select count(distinct value) from jsonb_array_elements_text(p_data->'kit_ids')) then raise exception 'Kit repetido';end if;
   for kit_id in select value::uuid from jsonb_array_elements_text(p_data->'kit_ids') order by value loop
    perform 1 from studio_access_private.equipment_kits where id=kit_id for share;
    if not found or not exists(select 1 from studio_access_private.equipment_kit_contents(kit_id)) then raise exception 'Kit vacío o no disponible';end if;
    kit_names:=kit_names||(select jsonb_build_array(jsonb_build_object('id',id,'name',name)) from studio_access_private.equipment_kits where id=kit_id);
   end loop;
   if jsonb_typeof(p_data->'lines') is distinct from 'array' or exists(select 1 from jsonb_array_elements(p_data->'lines') x where coalesce((x->>'quantity')::integer,0) not between 1 and 99999 or x->>'item_id' is null) then raise exception 'Cantidades inválidas';end if;
   with combined as (
    select (x->>'item_id')::uuid as id,(x->>'quantity')::integer as quantity from jsonb_array_elements(coalesce(p_data->'lines','[]')) x
    union all select c.item_id,c.quantity from jsonb_array_elements_text(p_data->'kit_ids') x cross join lateral studio_access_private.equipment_kit_contents(x.value::uuid) c
   ), totals as (select id,sum(quantity)::integer as quantity from combined group by id)
   select coalesce(jsonb_agg(jsonb_build_object('item_id',id,'quantity',quantity) order by id),'[]') into expanded from totals;
   if p_data->'expected_lines' is distinct from expanded then raise exception 'La composición del pedido cambió. Actualiza y vuelve a revisar';end if;
   if jsonb_array_length(p_data->'kit_ids')>0 and exists(
    select 1 from jsonb_array_elements(expanded) x left join studio_access_private.equipment_items i on i.id=(x->>'item_id')::uuid
    where i.id is null or i.condition<>'good' or (x->>'quantity')::integer>i.on_hand-coalesce((select sum(l.requested-l.delivered) from studio_access_private.equipment_order_lines l join studio_access_private.equipment_orders o on o.id=l.order_id where l.item_id=i.id and o.status='preparing'),0)
   ) then raise exception 'Disponibilidad insuficiente para el kit';end if;
   p_data:=jsonb_set(p_data,'{lines}',expanded);
  end if;
  if jsonb_typeof(p_data->'lines') is distinct from 'array' or jsonb_array_length(p_data->'lines') not between 1 and 100 then raise exception 'Agrega los equipos solicitados';end if;
  insert into studio_access_private.equipment_orders(project,responsible,requested_on,due_on,kits) values(btrim(p_data->>'project'),btrim(p_data->>'responsible'),coalesce((p_data->>'requested_on')::date,current_date),nullif(p_data->>'due_on','')::date,kit_names) returning id into v_id;
  for line in select value from jsonb_array_elements(p_data->'lines') loop
   qty:=(line->>'quantity')::integer;
   insert into studio_access_private.equipment_order_lines(order_id,item_id,requested) values(v_id,(line->>'item_id')::uuid,qty);
  end loop;
  return v_id;
 end if;
 if not (caps->>'manage')::boolean then raise exception 'No puedes gestionar el almacén' using errcode='42501';end if;
 if p_action='direct_out' then
  if length(btrim(coalesce(p_data->>'project','')))=0 or length(btrim(coalesce(p_data->>'responsible','')))=0 or nullif(p_data->>'due_on','') is null then raise exception 'Completa proyecto, responsable y fecha prevista de devolución';end if;
  if (p_data->>'due_on')::date<coalesce((p_data->>'requested_on')::date,current_date) then raise exception 'Fecha de devolución inválida';end if;
  if coalesce((p_data->>'verified')::boolean,false) is not true then raise exception 'Confirma la verificación de entrega';end if;
  v_id:=studio_access_private.equipment_action('order',null,p_data);
  perform studio_access_private.equipment_action('prepare',v_id,'{}'::jsonb);
  for ln in select * from studio_access_private.equipment_order_lines where order_id=v_id order by item_id loop
   perform studio_access_private.equipment_action('move',ln.item_id,jsonb_build_object('order_id',v_id,'kind','out','quantity',ln.requested,'received_by',coalesce(nullif(btrim(p_data->'receivers'->>ln.item_id::text),''),p_data->>'responsible'),'notes',coalesce(p_data->>'notes','')));
  end loop;
 elsif p_action='group_return' then
  select * into ord from studio_access_private.equipment_orders where id=p_id for update;
  if not found or ord.status not in ('preparing','delivered') then raise exception 'Salida no disponible';end if;
  if jsonb_typeof(p_data->'lines') is distinct from 'array' or jsonb_array_length(p_data->'lines') not between 1 and 100 then raise exception 'Selecciona equipos para devolver';end if;
  if (select count(distinct x->>'item_id') from jsonb_array_elements(p_data->'lines') x)<>jsonb_array_length(p_data->'lines') then raise exception 'Equipo repetido';end if;
  if coalesce((p_data->>'verified')::boolean,false) is not true then raise exception 'Confirma la revisión de los equipos';end if;
  for line in select value from jsonb_array_elements(p_data->'lines') order by value->>'item_id' loop
   if coalesce((line->>'quantity')::integer,0)<=0 then raise exception 'Cantidad inválida';end if;
   perform studio_access_private.equipment_action('move',(line->>'item_id')::uuid,jsonb_build_object('order_id',p_id,'kind','return','quantity',(line->>'quantity')::integer,'received_by',coalesce(p_data->>'received_by',''),'notes',coalesce(line->>'notes','')));
   if length(btrim(coalesce(line->>'problem','')))>0 then
    perform studio_access_private.equipment_action('incident',(line->>'item_id')::uuid,jsonb_build_object('project',ord.project,'responsible',ord.responsible,'problem',line->>'problem','solution',coalesce(nullif(btrim(line->>'solution'),''),'Pendiente de evaluación según protocolo')));
   end if;
  end loop;
  v_id:=p_id;
 elsif p_action='kit' then
  if length(trim(coalesce(p_data->>'name',''))) not between 1 and 160 or jsonb_typeof(p_data->'members') is distinct from 'array' or jsonb_array_length(p_data->'members') not between 1 and 100 then raise exception 'Completa el nombre y componentes del kit';end if;
  if exists(select 1 from jsonb_array_elements(p_data->'members') m where (m->>'kind' not in ('item','container') or m->>'kind' is null) or (m->>'id') is null or (m->>'kind'='item' and (coalesce((m->>'quantity')::integer,0) not between 1 and 99999 or not exists(select 1 from studio_access_private.equipment_items i where i.id=(m->>'id')::uuid and i.retired<i.quantity))) or (m->>'kind'='container' and not exists(select 1 from studio_access_private.equipment_containers c where c.id=(m->>'id')::uuid))) then raise exception 'Componentes inválidos';end if;
  if (select count(distinct (m->>'kind',m->>'id')) from jsonb_array_elements(p_data->'members') m)<>jsonb_array_length(p_data->'members') then raise exception 'Hay componentes repetidos';end if;
  if p_id is null then insert into studio_access_private.equipment_kits(name,notes,members,icon) values(trim(p_data->>'name'),coalesce(p_data->>'notes',''),p_data->'members',coalesce(p_data->>'icon','general')) returning id into v_id;
  else update studio_access_private.equipment_kits set name=trim(p_data->>'name'),notes=coalesce(p_data->>'notes',''),members=p_data->'members',icon=coalesce(p_data->>'icon',icon) where id=p_id returning id into v_id; end if;
 elsif p_action='group_members' then
  -- One authenticated management operation, with all rows rolled back on any error.
  perform 1 from studio_access_private.equipment_containers where id=p_id for update;
  if not found then raise exception 'Agrupación no disponible';end if;
  if jsonb_typeof(p_data->'changes') is distinct from 'array' or jsonb_array_length(p_data->'changes') not between 1 and 250 then raise exception 'Cambios de agrupación inválidos';end if;
  if exists(select 1 from jsonb_array_elements(p_data->'changes') x where x->>'item_id' is null or not (x ? 'from_id') or not (x ? 'to_id')) or
     (select count(distinct x->>'item_id') from jsonb_array_elements(p_data->'changes') x)<>jsonb_array_length(p_data->'changes') then raise exception 'Equipo repetido o cambio incompleto';end if;
  -- Validate every assignment against its original container before applying any changes.
  for line in select value from jsonb_array_elements(p_data->'changes') order by value->>'item_id' loop
   select * into item from studio_access_private.equipment_items where id=(line->>'item_id')::uuid for update;
   if not found or item.retired>=item.quantity then raise exception 'Equipo no disponible';end if;
   if item.container_id is distinct from nullif(line->>'from_id','')::uuid then raise exception 'La ubicación de % cambió. Actualiza y vuelve a revisar',item.name;end if;
   container:=nullif(line->>'to_id','')::uuid;
   if container is not null and not exists(select 1 from studio_access_private.equipment_containers c where c.id=container) then raise exception 'Destino de agrupación inválido';end if;
   if container is distinct from p_id and not exists(with recursive groups(id) as (select p_id union select c.id from studio_access_private.equipment_containers c join groups g on c.parent_id=g.id) select 1 from groups where id=item.container_id) then raise exception 'El equipo no pertenece a esta agrupación';end if;
   if container is not null and exists(select 1 from studio_access_private.equipment_containers c where c.equipment_item_id=item.id and c.id=p_id) then raise exception 'Una agrupación no puede contenerse a sí misma';end if;
  end loop;
  for line in select value from jsonb_array_elements(p_data->'changes') order by value->>'item_id' loop
   select * into item from studio_access_private.equipment_items where id=(line->>'item_id')::uuid;
   container:=nullif(line->>'to_id','')::uuid;
   select c.kind into physical_kind from studio_access_private.equipment_containers c where c.equipment_item_id=item.id;
   expanded:=jsonb_build_object('code',item.code,'name',item.name,'category',item.category,'serial',item.serial,'equipment_letter',item.equipment_letter,'brand_model',item.brand_model,'unit_value',item.unit_value,'container_id',container,'shelf',item.shelf,'location',item.location,'photo',item.photo,'notes',item.notes);
   if physical_kind is not null then
    if container is null and physical_kind in ('submaleta','pack') then physical_kind:='maleta';end if;
    if container is not null and physical_kind in ('maleta','guacal') then physical_kind:='submaleta';end if;
    expanded:=expanded||jsonb_build_object('physical_container_kind',physical_kind);
   end if;
   perform studio_access_private.equipment_action('item',item.id,expanded);
  end loop;
  v_id:=p_id;
 elsif p_action='container' then
  container:=nullif(p_data->>'parent_id','')::uuid;
  if p_id is not null and container is not null and exists(with recursive ancestors(id,parent_id) as (select id,parent_id from studio_access_private.equipment_containers where id=container union select c.id,c.parent_id from studio_access_private.equipment_containers c join ancestors a on c.id=a.parent_id) select 1 from ancestors where id=p_id) then raise exception 'La agrupación no puede contenerse a sí misma';end if;
  if p_id is null then insert into studio_access_private.equipment_containers(code,name,kind,parent_id,shelf,location,notes) values(btrim(p_data->>'code'),btrim(p_data->>'name'),p_data->>'kind',container,coalesce(p_data->>'shelf',''),coalesce(p_data->>'location','Almacén'),coalesce(p_data->>'notes','')) returning id into v_id;
  else update studio_access_private.equipment_containers set code=btrim(p_data->>'code'),name=btrim(p_data->>'name'),kind=p_data->>'kind',parent_id=container,shelf=coalesce(p_data->>'shelf',''),location=coalesce(p_data->>'location','Almacén'),notes=coalesce(p_data->>'notes','') where id=p_id returning id into v_id;end if;
 elsif p_action='item' then
  if nullif(p_data->>'container_id','') is not null then
   with recursive path as (
    select c.id,c.parent_id,c.location,c.shelf from studio_access_private.equipment_containers c where c.id=(p_data->>'container_id')::uuid
    union select c.id,c.parent_id,c.location,c.shelf from studio_access_private.equipment_containers c join path p on c.id=p.parent_id
   ) select jsonb_build_object('location',case when location='Almacén' then 'Almacén tecnológico' else location end,'shelf',shelf) into line from path where parent_id is null;
   if line is null then raise exception 'Agrupación no disponible';end if;
   p_data:=p_data||line;
  end if;
  if p_data ? 'new_containers' then
   if jsonb_typeof(p_data->'new_containers') is distinct from 'array' or jsonb_array_length(p_data->'new_containers') not between 1 and 12 then raise exception 'Agrupaciones inválidas';end if;
   container:=nullif(p_data->>'container_id','')::uuid;
   for line in select value from jsonb_array_elements(p_data->'new_containers') loop
    container:=studio_access_private.equipment_action('container',null,line||jsonb_build_object('parent_id',container,'location',coalesce(p_data->>'location','Almacén'),'shelf',coalesce(p_data->>'shelf','')));
   end loop;
   p_data:=jsonb_set(p_data,'{container_id}',to_jsonb(container::text));
  end if;
  if p_data ? 'new_container' then
   container:=studio_access_private.equipment_action('container',null,p_data->'new_container');
   p_data:=jsonb_set(p_data,'{container_id}',to_jsonb(container::text));
  end if;
  if nullif(p_data->>'container_id','') is not null then
   with recursive path as (
    select c.id,c.parent_id,c.location,c.shelf from studio_access_private.equipment_containers c where c.id=(p_data->>'container_id')::uuid
    union select c.id,c.parent_id,c.location,c.shelf from studio_access_private.equipment_containers c join path p on c.id=p.parent_id
   ) select jsonb_build_object('location',case when location='Almacén' then 'Almacén tecnológico' else location end,'shelf',shelf) into line from path where parent_id is null;
   if line is null then raise exception 'Agrupación no disponible';end if;
   p_data:=p_data||line;
  end if;
  if p_id is null then
   qty:=(p_data->>'quantity')::integer;
   insert into studio_access_private.equipment_items(code,name,category,serial,equipment_letter,brand_model,quantity,on_hand,unit_value,container_id,shelf,location,photo,notes) values(btrim(p_data->>'code'),btrim(p_data->>'name'),p_data->>'category',coalesce(p_data->>'serial',''),coalesce(p_data->>'equipment_letter',''),coalesce(p_data->>'brand_model',''),qty,qty,coalesce((p_data->>'unit_value')::numeric,0),nullif(p_data->>'container_id','')::uuid,coalesce(p_data->>'shelf',''),coalesce(p_data->>'location','Almacén'),coalesce(p_data->>'photo',''),coalesce(p_data->>'notes','')) returning id into v_id;
   insert into studio_access_private.equipment_movements(item_id,kind,quantity,unit_value,notes) values(v_id,'entry',qty,coalesce((p_data->>'unit_value')::numeric,0),'Alta inicial');
   if coalesce(p_data->>'initial_condition','good') not in ('good','issue','maintenance') then raise exception 'Estado inicial inválido';end if;
   if p_data->>'initial_condition' in ('issue','maintenance') then
    if length(btrim(coalesce(p_data->>'initial_problem','')))=0 then raise exception 'Describe el problema del equipo';end if;
    insert into studio_access_private.equipment_incidents(item_id,detected_on,problem,status)
    values(v_id,(now() at time zone 'America/Havana')::date,btrim(p_data->>'initial_problem'),case when p_data->>'initial_condition'='maintenance' then 'repair' else 'detected' end);
    update studio_access_private.equipment_items set condition=p_data->>'initial_condition',updated_at=now() where id=v_id;
   end if;
  else
   if p_data ? 'quantity' then
    select * into item from studio_access_private.equipment_items where id=p_id for update;
    if not found then raise exception 'Equipo no encontrado';end if;
    qty:=(p_data->>'quantity')::integer;
    if qty is null or qty not between 1 and 99999 then raise exception 'Cantidad inválida';end if;
    if (p_data->>'expected_quantity')::integer is distinct from item.quantity then raise exception 'La cantidad cambió mientras editabas. Abre de nuevo la ficha';end if;
    out_qty:=qty-item.quantity;
    if out_qty<>0 then
     select coalesce(sum(l.requested-l.delivered),0) into reserved from studio_access_private.equipment_order_lines l join studio_access_private.equipment_orders o on o.id=l.order_id where l.item_id=p_id and o.status='preparing';
     if item.on_hand+out_qty<reserved or item.on_hand+out_qty<0 then raise exception 'La cantidad no puede ser menor que las unidades reservadas, fuera del almacén o dadas de baja';end if;
     if (p_data ? 'physical_container_kind' or exists(select 1 from studio_access_private.equipment_containers c where c.equipment_item_id=p_id)) and qty-item.retired<>1 then raise exception 'Registra una única unidad para cada contenedor físico';end if;
     update studio_access_private.equipment_items set quantity=qty,on_hand=on_hand+out_qty,updated_at=now() where id=p_id;
     insert into studio_access_private.equipment_movements(item_id,kind,quantity,unit_value,notes)
     values(p_id,case when out_qty>0 then 'adjust_in' else 'adjust_out' end,abs(out_qty),coalesce((p_data->>'unit_value')::numeric,item.unit_value),'Corrección de cantidad desde ficha: '||item.quantity||' → '||qty);
    end if;
   end if;
   update studio_access_private.equipment_items set code=btrim(p_data->>'code'),name=btrim(p_data->>'name'),category=p_data->>'category',serial=coalesce(p_data->>'serial',''),equipment_letter=coalesce(p_data->>'equipment_letter',equipment_letter),brand_model=coalesce(p_data->>'brand_model',''),unit_value=coalesce((p_data->>'unit_value')::numeric,0),container_id=nullif(p_data->>'container_id','')::uuid,shelf=coalesce(p_data->>'shelf',''),location=coalesce(p_data->>'location','Almacén'),photo=coalesce(p_data->>'photo',''),notes=coalesce(p_data->>'notes',''),updated_at=now() where id=p_id returning id into v_id;
  end if;
  if p_data ? 'accessory_parent_id' then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('equipment_accessory_relationship',0));
   container:=nullif(p_data->>'accessory_parent_id','')::uuid;
   if container is not null then
    if not exists(select 1 from studio_access_private.equipment_items where id=container) then raise exception 'Equipo principal no disponible';end if;
    if container=v_id or exists(with recursive ancestors(id,parent_id) as (select id,accessory_parent_id from studio_access_private.equipment_items where id=container union select i.id,i.accessory_parent_id from studio_access_private.equipment_items i join ancestors a on i.id=a.parent_id) select 1 from ancestors where id=v_id) then raise exception 'La relación de accesorios no puede contener un ciclo';end if;
   end if;
   update studio_access_private.equipment_items set accessory_parent_id=container where id=v_id;
  end if;
  select c.id,c.kind into container,physical_kind from studio_access_private.equipment_containers c where c.equipment_item_id=v_id;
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
  end if;
  if p_data ? 'direct_kit_ids' then
   if jsonb_typeof(p_data->'direct_kit_ids') is distinct from 'array' or jsonb_array_length(p_data->'direct_kit_ids')>100 then raise exception 'Selección de kits inválida';end if;
   if exists(select 1 from jsonb_array_elements_text(p_data->'direct_kit_ids') x where not exists(select 1 from studio_access_private.equipment_kits k where k.id=x.value::uuid)) then raise exception 'Kit no disponible';end if;
   select quantity-retired into qty from studio_access_private.equipment_items where id=v_id;
   for kit_id in select k.id from studio_access_private.equipment_kits k where k.id in(select value::uuid from jsonb_array_elements_text(p_data->'direct_kit_ids')) or k.id in(select value::uuid from jsonb_array_elements_text(coalesce(p_data->'removed_kit_ids','[]'::jsonb))) order by k.id for update loop
    if kit_id in(select value::uuid from jsonb_array_elements_text(p_data->'direct_kit_ids')) then
     if not exists(select 1 from studio_access_private.equipment_kits k cross join lateral jsonb_array_elements(k.members) m where k.id=kit_id and ((m->>'kind'='item' and m->>'id'=v_id::text) or (m->>'kind'='container' and exists(select 1 from studio_access_private.equipment_containers ec where ec.equipment_item_id=v_id and ec.id::text=m->>'id')))) then
      if qty<1 then raise exception 'Equipo dado de baja';end if;
      if (select jsonb_array_length(members) from studio_access_private.equipment_kits where id=kit_id)>=100 then raise exception 'El kit alcanzó el límite de componentes';end if;
      update studio_access_private.equipment_kits set members=members||jsonb_build_array(jsonb_build_object('kind','item','id',v_id,'quantity',qty)) where id=kit_id;
     end if;
    else
     update studio_access_private.equipment_kits k set members=coalesce((select jsonb_agg(m order by ordinality) from jsonb_array_elements(k.members) with ordinality as x(m,ordinality) where not(((m->>'kind'='item' and m->>'id'=v_id::text) or (m->>'kind'='container' and exists(select 1 from studio_access_private.equipment_containers ec where ec.equipment_item_id=v_id and ec.id::text=m->>'id'))))),'[]'::jsonb) where id=kit_id;
    end if;
   end loop;
   if length(btrim(coalesce(p_data->>'new_kit_name','')))>0 then
    perform studio_access_private.equipment_action('kit',null,jsonb_build_object('name',p_data->>'new_kit_name','icon',coalesce(p_data->>'new_kit_icon','general'),'members',jsonb_build_array(jsonb_build_object('kind','item','id',v_id,'quantity',qty))));
   end if;
  end if;
 elsif p_action='prepare' then
  select * into ord from studio_access_private.equipment_orders where id=p_id for update;
  if not found or ord.status<>'requested' then raise exception 'Pedido no disponible';end if;
  for ln in select * from studio_access_private.equipment_order_lines where order_id=p_id order by item_id loop
   select * into item from studio_access_private.equipment_items where id=ln.item_id for update;
   select coalesce(sum(l.requested-l.delivered),0) into reserved from studio_access_private.equipment_order_lines l join studio_access_private.equipment_orders o on o.id=l.order_id where l.item_id=item.id and o.status='preparing';
   if item.condition<>'good' or item.on_hand-reserved<ln.requested then raise exception 'Disponibilidad insuficiente para %',item.name;end if;
  end loop;
  update studio_access_private.equipment_orders set status='preparing' where id=p_id returning id into v_id;
 elsif p_action='cancel_order' then
  update studio_access_private.equipment_orders set status='cancelled' where id=p_id and status in ('requested','preparing') and not exists(select 1 from studio_access_private.equipment_order_lines where order_id=p_id and delivered>0) returning id into v_id;
 elsif p_action='move' then
  p_order:=nullif(p_data->>'order_id','')::uuid;
  kind:=p_data->>'kind';qty:=(p_data->>'quantity')::integer;if qty is null or qty<=0 then raise exception 'Cantidad inválida';end if;
  if p_order is not null then
   select * into ord from studio_access_private.equipment_orders where id=p_order for update;
   if not found or ord.status not in ('preparing','delivered') then raise exception 'Pedido no disponible';end if;
   select * into ln from studio_access_private.equipment_order_lines where order_id=p_order and item_id=p_id for update;
   if not found then raise exception 'El equipo no está en el pedido';end if;
  end if;
  select * into item from studio_access_private.equipment_items where id=p_id for update;
  if not found then raise exception 'Equipo no encontrado';end if;
  select coalesce(sum(l.requested-l.delivered),0) into reserved from studio_access_private.equipment_order_lines l join studio_access_private.equipment_orders o on o.id=l.order_id where l.item_id=p_id and o.status='preparing' and (p_order is null or o.id<>p_order);
  if kind='entry' and p_order is null then update studio_access_private.equipment_items set quantity=quantity+qty,on_hand=on_hand+qty,updated_at=now() where id=p_id;
  elsif kind='out' then
   if item.condition<>'good' or item.on_hand-reserved<qty or (p_order is not null and (ord.status<>'preparing' or ln.delivered+qty>ln.requested)) then raise exception 'Cantidad no disponible o equipo con incidencia';end if;
   update studio_access_private.equipment_items set on_hand=on_hand-qty,updated_at=now() where id=p_id;
   if p_order is not null then update studio_access_private.equipment_order_lines set delivered=delivered+qty where order_id=p_order and item_id=p_id; if not exists(select 1 from studio_access_private.equipment_order_lines where order_id=p_order and delivered<requested) then update studio_access_private.equipment_orders set status='delivered' where id=p_order;end if;end if;
  elsif kind='return' then
   select coalesce(sum(l.delivered-l.returned),0) into out_qty from studio_access_private.equipment_order_lines l where l.item_id=p_id and (p_order is null or l.order_id<>p_order);
   if (p_order is null and item.quantity-item.retired-item.on_hand-out_qty<qty) or (p_order is not null and (ord.status not in ('preparing','delivered') or ln.delivered-ln.returned<qty)) then raise exception 'Cantidad de devolución inválida';end if;
   update studio_access_private.equipment_items set on_hand=on_hand+qty,updated_at=now() where id=p_id;
   if p_order is not null then update studio_access_private.equipment_order_lines set returned=returned+qty where order_id=p_order and item_id=p_id;if not exists(select 1 from studio_access_private.equipment_order_lines where order_id=p_order and (returned<delivered or delivered<requested)) then update studio_access_private.equipment_orders set status='returned' where id=p_order;end if;end if;
  elsif kind='retire' and p_order is null then
   if item.on_hand-reserved<qty or length(btrim(coalesce(p_data->>'notes','')))=0 then raise exception 'Indica motivo y una cantidad disponible';end if;
   update studio_access_private.equipment_items set on_hand=on_hand-qty,retired=retired+qty,updated_at=now() where id=p_id;
  else raise exception 'Movimiento inválido';end if;
  insert into studio_access_private.equipment_movements(item_id,order_id,kind,quantity,project,responsible,received_by,notes,replacement_value,unit_value) values(p_id,p_order,kind,qty,coalesce(ord.project,p_data->>'project',''),coalesce(ord.responsible,p_data->>'responsible',''),coalesce(p_data->>'received_by',''),coalesce(p_data->>'notes',''),coalesce((p_data->>'replacement_value')::boolean,false),item.unit_value) returning id into v_id;
 elsif p_action='incident' then
  select * into item from studio_access_private.equipment_items where id=p_id for update;
  if not found then raise exception 'Equipo no encontrado';end if;
  insert into studio_access_private.equipment_incidents(item_id,detected_on,project,responsible,problem,solution) values(p_id,coalesce((p_data->>'detected_on')::date,current_date),coalesce(p_data->>'project',''),coalesce(p_data->>'responsible',''),btrim(p_data->>'problem'),btrim(coalesce(p_data->>'solution',''))) returning id into v_id;
  update studio_access_private.equipment_items set condition='issue',updated_at=now() where id=p_id;
 elsif p_action='incident_update' then
  select * into inc from studio_access_private.equipment_incidents where id=p_id for update;
  if not found then raise exception 'Incidencia no encontrada';end if;
  perform 1 from studio_access_private.equipment_items where id=inc.item_id for update;
  if p_data->>'status'='resolved' and length(btrim(coalesce(p_data->>'solution','')))=0 then raise exception 'Indica la solución';end if;
  update studio_access_private.equipment_incidents set status=p_data->>'status',solution=coalesce(p_data->>'solution',''),updated_at=now() where id=p_id returning id into v_id;
  update studio_access_private.equipment_items set condition=case when exists(select 1 from studio_access_private.equipment_incidents where item_id=inc.item_id and status='repair') then 'maintenance' when exists(select 1 from studio_access_private.equipment_incidents where item_id=inc.item_id and status<>'resolved') then 'issue' else 'good' end,updated_at=now() where id=inc.item_id;
 else raise exception 'Acción inválida';end if;
 if v_id is null then raise exception 'Registro no disponible';end if;return v_id;
end $function$
;
