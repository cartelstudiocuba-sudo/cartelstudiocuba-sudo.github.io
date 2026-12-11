const {PGlite}=require('@electric-sql/pglite'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const db=new PGlite();await db.exec(`
create role anon;create role authenticated;create schema auth;create schema studio_access_private;
create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
create function studio_access_private.equipment_caps() returns jsonb language sql as $$select jsonb_build_object('manage',current_setting('test.role',true) is distinct from 'visitor','access',true)$$;
create function studio_access_private.is_owner() returns boolean language sql as $$select coalesce(current_setting('test.role',true),'owner')='owner'$$;
create function studio_access_private.inventory_order_role(text) returns boolean language sql as $$select $1='jefe_audiovisuales' and current_setting('test.role',true)='chief'$$;
create function studio_access_private.fridge_manager() returns boolean language sql as $$select coalesce(current_setting('test.role',true),'owner')='owner'$$;
create function studio_access_private.inventory_actor_name() returns text language sql as $$select 'Test'::text$$;
create function studio_access_private.work_plan_directory() returns table(user_id uuid,role_code text) language sql as $$select auth.uid(),'gestor_tecnico'::text$$;
create table studio_access_private.equipment_items(id uuid primary key,name text,code text,quantity int,retired int,condition text,updated_at timestamptz,unit_value numeric,on_hand int default 1);
create table studio_access_private.equipment_orders(id uuid primary key,status text);
create table studio_access_private.equipment_order_lines(order_id uuid,item_id uuid,requested int,delivered int);
create table studio_access_private.equipment_movements(id uuid primary key default gen_random_uuid(),item_id uuid,kind text,quantity int,project text,responsible text,received_by text,notes text,replacement_value boolean,unit_value numeric,occurred_at timestamptz);
create table studio_access_private.equipment_incidents(id uuid primary key default gen_random_uuid(),item_id uuid,detected_on date,project text,responsible text,problem text,solution text,status text,created_at timestamptz default now(),updated_at timestamptz);
create table studio_access_private.work_plan_tasks(id uuid primary key default gen_random_uuid(),worker_id uuid,created_by uuid,updated_by uuid,scheduled_on date,week_start date not null,title text,description text,priority text,status text,revision int default 1,progress_note text,updated_at timestamptz,repeat_kind text default 'none');
insert into studio_access_private.equipment_items values ('00000000-0000-0000-0000-000000000002','Nevera','EQ-001',1,0,'good',now(),120,1);
`);await db.exec(fs.readFileSync('supabase/migrations/20261209220744_equipment_incident_obligations.sql','utf8'));
await db.exec(fs.readFileSync('supabase/migrations/20261210170159_incident_technical_undated.sql','utf8'));
await db.exec(fs.readFileSync('supabase/migrations/20261210184057_incident_economic_destination.sql','utf8'));
await db.exec(fs.readFileSync('supabase/migrations/20261210195546_economic_chief_approval_queue.sql','utf8'));
await db.exec(fs.readFileSync('supabase/migrations/20261210201953_economic_approval_queue_item_thumbnail.sql','utf8'));
await db.exec(fs.readFileSync('supabase/migrations/20261210211633_economic_request_review_rejection.sql','utf8'));
await db.exec(fs.readFileSync('supabase/migrations/20261211213943_incident_preserve_initial_observation.sql','utf8'));
const item='00000000-0000-0000-0000-000000000002',uuid=()=>require('crypto').randomUUID();
const call=async(fn,id,p)=> (await db.query('select public.'+fn+'($1,$2::jsonb) as id',[id,JSON.stringify(p)])).rows[0].id;
const base={problem:'Rueda rota',solution:'Reparación',responsible:'Persona',detected_on:'2026-12-09',operational_state:'active',resulting_state:'reviewed',obligations:[],operation_id:uuid()};
const register=p=>call('incident_v2_register',item,p);
const info=async id=>(await db.query('select * from studio_access_private.equipment_incidents where id=$1',[id])).rows[0];
let id=await register(base);assert.equal((await info(id)).status,'resolved');assert.equal(await register(base),id);
const request={...base,operation_id:uuid(),operational_state:'inactive',resulting_state:'repair',obligations:[{kind:'repair',description:'Rueda',notes:'Observación original',due_on:null,priority:'urgent'},{kind:'economic',description:'Cobro',payer:'Persona',amount:50,currency:'USD',due_on:'2026-12-20'}]};
id=await register(request);let i=await info(id);assert.equal(i.obligations.length,2);assert.equal(i.status,'repair');const [tech,econ]=i.obligations;assert.equal(tech.due_on,null);assert.equal(tech.priority,'normal');assert.equal(econ.due_on,'2026-12-20');const task=(await db.query('select scheduled_on,week_start,priority from studio_access_private.work_plan_tasks where id=$1',[tech.task_id])).rows[0];assert.equal(task.scheduled_on,null);assert.equal(task.priority,'normal');assert.ok(task.week_start);
const change=(action,ob,extra={})=>call('incident_v2_change',id,{action,obligation_id:ob.id,operation_id:uuid(),...extra});
await assert.rejects(db.query("update studio_access_private.work_plan_tasks set status='done' where id=$1",[tech.task_id]));await db.query("update studio_access_private.work_plan_tasks set priority='high',scheduled_on='2026-12-21',week_start='2026-12-21' where id=$1",[tech.task_id]);await change('update',tech,{note:'Nota técnica'});await change('update',tech,{note:'Segundo avance'});const advanced=await info(id);assert.equal(advanced.obligations[0].initial_notes,'Observación original');assert.equal(advanced.obligations[0].notes,'Segundo avance');assert.deepEqual(advanced.history.filter(h=>h.action==='update').map(h=>h.note),['Nota técnica','Segundo avance']);const edited=(await db.query('select scheduled_on,priority from studio_access_private.work_plan_tasks where id=$1',[tech.task_id])).rows[0];assert.equal(edited.priority,'high');assert.ok(edited.scheduled_on);
await change('resolve',tech,{date:'2026-12-09',note:'Reparada',operational_state:'active',resulting_state:'repaired'});
assert.equal((await info(id)).status,'repair');assert.equal((await db.query('select condition from studio_access_private.equipment_items')).rows[0].condition,'good');
await assert.rejects(change('payment',econ,{amount:20,currency:'USD',date:'2026-12-09'}));
await change('approve',econ);await change('payment',econ,{amount:20,currency:'USD',date:'2026-12-09'});
assert.equal((await info(id)).obligations[1].status,'partial');await assert.rejects(change('payment',econ,{amount:31,currency:'USD',date:'2026-12-09'}));
await change('payment',econ,{amount:30,currency:'USD',date:'2026-12-09',method:'transfer'});assert.equal((await info(id)).status,'repair');assert.equal((await info(id)).obligations[1].status,'destination_pending');assert.equal((await info(id)).obligations[1].recovered,50);assert.equal((await info(id)).obligations[1].payments[1].method,'transfer');await assert.rejects(db.query("update studio_access_private.work_plan_tasks set status='done' where id=$1",[econ.task_id]));await change('destination',econ,{destination:'keep',date:'2026-12-09'});assert.equal((await info(id)).status,'resolved');assert.equal((await info(id)).obligations[1].destination.kind,'keep');
// Registered active/economic remains available; permissions tested under technical and visitor profiles.
id=await register({...base,operation_id:uuid(),resulting_state:'economic',obligations:[request.obligations[1]]});i=await info(id);const activeEcon=i.obligations[0];assert.equal((await db.query('select condition from studio_access_private.equipment_items')).rows[0].condition,'good');
await db.exec("select set_config('test.role','technical',false)");await assert.rejects(change('approve',activeEcon));await assert.rejects(change('payment',activeEcon,{amount:10,currency:'USD',date:'2026-12-09'}));
await db.exec("select set_config('test.role','visitor',false)");await assert.rejects(register({...base,operation_id:uuid()}));
await db.exec("select set_config('test.role','owner',false)");await change('approve',activeEcon);await assert.rejects(change('payment',activeEcon,{amount:10,currency:'CUP',date:'2026-12-09'}));await change('exempt',activeEcon,{note:'Aprobada exoneración'});assert.equal((await info(id)).status,'resolved');
await change('archive',activeEcon);assert.ok((await info(id)).archived_at);
// Replacement obligation can be resolved, then a new independent technical action creates exactly one task.
id=await register({...base,operation_id:uuid(),operational_state:'inactive',resulting_state:'replacement',obligations:[{kind:'replacement',description:'Reponer',due_on:'2026-12-20'}]});i=await info(id);assert.equal((await db.query('select condition from studio_access_private.equipment_items')).rows[0].condition,'maintenance');await change('resolve',i.obligations[0],{date:'2026-12-09',note:'Repuesto',operational_state:'active',resulting_state:'repaired'});
const newOp={action:'add',operation_id:uuid(),kind:'diagnosis',due_on:'2026-12-21',note:'Diagnóstico adicional'};
await call('incident_v2_change',id,newOp);await call('incident_v2_change',id,newOp);assert.equal((await info(id)).obligations.length,2);
i=await info(id);assert.equal(i.obligations[1].due_on,null);assert.equal(i.obligations[1].priority,'normal');await change('resolve',i.obligations[1],{date:'2026-12-09',note:'Comprobado',operational_state:'active',resulting_state:'reviewed'});
// Existing legacy incident is converted in place.
const legacy=(await db.query("insert into studio_access_private.equipment_incidents(item_id,detected_on,project,responsible,problem,solution,status) values($1,'2026-12-08','','Persona','Anterior','Seguimiento viejo','review') returning id",[item])).rows[0].id;
assert.equal(await register({...base,existing_incident:legacy,operation_id:uuid()}),legacy);assert.equal((await info(legacy)).history[0].action,'legacy');
// Definitive retirement remains inactive and only authorized roles can approve it.
id=await register({...base,operation_id:uuid(),operational_state:'inactive',resulting_state:'retirement',obligations:[{kind:'retirement',description:'Baja',due_on:'2026-12-20'}]});i=await info(id);
await db.exec("select set_config('test.role','technical',false)");await assert.rejects(change('resolve',i.obligations[0],{date:'2026-12-09',note:'Baja',operational_state:'inactive',resulting_state:'retired'}));await db.exec("select set_config('test.role','owner',false)");
await change('resolve',i.obligations[0],{date:'2026-12-09',note:'Baja aprobada',operational_state:'inactive',resulting_state:'retired'});assert.equal((await info(id)).status,'resolved');assert.equal((await db.query('select condition from studio_access_private.equipment_items')).rows[0].condition,'maintenance');
// Combined item/incident transaction using the same idempotency semantics as equipment_action_once.
await db.exec(`
 create table studio_access_private.test_item_operations(req uuid primary key,payload jsonb,result uuid);
 create function studio_access_private.equipment_action_once(p_action text,p_id uuid,p_data jsonb) returns uuid language plpgsql set search_path='' as $$
 declare existing studio_access_private.test_item_operations%rowtype; new_id uuid;
 begin
 select * into existing from studio_access_private.test_item_operations where req=(p_data->>'operation_id')::uuid;
 if found then if existing.payload<>p_data then raise exception 'Operación distinta';end if;return existing.result;end if;
 if p_id is null then insert into studio_access_private.equipment_items values(gen_random_uuid(),p_data->>'name',p_data->>'code',1,0,'good',now(),120,1) returning id into new_id;else update studio_access_private.equipment_items set name=p_data->>'name' where id=p_id returning id into new_id;end if;
 insert into studio_access_private.test_item_operations values((p_data->>'operation_id')::uuid,p_data,new_id);
 return new_id;
 end $$;
`);
await db.exec(fs.readFileSync('supabase/migrations/20261209231720_equipment_item_with_incident.sql','utf8'));
const combined=async(p,i)=>(await db.query('select public.equipment_item_with_incident($1::jsonb,$2::jsonb) id',[JSON.stringify(p),JSON.stringify(i)])).rows[0].id;
const newItem={name:'Equipo nuevo',code:'EQ-NEW',operation_id:uuid()},newIncident={...request,operation_id:uuid()};
const created=await combined(newItem,newIncident);assert.equal(await combined(newItem,newIncident),created);
assert.equal((await db.query('select count(*)::int n from studio_access_private.equipment_incidents where item_id=$1',[created])).rows[0].n,1);
assert.equal((await db.query('select condition from studio_access_private.equipment_items where id=$1',[created])).rows[0].condition,'maintenance');
assert.equal((await db.query('select count(*)::int n from studio_access_private.work_plan_tasks where equipment_item_id=$1',[created])).rows[0].n,2);
await assert.rejects(combined(newItem,{...newIncident,problem:'Otro'}));
await assert.rejects(combined({...newItem,operation_id:uuid(),code:'EQ-FAIL'},{...newIncident,problem:'',operation_id:uuid()}));
assert.equal((await db.query("select count(*)::int n from studio_access_private.equipment_items where code='EQ-FAIL'")).rows[0].n,0);
await db.exec("select set_config('test.role','visitor',false)");await assert.rejects(combined({...newItem,operation_id:uuid(),code:'EQ-DENIED'},{...newIncident,operation_id:uuid()}));
await db.exec("alter table studio_access_private.equipment_items add column notes text default '';select set_config('test.role','owner',false)");
await db.exec(fs.readFileSync('supabase/migrations/20261210000828_equipment_edit_with_incident.sql','utf8'));
const editCombined=async(id,p,i)=>(await db.query('select public.equipment_edit_with_incident($1,$2::jsonb,$3::jsonb) id',[id,JSON.stringify(p),JSON.stringify(i)])).rows[0].id;
const editPayload={name:'Equipo editado',operation_id:uuid()},editIncident={...base,detection_only:true,operation_id:uuid()};
assert.equal(await editCombined(created,editPayload,editIncident),created);assert.equal(await editCombined(created,editPayload,editIncident),created);
assert.equal((await db.query('select count(*)::int n from studio_access_private.equipment_incidents where item_id=$1',[created])).rows[0].n,2);
await assert.rejects(editCombined(created,{name:'No guardar',operation_id:uuid()},{...editIncident,problem:'',operation_id:uuid()}));assert.equal((await db.query('select name from studio_access_private.equipment_items where id=$1',[created])).rows[0].name,'Equipo editado');
await db.query("update studio_access_private.equipment_items set notes='Conservar' where id=$1",[created]);await assert.rejects(editCombined(created,{name:'No guardar',operation_id:uuid()},{...editIncident,operation_id:uuid()}));assert.equal((await db.query('select notes from studio_access_private.equipment_items where id=$1',[created])).rows[0].notes,'Conservar');
// Paid disposition is explicit, permission guarded and idempotent, with a real inventory movement.
await db.query("insert into studio_access_private.equipment_items values($1,'Bandeja','EQ-RETIRE',2,0,'good',now(),5,2,'')",['00000000-0000-0000-0000-000000000009']);
const retiredItem='00000000-0000-0000-0000-000000000009';
id=await call('incident_v2_register',retiredItem,{...base,operation_id:uuid(),resulting_state:'economic',obligations:[{kind:'economic',description:'Valor total',payer:'Persona',amount:5,currency:'USD',due_on:'2026-12-20'}]});
i=await info(id);const retirementEcon=i.obligations[0];
await change('approve',retirementEcon);await assert.rejects(change('destination',retirementEcon,{destination:'retire',date:'2026-12-09',note:'Baja'}));
await change('payment',retirementEcon,{amount:5,currency:'USD',date:'2026-12-09',method:'cash'});
await db.exec("select set_config('test.role','technical',false)");await assert.rejects(change('destination',retirementEcon,{destination:'deliver',date:'2026-12-09',recipient:'Persona',note:'Entrega'}));await db.exec("select set_config('test.role','owner',false)");
await assert.rejects(change('destination',retirementEcon,{destination:'deliver',date:'2026-12-09',recipient:'Otra persona',note:'Entrega'}));
const orderId=uuid();await db.query("insert into studio_access_private.equipment_orders values($1,'preparing')",[orderId]);await db.query("insert into studio_access_private.equipment_order_lines values($1,$2,2,0)",[orderId,retiredItem]);await assert.rejects(change('destination',retirementEcon,{destination:'retire',date:'2026-12-09',note:'Baja'}));await db.query("update studio_access_private.equipment_orders set status='cancelled' where id=$1",[orderId]);
const dec={action:'destination',obligation_id:retirementEcon.id,destination:'deliver',date:'2026-12-09',recipient:'Persona',note:'Entrega',operation_id:uuid()};await call('incident_v2_change',id,dec);await call('incident_v2_change',id,dec);
const movement=(await db.query('select * from studio_access_private.equipment_movements where item_id=$1',[retiredItem])).rows;assert.equal(movement.length,1);assert.equal(movement[0].received_by,'Persona');assert.equal(movement[0].quantity,1);
const retiredState=(await db.query('select retired,on_hand from studio_access_private.equipment_items where id=$1',[retiredItem])).rows[0];assert.equal(retiredState.retired,1);assert.equal(retiredState.on_hand,1);assert.equal((await info(id)).obligations[0].status,'paid');assert.equal((await info(id)).status,'resolved');
// Chief can view the approval queue and approve, but cannot exempt, pay or decide retirement.
id=await call('incident_v2_register',retiredItem,{...base,operation_id:uuid(),resulting_state:'economic',obligations:[{kind:'economic',description:'Valor',payer:'Persona',amount:5,currency:'USD',due_on:'2026-12-20'}]});i=await info(id);const chiefOb=i.obligations[0];await db.exec("select set_config('test.role','technical',false)");await assert.rejects(db.query('select public.incident_economic_approval_queue()'));await db.exec("select set_config('test.role','chief',false)");let queue=(await db.query('select public.incident_economic_approval_queue() q')).rows[0].q;assert.ok(queue.some(row=>row.obligation_id===chiefOb.id&&row.item_id===retiredItem));await assert.rejects(change('exempt',chiefOb,{note:'Exoneración'}));await change('approve',chiefOb);queue=(await db.query('select public.incident_economic_approval_queue() q')).rows[0].q;assert.ok(!queue.some(row=>row.obligation_id===chiefOb.id));await assert.rejects(change('payment',chiefOb,{amount:5,currency:'USD',date:'2026-12-09'}));await assert.rejects(change('destination',chiefOb,{destination:'keep',date:'2026-12-09'}));
// Rejection is a distinct terminal decision with an obligatory reason, not an exemption.
id=await call('incident_v2_register',retiredItem,{...base,operation_id:uuid(),resulting_state:'economic',obligations:[{kind:'economic',description:'Valor',payer:'Persona',amount:5,currency:'USD',due_on:'2026-12-20'}]});i=await info(id);const rejectOb=i.obligations[0];await db.exec("select set_config('test.role','technical',false)");await assert.rejects(change('reject',rejectOb,{note:'Sin responsabilidad'}));await assert.rejects(db.query('select public.incident_economic_review($1,$2)',[id,rejectOb.id]));await db.exec("select set_config('test.role','chief',false)");const review=(await db.query('select public.incident_economic_review($1,$2) r',[id,rejectOb.id])).rows[0].r;assert.equal(review.obligation.id,rejectOb.id);assert.equal(review.equipment.id,retiredItem);await assert.rejects(change('reject',rejectOb,{note:'  '}));await change('reject',rejectOb,{note:'No procede la responsabilidad'});i=await info(id);assert.equal(i.obligations[0].status,'rejected');assert.equal(i.obligations[0].rejection.note,'No procede la responsabilidad');assert.equal(i.obligations[0].recovered,0);assert.equal(i.status,'resolved');assert.equal((await db.query('select status from studio_access_private.work_plan_tasks where id=$1',[rejectOb.task_id])).rows[0].status,'done');await assert.rejects(change('approve',rejectOb));
console.log('Alta combinada: transacción, idempotencia, tareas, estado y rollback verificados.');
console.log('Registro, idempotencia, doble obligación, permisos de aprobación, estado operativo, pagos, cierre y bloqueo de tarea: OK');await db.close();
})().catch(e=>{console.error(e);process.exit(1)});
