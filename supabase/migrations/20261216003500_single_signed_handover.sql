CREATE OR REPLACE FUNCTION studio_access_private.area_debt_record(p_incident uuid, p_obligation uuid, p_operation uuid, p_stage text, p_amount numeric, p_signature text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); receiver uuid; chief boolean:=coalesce(studio_access_private.inventory_order_role('jefe_audiovisuales'),false); inc studio_access_private.equipment_incidents%rowtype; ob jsonb; idx int; prior studio_access_private.area_debt_evidence%rowtype; actor_name text; signer text; paid numeric; cash_due numeric; png bytea; at_date date:=(now() at time zone 'America/Havana')::date;
begin
 if actor is null or not chief or p_stage is null or p_stage not in ('collect','handover') then raise exception 'Acceso no autorizado para esta etapa' using errcode='42501';end if;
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
 if exists(select 1 from studio_access_private.area_debt_evidence e where e.obligation_id=p_obligation and e.stage=p_stage and e.signature=p_signature) then raise exception 'Esta constancia ya fue registrada'; end if;
 if p_stage='collect' then
  if ob->>'status' not in ('pending','partial') or p_amount>(ob->>'amount')::numeric-paid then raise exception 'El importe supera el saldo pendiente o la deuda no está aprobada';end if;
  signer:=ob->>'payer';if nullif(btrim(signer),'') is null then raise exception 'No hay responsable del pago';end if;
  paid:=paid+p_amount;
  ob:=ob||jsonb_build_object('recovered',paid,'area_collected',coalesce((ob->>'area_collected')::numeric,0)+p_amount,'status',case when paid=(ob->>'amount')::numeric then 'destination_pending' else 'partial' end,'payments',coalesce(ob->'payments','[]'::jsonb)||jsonb_build_array(jsonb_build_object('id',p_operation,'amount',p_amount,'currency',ob->>'currency','date',at_date,'method','cash','source','area_chief','actor',actor,'actor_name',actor_name,'at',now())));
 else
  if ob->>'status'<>'destination_pending' or paid<>(ob->>'amount')::numeric or cash_due<=0 or p_amount<>cash_due or ob->'area_handover' is not null then raise exception 'Solo se confirma la entrega íntegra del efectivo cobrado, después de liquidar el saldo';end if;
  select user_id,full_name into strict receiver,signer from studio_access_private.work_plan_directory() where role_code='manager_general';
  if nullif(trim(signer),'') is null then raise exception 'Falta el nombre del Manager General'; end if;
  ob:=ob||jsonb_build_object('area_handover',jsonb_build_object('receiver_id',receiver,'receiver_name',signer,'id',p_operation,'amount',p_amount,'date',at_date,'actor',actor,'actor_name',actor_name,'at',now()));
  if ob->'destination' is not null then ob:=ob||jsonb_build_object('status','paid');end if;
 end if;
 insert into studio_access_private.area_debt_evidence(operation_id,incident_id,obligation_id,stage,amount,currency,actor,actor_name,signer,signature) values(p_operation,p_incident,p_obligation,p_stage,p_amount,ob->>'currency',actor,actor_name,signer,p_signature);
 update studio_access_private.equipment_incidents set obligations=jsonb_set(inc.obligations,array[idx::text],ob),status=case when not exists(select 1 from jsonb_array_elements(jsonb_set(inc.obligations,array[idx::text],ob)) x where x->>'status' not in ('resolved','paid','exempt','rejected')) then 'resolved' else inc.status end,history=inc.history||jsonb_build_array(jsonb_build_object('actor',actor,'actor_name',actor_name,'at',now(),'action',case when p_stage='collect' then 'payment' else 'area_handover' end,'obligation_id',p_obligation,'operation_id',p_operation,'amount',p_amount,'currency',ob->>'currency','signer',signer,'receiver_id',receiver,'note',case when p_stage='collect' then 'Cobro firmado por el trabajador' else 'Entrega recibida y firmada por el Manager General' end)),updated_at=now() where id=p_incident;
 return p_obligation;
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
 return jsonb_build_object('areas',to_jsonb(array_remove(array[case when av or admin then 'Audiovisual' end,case when gr or admin then 'Gráfica' end],null)), 'rows',records,'can_collect',av,'can_receive',false,'can_handover',av,'receiver_name',case when av then (select full_name from studio_access_private.work_plan_directory() where role_code='manager_general') end);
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
 if actor is null or not (coalesce((caps->>'manage')::boolean,false) or coalesce((caps->>'approve')::boolean,false) or coalesce((caps->>'finance')::boolean,false) or coalesce((caps->>'destination_chief')::boolean,false) or coalesce((caps->>'destination_manager')::boolean,false)) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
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
  kind:=p_data->>'kind';if kind in ('repairing','replacement') then raise exception 'Selecciona Reparación o Reponer valor';end if;title:=studio_access_private.incident_action_title(kind);due:=case when kind='economic' then (p_data->>'due_on')::date else null end;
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
  if action in ('destination_propose','destination_approve','destination_reject','destination') and studio_access_private.area_debt_cash_due(ob)>0 then raise exception 'Falta la entrega económica firmada al Manager General'; end if;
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
  elsif action in ('destination_propose','destination_approve','destination_reject') then
   if kind<>'economic' or ob->>'status'<>'destination_pending' or (ob->>'recovered')::numeric<>(ob->>'amount')::numeric or ob->'destination' is not null then raise exception 'Primero liquida el saldo del trabajador';end if;
   if action='destination_propose' then
    if not coalesce((caps->>'manage')::boolean,false) then raise exception 'Propuesta no autorizada' using errcode='42501';end if;
    if coalesce(ob->'destination_plan'->>'stage','') in ('proposed','approved') then raise exception 'Ya existe una propuesta de destino vigente';end if;
    destination:=p_data->>'destination';
    if destination is null or destination not in ('retire','deliver') or length(note) not between 1 and 2000 then raise exception 'Selecciona el destino e indica el motivo';end if;
    ob:=ob||jsonb_build_object('destination_plan',jsonb_build_object('kind',destination,'stage','proposed','note',note,'proposed_by',actor,'proposed_name',studio_access_private.inventory_actor_name(),'proposed_at',now()));
   else
    if not coalesce((caps->>'destination_chief')::boolean,false) then raise exception 'Solo el Jefe de Área puede autorizar la baja' using errcode='42501';end if;
    if ob->'destination_plan'->>'stage' is distinct from 'proposed' then raise exception 'No hay propuesta pendiente de autorización';end if;
    if action='destination_reject' and length(note) not between 1 and 2000 then raise exception 'Indica el motivo del rechazo';end if;
    ob:=ob||jsonb_build_object('destination_plan',ob->'destination_plan'||jsonb_build_object('stage',case when action='destination_approve' then 'approved' else 'rejected' end,'authorised_by',actor,'authorised_name',studio_access_private.inventory_actor_name(),'authorised_at',now(),'authorisation_note',note));
   end if;
  elsif action='destination' then
   if kind<>'economic' or ob->'destination' is not null or ob->'destination_plan'->>'stage' is distinct from 'approved' then raise exception 'Primero registra y autoriza el destino';end if;
   if ob->>'status'<>'destination_pending' or (ob->>'recovered')::numeric<>(ob->>'amount')::numeric then raise exception 'Primero liquida el importe';end if;

   destination:=ob->'destination_plan'->>'kind'; decision_date:=(now() at time zone 'America/Havana')::date;
   if (destination='retire' and not coalesce((caps->>'destination_manager')::boolean,false)) or (destination='deliver' and not coalesce((caps->>'manage')::boolean,false)) then raise exception 'Recepción no autorizada' using errcode='42501';end if;
   if p_data->>'signature' is null or length(p_data->>'signature') not between 150 and 350000 or (p_data->>'signature') !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$' then raise exception 'Se requiere firma manuscrita del receptor';end if;
   if substring(decode(substr(p_data->>'signature',23),'base64') from 1 for 24)<>decode('89504e470d0a1a0a0000000d4948445200000280000000dc','hex') then raise exception 'Formato de firma inválido';end if;
   note:=ob->'destination_plan'->>'note';
   perform studio_access_private.incident_attach(p_incident,jsonb_build_array(jsonb_build_object('filename',case when destination='retire' then 'Firma de recepción de baja por Manager General' else 'Firma de entrega al pagador' end,'content',p_data->>'signature')),'destination_receipt');
   if destination is null or destination not in ('retire','deliver') or decision_date is null or decision_date>(now() at time zone 'America/Havana')::date or length(note)>2000 then raise exception 'Destino inválido';end if;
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
    else recipient:=studio_access_private.inventory_actor_name();end if;
    update studio_access_private.equipment_items set on_hand=on_hand-1,retired=retired+1,updated_at=now() where id=inc.item_id;
    insert into studio_access_private.equipment_movements(item_id,kind,quantity,project,responsible,received_by,notes,replacement_value,unit_value,occurred_at)
    values(inc.item_id,'retire',1,coalesce(inc.project,''),studio_access_private.inventory_actor_name(),recipient,concat('Reposición económica · ',case when destination='deliver' then 'Baja y entrega · ' else 'Baja · ' end,note,' · Fecha declarada: ',decision_date),true,equipment.unit_value,case when decision_date=(now() at time zone 'America/Havana')::date then now() else (decision_date::timestamp+interval '12 hours') at time zone 'America/Havana' end) returning id into movement;
    newstate:=case when equipment.quantity-equipment.retired=1 then 'inactive' else inc.operational_state end;outcome:='retired';
   end if;
   ob:=ob||jsonb_build_object('status',case when studio_access_private.area_debt_cash_due(ob)>0 then 'destination_pending' else 'paid' end,'destination',jsonb_build_object('kind',destination,'date',decision_date,'recipient',recipient,'note',note,'actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'movement_id',movement,'quantity',case when destination='keep' then 0 else 1 end,'at',now(),'authorisation',ob->'destination_plan','receipt_signed',true));
  elsif action='retirement_authorise' then
   if kind<>'retirement' or ob->>'status'<>'pending' or coalesce(ob->>'retirement_stage','requested')<>'requested' then raise exception 'Solicitud de baja no pendiente de aprobación';end if;
   if not coalesce((caps->>'retirement_approve')::boolean,false) then raise exception 'Aprobación no autorizada' using errcode='42501';end if;
   if length(note) not between 1 and 2000 then raise exception 'Indica el motivo de autorización';end if;
   ob:=ob||jsonb_build_object('retirement_stage','approved','retirement_authorisation',jsonb_build_object('actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'at',now(),'note',note));
   update studio_access_private.work_plan_tasks set title=left('Entregar equipo al Manager General · '||(select name from studio_access_private.equipment_items where id=inc.item_id),180),progress_note='Baja autorizada. Pendiente de entrega al Manager General.',revision=revision+1,updated_at=now(),updated_by=actor where id=task_id;
   perform studio_access_private.management_notice(array[(ob->>'worker_id')::uuid],'Baja autorizada · Entrega pendiente','Entrega el equipo al Manager General y registra la entrega.','/equipamiento.html?view=incidents&incident='||p_incident::text);
  elsif action='retirement_reject' then
   if kind<>'retirement' or ob->>'status'<>'pending' or coalesce(ob->>'retirement_stage','requested')<>'requested' then raise exception 'Solicitud de baja no pendiente de aprobación';end if;
   if not coalesce((caps->>'retirement_approve')::boolean,false) then raise exception 'Rechazo no autorizado' using errcode='42501';end if;
   if length(note) not between 1 and 2000 then raise exception 'Indica el motivo del rechazo';end if;
   ob:=ob||jsonb_build_object('status','rejected','retirement_stage','rejected','rejection',jsonb_build_object('actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'at',now(),'note',note));
   perform studio_access_private.management_notice(array[(ob->>'worker_id')::uuid],'Solicitud de baja rechazada',left(note,1800),'/equipamiento.html?view=incidents&incident='||p_incident::text);
  elsif action in ('retirement_handover','retirement_receive') then
   if kind<>'retirement' or ob->>'status'<>'pending' then raise exception 'La solicitud de baja ya no está pendiente';end if;
   if action='retirement_handover' then
    if ob->>'retirement_stage' is distinct from 'approved' then raise exception 'Primero autoriza la baja';end if;
    if not coalesce((caps->>'manage')::boolean,false) or (actor is distinct from (ob->>'worker_id')::uuid and not studio_access_private.is_owner()) then raise exception 'Entrega reservada al Gestor Técnico asignado' using errcode='42501';end if;
   else
    if ob->>'retirement_stage' is distinct from 'handed_over' then raise exception 'Primero registra la entrega física';end if;
    if not coalesce((caps->>'destination_manager')::boolean,false) then raise exception 'Recepción reservada al Manager General' using errcode='42501';end if;
   end if;
   recipient:=btrim(coalesce(p_data->>'recipient',''));
   if length(recipient) not between 1 and 200 then raise exception 'Indica el nombre de quien recibe el equipo';end if;
   if length(btrim(coalesce(p_data->>'recipient_role',''))) not between 1 and 200 then raise exception 'Indica el cargo de quien recibe el equipo';end if;
   if p_data->>'signature' is null or length(p_data->>'signature') not between 150 and 350000 or (p_data->>'signature') !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$' then raise exception 'Se requiere firma manuscrita del receptor';end if;
   if substring(decode(substr(p_data->>'signature',23),'base64') from 1 for 24)<>decode('89504e470d0a1a0a0000000d4948445200000280000000dc','hex') then raise exception 'Formato de firma inválido';end if;
   select * into equipment from studio_access_private.equipment_items where id=inc.item_id;
   select coalesce(sum(l.requested-l.delivered),0) into reserved from studio_access_private.equipment_order_lines l join studio_access_private.equipment_orders ord on ord.id=l.order_id where l.item_id=inc.item_id and ord.status='preparing';
   if equipment.on_hand-reserved<1 or equipment.retired>=equipment.quantity then raise exception 'No hay unidad física disponible para dar de baja';end if;
   perform studio_access_private.incident_attach(p_incident,jsonb_build_array(jsonb_build_object('filename','Firma de recepción de baja · '||recipient,'content',p_data->>'signature')),'destination_receipt');
   note:='Entrega y recepción firmada por '||recipient||' · '||btrim(p_data->>'recipient_role');
   update studio_access_private.equipment_items set on_hand=on_hand-1,retired=retired+1,updated_at=now() where id=inc.item_id;
   insert into studio_access_private.equipment_movements(item_id,kind,quantity,project,responsible,received_by,notes,replacement_value,unit_value,occurred_at)
   values(inc.item_id,'retire',1,coalesce(inc.project,''),studio_access_private.inventory_actor_name(),recipient,concat('Baja autorizada · ',ob->'retirement_authorisation'->>'note',' · ',note),false,equipment.unit_value,now()) returning id into movement;
   newstate:='inactive';outcome:='retired';
   ob:=ob||jsonb_build_object('status','resolved','retirement_stage','received','retirement_handover',jsonb_build_object('actor',actor,'actor_name',studio_access_private.inventory_actor_name(),'at',now(),'recipient',recipient,'recipient_role',btrim(p_data->>'recipient_role'),'receipt_signed',true),'resolution',jsonb_build_object('date',(now() at time zone 'America/Havana')::date,'note',note,'movement_id',movement,'receipt_signed',true,'recipient',recipient,'recipient_role',btrim(p_data->>'recipient_role'),'actor',actor,'at',now()));
  elsif action='resolve' then
   if kind='retirement' then raise exception 'La baja requiere autorización, entrega y recepción firmada';end if;
   if not coalesce((caps->>'manage')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
   if kind in ('economic','retirement') or length(note) not between 1 and 2000 or (p_data->>'date')::date is null then raise exception 'Resolución inválida';end if;
   newstate:=p_data->>'operational_state';outcome:=p_data->>'resulting_state';
   if not coalesce((newstate='active' and outcome in ('reviewed','repaired','cosmetic')) or (newstate='inactive' and outcome='retired'),false) then raise exception 'Selecciona resultado final válido';end if;
   if inc.resulting_state='retired' and outcome<>'retired' then raise exception 'No se puede reactivar una baja definitiva';end if;
   if outcome='retired' and (kind<>'retirement' or not coalesce((caps->>'retirement_approve')::boolean,false)) then raise exception 'Baja requiere aprobación' using errcode='42501';end if;
   if kind='retirement' and outcome<>'retired' then raise exception 'Tramita baja o registra otra medida';end if;
   if coalesce((p_data->>'cost')::numeric,0)<0 then raise exception 'Costo inválido';end if;
   ob:=ob||jsonb_build_object('status','resolved','resolution',jsonb_build_object('date',p_data->>'date','note',note,'cost',coalesce((p_data->>'cost')::numeric,0)));
  elsif action='update' then
   if kind='retirement' then raise exception 'Usa la acción correspondiente a la etapa de la baja';end if;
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
 update studio_access_private.equipment_incidents set obligations=obs,workflow_version=case when action='retirement_reject' and not pending then 1 else inc.workflow_version end,operational_state=case when action='retirement_reject' and not pending then null else newstate end,resulting_state=case when action='retirement_reject' and not pending then null else outcome end,status=case when action='retirement_reject' and not pending then 'detected' when pending then 'repair' else 'resolved' end,archived_at=case when action='archive' then now() else inc.archived_at end,history=inc.history||jsonb_build_array(event),updated_at=now() where id=p_incident;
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
   update studio_access_private.work_plan_tasks set title=case when st='destination_pending' then left((case when cash_due>0 then 'Seguimiento de entrega económica' when ob->'destination_plan'->>'stage' in ('approved','proposed') then 'Seguimiento del destino' else 'Definir destino del equipo' end)||' · '||item_name,180) else title end,status=case when status='done' then 'pending' else status end,progress_note=task_note,updated_at=now(),updated_by=actor,revision=revision+1 where id=(ob->>'task_id')::uuid and (progress_note is distinct from task_note or status='done');
  elsif st='paid' then
   update studio_access_private.work_plan_tasks set status='done',progress_note='Reposición y destino del equipo finalizados.',updated_at=now(),updated_by=actor,revision=revision+1 where id=(ob->>'task_id')::uuid and status<>'done';
  end if;
 end loop;
 return new;
end $function$
;
