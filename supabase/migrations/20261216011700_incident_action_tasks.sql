-- Action tasks complement the existing technical follow-up and signed cash tasks.
alter table studio_access_private.work_plan_tasks
 add column incident_action text,
 add column incident_action_key uuid,
 add constraint incident_action_link check (
 (incident_action is null and incident_action_key is null) or
 (incident_action is not null and incident_action_key is not null and equipment_incident_id is not null and area_debt_id is null
 and incident_action in ('evaluate','economic_approve','retirement_authorise','destination_approve','physical_receive')));
create unique index work_plan_pending_incident_action on studio_access_private.work_plan_tasks
 (equipment_incident_id,incident_action_key,incident_action) where incident_action is not null and status in ('pending','in_progress');

CREATE OR REPLACE FUNCTION studio_access_private.incident_task_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if tg_op='UPDATE' and (new.incident_action is distinct from old.incident_action or new.incident_action_key is distinct from old.incident_action_key) then
  raise exception 'El vínculo de la acción no se puede modificar';
 end if;
 if tg_op='UPDATE' and old.incident_action is not null and
 (new.title is distinct from old.title or new.description is distinct from old.description or
 (new.status is distinct from old.status and (old.status not in ('pending','in_progress') or
 (new.status not in ('pending','in_progress') and pg_trigger_depth()<2)))) then
  raise exception 'Resuelve la acción desde la ficha de la incidencia';
 end if;
 if old.equipment_incident_id is null then if TG_OP='DELETE' then return old;end if;return new;end if;
 if TG_OP='DELETE' then raise exception 'La tarea vinculada conserva su historial';end if;
 if new.equipment_incident_id is distinct from old.equipment_incident_id or new.equipment_item_id is distinct from old.equipment_item_id or new.worker_id is distinct from old.worker_id or new.repeat_kind is distinct from old.repeat_kind then raise exception 'Gestiona esta tarea desde Incidencias';end if;
 if exists(select 1 from studio_access_private.equipment_incidents i cross join lateral jsonb_array_elements(i.obligations) o where i.id=old.equipment_incident_id and o->>'task_id'=old.id::text and ((new.status in ('done','cancelled','deleted') and not (o->>'status' in ('resolved','paid','exempt','rejected'))) or (new.status<>'done' and (o->>'status' in ('resolved','paid','exempt','rejected'))))) then raise exception 'Resuelve primero la obligación en Incidencias';end if;
 if TG_OP='DELETE' then return old;end if;return new;
end $function$

;
CREATE OR REPLACE FUNCTION studio_access_private.incident_task_followup(p_incident uuid, p_task uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or not coalesce((studio_access_private.equipment_caps()->>'access')::boolean,false) then
  raise exception 'Acceso no autorizado' using errcode='42501';
 end if;
 select jsonb_build_object('incident',to_jsonb(i),'equipment',jsonb_build_object(
  'id',p.id,'code',p.code,'name',p.name,'category',p.category,'unit_value',p.unit_value,
  'has_photo',nullif(p.photo,'') is not null))
 into result from studio_access_private.equipment_incidents i
 join studio_access_private.equipment_items p on p.id=i.item_id
 where i.id=p_incident and i.workflow_version=2 and exists(
  select 1 from jsonb_array_elements(i.obligations) o where o->>'task_id'=p_task::text or exists (select 1 from studio_access_private.work_plan_tasks t where t.id=p_task and t.equipment_incident_id=i.id and t.incident_action_key::text=o->>'id' and t.status in ('pending','in_progress') and i.archived_at is null));
 if result is null then raise exception 'La incidencia vinculada a esta tarea ya no está disponible'; end if;
 return result;
end $function$

;
CREATE OR REPLACE FUNCTION studio_access_private.incident_retirement_review(p_incident uuid, p_obligation uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb; caps jsonb:=studio_access_private.incident_v2_caps();
begin
 if auth.uid() is null or not (coalesce((caps->>'retirement_approve')::boolean,false) or coalesce((caps->>'destination_manager')::boolean,false)) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 select jsonb_build_object('incident',to_jsonb(i),'equipment',jsonb_build_object('id',p.id,'code',p.code,'name',p.name,'category',p.category,'unit_value',p.unit_value,'has_photo',nullif(p.photo,'') is not null)) into result
 from studio_access_private.equipment_incidents i join studio_access_private.equipment_items p on p.id=i.item_id cross join lateral jsonb_array_elements(i.obligations) o
 where i.id=p_incident and i.workflow_version=2 and i.archived_at is null and o->>'id'=p_obligation::text and ((o->>'kind'='retirement' and o->>'status'='pending'
 and ((coalesce(o->>'retirement_stage','requested')='requested' and coalesce((caps->>'retirement_approve')::boolean,false)) or (o->>'retirement_stage'='handed_over' and coalesce((caps->>'destination_manager')::boolean,false))))
 or (o->>'kind'='economic' and o->>'status'='destination_pending' and o->'destination' is null
 and (o->>'amount')::numeric=(o->>'recovered')::numeric and studio_access_private.area_debt_cash_due(o)=0 and
 ((o#>>'{destination_plan,stage}'='proposed' and coalesce((caps->>'destination_chief')::boolean,false)) or
 (o#>>'{destination_plan,stage}'='approved' and o#>>'{destination_plan,kind}'='retire' and coalesce((caps->>'destination_manager')::boolean,false)))));
 if result is null then raise exception 'La solicitud ya no está pendiente para este perfil';end if;return result;
end $function$

;
-- Reconcile active actions under the parent row lock. The proposal can be repeated after rejection.
create or replace function studio_access_private.notify_retirement_request()
returns trigger language plpgsql security definer set search_path='' as $fn$
declare
 ob jsonb; prior jsonb; stage text; kind text; recipient uuid; role_needed text;
 label text; detail text; subject uuid; code_name text; equipment_name text;
 actor uuid:=coalesce(auth.uid(),new.created_by); day_local date:=(now() at time zone 'America/Havana')::date;
 desired jsonb:='{}'; next_id uuid; old_obs jsonb:='[]'; tech_label text; tech_task uuid;
begin
 if tg_op='UPDATE' then old_obs:=old.obligations; end if;
 select e.name,e.code into equipment_name,code_name from studio_access_private.equipment_items e where e.id=new.item_id;
 if new.archived_at is null then
 for ob in select value from jsonb_array_elements(case
  when new.workflow_version=1 and new.status in ('detected','review') then jsonb_build_array(jsonb_build_object('kind','evaluate','id',new.id))
  when new.workflow_version=2 then new.obligations else '[]'::jsonb end)
 loop
  kind:=ob->>'kind';
  if kind not in ('economic','retirement','evaluate') or ob->>'id' is null then continue;end if;
  subject:=(ob->>'id')::uuid;
  select x into prior from jsonb_array_elements(old_obs) x where x->>'id'=subject::text;
  stage:=null;tech_label:=null;role_needed:='jefe_audiovisuales';
  if kind='evaluate' then stage:='evaluate';role_needed:='gestor_tecnico';
  elsif kind='economic' and ob->>'status'='approval' then stage:='economic_approve';
  elsif kind='retirement' and ob->>'status'='pending' then
   if coalesce(ob->>'retirement_stage','requested')='requested' then stage:='retirement_authorise';
   elsif ob->>'retirement_stage'='handed_over' then stage:='physical_receive';role_needed:='manager_general';end if;
  elsif kind='economic' and ob->>'status'='destination_pending' and ob->'destination' is null
    and (ob->>'recovered')::numeric=(ob->>'amount')::numeric and studio_access_private.area_debt_cash_due(ob)=0 then
   if ob#>>'{destination_plan,stage}'='proposed' then stage:='destination_approve';
   elsif ob#>>'{destination_plan,stage}'='approved' then
    if ob#>>'{destination_plan,kind}'='retire' then stage:='physical_receive';role_needed:='manager_general';
    elsif ob#>>'{destination_plan,kind}'='deliver' then tech_label:='Entregar equipo al pagador';end if;
   else tech_label:='Definir destino del equipo';end if;
  end if;
  if tech_label is not null and (prior->'destination_plan' is distinct from ob->'destination_plan' or prior->>'status' is distinct from ob->>'status' or studio_access_private.area_debt_cash_due(prior)>0) then
   tech_task:=(ob->>'task_id')::uuid;
   update studio_access_private.work_plan_tasks set scheduled_on=day_local,week_start=date_trunc('week',day_local::timestamp)::date,
    title=left(tech_label||' · '||equipment_name,180),revision=revision+1,updated_at=now(),updated_by=actor
   where id=tech_task and equipment_incident_id=new.id and status in ('pending','in_progress') returning worker_id into recipient;
   if found then perform studio_access_private.management_notice(array[recipient],tech_label,left(code_name||' · '||equipment_name,240),'/plan-trabajo.html?task='||tech_task::text);end if;
  end if;
  if stage is null then continue;end if;
  desired:=desired||jsonb_build_object(subject::text,stage);
  if exists(select 1 from studio_access_private.work_plan_tasks t where t.equipment_incident_id=new.id and t.incident_action_key=subject and t.incident_action=stage and t.status in ('pending','in_progress')) then continue;end if;
  select d.user_id into recipient from studio_access_private.work_plan_directory() d where d.role_code=role_needed order by d.user_id limit 1;
  if recipient is null then raise exception 'Falta el responsable de la acción (%)',role_needed;end if;
  label:=case stage when 'evaluate' then 'Evaluar incidencia' when 'economic_approve' then 'Aprobar reposición económica'
   when 'physical_receive' then 'Firmar recepción física del equipo' else 'Autorizar baja' end;
  detail:=case stage when 'destination_approve' then concat(case when ob#>>'{destination_plan,kind}'='deliver' then 'Entrega al pagador' else 'Entrega al Manager General' end,' · ',ob#>>'{destination_plan,note}')
   when 'economic_approve' then concat(ob->>'payer',' · ',ob->>'amount',' ',ob->>'currency')
   when 'physical_receive' then 'Firma únicamente tras recibir físicamente el equipo.'
   else new.problem end;
  insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,status,equipment_incident_id,equipment_item_id,incident_action_key,incident_action)
  values(recipient,coalesce(actor,recipient),coalesce(actor,recipient),day_local,date_trunc('week',day_local::timestamp)::date,left(label||' · '||equipment_name,180),
   left(concat(code_name,' · ',detail),3000),coalesce(ob->>'priority','normal'),'pending',new.id,new.item_id,subject,stage)
  on conflict (equipment_incident_id,incident_action_key,incident_action) where incident_action is not null and status in ('pending','in_progress') do nothing returning id into next_id;
  if found then
   perform studio_access_private.management_notice(array[recipient],label,left(concat(code_name,' · ',equipment_name,' · ',detail),250),'/plan-trabajo.html?task='||next_id::text);
  end if;
 end loop;
 end if;
 update studio_access_private.work_plan_tasks t set
  status=case when new.archived_at is not null or (t.incident_action<>'evaluate' and not exists(select 1 from jsonb_array_elements(new.obligations) x where x->>'id'=t.incident_action_key::text)) then 'cancelled' else 'done' end,
  progress_note=case when new.archived_at is not null then 'Incidencia archivada' when new.history->-1->>'action' in ('destination_reject','retirement_reject','reject') then 'Solicitud rechazada' when t.incident_action='evaluate' then 'Evaluación registrada' when t.incident_action='physical_receive' then 'Recepción física registrada' else 'Solicitud resuelta' end,
  revision=t.revision+1,updated_at=now(),updated_by=coalesce(actor,t.updated_by)
 where t.equipment_incident_id=new.id and t.incident_action is not null and t.status in ('pending','in_progress')
 and (desired->>(t.incident_action_key::text)) is distinct from t.incident_action;
 return new;
end $fn$;
drop trigger notify_retirement_request on studio_access_private.equipment_incidents;
create trigger notify_retirement_request after insert or update of status,obligations,archived_at on studio_access_private.equipment_incidents
 for each row execute function studio_access_private.notify_retirement_request();

CREATE OR REPLACE FUNCTION studio_access_private.sync_area_debt_tasks()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ob jsonb; chief uuid; actor uuid:=coalesce(auth.uid(),new.created_by); debt uuid; item_name text; item_code text; rem numeric; cash_due numeric; total numeric; rec numeric; st text; task_title text; task_note text; v_due date; v_today date:=(now() at time zone 'America/Havana')::date; v_priority text;
begin
 if new.workflow_version<>2 then return new; end if;
 select user_id into chief from studio_access_private.work_plan_directory() where role_code='jefe_audiovisuales' order by user_id limit 1;
 select name,code into item_name,item_code from studio_access_private.equipment_items where id=new.item_id;
 for ob in select value from jsonb_array_elements(new.obligations) where value->>'kind'='economic' and value->>'id' is not null loop
  debt:=(ob->>'id')::uuid; st:=ob->>'status'; total:=(ob->>'amount')::numeric; rec:=coalesce((ob->>'recovered')::numeric,0); rem:=greatest(0,total-rec);cash_due:=studio_access_private.area_debt_cash_due(ob);
  v_due:=nullif(ob->>'due_on','')::date;v_priority:=coalesce(ob->>'priority','normal');
  if st in ('pending','partial') and rem>0 and chief is not null then
   task_title:=left('Cobrar '||to_char(rem,'FM999999999999990.00')||' '||(ob->>'currency')||' a '||coalesce(ob->>'payer','Sin responsable')||' · '||item_name,180);
   task_note:=left(item_code||' · Reposición económica: '||coalesce(ob->>'description','')||'. Fecha límite de la deuda: '||coalesce(to_char(v_due,'DD/MM/YYYY'),'Sin fecha límite')||'. Registra los cobros y la firma del trabajador en Deudas del área.',2000);
   insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,status,area_debt_id,area_debt_stage)
   values(chief,actor,actor,null,date_trunc('week',v_today::timestamp)::date,task_title,task_note,v_priority,'pending',debt,'collect')
   on conflict (area_debt_id,area_debt_stage) where area_debt_id is not null do update set title=excluded.title,description=excluded.description,updated_by=actor,updated_at=now(),revision=work_plan_tasks.revision+1
   where work_plan_tasks.title is distinct from excluded.title or work_plan_tasks.description is distinct from excluded.description;
  elsif st in ('destination_pending','paid','exempt','rejected','resolved') then
   update studio_access_private.work_plan_tasks set status=case when st in ('exempt','rejected') then 'cancelled' else 'done' end,progress_note=case when st in ('exempt','rejected') then 'Compromiso exonerado o rechazado.' else 'Importe cobrado en su totalidad.' end,updated_by=actor,updated_at=now(),revision=revision+1 where area_debt_id=debt and area_debt_stage='collect' and status not in ('done','cancelled');
  end if;
  if st='destination_pending' and rem=0 and cash_due>0 and chief is not null then
   task_title:=left('Entregar '||to_char(cash_due,'FM999999999999990.00')||' '||(ob->>'currency')||' de deuda de '||coalesce(ob->>'payer','Sin responsable')||' al Manager General',180);
   task_note:=left(item_code||' · '||item_name||' · Entrega del importe cobrado por reposición económica. Solicita la firma presencial del Manager General en este dispositivo y registra la entrega.',2000);
   insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,status,area_debt_id,area_debt_stage)
   values(chief,actor,actor,v_today,date_trunc('week',v_today::timestamp)::date,task_title,task_note,v_priority,'pending',debt,'handover')
   on conflict (area_debt_id,area_debt_stage) where area_debt_id is not null do update set description=excluded.description,updated_at=now(),updated_by=actor,revision=work_plan_tasks.revision+1 where work_plan_tasks.status='pending' and work_plan_tasks.description is distinct from excluded.description;
  elsif ob->'area_handover' is not null and cash_due=0 then
   update studio_access_private.work_plan_tasks set status='done',progress_note='Recepción confirmada por el Manager General con firma.',updated_by=actor,updated_at=now(),revision=revision+1 where area_debt_id=debt and area_debt_stage='handover' and status<>'done';
  end if;
  -- Technical task tracks the actual responsible party and remains open through physical disposition.
  if st in ('pending','partial','destination_pending') then
   task_note:=case when st in ('pending','partial') then 'Cobro a cargo del Jefe de Área · saldo por cobrar: '||to_char(rem,'FM999999999999990.00')||' '||(ob->>'currency')
    when ob->'destination' is not null then 'Baja física registrada · pendiente recepción del efectivo por Manager General'
    when ob->'destination_plan'->>'stage'='proposed' then 'Pendiente autorización de baja por Jefe de Área'
    when ob->'destination_plan'->>'stage'='approved' then case when ob->'destination_plan'->>'kind'='retire' then 'Pendiente recepción física firmada por Manager General' else 'Pendiente entrega firmada al trabajador que pagó' end
    else 'Entrega económica completada · definir destino del equipo' end;
   if st='destination_pending' and cash_due>0 then task_note:='Efectivo bajo custodia del Jefe de Área · pendiente de entrega firmada al Manager General';end if;
   update studio_access_private.work_plan_tasks set title=case when st='destination_pending' then left((case when cash_due>0 then 'Seguimiento de entrega económica' when ob#>>'{destination_plan,stage}'='approved' and ob#>>'{destination_plan,kind}'='deliver' then 'Entregar equipo al pagador'
    when ob->'destination_plan'->>'stage' in ('approved','proposed') then 'Seguimiento del destino' else 'Definir destino del equipo' end)||' · '||item_name,180) else title end,status=case when status='done' then 'pending' else status end,progress_note=task_note,updated_at=now(),updated_by=actor,revision=revision+1 where id=(ob->>'task_id')::uuid and (progress_note is distinct from task_note or status='done');
  elsif st='paid' then
   update studio_access_private.work_plan_tasks set status='done',progress_note='Reposición y destino del equipo finalizados.',updated_at=now(),updated_by=actor,revision=revision+1 where id=(ob->>'task_id')::uuid and status<>'done';
  end if;
 end loop;
 return new;
end $function$

;
-- Reject a stale decision if a rejected proposal has since been resubmitted.
do $migration$
declare src text; needle text:=$check$if ob->'destination_plan'->>'stage' is distinct from 'proposed' then$check$;
begin
 select pg_get_functiondef('studio_access_private.incident_v2_change(uuid,jsonb)'::regprocedure) into src;
 if position(needle in src)=0 then raise exception 'Revisar versión de incident_v2_change'; end if;
 execute replace(src,needle,$check$if p_data ? 'proposal_at' and p_data->>'proposal_at' is distinct from ob#>>'{destination_plan,proposed_at}' then
     raise exception 'La propuesta cambió. Abre la solicitud actual antes de decidir.';
    end if;
    $check$||needle);
end $migration$;
