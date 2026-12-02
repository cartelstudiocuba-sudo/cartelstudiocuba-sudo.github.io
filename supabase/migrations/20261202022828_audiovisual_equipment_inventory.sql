create table studio_access_private.equipment_containers (
 id uuid primary key default gen_random_uuid(), code text not null unique check(length(btrim(code)) between 1 and 80), name text not null check(length(btrim(name)) between 1 and 160), kind text not null check(kind in ('kit','maleta','guacal','submaleta','pack')), parent_id uuid references studio_access_private.equipment_containers(id), shelf text not null default '', location text not null default 'Almacén', notes text not null default '', created_at timestamptz not null default now()
);
create table studio_access_private.equipment_items (
 id uuid primary key default gen_random_uuid(), code text not null unique check(length(btrim(code)) between 1 and 80), name text not null check(length(btrim(name)) between 1 and 200), category text not null, serial text not null default '', brand_model text not null default '', quantity integer not null check(quantity between 1 and 99999), on_hand integer not null check(on_hand>=0 and on_hand<=quantity), retired integer not null default 0 check(retired>=0 and retired<=quantity), unit_value numeric(14,2) not null default 0 check(unit_value>=0), container_id uuid references studio_access_private.equipment_containers(id), shelf text not null default '', location text not null default 'Almacén', condition text not null default 'good' check(condition in ('good','issue','maintenance')), photo text not null default '' check(length(photo)<=350000 and (photo='' or photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')), notes text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check(on_hand+retired<=quantity)
);
create table studio_access_private.equipment_orders (
 id uuid primary key default gen_random_uuid(), project text not null check(length(btrim(project)) between 1 and 160), responsible text not null check(length(btrim(responsible)) between 1 and 160), requested_on date not null default current_date, due_on date, status text not null default 'requested' check(status in ('requested','preparing','delivered','returned','cancelled')), created_by uuid not null default auth.uid(), created_at timestamptz not null default now()
);
create table studio_access_private.equipment_order_lines (
 order_id uuid references studio_access_private.equipment_orders(id), item_id uuid references studio_access_private.equipment_items(id), requested integer not null check(requested>0), delivered integer not null default 0 check(delivered>=0 and delivered<=requested), returned integer not null default 0 check(returned>=0 and returned<=delivered), primary key(order_id,item_id)
);
create table studio_access_private.equipment_movements (
 id uuid primary key default gen_random_uuid(), item_id uuid not null references studio_access_private.equipment_items(id), order_id uuid references studio_access_private.equipment_orders(id), kind text not null check(kind in ('entry','out','return','retire')), quantity integer not null check(quantity>0), project text not null default '', responsible text not null default '', received_by text not null default '', notes text not null default '', replacement_value boolean not null default false, unit_value numeric(14,2) not null, actor uuid not null default auth.uid(), occurred_at timestamptz not null default now()
);
create table studio_access_private.equipment_incidents (
 id uuid primary key default gen_random_uuid(), item_id uuid not null references studio_access_private.equipment_items(id), detected_on date not null, project text not null default '', responsible text not null default '', problem text not null check(length(btrim(problem)) between 1 and 2000), solution text not null default '', status text not null default 'detected' check(status in ('detected','review','repair','resolved')), created_by uuid not null default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table studio_access_private.equipment_containers enable row level security;
alter table studio_access_private.equipment_items enable row level security;
alter table studio_access_private.equipment_orders enable row level security;
alter table studio_access_private.equipment_order_lines enable row level security;
alter table studio_access_private.equipment_movements enable row level security;
alter table studio_access_private.equipment_incidents enable row level security;
revoke all on studio_access_private.equipment_containers,studio_access_private.equipment_items,studio_access_private.equipment_orders,studio_access_private.equipment_order_lines,studio_access_private.equipment_movements,studio_access_private.equipment_incidents from public,anon,authenticated;
create function studio_access_private.equipment_caps() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('access',auth.uid() is not null and (c.tech or c.chief or c.operational or c.manager or c.owner),'manage',auth.uid() is not null and (c.tech or c.chief or c.owner),'order',auth.uid() is not null and (c.tech or c.chief or c.operational or c.owner)) from (select coalesce(studio_access_private.inventory_order_role('gestor_tecnico'),false) tech,coalesce(studio_access_private.inventory_order_role('jefe_audiovisuales'),false) chief,coalesce(studio_access_private.inventory_order_role('gestor_operativo_audiovisual'),false) operational,coalesce(studio_access_private.inventory_order_role('manager_general'),false) manager,coalesce(studio_access_private.is_owner(),false) owner)c
$$;
create function studio_access_private.equipment_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caps jsonb:=studio_access_private.equipment_caps();
begin
 if not (caps->>'access')::boolean then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 return jsonb_build_object('caps',caps,'items',(select coalesce(jsonb_agg(to_jsonb(t) order by name),'[]') from studio_access_private.equipment_items t),'containers',(select coalesce(jsonb_agg(to_jsonb(t) order by code),'[]') from studio_access_private.equipment_containers t),'orders',(select coalesce(jsonb_agg(to_jsonb(t)||jsonb_build_object('lines',(select coalesce(jsonb_agg(to_jsonb(l) order by l.item_id),'[]') from studio_access_private.equipment_order_lines l where l.order_id=t.id)) order by created_at desc),'[]') from studio_access_private.equipment_orders t),'movements',(select coalesce(jsonb_agg(to_jsonb(t) order by occurred_at desc),'[]') from (select * from studio_access_private.equipment_movements order by occurred_at desc limit 500)t),'incidents',(select coalesce(jsonb_agg(to_jsonb(t) order by created_at desc),'[]') from studio_access_private.equipment_incidents t));
end $$;
create function studio_access_private.equipment_action(p_action text,p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare caps jsonb:=studio_access_private.equipment_caps(); item studio_access_private.equipment_items%rowtype; ord studio_access_private.equipment_orders%rowtype; ln studio_access_private.equipment_order_lines%rowtype; inc studio_access_private.equipment_incidents%rowtype; v_id uuid; qty integer; kind text; line jsonb; container uuid; out_qty integer; reserved integer; p_order uuid;
begin
 if not (caps->>'access')::boolean then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if p_action='order' then
  if not (caps->>'order')::boolean then raise exception 'No puedes crear pedidos' using errcode='42501';end if;
  if jsonb_typeof(p_data->'lines') is distinct from 'array' or jsonb_array_length(p_data->'lines') not between 1 and 100 then raise exception 'Agrega los equipos solicitados';end if;
  insert into studio_access_private.equipment_orders(project,responsible,requested_on,due_on) values(btrim(p_data->>'project'),btrim(p_data->>'responsible'),coalesce((p_data->>'requested_on')::date,current_date),nullif(p_data->>'due_on','')::date) returning id into v_id;
  for line in select value from jsonb_array_elements(p_data->'lines') loop
   qty:=(line->>'quantity')::integer;
   insert into studio_access_private.equipment_order_lines(order_id,item_id,requested) values(v_id,(line->>'item_id')::uuid,qty);
  end loop;
  return v_id;
 end if;
 if not (caps->>'manage')::boolean then raise exception 'No puedes gestionar el almacén' using errcode='42501';end if;
 if p_action='container' then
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
end $$;
revoke all on function studio_access_private.equipment_caps(),studio_access_private.equipment_list(),studio_access_private.equipment_action(text,uuid,jsonb) from public,anon;
grant execute on function studio_access_private.equipment_caps(),studio_access_private.equipment_list(),studio_access_private.equipment_action(text,uuid,jsonb) to authenticated;
create function public.equipment_caps() returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.equipment_caps()$$;
create function public.equipment_list() returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.equipment_list()$$;
create function public.equipment_action(p_action text,p_id uuid,p_data jsonb) returns uuid language sql security invoker set search_path='' as $$select studio_access_private.equipment_action(p_action,p_id,p_data)$$;
revoke all on function public.equipment_caps(),public.equipment_list(),public.equipment_action(text,uuid,jsonb) from public,anon;
grant execute on function public.equipment_caps(),public.equipment_list(),public.equipment_action(text,uuid,jsonb) to authenticated;