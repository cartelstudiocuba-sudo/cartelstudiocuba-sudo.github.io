-- Titles for the technician's physical delivery, independent of the cash handover.
create or replace function studio_access_private.equipment_delivery_title(item_name text, payer text)
returns text language plpgsql immutable set search_path='' as $title$
declare
 item text:=coalesce(nullif(btrim(item_name),''),'equipo');
 recipient text:=case when payer is null then 'al Manager General'
   when nullif(btrim(payer),'') is null then 'al trabajador que pagó'
   else 'a '||rtrim(btrim(payer),'.') end;
 available int;
begin
 -- Keep the recipient visible within the 180-character work plan limit.
 if length(recipient)>145 then recipient:=left(recipient,144)||'…';end if;
 available:=180-length('Entregar  .')-length(recipient);
 if length(item)>available then item:=left(item,available-1)||'…';end if;
 return 'Entregar '||item||' '||recipient||'.';
end
$title$;

do $migration$
declare src text; needle text; replacement text;
begin
 src:=pg_get_functiondef('studio_access_private.incident_v2_change(uuid,jsonb)'::regprocedure);
 needle:=$old$left('Entregar equipo al Manager General · '||(select name from studio_access_private.equipment_items where id=inc.item_id),180)$old$;
 if strpos(src,needle)=0 then raise exception 'Unexpected retirement handover definition';end if;
 execute replace(src,needle,$new$studio_access_private.equipment_delivery_title((select name from studio_access_private.equipment_items where id=inc.item_id),null)$new$);

 src:=pg_get_functiondef('studio_access_private.sync_area_debt_tasks()'::regprocedure);
 needle:=$old$title=case when st='destination_pending' then left((case when cash_due>0 then 'Seguimiento de entrega económica' when ob#>>'{destination_plan,stage}'='approved' and ob#>>'{destination_plan,kind}'='deliver' then 'Entregar equipo al pagador'
    when ob->'destination_plan'->>'stage' in ('approved','proposed') then 'Seguimiento del destino' else 'Definir destino del equipo' end)||' · '||item_name,180) else title end$old$;
 if strpos(src,needle)=0 then raise exception 'Unexpected debt task definition';end if;
 replacement:=$new$title=case
    when st='destination_pending' and cash_due=0 and rem=0 and ob->'destination' is null
     and ob#>>'{destination_plan,stage}'='approved' and ob#>>'{destination_plan,kind}' in ('deliver','retire')
    then studio_access_private.equipment_delivery_title(item_name,case when ob#>>'{destination_plan,kind}'='deliver' then coalesce(ob->>'payer','') end)
    when st='destination_pending' then left((case when cash_due>0 then 'Seguimiento de entrega económica'
    when ob->'destination_plan'->>'stage' in ('approved','proposed') then 'Seguimiento del destino' else 'Definir destino del equipo' end)||' · '||item_name,180) else title end$new$;
 execute replace(src,needle,replacement);

 src:=pg_get_functiondef('studio_access_private.notify_retirement_request()'::regprocedure);
 needle:=$old$title=left(tech_label||' · '||equipment_name,180)$old$;
 if strpos(src,needle)=0 then raise exception 'Unexpected technical task notification definition';end if;
 execute replace(src,needle,$new$title=case when ob#>>'{destination_plan,stage}'='approved' and ob#>>'{destination_plan,kind}'='deliver'
     then studio_access_private.equipment_delivery_title(equipment_name,coalesce(ob->>'payer',''))
     else left(tech_label||' · '||equipment_name,180) end$new$);
end
$migration$;

-- Match only active, linked delivery tasks with the previous generated titles.
-- work_plan_history_capture keeps the previous and new title.
with deliveries as (
 select i.id incident,o->>'task_id' task, p.name,
 case when o->>'kind'='economic' and o#>>'{destination_plan,kind}'='deliver' then coalesce(o->>'payer','') end payer,
 case when o->>'kind'='retirement' then 'Entregar equipo al Manager General'
      when o#>>'{destination_plan,kind}'='deliver' then 'Entregar equipo al pagador'
      else 'Seguimiento del destino' end old_label
 from studio_access_private.equipment_incidents i
 join studio_access_private.equipment_items p on p.id=i.item_id
 cross join lateral jsonb_array_elements(i.obligations) o
 where i.workflow_version=2 and i.archived_at is null and i.status='repair'
 and ((o->>'kind'='retirement' and o->>'status'='pending' and o->>'retirement_stage'='approved')
  or (o->>'kind'='economic' and o->>'status'='destination_pending' and o->'destination' is null
      and o#>>'{destination_plan,stage}'='approved' and o#>>'{destination_plan,kind}' in ('deliver','retire')
      and (o->>'amount')::numeric=(o->>'recovered')::numeric and studio_access_private.area_debt_cash_due(o)=0))
)
update studio_access_private.work_plan_tasks t
set title=studio_access_private.equipment_delivery_title(d.name,d.payer),revision=t.revision+1,updated_at=now()
from deliveries d
where t.id::text=d.task and t.equipment_incident_id=d.incident and t.incident_action is null and t.area_debt_id is null
 and t.status in ('pending','in_progress') and t.title=left(d.old_label||' · '||d.name,180);
