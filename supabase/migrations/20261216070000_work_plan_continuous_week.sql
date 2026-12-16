-- Keep actual deadlines, recurrence anchors and task revisions untouched.
create table studio_access_private.work_plan_weekly_results (
 week_start date not null, worker_id uuid not null, total integer not null,
 done integer not null, carried integer not null, captured_at timestamptz not null default now(),
 primary key (week_start,worker_id), check (total=done+carried)
);
alter table studio_access_private.work_plan_weekly_results enable row level security;
revoke all on studio_access_private.work_plan_weekly_results from public, anon, authenticated;

-- The last transition into done determines the week, even for a reopened task.
create view studio_access_private.work_plan_completion_days with (security_invoker=true) as
select t.id, (coalesce(h.completed,t.updated_at) at time zone 'America/Havana')::date as completed_on
from studio_access_private.work_plan_tasks t
left join (select task_id,max(occurred_at) completed from studio_access_private.work_plan_history
 where changes->'status'->>'after'='done' group by task_id) h on h.task_id=t.id
where t.status='done' and t.scheduled_on is not null;
revoke all on studio_access_private.work_plan_completion_days from public, anon, authenticated;

create function studio_access_private.work_plan_close_week() returns void
language plpgsql set search_path='' as $$
declare local_time timestamp:=now() at time zone 'America/Havana';
 start_day date:=local_time::date-7;
begin
 if extract(isodow from local_time)<>1 or extract(hour from local_time)<>0 then return; end if;
 insert into studio_access_private.work_plan_weekly_results(week_start,worker_id,total,done,carried)
 select start_day,t.worker_id,count(*),count(*) filter(where t.status='done'),count(*) filter(where t.status<>'done')
 from studio_access_private.work_plan_tasks t
 left join studio_access_private.work_plan_completion_days c on c.id=t.id
 where t.scheduled_on <=start_day+6
 and (t.status in ('pending','in_progress') or c.completed_on between start_day and start_day+6)
 group by t.worker_id on conflict (week_start,worker_id) do nothing;
end $$;
revoke all on function studio_access_private.work_plan_close_week() from public, anon, authenticated;
-- Cron is UTC. The Havana hour guard selects the correct run across DST.
select cron.schedule('work-plan-havana-close','0 4,5 * * 1','select studio_access_private.work_plan_close_week()');

CREATE OR REPLACE FUNCTION public.work_plan_global(p_week date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or p_week is null or extract(isodow from p_week)<>1 then raise exception 'Consulta inválida' using errcode='42501';end if;
 with scope as (select * from studio_access_private.work_plan_scope()), available as (select t.* from studio_access_private.work_plan_tasks t join scope s on s.user_id=t.worker_id)
 select jsonb_build_object('viewer_role',(select d.role_code from studio_access_private.work_plan_directory() d where d.user_id=auth.uid() limit 1),'people',coalesce((select jsonb_agg(to_jsonb(s) order by is_self desc,full_name) from scope s),'[]'::jsonb),'tasks',coalesce((select jsonb_agg(to_jsonb(t) order by scheduled_on,created_at) from available t where t.week_start=p_week),'[]'::jsonb),'global',coalesce((select jsonb_agg(to_jsonb(t) order by week_start,scheduled_on,created_at) from available t where t.status in ('pending','in_progress')),'[]'::jsonb),'recurring',coalesce((select jsonb_agg(to_jsonb(t) order by t.scheduled_on,t.title) from available t where t.repeat_kind<>'none' and t.scheduled_on is not null and t.status not in ('cancelled','deleted') and not exists(select 1 from studio_access_private.work_plan_tasks b where b.repeat_parent=t.id) and (t.status in ('pending','in_progress') or t.repeat_until is null or studio_access_private.work_plan_repeat_next(t.repeat_kind,t.repeat_interval,coalesce(t.repeat_anchor,t.scheduled_on),coalesce(t.repeat_occurrence_on,t.scheduled_on))<=t.repeat_until)),'[]'::jsonb)) into result;
 return result || (
  with scope as (select user_id from studio_access_private.work_plan_scope()),
  w as (select date_trunc('week',now() at time zone 'America/Havana')::date as first_day)
  select jsonb_build_object(
   'weekly_done',coalesce((select jsonb_agg(to_jsonb(t) || jsonb_build_object('completed_on',c.completed_on) order by c.completed_on desc,t.id)
    from studio_access_private.work_plan_tasks t join scope s on s.user_id=t.worker_id
    join studio_access_private.work_plan_completion_days c on c.id=t.id
    where c.completed_on between w.first_day and w.first_day+6 and t.scheduled_on<=w.first_day+6),'[]'::jsonb),
   'weekly_results',coalesce((select jsonb_agg(to_jsonb(r) order by r.week_start desc)
    from studio_access_private.work_plan_weekly_results r join scope s on s.user_id=r.worker_id),'[]'::jsonb)
  ) from w
 );
end $function$
;
