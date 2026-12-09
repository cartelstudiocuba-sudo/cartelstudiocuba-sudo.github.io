-- Staged migration: independent operational state and incident obligations.
alter table studio_access_private.equipment_incidents
 add column workflow_version integer not null default 1,
 add column operational_state text check(operational_state in ('active','inactive')),
 add column resulting_state text,
 add column archived_at timestamptz,
 add column obligations jsonb not null default '[]' check(jsonb_typeof(obligations)='array'),
 add column history jsonb not null default '[]' check(jsonb_typeof(history)='array');
alter table studio_access_private.work_plan_tasks
 add column equipment_incident_id uuid references studio_access_private.equipment_incidents(id),
 add column equipment_item_id uuid references studio_access_private.equipment_items(id);
create index work_plan_equipment_incident_idx on studio_access_private.work_plan_tasks(equipment_incident_id) where equipment_incident_id is not null;
create table studio_access_private.equipment_incident_operations(
 operation_id uuid primary key, actor uuid not null, result uuid not null,
 created_at timestamptz not null default now(), payload jsonb not null
);
alter table studio_access_private.equipment_incident_operations enable row level security;
revoke all on studio_access_private.equipment_incident_operations from public,anon,authenticated;
create table studio_access_private.equipment_incident_attachments(
 id uuid primary key default gen_random_uuid(), incident_id uuid not null references studio_access_private.equipment_incidents(id),
 actor uuid not null, created_at timestamptz not null default now(), purpose text not null, filename text not null, content text not null
);
alter table studio_access_private.equipment_incident_attachments enable row level security;
revoke all on studio_access_private.equipment_incident_attachments from public,anon,authenticated;
create function studio_access_private.incident_attach(p_incident uuid,p_files jsonb,p_purpose text) returns void language plpgsql security definer set search_path='' as $$
declare f jsonb; raw text;
begin
 if p_files is null then return;end if;
 if jsonb_typeof(p_files)<>'array' or jsonb_array_length(p_files)>5 then raise exception 'Máximo cinco evidencias';end if;
 for f in select value from jsonb_array_elements(p_files) loop
  raw:=f->>'content';
  if raw is null or length(raw)>1500000 or raw !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' then raise exception 'Evidencia no válida o demasiado grande';end if;
  insert into studio_access_private.equipment_incident_attachments(incident_id,actor,purpose,filename,content) values(p_incident,auth.uid(),p_purpose,left(coalesce(f->>'filename','Evidencia'),120),raw);
 end loop;
end $$;
revoke all on function studio_access_private.incident_attach(uuid,jsonb,text) from public,anon,authenticated;
create function studio_access_private.incident_v2_evidence(p_incident uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce((studio_access_private.equipment_caps()->>'access')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at) from studio_access_private.equipment_incident_attachments a where incident_id=p_incident),'[]');
end $$;
revoke all on function studio_access_private.incident_v2_evidence(uuid) from public,anon,authenticated;
grant execute on function studio_access_private.incident_v2_evidence(uuid) to authenticated;
create function public.incident_v2_evidence(p_incident uuid) returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.incident_v2_evidence(p_incident)$$;
revoke all on function public.incident_v2_evidence(uuid) from public,anon;
grant execute on function public.incident_v2_evidence(uuid) to authenticated;
create function studio_access_private.incident_action_title(k text) returns text language sql immutable set search_path='' as $$
select case k when 'diagnosis' then 'Diagnosticar equipo' when 'repair' then 'Gestionar reparación'
when 'repairing' then 'Dar seguimiento a reparación' when 'preventive' then 'Gestionar reparación preventiva'
when 'spare' then 'Gestionar adquisición de repuesto' when 'replacement' then 'Gestionar reposición del equipo'
when 'economic' then 'Gestionar recuperación del importe' when 'accessory' then 'Gestionar reposición del accesorio'
when 'limitations' then 'Solucionar limitaciones del equipo' when 'retirement' then 'Tramitar aprobación de baja' end
$$;
create function studio_access_private.incident_v2_register(p_item uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
<<registration>>
declare actor uuid:=auth.uid(); req uuid:=(p_data->>'operation_id')::uuid; old uuid; equipment studio_access_private.equipment_items%rowtype;
 incident uuid; prior studio_access_private.equipment_incidents%rowtype; ob jsonb; obligations jsonb:='[]'; typ text; task uuid; worker uuid; state text:=p_data->>'operational_state'; outcome text:=p_data->>'resulting_state'; due date; amount numeric; priority text; task_title text;
begin
 if actor is null or not (coalesce((studio_access_private.equipment_caps()->>'manage')::boolean,false) or studio_access_private.inventory_order_role('manager_general')) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 if req is null or length(p_data::text)>8000000 then raise exception 'Operación inválida'; end if;
 perform pg_advisory_xact_lock(hashtextextended(req::text,0));
 select result into old from studio_access_private.equipment_incident_operations where operation_id=req and equipment_incident_operations.actor=registration.actor and payload=p_data||jsonb_build_object('item',p_item);
 if found then return old; end if;
 if exists(select 1 from studio_access_private.equipment_incident_operations where operation_id=req) then raise exception 'Operación ya utilizada'; end if;
 if nullif(p_data->>'existing_incident','') is not null then perform 1 from studio_access_private.equipment_incidents where id=(p_data->>'existing_incident')::uuid for update;end if;
 select * into equipment from studio_access_private.equipment_items where id=p_item for update;
 if not found or equipment.quantity=equipment.retired then raise exception 'Equipo no disponible'; end if;
 if (p_data->>'detected_on')::date is null or (p_data->>'detected_on')::date>(now() at time zone 'America/Havana')::date then raise exception 'Fecha de detección inválida';end if;
 if coalesce((p_data->>'detection_only')::boolean,false) then
  if nullif(btrim(p_data->>'problem'),'') is null or nullif(btrim(p_data->>'responsible'),'') is null then raise exception 'Completa problema y responsable';end if;
  insert into studio_access_private.equipment_incidents(item_id,detected_on,project,responsible,problem,solution,status) values(p_item,(p_data->>'detected_on')::date,coalesce(p_data->>'project',''),p_data->>'responsible',p_data->>'problem','','detected') returning id into incident;
  perform studio_access_private.incident_attach(incident,p_data->'evidence','registration');
  update studio_access_private.equipment_items set condition='issue',updated_at=now() where id=p_item;
  insert into studio_access_private.equipment_incident_operations values(req,actor,incident,now(),p_data||jsonb_build_object('item',p_item));
  return incident;
 end if;
 if state is null or outcome is null or not ((state='active' and outcome in ('reviewed','repaired','cosmetic','limitations','preventive','economic','accessory')) or (state='inactive' and outcome in ('diagnosis','repair','repairing','spare','replacement','economic','retirement','retired'))) then raise exception 'Estado resultante inválido'; end if;
 if outcome='retired' and not (studio_access_private.is_owner() or studio_access_private.inventory_order_role('manager_general')) then raise exception 'Baja definitiva requiere aprobación' using errcode='42501'; end if;
 if nullif(btrim(p_data->>'problem'),'') is null or nullif(btrim(p_data->>'solution'),'') is null or nullif(btrim(p_data->>'responsible'),'') is null then raise exception 'Completa problema, solución y responsable'; end if;
 if jsonb_typeof(p_data->'obligations') is distinct from 'array' then raise exception 'Obligaciones inválidas'; end if;
 if studio_access_private.incident_action_title(outcome) is not null and not exists(select 1 from jsonb_array_elements(p_data->'obligations') o where o->>'kind'=outcome) then raise exception 'Falta seguimiento obligatorio'; end if;
 if nullif(p_data->>'existing_incident','') is not null then
  select * into prior from studio_access_private.equipment_incidents where id=(p_data->>'existing_incident')::uuid and item_id=p_item and workflow_version=1 and status in ('detected','review','repair') for update;
  if not found then raise exception 'Incidencia ya evaluada o no disponible';end if;
  incident:=prior.id;
  update studio_access_private.equipment_incidents set detected_on=(p_data->>'detected_on')::date,project=coalesce(p_data->>'project',''),responsible=p_data->>'responsible',problem=p_data->>'problem',solution=p_data->>'solution',status='resolved',workflow_version=2,operational_state=state,resulting_state=outcome where id=incident;
 else
  insert into studio_access_private.equipment_incidents(item_id,detected_on,project,responsible,problem,solution,status,workflow_version,operational_state,resulting_state)
  values(p_item,(p_data->>'detected_on')::date,coalesce(p_data->>'project',''),p_data->>'responsible',p_data->>'problem',p_data->>'solution','resolved',2,state,outcome) returning id into incident;
 end if;
 perform studio_access_private.incident_attach(incident,p_data->'evidence','registration');
 for ob in select value from jsonb_array_elements(p_data->'obligations') loop
  typ:=ob->>'kind'; task_title:=studio_access_private.incident_action_title(typ); due:=(ob->>'due_on')::date; priority:=coalesce(ob->>'priority','normal');
  if task_title is null or due is null or nullif(btrim(ob->>'description'),'') is null or priority not in ('normal','high','urgent','low','none') then raise exception 'Seguimiento incompleto'; end if;
  if exists(select 1 from jsonb_array_elements(obligations) x where x->>'kind'=typ) then raise exception 'Obligación duplicada'; end if;
  select user_id into worker from studio_access_private.work_plan_directory() where role_code='gestor_tecnico' order by user_id limit 1;
  if worker is null then raise exception 'No hay Gestor Técnico asignado'; end if;
  if typ='economic' then
   amount:=(ob->>'amount')::numeric;
   if amount is null or amount<=0 or amount>999999999999 or amount<>round(amount,2) or coalesce(ob->>'currency','') not in ('USD','CUP','EUR') or nullif(btrim(ob->>'payer'),'') is null then raise exception 'Reposición económica inválida'; end if;
  end if;
  insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,status,equipment_incident_id,equipment_item_id)
  values(worker,actor,actor,due,date_trunc('week',due::timestamp)::date,left(task_title||' · '||equipment.name,180),
  left(equipment.code||' · '||left(ob->>'description',1800)||E'\n/equipamiento.html?view=incidents&incident='||incident::text||E'\n/equipamiento.html?view=items&item='||p_item::text,3000),priority,'pending',incident,p_item) returning id into task;
  obligations:=obligations||jsonb_build_array(jsonb_build_object('kind',typ,'description',left(ob->>'description',2000),'due_on',due,'priority',priority,'notes',left(coalesce(ob->>'notes',''),2000),'followup_responsible',left(coalesce(nullif(ob->>'followup_responsible',''),'Gestor Técnico'),200),'payer',case when typ='economic' then left(ob->>'payer',200) end,'amount',case when typ='economic' then amount end,'currency',case when typ='economic' then ob->>'currency' end,'equipment_value',equipment.unit_value)||jsonb_build_object('worker_id',worker,'id',gen_random_uuid(),'task_id',task,'status',case when typ='economic' then 'approval' else 'pending' end,'recovered',0,'payments','[]'::jsonb));
 end loop;
 update studio_access_private.equipment_incidents set obligations=registration.obligations,status=case when jsonb_array_length(registration.obligations)>0 then 'repair' else 'resolved' end,
 history=case when prior.id is not null then jsonb_build_array(jsonb_build_object('at',prior.created_at,'action','legacy','note',prior.solution)) else '[]'::jsonb end||jsonb_build_array(jsonb_build_object('actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'at',now(),'action','registered','state',state,'result',outcome)),updated_at=now() where id=incident;
 update studio_access_private.equipment_items set condition=case when state='inactive' then 'maintenance' when exists(select 1 from studio_access_private.equipment_incidents i where i.item_id=p_item and i.id<>incident and ((i.workflow_version=1 and i.status<>'resolved') or (i.workflow_version=2 and i.operational_state='inactive'))) then 'maintenance' else 'good' end,updated_at=now() where id=p_item;
 insert into studio_access_private.equipment_incident_operations values(req,actor,incident,now(),p_data||jsonb_build_object('item',p_item));
 return incident;
end $$;
revoke all on function studio_access_private.incident_v2_register(uuid,jsonb) from public,anon,authenticated;
grant execute on function studio_access_private.incident_v2_register(uuid,jsonb) to authenticated;
create function public.incident_v2_register(p_item uuid,p_data jsonb) returns uuid language sql security invoker set search_path='' as $$select studio_access_private.incident_v2_register(p_item,p_data)$$;
revoke all on function public.incident_v2_register(uuid,jsonb) from public,anon;
grant execute on function public.incident_v2_register(uuid,jsonb) to authenticated;

-- Existing Finance authority is reused; no grant to the technical role to record money.
create function studio_access_private.incident_v2_caps() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('manage', auth.uid() is not null and coalesce((studio_access_private.equipment_caps()->>'manage')::boolean,false),
'approve', auth.uid() is not null and (studio_access_private.is_owner() or studio_access_private.inventory_order_role('manager_general')),
'finance', auth.uid() is not null and studio_access_private.fridge_manager())
$$;
create function studio_access_private.incident_v2_change(p_incident uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
<<change>>
declare actor uuid:=auth.uid(); caps jsonb:=studio_access_private.incident_v2_caps(); req uuid:=(p_data->>'operation_id')::uuid; inc studio_access_private.equipment_incidents%rowtype; ob jsonb; idx int; obs jsonb; kind text; action text:=p_data->>'action'; amount numeric; recovered numeric; newstate text; outcome text; note text:=btrim(coalesce(p_data->>'note','')); due date; old uuid; pending boolean; task_id uuid; event jsonb; worker uuid; title text; equipment studio_access_private.equipment_items%rowtype;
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
  kind:=p_data->>'kind';title:=studio_access_private.incident_action_title(kind);due:=(p_data->>'due_on')::date;
  if title is null or due is null or length(note) not between 1 and 2000 or coalesce(p_data->>'priority','normal') not in ('normal','high','urgent','low','none') then raise exception 'Obligación incompleta';end if;
  if exists(select 1 from jsonb_array_elements(obs) x where x->>'kind'=kind and x->>'status' not in ('resolved','paid','exempt')) then raise exception 'Ya existe una obligación pendiente de este tipo';end if;
  if kind='economic' then
   amount:=(p_data->>'amount')::numeric;
   if amount is null or amount<=0 or amount>999999999999 or amount<>round(amount,2) or coalesce(p_data->>'currency','') not in ('USD','CUP','EUR') or nullif(btrim(p_data->>'payer'),'') is null then raise exception 'Reposición económica inválida';end if;
  end if;
  select * into equipment from studio_access_private.equipment_items where id=inc.item_id;
  select user_id into worker from studio_access_private.work_plan_directory() where role_code='gestor_tecnico' order by user_id limit 1;
  if worker is null then raise exception 'No hay Gestor Técnico asignado';end if;
  insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,status,equipment_incident_id,equipment_item_id)
  values(worker,actor,actor,due,date_trunc('week',due::timestamp)::date,left(title||' · '||equipment.name,180),equipment.code||' · '||left(note,1800)||E'\n/equipamiento.html?view=incidents&incident='||p_incident::text||E'\n/equipamiento.html?view=items&item='||inc.item_id::text,coalesce(p_data->>'priority','normal'),'pending',p_incident,inc.item_id) returning id into task_id;
  ob:=jsonb_build_object('kind',kind,'description',note,'due_on',due,'priority',coalesce(p_data->>'priority','normal'),'notes',coalesce(p_data->>'notes',''),'followup_responsible',left(coalesce(nullif(p_data->>'followup_responsible',''),'Gestor Técnico'),200),'payer',case when kind='economic' then p_data->>'payer' end,'amount',amount,'currency',case when kind='economic' then p_data->>'currency' end,'equipment_value',equipment.unit_value,'id',gen_random_uuid(),'task_id',task_id,'worker_id',worker,'status',case when kind='economic' then 'approval' else 'pending' end,'recovered',0,'payments','[]'::jsonb);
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
  if ob->>'status' in ('resolved','paid','exempt') then raise exception 'Obligación ya resuelta'; end if;
  if action in ('approve','exempt') then
   if not coalesce((caps->>'approve')::boolean,false) or kind<>'economic' then raise exception 'Aprobación no autorizada' using errcode='42501';end if;
   if action='approve' and ob->>'status'<>'approval' then raise exception 'Compromiso ya aprobado';end if;
   if action='exempt' and length(note) not between 1 and 2000 then raise exception 'Indica motivo de exoneración';end if;
   ob:=ob||jsonb_build_object('status',case when action='approve' then 'pending' else 'exempt' end);
  elsif action='payment' then
   if not coalesce((caps->>'finance')::boolean,false) or kind<>'economic' then raise exception 'Solo Finanzas registra pagos' using errcode='42501';end if;
   if ob->>'status' not in ('pending','partial') then raise exception 'El compromiso requiere aprobación';end if;
   amount:=(p_data->>'amount')::numeric;recovered:=coalesce((ob->>'recovered')::numeric,0);
   if amount is null or amount<=0 or amount<>round(amount,2) or amount>(ob->>'amount')::numeric-recovered or p_data->>'currency' is distinct from ob->>'currency' or (p_data->>'date')::date is null or (p_data->>'date')::date>(now() at time zone 'America/Havana')::date then raise exception 'Pago inválido';end if;
   recovered:=recovered+amount;
   ob:=ob||jsonb_build_object('recovered',recovered,'status',case when recovered=(ob->>'amount')::numeric then 'paid' else 'partial' end,'payments',coalesce(ob->'payments','[]'::jsonb)||jsonb_build_array(jsonb_build_object('id',req,'amount',amount,'currency',ob->>'currency','date',p_data->>'date','note',note,'actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'at',now())));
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
   due:=(p_data->>'due_on')::date;
   if due is null or length(note) not between 1 and 2000 then raise exception 'Seguimiento incompleto';end if;
   ob:=ob||jsonb_build_object('due_on',due,'notes',note);
   update studio_access_private.work_plan_tasks set scheduled_on=due,week_start=date_trunc('week',due::timestamp)::date,progress_note=note,revision=revision+1,updated_at=now(),updated_by=actor where id=task_id;
  else raise exception 'Acción inválida';end if;
  obs:=jsonb_set(obs,array[idx::text],ob);
 end if;
 select exists(select 1 from jsonb_array_elements(obs) x where x->>'status' not in ('resolved','paid','exempt')) into pending;
 event:=jsonb_build_object('actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'at',now(),'action',action,'note',note,'obligation_id',p_data->>'obligation_id','state',newstate,'result',outcome);
 update studio_access_private.equipment_incidents set obligations=obs,operational_state=newstate,resulting_state=outcome,status=case when pending then 'repair' else 'resolved' end,archived_at=case when action='archive' then now() else inc.archived_at end,history=inc.history||jsonb_build_array(event),updated_at=now() where id=p_incident;
 if task_id is not null and ob->>'status' in ('resolved','paid','exempt') then
  update studio_access_private.work_plan_tasks set status='done',progress_note=left(coalesce(nullif(note,''),'Obligación resuelta'),2000),updated_at=now(),updated_by=actor,revision=revision+1 where id=task_id;
 end if;
 if action in ('resolve','add') then
  update studio_access_private.equipment_items set condition=case when exists(select 1 from studio_access_private.equipment_incidents i where i.item_id=inc.item_id and ((i.workflow_version=1 and i.status<>'resolved') or (i.workflow_version=2 and i.operational_state='inactive'))) then 'maintenance' else 'good' end,updated_at=now() where id=inc.item_id;
 end if;
 if action in ('payment','resolve','note','update','add') then perform studio_access_private.incident_attach(p_incident,p_data->'evidence',action);end if;
 insert into studio_access_private.equipment_incident_operations values(req,actor,p_incident,now(),p_data||jsonb_build_object('incident',p_incident));
 return p_incident;
end $$;
-- A work-plan checkbox cannot settle an independent obligation.
create function studio_access_private.incident_task_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.equipment_incident_id is null then if TG_OP='DELETE' then return old;end if;return new;end if;
 if TG_OP='DELETE' then raise exception 'La tarea vinculada conserva su historial';end if;
 if new.equipment_incident_id is distinct from old.equipment_incident_id or new.equipment_item_id is distinct from old.equipment_item_id or new.worker_id is distinct from old.worker_id or new.repeat_kind is distinct from old.repeat_kind then raise exception 'Gestiona esta tarea desde Incidencias';end if;
 if exists(select 1 from studio_access_private.equipment_incidents i cross join lateral jsonb_array_elements(i.obligations) o where i.id=old.equipment_incident_id and o->>'task_id'=old.id::text and ((new.status in ('done','cancelled','deleted') and o->>'status' not in ('resolved','paid','exempt')) or (new.status<>'done' and o->>'status' in ('resolved','paid','exempt')))) then raise exception 'Resuelve primero la obligación en Incidencias';end if;
 if TG_OP='DELETE' then return old;end if;return new;
end $$;
create trigger incident_task_guard before update or delete on studio_access_private.work_plan_tasks for each row execute function studio_access_private.incident_task_guard();
-- Prevent legacy incident transitions from closing a new workflow, and legacy item edits from reactivating inactive equipment.
create function studio_access_private.incident_legacy_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if old.workflow_version=2 and (new.status is distinct from old.status or new.solution is distinct from old.solution) and new.history is not distinct from old.history then raise exception 'Utiliza el nuevo seguimiento de incidencias';end if;
 return new;
end $$;
create trigger incident_legacy_guard before update on studio_access_private.equipment_incidents for each row execute function studio_access_private.incident_legacy_guard();
create function studio_access_private.incident_item_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from studio_access_private.equipment_incidents i where i.item_id=new.id and i.workflow_version=2 and i.operational_state='inactive') then new.condition:='maintenance';end if;
 return new;
end $$;
create trigger incident_item_guard before update of condition on studio_access_private.equipment_items for each row execute function studio_access_private.incident_item_guard();
revoke all on function studio_access_private.incident_v2_caps(),studio_access_private.incident_v2_change(uuid,jsonb),studio_access_private.incident_task_guard(),studio_access_private.incident_legacy_guard(),studio_access_private.incident_item_guard(),studio_access_private.incident_action_title(text) from public,anon,authenticated;
grant execute on function studio_access_private.incident_v2_caps(),studio_access_private.incident_v2_change(uuid,jsonb) to authenticated;
create function public.incident_v2_caps() returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.incident_v2_caps()$$;
create function public.incident_v2_change(p_incident uuid,p_data jsonb) returns uuid language sql security invoker set search_path='' as $$select studio_access_private.incident_v2_change(p_incident,p_data)$$;
revoke all on function public.incident_v2_caps(),public.incident_v2_change(uuid,jsonb) from public,anon;
grant execute on function public.incident_v2_caps(),public.incident_v2_change(uuid,jsonb) to authenticated;

do $migration$
declare definition text;
begin
 if to_regprocedure('studio_access_private.equipment_action(text,uuid,jsonb)') is null then return;end if;
 definition:=pg_get_functiondef('studio_access_private.equipment_action(text,uuid,jsonb)'::regprocedure);
 if strpos(definition,'where item_id=inc.item_id and status=''repair''')=0 or strpos(definition,'where item_id=inc.item_id and status<>''resolved''')=0 then raise exception 'Unexpected legacy incident definition';end if;
 execute replace(replace(definition,'where item_id=inc.item_id and status=''repair''','where item_id=inc.item_id and ((workflow_version=1 and status=''repair'') or (workflow_version=2 and operational_state=''inactive''))'),'where item_id=inc.item_id and status<>''resolved''','where item_id=inc.item_id and workflow_version=1 and status<>''resolved''');
end $migration$;
