create or replace function studio_access_private.incident_v2_change(p_incident uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
<<change>>
declare actor uuid:=auth.uid(); caps jsonb:=studio_access_private.incident_v2_caps(); req uuid:=(p_data->>'operation_id')::uuid; inc studio_access_private.equipment_incidents%rowtype; ob jsonb; idx int; obs jsonb; kind text; action text:=p_data->>'action'; amount numeric; recovered numeric; newstate text; outcome text; note text:=btrim(coalesce(p_data->>'note','')); due date; old uuid; pending boolean; task_id uuid; event jsonb; worker uuid; title text; equipment studio_access_private.equipment_items%rowtype; destination text; payment_method text; reserved integer; movement uuid; decision_date date; recipient text;
begin
 if actor is null or not (coalesce((caps->>'manage')::boolean,false) or coalesce((caps->>'approve')::boolean,false) or coalesce((caps->>'finance')::boolean,false)) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 if req is null or action is null or length(p_data::text)>8000000 then raise exception 'Operación inválida'; end if;
 perform pg_advisory_xact_lock(hashtextextended(req::text,0));
 select result into old from studio_access_private.equipment_incident_operations where operation_id=req and equipment_incident_operations.actor=change.actor and payload=p_data||jsonb_build_object('incident',p_incident);
 if found then return old; end if;
 if exists(select 1 from studio_access_private.equipment_incident_operations where operation_id=req) then raise exception 'Operación ya utilizada'; end if;
 select * into inc from studio_access_private.equipment_incidents where id=p_incident and workflow_version=2 for update;
 if not found then raise exception 'Incidencia no disponible';end if;
 perform 1 from studio_access_private.equipment_items where id=inc.item_id for update;
 obs:=inc.obligations; newstate:=inc.operational_state;outcome:=inc.resulting_state;
 if action='add' then
  if not coalesce((caps->>'manage')::boolean,false) or inc.archived_at is not null then raise exception 'Acceso no autorizado';end if;
  kind:=p_data->>'kind';title:=studio_access_private.incident_action_title(kind);due:=case when kind='economic' then (p_data->>'due_on')::date else null end;
  if title is null or (kind='economic' and due is null) or length(note) not between 1 and 2000 or (case when kind='economic' then coalesce(p_data->>'priority','normal') else 'normal' end) not in ('normal','high','urgent','low','none') then raise exception 'Obligación incompleta';end if;
  if exists(select 1 from jsonb_array_elements(obs) x where x->>'kind'=kind and x->>'status' not in ('resolved','paid','exempt','rejected')) then raise exception 'Ya existe una obligación pendiente de este tipo';end if;
  if kind='economic' then
   amount:=(p_data->>'amount')::numeric;
   if amount is null or amount<=0 or amount>999999999999 or amount<>round(amount,2) or coalesce(p_data->>'currency','') not in ('USD','CUP','EUR') or nullif(btrim(p_data->>'payer'),'') is null then raise exception 'Reposición económica inválida';end if;
  end if;
  select * into equipment from studio_access_private.equipment_items where id=inc.item_id;
  select user_id into worker from studio_access_private.work_plan_directory() where role_code='gestor_tecnico' order by user_id limit 1;
  if worker is null then raise exception 'No hay Gestor Técnico asignado';end if;
  insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,status,equipment_incident_id,equipment_item_id)
  values(worker,actor,actor,due,date_trunc('week',coalesce(due,(now() at time zone 'America/Havana')::date)::timestamp)::date,left(title||' · '||equipment.name,180),equipment.code||' · '||left(note,1800)||E'\n/equipamiento.html?view=incidents&incident='||p_incident::text||E'\n/equipamiento.html?view=items&item='||inc.item_id::text,case when kind='economic' then coalesce(p_data->>'priority','normal') else 'normal' end,'pending',p_incident,inc.item_id) returning id into task_id;
  ob:=jsonb_build_object('kind',kind,'description',note,'due_on',due,'priority',case when kind='economic' then coalesce(p_data->>'priority','normal') else 'normal' end,'notes',coalesce(p_data->>'notes',''),'followup_responsible',left(coalesce(nullif(p_data->>'followup_responsible',''),'Gestor Técnico'),200),'payer',case when kind='economic' then p_data->>'payer' end,'amount',amount,'currency',case when kind='economic' then p_data->>'currency' end,'equipment_value',equipment.unit_value,'id',gen_random_uuid(),'task_id',task_id,'worker_id',worker,'status',case when kind='economic' then 'approval' else 'pending' end,'recovered',0,'payments','[]'::jsonb);
  obs:=obs||jsonb_build_array(ob);
  if kind<>'economic' and p_data->>'operational_state' in ('active','inactive') and inc.resulting_state<>'retired' then
   newstate:=p_data->>'operational_state';outcome:=kind;
  end if;
 elsif action='archive' then
  if not coalesce((caps->>'manage')::boolean,false) or inc.status<>'resolved' then raise exception 'Solo se archivan incidencias cerradas';end if;
 elsif action='note' then
  if not coalesce((caps->>'manage')::boolean,false) or length(note) not between 1 and 2000 then raise exception 'Seguimiento inválido';end if;
 else
  select value,ordinality::int-1 into ob,idx from jsonb_array_elements(obs) with ordinality where value->>'id'=p_data->>'obligation_id';
  if not found then raise exception 'Obligación no disponible'; end if;
  kind:=ob->>'kind';task_id:=(ob->>'task_id')::uuid;
  if ob->>'status' in ('resolved','paid','exempt','rejected') then raise exception 'Obligación ya resuelta'; end if;
  if action in ('approve','exempt','reject') then
   if ob->>'status'='destination_pending' then raise exception 'El importe ya se encuentra liquidado';end if;
   if kind<>'economic' or not (coalesce((caps->>'approve')::boolean,false) or (action in ('approve','reject') and coalesce((caps->>'economic_approve')::boolean,false))) then raise exception 'Aprobación no autorizada' using errcode='42501';end if;
   if action in ('approve','reject') and ob->>'status'<>'approval' then raise exception 'Compromiso ya aprobado';end if;
   if action='exempt' and length(note) not between 1 and 2000 then raise exception 'Indica motivo de exoneración';end if;
   if action='reject' and length(note) not between 1 and 2000 then raise exception 'Indica el motivo del rechazo';end if;
   ob:=ob||jsonb_build_object('status',case when action='approve' then 'pending' when action='reject' then 'rejected' else 'exempt' end);
   if action='reject' then ob:=ob||jsonb_build_object('rejection',jsonb_build_object('note',note,'at',now(),'actor',actor,'actor_name',studio_access_private.inventory_actor_name()));end if;
  elsif action='payment' then
   if not coalesce((caps->>'finance')::boolean,false) or kind<>'economic' then raise exception 'Solo Finanzas registra pagos' using errcode='42501';end if;
   if ob->>'status' not in ('pending','partial') then raise exception 'El compromiso requiere aprobación';end if;
   amount:=(p_data->>'amount')::numeric;recovered:=coalesce((ob->>'recovered')::numeric,0);
   if amount is null or amount<=0 or amount<>round(amount,2) or amount>(ob->>'amount')::numeric-recovered or p_data->>'currency' is distinct from ob->>'currency' or (p_data->>'date')::date is null or (p_data->>'date')::date>(now() at time zone 'America/Havana')::date then raise exception 'Pago inválido';end if;
   payment_method:=coalesce(nullif(p_data->>'method',''),'unspecified');
   if payment_method not in ('cash','transfer','card','other','unspecified') then raise exception 'Método de pago inválido';end if;
   recovered:=recovered+amount;
   ob:=ob||jsonb_build_object('recovered',recovered,'status',case when recovered=(ob->>'amount')::numeric then 'destination_pending' else 'partial' end,'payments',coalesce(ob->'payments','[]'::jsonb)||jsonb_build_array(jsonb_build_object('id',req,'amount',amount,'currency',ob->>'currency','date',p_data->>'date','method',payment_method,'note',note,'actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'at',now())));
  elsif action='destination' then
   if not coalesce((caps->>'approve')::boolean,false) or kind<>'economic' then raise exception 'Destino requiere aprobación de Dirección' using errcode='42501';end if;
   if ob->>'status'<>'destination_pending' or (ob->>'recovered')::numeric<>(ob->>'amount')::numeric then raise exception 'Primero liquida el importe';end if;
   destination:=p_data->>'destination'; decision_date:=(p_data->>'date')::date;
   if destination is null or destination not in ('keep','retire','deliver') or decision_date is null or decision_date>(now() at time zone 'America/Havana')::date or length(note)>2000 then raise exception 'Destino inválido';end if;
   if destination in ('retire','deliver') then
    if length(note)<1 then raise exception 'Indica el motivo de baja';end if;
    if exists(select 1 from jsonb_array_elements(obs) x where x->>'id'<>ob->>'id' and x->>'status' not in ('resolved','paid','exempt','rejected')) then raise exception 'Resuelve primero los demás seguimientos de esta incidencia';end if;
    if exists(select 1 from studio_access_private.equipment_incidents x where x.item_id=inc.item_id and x.id<>inc.id and x.status<>'resolved') then raise exception 'El equipo tiene otra incidencia pendiente';end if;
    select * into equipment from studio_access_private.equipment_items where id=inc.item_id;
    select coalesce(sum(l.requested-l.delivered),0) into reserved from studio_access_private.equipment_order_lines l join studio_access_private.equipment_orders ord on ord.id=l.order_id where l.item_id=inc.item_id and ord.status='preparing';
    if equipment.on_hand-reserved<1 or equipment.retired>=equipment.quantity then raise exception 'No hay una unidad física disponible para dar de baja';end if;
    if destination='deliver' then
     recipient:=btrim(coalesce(p_data->>'recipient',''));
     if length(recipient) not between 1 and 200 or recipient is distinct from btrim(ob->>'payer') then raise exception 'La entrega debe registrarse a nombre de quien pagó la reposición';end if;
    else recipient:='';end if;
    update studio_access_private.equipment_items set on_hand=on_hand-1,retired=retired+1,updated_at=now() where id=inc.item_id;
    insert into studio_access_private.equipment_movements(item_id,kind,quantity,project,responsible,received_by,notes,replacement_value,unit_value,occurred_at)
    values(inc.item_id,'retire',1,coalesce(inc.project,''),studio_access_private.inventory_actor_name(),recipient,concat('Reposición económica · ',case when destination='deliver' then 'Baja y entrega · ' else 'Baja · ' end,note,' · Fecha declarada: ',decision_date),true,equipment.unit_value,case when decision_date=(now() at time zone 'America/Havana')::date then now() else (decision_date::timestamp+interval '12 hours') at time zone 'America/Havana' end) returning id into movement;
    newstate:=case when equipment.quantity-equipment.retired=1 then 'inactive' else inc.operational_state end;outcome:='retired';
   end if;
   ob:=ob||jsonb_build_object('status','paid','destination',jsonb_build_object('kind',destination,'date',decision_date,'recipient',recipient,'note',note,'actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'movement_id',movement,'quantity',case when destination='keep' then 0 else 1 end,'at',now()));
  elsif action='resolve' then
   if not coalesce((caps->>'manage')::boolean,false) and not (kind='retirement' and coalesce((caps->>'approve')::boolean,false)) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
   if kind='economic' or length(note) not between 1 and 2000 or (p_data->>'date')::date is null then raise exception 'Resolución inválida';end if;
   newstate:=p_data->>'operational_state';outcome:=p_data->>'resulting_state';
   if not coalesce((newstate='active' and outcome in ('reviewed','repaired','cosmetic')) or (newstate='inactive' and outcome='retired'),false) then raise exception 'Selecciona resultado final válido';end if;
   if inc.resulting_state='retired' and outcome<>'retired' then raise exception 'No se puede reactivar una baja definitiva';end if;
   if outcome='retired' and (kind<>'retirement' or not coalesce((caps->>'approve')::boolean,false)) then raise exception 'Baja requiere aprobación' using errcode='42501';end if;
   if kind='retirement' and outcome<>'retired' then raise exception 'Tramita baja o registra otra medida';end if;
   if coalesce((p_data->>'cost')::numeric,0)<0 then raise exception 'Costo inválido';end if;
   ob:=ob||jsonb_build_object('status','resolved','resolution',jsonb_build_object('date',p_data->>'date','note',note,'cost',coalesce((p_data->>'cost')::numeric,0)));
  elsif action='update' then
   if not coalesce((caps->>'manage')::boolean,false) or kind='economic' then raise exception 'Acceso no autorizado' using errcode='42501';end if;
   if length(note) not between 1 and 2000 then raise exception 'Seguimiento incompleto';end if;
   ob:=ob||jsonb_build_object('notes',note);
   update studio_access_private.work_plan_tasks set progress_note=note,revision=revision+1,updated_at=now(),updated_by=actor where id=task_id;
  else raise exception 'Acción inválida';end if;
  obs:=jsonb_set(obs,array[idx::text],ob);
 end if;
 select exists(select 1 from jsonb_array_elements(obs) x where x->>'status' not in ('resolved','paid','exempt','rejected')) into pending;
 event:=jsonb_build_object('actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'at',now(),'action',action,'note',note,'obligation_id',p_data->>'obligation_id','state',newstate,'result',outcome);
 update studio_access_private.equipment_incidents set obligations=obs,operational_state=newstate,resulting_state=outcome,status=case when pending then 'repair' else 'resolved' end,archived_at=case when action='archive' then now() else inc.archived_at end,history=inc.history||jsonb_build_array(event),updated_at=now() where id=p_incident;
 if task_id is not null and ob->>'status' in ('resolved','paid','exempt','rejected') then
  update studio_access_private.work_plan_tasks set status='done',progress_note=left(coalesce(nullif(note,''),'Obligación resuelta'),2000),updated_at=now(),updated_by=actor,revision=revision+1 where id=task_id;
 end if;
 if action in ('resolve','add') then
  update studio_access_private.equipment_items set condition=case when exists(select 1 from studio_access_private.equipment_incidents i where i.item_id=inc.item_id and ((i.workflow_version=1 and i.status<>'resolved') or (i.workflow_version=2 and i.operational_state='inactive'))) then 'maintenance' else 'good' end,updated_at=now() where id=inc.item_id;
 end if;
 if action in ('payment','resolve','note','update','add','destination') then perform studio_access_private.incident_attach(p_incident,p_data->'evidence',action);end if;
 insert into studio_access_private.equipment_incident_operations values(req,actor,p_incident,now(),p_data||jsonb_build_object('incident',p_incident));
 return p_incident;
end $$;


create or replace function studio_access_private.incident_task_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.equipment_incident_id is null then if TG_OP='DELETE' then return old;end if;return new;end if;
 if TG_OP='DELETE' then raise exception 'La tarea vinculada conserva su historial';end if;
 if new.equipment_incident_id is distinct from old.equipment_incident_id or new.equipment_item_id is distinct from old.equipment_item_id or new.worker_id is distinct from old.worker_id or new.repeat_kind is distinct from old.repeat_kind then raise exception 'Gestiona esta tarea desde Incidencias';end if;
 if exists(select 1 from studio_access_private.equipment_incidents i cross join lateral jsonb_array_elements(i.obligations) o where i.id=old.equipment_incident_id and o->>'task_id'=old.id::text and ((new.status in ('done','cancelled','deleted') and o->>'status' not in ('resolved','paid','exempt','rejected')) or (new.status<>'done' and o->>'status' in ('resolved','paid','exempt','rejected')))) then raise exception 'Resuelve primero la obligación en Incidencias';end if;
 if TG_OP='DELETE' then return old;end if;return new;
end $$;

-- Narrow read for reviewing an economic request without loading the inventory.
create function studio_access_private.incident_economic_review(p_incident uuid,p_obligation uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not coalesce((studio_access_private.incident_v2_caps()->>'economic_approve')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 select jsonb_build_object('incident',jsonb_build_object('id',i.id,'detected_on',i.detected_on,'project',i.project,'problem',i.problem,'solution',i.solution,'responsible',i.responsible,'operational_state',i.operational_state),'equipment',jsonb_build_object('id',p.id,'name',p.name,'code',p.code,'unit_value',p.unit_value),'obligation',o) into result
 from studio_access_private.equipment_incidents i join studio_access_private.equipment_items p on p.id=i.item_id cross join lateral jsonb_array_elements(i.obligations) o
 where i.id=p_incident and i.archived_at is null and o->>'kind'='economic' and o->>'id'=p_obligation::text;
 if result is null then raise exception 'La reposición no está disponible';end if;
 return result;
end $$;
revoke all on function studio_access_private.incident_economic_review(uuid,uuid) from public,anon,authenticated;
grant execute on function studio_access_private.incident_economic_review(uuid,uuid) to authenticated;
create function public.incident_economic_review(p_incident uuid,p_obligation uuid) returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.incident_economic_review(p_incident,p_obligation)$$;
revoke all on function public.incident_economic_review(uuid,uuid) from public,anon;
grant execute on function public.incident_economic_review(uuid,uuid) to authenticated;
