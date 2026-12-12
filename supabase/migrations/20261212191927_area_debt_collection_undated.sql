-- The debt deadline is not the work-plan distribution date.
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
end $function$
;
-- Return only untouched automatically distributed collection tasks to Por distribuir.
-- User-defined schedules are deliberately left alone.
update studio_access_private.work_plan_tasks t
set scheduled_on=null,week_start=date_trunc('week',((now() at time zone 'America/Havana')::date)::timestamp)::date,
description=left(p.code||' · Reposición económica: '||coalesce(o->>'description','')||'. Fecha límite de la deuda: '||coalesce(to_char(nullif(o->>'due_on','')::date,'DD/MM/YYYY'),'Sin fecha límite')||'. Registra los cobros y la firma del trabajador en Deudas del área.',2000),
updated_at=now(),revision=t.revision+1
from studio_access_private.equipment_incidents i
join studio_access_private.equipment_items p on p.id=i.item_id
cross join lateral jsonb_array_elements(i.obligations) o
where t.area_debt_id::text=o->>'id' and t.area_debt_stage='collect'
and t.status='pending' and t.revision=1 and t.scheduled_on=nullif(o->>'due_on','')::date
and o->>'kind'='economic' and o->>'status' in ('pending','partial');

