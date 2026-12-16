-- A task imported already complete is not work performed on the import day.
create or replace view studio_access_private.work_plan_completion_days with (security_invoker=true) as
select t.id, coalesce((h.completed at time zone 'America/Havana')::date,t.scheduled_on) as completed_on
from studio_access_private.work_plan_tasks t
left join (select task_id,max(occurred_at) completed from studio_access_private.work_plan_history
 where event='changed' and changes->'status'->>'after'='done' group by task_id) h on h.task_id=t.id
where t.status='done' and t.scheduled_on is not null;
