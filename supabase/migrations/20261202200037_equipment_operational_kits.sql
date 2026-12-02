create table studio_access_private.equipment_kits(id uuid primary key default gen_random_uuid(),name text not null,notes text not null default '',members jsonb not null,created_at timestamptz not null default now());
alter table studio_access_private.equipment_kits enable row level security;
revoke all on studio_access_private.equipment_kits from public,anon,authenticated;
alter table studio_access_private.equipment_orders add column kits jsonb not null default '[]';
create function studio_access_private.equipment_kit_contents(p_kit uuid) returns table(item_id uuid,quantity integer) language sql stable set search_path='' as $$
 with recursive members as (select m from studio_access_private.equipment_kits k cross join lateral jsonb_array_elements(k.members) m where k.id=p_kit),
 containers(id) as (select (m->>'id')::uuid from members where m->>'kind'='container' union select c.id from studio_access_private.equipment_containers c join containers p on c.parent_id=p.id),
 lines as (
 select i.id,(m->>'quantity')::integer as qty from members join studio_access_private.equipment_items i on i.id=(m->>'id')::uuid where m->>'kind'='item'
 union all select i.id,i.quantity-i.retired from studio_access_private.equipment_items i join containers c on c.id=i.container_id where i.quantity>i.retired
 ) select id,max(qty)::integer from lines group by id
$$;
revoke all on function studio_access_private.equipment_kit_contents(uuid) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION studio_access_private.equipment_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare caps jsonb:=studio_access_private.equipment_caps();
begin
 if not (caps->>'access')::boolean then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 return jsonb_build_object('caps',caps,'kits',(select coalesce(jsonb_agg(to_jsonb(k) order by name),'[]') from studio_access_private.equipment_kits k),'items',(select coalesce(jsonb_agg(to_jsonb(t) order by name),'[]') from studio_access_private.equipment_items t),'containers',(select coalesce(jsonb_agg(to_jsonb(t) order by code),'[]') from studio_access_private.equipment_containers t),'orders',(select coalesce(jsonb_agg(to_jsonb(t)||jsonb_build_object('lines',(select coalesce(jsonb_agg(to_jsonb(l) order by l.item_id),'[]') from studio_access_private.equipment_order_lines l where l.order_id=t.id)) order by created_at desc),'[]') from studio_access_private.equipment_orders t),'movements',(select coalesce(jsonb_agg(to_jsonb(t) order by occurred_at desc),'[]') from (select * from studio_access_private.equipment_movements order by occurred_at desc limit 500)t),'verifications',(select coalesce(jsonb_agg(to_jsonb(t) order by checked_at desc),'[]') from (select * from studio_access_private.equipment_verifications order by checked_at desc limit 200)t),'incidents',(select coalesce(jsonb_agg(to_jsonb(t) order by created_at desc),'[]') from studio_access_private.equipment_incidents t));
end $function$
;
CREATE OR REPLACE FUNCTION studio_access_private.equipment_action(p_action text, p_id uuid, p_data jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare caps jsonb:=studio_access_private.equipment_caps(); item studio_access_private.equipment_items%rowtype; ord studio_access_private.equipment_orders%rowtype; ln studio_access_private.equipment_order_lines%rowtype; inc studio_access_private.equipment_incidents%rowtype; v_id uuid; qty integer; kind text; line jsonb; container uuid; out_qty integer; reserved integer; p_order uuid; kit_id uuid; kit_names jsonb:='[]'; expanded jsonb;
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
   with combined as (
    select (x->>'item_id')::uuid as id,(x->>'quantity')::integer as quantity from jsonb_array_elements(coalesce(p_data->'lines','[]')) x
    union all select c.item_id,c.quantity from jsonb_array_elements_text(p_data->'kit_ids') x cross join lateral studio_access_private.equipment_kit_contents(x.value::uuid) c
   ), totals as (select id,sum(quantity)::integer as quantity from combined group by id)
   select coalesce(jsonb_agg(jsonb_build_object('item_id',id,'quantity',quantity) order by id),'[]') into expanded from totals;
   if p_data->'expected_lines' is distinct from expanded then raise exception 'La composición del pedido cambió. Actualiza y vuelve a revisar';end if;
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
 if p_action='kit' then
  if length(trim(coalesce(p_data->>'name',''))) not between 1 and 160 or jsonb_typeof(p_data->'members') is distinct from 'array' or jsonb_array_length(p_data->'members') not between 1 and 100 then raise exception 'Completa el nombre y componentes del kit';end if;
  if exists(select 1 from jsonb_array_elements(p_data->'members') m where (m->>'kind' not in ('item','container') or m->>'kind' is null) or (m->>'id') is null or (m->>'kind'='item' and (coalesce((m->>'quantity')::integer,0) not between 1 and 99999 or not exists(select 1 from studio_access_private.equipment_items i where i.id=(m->>'id')::uuid and i.retired<i.quantity))) or (m->>'kind'='container' and not exists(select 1 from studio_access_private.equipment_containers c where c.id=(m->>'id')::uuid))) then raise exception 'Componentes inválidos';end if;
  if (select count(distinct (m->>'kind',m->>'id')) from jsonb_array_elements(p_data->'members') m)<>jsonb_array_length(p_data->'members') then raise exception 'Hay componentes repetidos';end if;
  if p_id is null then insert into studio_access_private.equipment_kits(name,notes,members) values(trim(p_data->>'name'),coalesce(p_data->>'notes',''),p_data->'members') returning id into v_id;
  else update studio_access_private.equipment_kits set name=trim(p_data->>'name'),notes=coalesce(p_data->>'notes',''),members=p_data->'members' where id=p_id returning id into v_id; end if;
 elsif p_action='container' then
  container:=nullif(p_data->>'parent_id','')::uuid;
  if p_id is not null and container is not null and exists(with recursive ancestors(id,parent_id) as (select id,parent_id from studio_access_private.equipment_containers where id=container union select c.id,c.parent_id from studio_access_private.equipment_containers c join ancestors a on c.id=a.parent_id) select 1 from ancestors where id=p_id) then raise exception 'La agrupación no puede contenerse a sí misma';end if;
  if p_id is null then insert into studio_access_private.equipment_containers(code,name,kind,parent_id,shelf,location,notes) values(btrim(p_data->>'code'),btrim(p_data->>'name'),p_data->>'kind',container,coalesce(p_data->>'shelf',''),coalesce(p_data->>'location','Almacén'),coalesce(p_data->>'notes','')) returning id into v_id;
  else update studio_access_private.equipment_containers set code=btrim(p_data->>'code'),name=btrim(p_data->>'name'),kind=p_data->>'kind',parent_id=container,shelf=coalesce(p_data->>'shelf',''),location=coalesce(p_data->>'location','Almacén'),notes=coalesce(p_data->>'notes','') where id=p_id returning id into v_id;end if;
 elsif p_action='item' then
  if p_id is null then
   qty:=(p_data->>'quantity')::integer;
   insert into studio_access_private.equipment_items(code,name,category,serial,brand_model,quantity,on_hand,unit_value,container_id,shelf,location,photo,notes) values(btrim(p_data->>'code'),btrim(p_data->>'name'),p_data->>'category',coalesce(p_data->>'serial',''),coalesce(p_data->>'brand_model',''),qty,qty,coalesce((p_data->>'unit_value')::numeric,0),nullif(p_data->>'container_id','')::uuid,coalesce(p_data->>'shelf',''),coalesce(p_data->>'location','Almacén'),coalesce(p_data->>'photo',''),coalesce(p_data->>'notes','')) returning id into v_id;
   insert into studio_access_private.equipment_movements(item_id,kind,quantity,unit_value,notes) values(v_id,'entry',qty,coalesce((p_data->>'unit_value')::numeric,0),'Alta inicial');
  else
   update studio_access_private.equipment_items set code=btrim(p_data->>'code'),name=btrim(p_data->>'name'),category=p_data->>'category',serial=coalesce(p_data->>'serial',''),brand_model=coalesce(p_data->>'brand_model',''),unit_value=coalesce((p_data->>'unit_value')::numeric,0),container_id=nullif(p_data->>'container_id','')::uuid,shelf=coalesce(p_data->>'shelf',''),location=coalesce(p_data->>'location','Almacén'),photo=coalesce(p_data->>'photo',''),notes=coalesce(p_data->>'notes',''),updated_at=now() where id=p_id returning id into v_id;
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
   if (p_order is null and item.quantity-item.retired-item.on_hand-out_qty<qty) or (p_order is not null and (ord.status<>'delivered' or ln.delivered-ln.returned<qty)) then raise exception 'Cantidad de devolución inválida';end if;
   update studio_access_private.equipment_items set on_hand=on_hand+qty,updated_at=now() where id=p_id;
   if p_order is not null then update studio_access_private.equipment_order_lines set returned=returned+qty where order_id=p_order and item_id=p_id;if not exists(select 1 from studio_access_private.equipment_order_lines where order_id=p_order and returned<delivered) then update studio_access_private.equipment_orders set status='returned' where id=p_order;end if;end if;
  elsif kind='retire' and p_order is null then
   if item.on_hand-reserved<qty or length(btrim(coalesce(p_data->>'notes','')))=0 then raise exception 'Indica motivo y una cantidad disponible';end if;
   update studio_access_private.equipment_items set on_hand=on_hand-qty,retired=retired+qty,updated_at=now() where id=p_id;
  else raise exception 'Movimiento inválido';end if;
  insert into studio_access_private.equipment_movements(item_id,order_id,kind,quantity,project,responsible,received_by,notes,replacement_value,unit_value) values(p_id,p_order,kind,qty,coalesce(ord.project,p_data->>'project',''),coalesce(ord.responsible,p_data->>'responsible',''),coalesce(p_data->>'received_by',''),coalesce(p_data->>'notes',''),coalesce((p_data->>'replacement_value')::boolean,false),item.unit_value) returning id into v_id;
 elsif p_action='incident' then
  select * into item from studio_access_private.equipment_items where id=p_id for update;
  if not found then raise exception 'Equipo no encontrado';end if;
  insert into studio_access_private.equipment_incidents(item_id,detected_on,project,responsible,problem) values(p_id,coalesce((p_data->>'detected_on')::date,current_date),coalesce(p_data->>'project',''),coalesce(p_data->>'responsible',''),btrim(p_data->>'problem')) returning id into v_id;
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
