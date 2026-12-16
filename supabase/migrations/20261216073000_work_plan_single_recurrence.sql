-- Only consolidate the verified unedited successors. Retain originals and history.
select pg_advisory_xact_lock(hashtextextended('cartel.work_plan_tick',0));
lock table studio_access_private.work_plan_tasks in share row exclusive mode;
create table studio_access_private.work_plan_recurrence_backup_20261216 as
 select now() saved_at,t.id,to_jsonb(t) snapshot from studio_access_private.work_plan_tasks t
 where exists(select 1 from studio_access_private.work_plan_tasks a
 join studio_access_private.work_plan_tasks b on b.repeat_parent=a.id
 where a.status in ('pending','in_progress') and b.status in ('pending','in_progress') and t.id in (a.id,b.id));
alter table studio_access_private.work_plan_recurrence_backup_20261216 enable row level security;
revoke all on studio_access_private.work_plan_recurrence_backup_20261216 from public,anon,authenticated;

alter table studio_access_private.work_plan_tasks add column repeat_missed integer not null default 0 check(repeat_missed>=0);
update studio_access_private.work_plan_tasks b set status='cancelled',repeat_parent=null,
 repeat_kind='none',repeat_anchor=null,repeat_occurrence_on=null,repeat_until=null,
 reminder_minutes=null,revision=b.revision+1,updated_at=now()
from studio_access_private.work_plan_tasks a
where b.repeat_parent=a.id and a.status in ('pending','in_progress')
 and b.status='pending' and b.revision=1 and b.worker_id=a.worker_id and b.title=a.title
 and b.repeat_kind=a.repeat_kind and b.scheduled_on=b.repeat_occurrence_on
 and b.id in ('54a7c205-8974-445b-b4be-22a76cccb333','e8f1ad8a-6bad-4bce-a067-050175ee8b82',
 'c7cad373-c7a5-439d-8827-f17a989bf60c','7ee124aa-68a2-4139-9cd0-9adc90fa1ced');
do $$ begin
 if exists(select 1 from studio_access_private.work_plan_tasks a join studio_access_private.work_plan_tasks b
 on b.repeat_parent=a.id where a.status in ('pending','in_progress') and b.status in ('pending','in_progress'))
 then raise exception 'Quedan repeticiones abiertas que requieren revisión'; end if;
end $$;

create function studio_access_private.work_plan_reset_missed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.status='done' and new.status in ('pending','in_progress') and exists(
  select 1 from studio_access_private.work_plan_tasks where repeat_parent=old.id
 ) then raise exception 'La serie ya avanzó. Abre la repetición vigente en Recurrentes.'; end if;
 if new.status not in ('pending','in_progress') or new.repeat_kind='none'
 or new.repeat_kind is distinct from old.repeat_kind or new.repeat_interval is distinct from old.repeat_interval
 then new.repeat_missed:=0; end if;
 return new;
end $$;
revoke all on function studio_access_private.work_plan_reset_missed() from public,anon,authenticated;
create trigger work_plan_reset_missed before update of status,repeat_kind,repeat_interval
on studio_access_private.work_plan_tasks for each row execute function studio_access_private.work_plan_reset_missed();

CREATE OR REPLACE FUNCTION studio_access_private.work_plan_tick()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare next_date date; skipped integer; cutoff date; t studio_access_private.work_plan_tasks%rowtype; d date; local_now timestamp:=now() at time zone 'America/Havana'; due timestamptz;
begin
 perform pg_advisory_xact_lock(hashtextextended('cartel.work_plan_tick',0));
 if extract(isodow from local_now)=1 and local_now::time<'00:01' then
  perform studio_access_private.work_plan_close_week();
 end if;
 for t in select a.* from studio_access_private.work_plan_tasks a where a.repeat_kind<>'none' and a.scheduled_on is not null and a.status not in ('cancelled','deleted') and (coalesce(a.repeat_occurrence_on,a.scheduled_on)<=local_now::date or a.status='done') and not exists(select 1 from studio_access_private.work_plan_tasks b where b.repeat_parent=a.id) and exists(select 1 from studio_access_private.work_plan_directory() x where x.user_id=a.worker_id and x.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica')) for update of a loop
 d:=coalesce(t.repeat_occurrence_on,t.scheduled_on);
 skipped:=0;
 if t.status='done' then
  select completed_on into cutoff from studio_access_private.work_plan_completion_days where id=t.id;
  cutoff:=coalesce(cutoff,local_now::date);
 else
  if t.scheduled_on>=local_now::date then continue; end if;
  -- Show a weekly commitment on its own weekday from Monday onward.
  cutoff:=local_now::date;
  if t.repeat_kind in ('weekly','monthly','monthly_last_weekday','yearly') then
   cutoff:=cutoff+7-extract(isodow from cutoff)::int;
  end if;
 end if;
 loop
  next_date:=studio_access_private.work_plan_repeat_next(t.repeat_kind,t.repeat_interval,coalesce(t.repeat_anchor,t.scheduled_on),d);
  exit when next_date is null or next_date<=d or next_date>t.repeat_until or next_date>cutoff;
  d:=next_date;
  skipped:=skipped+1;
 end loop;
 if t.status<>'done' then
  if skipped>0 then
   update studio_access_private.work_plan_tasks set
    repeat_anchor=coalesce(t.repeat_anchor,t.scheduled_on),repeat_occurrence_on=d,
    scheduled_on=d,week_start=d-(extract(isodow from d)::int-1),
    repeat_missed=repeat_missed+skipped,revision=revision+1,updated_at=now()
   where id=t.id;
  end if;
  continue;
 end if;
 if next_date is null or next_date<=d then continue; end if;
 d:=next_date;
 if t.repeat_until is null or d<=t.repeat_until then
 insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,start_time,end_time,reminder_minutes,repeat_kind,repeat_interval,repeat_until,repeat_parent,repeat_anchor,repeat_occurrence_on) values(t.worker_id,t.created_by,t.updated_by,d,d-(extract(isodow from d)::int-1),t.title,t.description,t.priority,t.start_time,t.end_time,t.reminder_minutes,t.repeat_kind,t.repeat_interval,t.repeat_until,t.id,coalesce(t.repeat_anchor,t.scheduled_on),d) on conflict do nothing;
 end if;
 end loop;
 for t in select a.* from studio_access_private.work_plan_tasks a where a.status in ('pending','in_progress') and a.scheduled_on is not null and a.start_time is not null and a.reminder_minutes is not null and a.reminder_sent_at is null and (a.scheduled_on+a.start_time-make_interval(mins=>a.reminder_minutes))<=local_now and (a.scheduled_on+a.start_time)>=local_now-interval '1 day' and exists(select 1 from studio_access_private.work_plan_directory() x where x.user_id=a.worker_id and x.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica')) for update of a loop
 insert into public.management_notifications(recipient,title,body,route) values(t.worker_id,'Recordatorio · Plan de trabajo',t.title||' · '||to_char(t.scheduled_on,'DD/MM/YYYY')||' a las '||to_char(t.start_time,'HH24:MI'),'/plan-trabajo.html?week='||t.week_start||'&task='||t.id);
 update studio_access_private.work_plan_tasks set reminder_sent_at=now() where id=t.id;
 end loop;
end; $function$
;
