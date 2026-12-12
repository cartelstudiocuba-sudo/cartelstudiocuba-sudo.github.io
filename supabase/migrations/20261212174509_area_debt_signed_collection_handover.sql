-- Signed custody ledger: collection by the audiovisual chief and receipt by the Manager General.
alter table studio_access_private.work_plan_tasks add column area_debt_id uuid, add column area_debt_stage text;
alter table studio_access_private.work_plan_tasks add constraint area_debt_stage_valid check ((area_debt_id is null and area_debt_stage is null) or (area_debt_id is not null and area_debt_stage in ('collect','handover')));
create unique index work_plan_area_debt_stage_unique on studio_access_private.work_plan_tasks(area_debt_id,area_debt_stage) where area_debt_id is not null;
create table studio_access_private.area_debt_evidence(
 operation_id uuid primary key, incident_id uuid not null references studio_access_private.equipment_incidents(id), obligation_id uuid not null,
 stage text not null check(stage in ('collect','handover')), amount numeric not null check(amount>0 and amount=round(amount,2)), currency text not null check(currency in ('USD','CUP','EUR')),
 actor uuid not null, actor_name text not null, signer text not null, signature text not null, recorded_at timestamptz not null default now()
);
create unique index area_debt_one_handover on studio_access_private.area_debt_evidence(obligation_id) where stage='handover';
create index area_debt_evidence_obligation on studio_access_private.area_debt_evidence(obligation_id);
alter table studio_access_private.area_debt_evidence enable row level security;
revoke all on studio_access_private.area_debt_evidence from public,anon,authenticated;

create function studio_access_private.area_debt_cash_due(ob jsonb) returns numeric language sql immutable set search_path='' as $$
 select greatest(0,coalesce((ob->>'area_collected')::numeric,0)-coalesce((ob->'area_handover'->>'amount')::numeric,0))
$$;
revoke all on function studio_access_private.area_debt_cash_due(jsonb) from public,anon,authenticated;

-- Tasks are keyed to the obligation, not to a mutable title. Existing technical task remains separate.
create function studio_access_private.sync_area_debt_tasks() returns trigger language plpgsql security definer set search_path='' as $$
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
   task_note:=left(item_code||' · Reposición económica: '||coalesce(ob->>'description','')||'. Registra los cobros y la firma del trabajador en Deudas del área.',2000);
   insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,status,area_debt_id,area_debt_stage)
   values(chief,actor,actor,v_due,date_trunc('week',coalesce(v_due,v_today)::timestamp)::date,task_title,task_note,v_priority,'pending',debt,'collect')
   on conflict (area_debt_id,area_debt_stage) where area_debt_id is not null do update set title=excluded.title,description=excluded.description,updated_by=actor,updated_at=now(),revision=work_plan_tasks.revision+1
   where work_plan_tasks.title is distinct from excluded.title or work_plan_tasks.description is distinct from excluded.description;
  elsif st in ('destination_pending','paid','exempt','rejected','resolved') then
   update studio_access_private.work_plan_tasks set status=case when st in ('exempt','rejected') then 'cancelled' else 'done' end,progress_note=case when st in ('exempt','rejected') then 'Compromiso exonerado o rechazado.' else 'Importe cobrado en su totalidad.' end,updated_by=actor,updated_at=now(),revision=revision+1 where area_debt_id=debt and area_debt_stage='collect' and status not in ('done','cancelled');
  end if;
  if st='destination_pending' and rem=0 and cash_due>0 and chief is not null then
   task_title:=left('Entregar '||to_char(cash_due,'FM999999999999990.00')||' '||(ob->>'currency')||' de deuda de '||coalesce(ob->>'payer','Sin responsable')||' al Manager General',180);
   task_note:=left(item_code||' · '||item_name||' · Entrega del importe cobrado por reposición económica. El Manager General debe confirmar la recepción con su firma.',2000);
   insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,status,area_debt_id,area_debt_stage)
   values(chief,actor,actor,v_today,date_trunc('week',v_today::timestamp)::date,task_title,task_note,v_priority,'pending',debt,'handover')
   on conflict (area_debt_id,area_debt_stage) where area_debt_id is not null do nothing;
  elsif ob->'area_handover' is not null and cash_due=0 then
   update studio_access_private.work_plan_tasks set status='done',progress_note='Recepción confirmada por el Manager General con firma.',updated_by=actor,updated_at=now(),revision=revision+1 where area_debt_id=debt and area_debt_stage='handover' and status<>'done';
  end if;
  -- The technical recovery task has fulfilled its purpose once the worker's debt is fully paid.
  if st='destination_pending' and rem=0 and coalesce((ob->>'area_collected')::numeric,0)>0 then
   update studio_access_private.work_plan_tasks set status='done',progress_note='Importe cobrado íntegramente. La entrega y el destino del equipo se gestionan por separado.',updated_by=actor,updated_at=now(),revision=revision+1 where id=(ob->>'task_id')::uuid and status<>'done';
  end if;
 end loop;
 return new;
end $$;
revoke all on function studio_access_private.sync_area_debt_tasks() from public,anon,authenticated;

create function studio_access_private.area_debt_task_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare ob jsonb; st text; terminal boolean;
begin
 if old.area_debt_id is null then if tg_op='DELETE' then return old;end if;return new;end if;
 if tg_op='DELETE' then raise exception 'La tarea de cobro conserva su historial';end if;
 if new.area_debt_id is distinct from old.area_debt_id or new.area_debt_stage is distinct from old.area_debt_stage or new.worker_id is distinct from old.worker_id or new.repeat_kind is distinct from old.repeat_kind then raise exception 'Gestiona la deuda desde Deudas del área';end if;
 select o into ob from studio_access_private.equipment_incidents i cross join lateral jsonb_array_elements(i.obligations) o where o->>'id'=old.area_debt_id::text limit 1;
 st:=ob->>'status';
 terminal:=case when old.area_debt_stage='collect' then coalesce((ob->>'recovered')::numeric,0)>=(ob->>'amount')::numeric or st in ('exempt','rejected','resolved') else ob->'area_handover' is not null and studio_access_private.area_debt_cash_due(ob)=0 end;
 if (new.status='done' and not coalesce(terminal,false)) or (new.status in ('cancelled','deleted') and not (new.status='cancelled' and old.area_debt_stage='collect' and st in ('exempt','rejected'))) or (old.status in ('done','cancelled') and new.status<>old.status) then raise exception 'Completa esta etapa registrando el cobro o la recepción firmada en Deudas del área';end if;
 return new;
end $$;
revoke all on function studio_access_private.area_debt_task_guard() from public,anon,authenticated;
create trigger area_debt_task_guard before update or delete on studio_access_private.work_plan_tasks for each row execute function studio_access_private.area_debt_task_guard();

create function studio_access_private.area_debt_record(p_incident uuid,p_obligation uuid,p_operation uuid,p_stage text,p_amount numeric,p_signature text) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); manager boolean:=coalesce(studio_access_private.inventory_order_role('manager_general'),false); chief boolean:=coalesce(studio_access_private.inventory_order_role('jefe_audiovisuales'),false); inc studio_access_private.equipment_incidents%rowtype; ob jsonb; idx int; prior studio_access_private.area_debt_evidence%rowtype; actor_name text; signer text; paid numeric; cash_due numeric; png bytea; at_date date:=(now() at time zone 'America/Havana')::date;
begin
 if actor is null or not ((p_stage='collect' and chief) or (p_stage='handover' and manager)) then raise exception 'Acceso no autorizado para esta etapa' using errcode='42501';end if;
 if p_operation is null or p_obligation is null or p_amount is null or p_amount<=0 or p_amount>999999999999 or p_amount<>round(p_amount,2) or p_signature is null or length(p_signature) not between 150 and 350000 or p_signature !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$' then raise exception 'Importe o firma inválida';end if;
 png:=decode(substr(p_signature,23),'base64');
 if length(png)<100 or substring(png from 1 for 24)<>decode('89504e470d0a1a0a0000000d4948445200000280000000dc','hex') or substring(png from length(png)-11 for 12)<>decode('0000000049454e44ae426082','hex') then raise exception 'La firma debe proceder del área de firma manuscrita';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_operation::text,0));
 select * into prior from studio_access_private.area_debt_evidence where operation_id=p_operation;
 if found then
  if prior.actor is distinct from actor or prior.incident_id is distinct from p_incident or prior.obligation_id is distinct from p_obligation or prior.stage is distinct from p_stage or prior.amount is distinct from p_amount or prior.signature is distinct from p_signature then raise exception 'La operación ya está registrada con otros datos';end if;
  return p_obligation;
 end if;
 select * into inc from studio_access_private.equipment_incidents where id=p_incident and workflow_version=2 and archived_at is null for update;
 if not found then raise exception 'Deuda no disponible';end if;
 select value,ordinality::int-1 into ob,idx from jsonb_array_elements(inc.obligations) with ordinality where value->>'id'=p_obligation::text and value->>'kind'='economic';
 if not found or ob->>'currency' not in ('USD','CUP','EUR') then raise exception 'Deuda no disponible';end if;
 paid:=coalesce((ob->>'recovered')::numeric,0);cash_due:=studio_access_private.area_debt_cash_due(ob);actor_name:=studio_access_private.inventory_actor_name();
 if p_stage='collect' then
  if ob->>'status' not in ('pending','partial') or p_amount>(ob->>'amount')::numeric-paid then raise exception 'El importe supera el saldo pendiente o la deuda no está aprobada';end if;
  signer:=ob->>'payer';if nullif(btrim(signer),'') is null then raise exception 'No hay responsable del pago';end if;
  paid:=paid+p_amount;
  ob:=ob||jsonb_build_object('recovered',paid,'area_collected',coalesce((ob->>'area_collected')::numeric,0)+p_amount,'status',case when paid=(ob->>'amount')::numeric then 'destination_pending' else 'partial' end,'payments',coalesce(ob->'payments','[]'::jsonb)||jsonb_build_array(jsonb_build_object('id',p_operation,'amount',p_amount,'currency',ob->>'currency','date',at_date,'method','cash','source','area_chief','actor',actor,'actor_name',actor_name,'at',now())));
 else
  if ob->>'status'<>'destination_pending' or paid<>(ob->>'amount')::numeric or cash_due<=0 or p_amount<>cash_due or ob->'area_handover' is not null then raise exception 'Solo se confirma la entrega íntegra del efectivo cobrado, después de liquidar el saldo';end if;
  signer:=actor_name;
  ob:=ob||jsonb_build_object('area_handover',jsonb_build_object('id',p_operation,'amount',p_amount,'date',at_date,'actor',actor,'actor_name',actor_name,'at',now()));
 end if;
 insert into studio_access_private.area_debt_evidence(operation_id,incident_id,obligation_id,stage,amount,currency,actor,actor_name,signer,signature) values(p_operation,p_incident,p_obligation,p_stage,p_amount,ob->>'currency',actor,actor_name,signer,p_signature);
 update studio_access_private.equipment_incidents set obligations=jsonb_set(inc.obligations,array[idx::text],ob),history=inc.history||jsonb_build_array(jsonb_build_object('actor',actor,'actor_name',actor_name,'at',now(),'action',case when p_stage='collect' then 'payment' else 'area_handover' end,'obligation_id',p_obligation,'note',case when p_stage='collect' then 'Cobro firmado por el trabajador' else 'Entrega recibida y firmada por el Manager General' end)),updated_at=now() where id=p_incident;
 return p_obligation;
end $$;
revoke all on function studio_access_private.area_debt_record(uuid,uuid,uuid,text,numeric,text) from public,anon,authenticated;
grant execute on function studio_access_private.area_debt_record(uuid,uuid,uuid,text,numeric,text) to authenticated;
create function public.area_debt_record(p_incident uuid,p_obligation uuid,p_operation uuid,p_stage text,p_amount numeric,p_signature text) returns uuid language sql security invoker set search_path='' as $$select studio_access_private.area_debt_record(p_incident,p_obligation,p_operation,p_stage,p_amount,p_signature)$$;
revoke all on function public.area_debt_record(uuid,uuid,uuid,text,numeric,text) from public,anon,authenticated;
grant execute on function public.area_debt_record(uuid,uuid,uuid,text,numeric,text) to authenticated;
CREATE OR REPLACE FUNCTION studio_access_private.incident_task_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if old.equipment_incident_id is null then if TG_OP='DELETE' then return old;end if;return new;end if;
 if TG_OP='DELETE' then raise exception 'La tarea vinculada conserva su historial';end if;
 if new.equipment_incident_id is distinct from old.equipment_incident_id or new.equipment_item_id is distinct from old.equipment_item_id or new.worker_id is distinct from old.worker_id or new.repeat_kind is distinct from old.repeat_kind then raise exception 'Gestiona esta tarea desde Incidencias';end if;
 if exists(select 1 from studio_access_private.equipment_incidents i cross join lateral jsonb_array_elements(i.obligations) o where i.id=old.equipment_incident_id and o->>'task_id'=old.id::text and ((new.status in ('done','cancelled','deleted') and not (o->>'status' in ('resolved','paid','exempt','rejected') or (o->>'kind'='economic' and o->>'status'='destination_pending' and coalesce((o->>'area_collected')::numeric,0)>0 and (o->>'recovered')::numeric=(o->>'amount')::numeric))) or (new.status<>'done' and (o->>'status' in ('resolved','paid','exempt','rejected') or (o->>'kind'='economic' and o->>'status'='destination_pending' and coalesce((o->>'area_collected')::numeric,0)>0 and (o->>'recovered')::numeric=(o->>'amount')::numeric))))) then raise exception 'Resuelve primero la obligación en Incidencias';end if;
 if TG_OP='DELETE' then return old;end if;return new;
end $function$
;
CREATE OR REPLACE FUNCTION studio_access_private.incident_v2_change(p_incident uuid, p_data jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   if action='exempt' and studio_access_private.area_debt_cash_due(ob)>0 then raise exception 'Hay dinero cobrado pendiente de entrega; no se puede exonerar';end if;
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
   if studio_access_private.area_debt_cash_due(ob)>0 then raise exception 'El Manager General debe confirmar la recepción del dinero en Deudas del área';end if;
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
   if not (ob ? 'initial_notes') and not exists(
    select 1 from jsonb_array_elements(inc.history) h
    where h->>'action'='update' and h->>'obligation_id'=ob->>'id'
   ) then
    ob:=ob||jsonb_build_object('initial_notes',coalesce(ob->>'notes',''));
   end if;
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
end $function$
;
CREATE OR REPLACE FUNCTION studio_access_private.area_debts()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare av boolean:=coalesce(studio_access_private.inventory_order_role('jefe_audiovisuales'),false);
 gr boolean:=coalesce(studio_access_private.inventory_order_role('jefe_grafica'),false);
 admin boolean:=coalesce(studio_access_private.is_owner(),false) or coalesce(studio_access_private.inventory_order_role('manager_general'),false);
 records jsonb:='[]';
begin
 if auth.uid() is null or not (av or gr or admin) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 -- The equipment inventory is exclusively audiovisual. Never expose it to graphics-only chiefs.
 if av or admin then
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',o->>'id','type','economic','area','Audiovisual','title',p.name,'code',p.code,
 'item_id',p.id,'incident_id',i.id,'payer',o->>'payer','currency',o->>'currency',
 'amount',(o->>'amount')::numeric,'paid',coalesce((o->>'recovered')::numeric,0),
 'status',o->>'status','cash_in_custody',studio_access_private.area_debt_cash_due(o),'area_collected',coalesce((o->>'area_collected')::numeric,0),'handover',o->'area_handover','date',i.detected_on,'due',o->>'due_on','project',i.project,
 'problem',i.problem,'solution',i.solution,'agreement',o->>'description',
 'evidence',coalesce((select jsonb_agg(jsonb_build_object('id',e.operation_id,'stage',e.stage,'amount',e.amount,'actor',e.actor_name,'signer',e.signer,'at',e.recorded_at) order by e.recorded_at) from studio_access_private.area_debt_evidence e where e.obligation_id=(o->>'id')::uuid),'[]'::jsonb),'payments',coalesce((select jsonb_agg(jsonb_build_object('date',pay->>'date','amount',pay->'amount','method',pay->>'method','id',pay->>'id','source',pay->>'source','actor_name',pay->>'actor_name') order by pay->>'date' desc) from jsonb_array_elements(coalesce(o->'payments','[]'::jsonb)) pay),'[]'::jsonb)
 ) order by i.detected_on desc,p.code),'[]'::jsonb) into records
 from studio_access_private.equipment_incidents i join studio_access_private.equipment_items p on p.id=i.item_id
 cross join lateral jsonb_array_elements(i.obligations) o
 where i.workflow_version=2 and o->>'kind'='economic' and o->>'currency' in ('USD','CUP','EUR');
 end if;
 return jsonb_build_object('areas',to_jsonb(array_remove(array[case when av or admin then 'Audiovisual' end,case when gr or admin then 'Gráfica' end],null)), 'rows',records,'can_collect',av,'can_receive',coalesce(studio_access_private.inventory_order_role('manager_general'),false));
end $function$
;

create function studio_access_private.area_debt_signature(p_operation uuid) returns text language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not (coalesce(studio_access_private.inventory_order_role('jefe_audiovisuales'),false) or coalesce(studio_access_private.inventory_order_role('manager_general'),false) or coalesce(studio_access_private.is_owner(),false)) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 return (select signature from studio_access_private.area_debt_evidence where operation_id=p_operation);
end $$;
revoke all on function studio_access_private.area_debt_signature(uuid) from public,anon,authenticated;
grant execute on function studio_access_private.area_debt_signature(uuid) to authenticated;
create function public.area_debt_signature(p_operation uuid) returns text language sql stable security invoker set search_path='' as $$select studio_access_private.area_debt_signature(p_operation)$$;
revoke all on function public.area_debt_signature(uuid) from public,anon,authenticated;
grant execute on function public.area_debt_signature(uuid) to authenticated;
create trigger sync_area_debt_tasks after insert or update of obligations on studio_access_private.equipment_incidents for each row execute function studio_access_private.sync_area_debt_tasks();
-- Backfill only currently approved, unpaid obligations, without altering existing balances or payment records.
update studio_access_private.equipment_incidents i set obligations=i.obligations
where i.workflow_version=2 and i.archived_at is null and exists(select 1 from jsonb_array_elements(i.obligations) o where o->>'kind'='economic' and o->>'status' in ('pending','partial'));

