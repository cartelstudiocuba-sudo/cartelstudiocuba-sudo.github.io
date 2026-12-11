-- Keep the recurrence clock independent from rescheduling one occurrence.
CREATE OR REPLACE FUNCTION studio_access_private.work_plan_tick()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype; d date; local_now timestamp:=now() at time zone 'America/Havana'; due timestamptz;
begin
 perform pg_advisory_xact_lock(hashtextextended('cartel.work_plan_tick',0));
 for t in select a.* from studio_access_private.work_plan_tasks a where a.repeat_kind<>'none' and a.scheduled_on is not null and a.status not in ('cancelled','deleted') and (coalesce(a.repeat_occurrence_on,a.scheduled_on)<=local_now::date or a.status='done') and not exists(select 1 from studio_access_private.work_plan_tasks b where b.repeat_parent=a.id) and exists(select 1 from studio_access_private.work_plan_directory() x where x.user_id=a.worker_id and x.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica')) for update of a loop
 d:=studio_access_private.work_plan_repeat_next(t.repeat_kind,t.repeat_interval,coalesce(t.repeat_anchor,t.scheduled_on),coalesce(t.repeat_occurrence_on,t.scheduled_on));
 if t.repeat_until is null or d<=t.repeat_until then
 insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,start_time,end_time,reminder_minutes,repeat_kind,repeat_interval,repeat_until,repeat_parent,repeat_anchor,repeat_occurrence_on) values(t.worker_id,t.created_by,t.updated_by,d,d-(extract(isodow from d)::int-1),t.title,t.description,t.priority,t.start_time,t.end_time,t.reminder_minutes,t.repeat_kind,t.repeat_interval,t.repeat_until,t.id,coalesce(t.repeat_anchor,t.scheduled_on),d) on conflict do nothing;
 end if;
 end loop;
 for t in select a.* from studio_access_private.work_plan_tasks a where a.status in ('pending','in_progress') and a.scheduled_on is not null and a.start_time is not null and a.reminder_minutes is not null and a.reminder_sent_at is null and (a.scheduled_on+a.start_time-make_interval(mins=>a.reminder_minutes))<=local_now and (a.scheduled_on+a.start_time)>=local_now-interval '1 day' and exists(select 1 from studio_access_private.work_plan_directory() x where x.user_id=a.worker_id and x.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica')) for update of a loop
 insert into public.management_notifications(recipient,title,body,route) values(t.worker_id,'Recordatorio · Plan de trabajo',t.title||' · '||to_char(t.scheduled_on,'DD/MM/YYYY')||' a las '||to_char(t.start_time,'HH24:MI'),'/plan-trabajo.html?week='||t.week_start||'&task='||t.id);
 update studio_access_private.work_plan_tasks set reminder_sent_at=now() where id=t.id;
 end loop;
end; $function$;
