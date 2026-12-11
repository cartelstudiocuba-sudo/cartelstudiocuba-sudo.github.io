-- Extend the existing work-plan recurrence chain; preserve independent occurrences and reminders.
alter table studio_access_private.work_plan_tasks
 add column repeat_anchor date,
 add column repeat_occurrence_on date;
alter table studio_access_private.work_plan_tasks drop constraint work_plan_schedule_options;
alter table studio_access_private.work_plan_tasks add constraint work_plan_schedule_options check (
 (end_time is null or (start_time is not null and end_time>start_time)) and
 (reminder_minutes is null or (start_time is not null and reminder_minutes between 0 and 10080)) and
 repeat_kind in ('none','daily','weekly','monthly','monthly_last_weekday','yearly','weekdays','workweek') and repeat_interval between 1 and 365
);
-- Calendar calculations are based on the original rule, not the rescheduled occurrence.
create function studio_access_private.work_plan_repeat_next(p_kind text,p_interval integer,p_anchor date,p_occurrence date)
returns date language plpgsql immutable strict set search_path='' as $$
declare target date; last_day date; d date;
begin
 if p_kind='daily' then return p_occurrence+p_interval;
 elsif p_kind='weekly' then return p_occurrence+7*p_interval;
 elsif p_kind in ('weekdays','workweek') then
  d:=p_occurrence+1; while extract(isodow from d)>case when p_kind='weekdays' then 5 else 6 end loop d:=d+1; end loop;return d;
 elsif p_kind in ('monthly','monthly_last_weekday','yearly') then
  target:=(make_date(extract(year from p_occurrence)::int,extract(month from p_occurrence)::int,1)+make_interval(months=>case when p_kind='yearly' then 12*p_interval else p_interval end))::date;
  last_day:=(target+interval '1 month - 1 day')::date;
  if p_kind='monthly_last_weekday' then return last_day-((extract(isodow from last_day)::int-extract(isodow from p_anchor)::int+7)%7); end if;
  return target+least(extract(day from p_anchor)::int,extract(day from last_day)::int)-1;
 end if;
 return null;
end $$;
revoke all on function studio_access_private.work_plan_repeat_next(text,integer,date,date) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.work_plan_configure(p_id uuid, p_expected integer, p_start time without time zone, p_end time without time zone, p_reminder integer, p_repeat text, p_interval integer, p_until date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype;
begin
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if auth.uid() is null or not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and s.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica') and (s.can_manage or (s.is_self and s.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if t.status in ('done','cancelled','deleted') or t.revision is distinct from p_expected then raise exception 'La tarea cambió o está cerrada. Actualiza el plan';end if;
 if p_repeat is null or p_interval is null or p_repeat not in ('none','daily','weekly','monthly','monthly_last_weekday','yearly','weekdays','workweek') or p_interval not between 1 and 365 or (p_end is not null and (p_start is null or p_end<=p_start)) or (p_reminder is not null and (p_start is null or p_reminder not between 0 and 10080)) or ((p_repeat<>'none' or p_reminder is not null) and t.scheduled_on is null) or (p_until is not null and (p_repeat='none' or p_until<t.scheduled_on)) then raise exception 'Verifica la fecha, horario, aviso y repetición';end if;
 if (p_repeat is distinct from t.repeat_kind or p_interval is distinct from t.repeat_interval or p_until is distinct from t.repeat_until) then
  if t.equipment_incident_id is not null or t.bar_restock then raise exception 'Esta tarea se genera automáticamente y no admite repetición';end if;
  if exists(select 1 from studio_access_private.work_plan_tasks b where b.repeat_parent=t.id) then raise exception 'Edita la siguiente ocurrencia desde Recurrentes para cambiar la serie';end if;
 end if;
 if p_repeat='monthly_last_weekday' and (p_repeat is distinct from t.repeat_kind or p_interval is distinct from t.repeat_interval or t.repeat_anchor is null) and extract(month from t.scheduled_on+7)=extract(month from t.scheduled_on) then raise exception 'Selecciona la última semana del mes para esta repetición';end if;
 update studio_access_private.work_plan_tasks set repeat_anchor=case when p_repeat='none' then null when t.repeat_kind is distinct from p_repeat or t.repeat_interval is distinct from p_interval or t.repeat_anchor is null then t.scheduled_on else t.repeat_anchor end,
 repeat_occurrence_on=case when p_repeat='none' then null when t.repeat_kind is distinct from p_repeat or t.repeat_interval is distinct from p_interval or t.repeat_occurrence_on is null then t.scheduled_on else t.repeat_occurrence_on end,
 start_time=p_start,end_time=p_end,reminder_minutes=p_reminder,repeat_kind=p_repeat,repeat_interval=p_interval,repeat_until=p_until,reminder_sent_at=case when start_time is distinct from p_start or reminder_minutes is distinct from p_reminder then null else reminder_sent_at end,revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=p_id;
end; $function$;
CREATE OR REPLACE FUNCTION studio_access_private.work_plan_tick()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype; d date; local_now timestamp:=now() at time zone 'America/Havana'; due timestamptz;
begin
 perform pg_advisory_xact_lock(hashtextextended('cartel.work_plan_tick',0));
 for t in select a.* from studio_access_private.work_plan_tasks a where a.repeat_kind<>'none' and a.scheduled_on is not null and a.status not in ('cancelled','deleted') and (a.scheduled_on<=local_now::date or a.status='done') and not exists(select 1 from studio_access_private.work_plan_tasks b where b.repeat_parent=a.id) and exists(select 1 from studio_access_private.work_plan_directory() x where x.user_id=a.worker_id and x.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica')) for update of a loop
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
 return result;
end $function$;

-- Save the date and repeat rule in one transaction, using existing role and revision checks.
create function studio_access_private.work_plan_set_date_repeat(p_id uuid,p_expected integer,p_date date,p_repeat text,p_interval integer,p_until date,p_reset boolean)
returns void language plpgsql security definer set search_path='' as $$
declare t studio_access_private.work_plan_tasks%rowtype; w date;
begin
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if auth.uid() is null or not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and s.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica') and (s.can_manage or (s.is_self and s.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if t.revision is distinct from p_expected or t.status in ('done','cancelled','deleted') then raise exception 'La tarea cambió o está cerrada. Actualiza el plan';end if;
 if t.bar_restock or t.equipment_incident_id is not null then raise exception 'Esta tarea automática no admite repetición';end if;
 if exists(select 1 from studio_access_private.work_plan_tasks b where b.repeat_parent=t.id) then raise exception 'Edita la siguiente ocurrencia desde Recurrentes para cambiar la serie';end if;
 if p_repeat<>'none' and p_date is null then raise exception 'Selecciona una fecha para repetir la tarea';end if;
 if coalesce(p_reset,false) and p_repeat='monthly_last_weekday' and extract(month from p_date+7)=extract(month from p_date) then raise exception 'Selecciona la última semana del mes';end if;
 w:=coalesce(p_date-(extract(isodow from p_date)::int-1),t.week_start);
 if p_date is null then
  perform public.work_plan_configure(p_id,p_expected,t.start_time,t.end_time,null,p_repeat,p_interval,p_until);
  perform public.work_plan_distribute(p_id,w,p_date,p_expected+1);
 else
  perform public.work_plan_distribute(p_id,w,p_date,p_expected);
  perform public.work_plan_configure(p_id,p_expected+1,t.start_time,t.end_time,t.reminder_minutes,p_repeat,p_interval,p_until);
  if p_repeat<>'none' and coalesce(p_reset,false) then
   update studio_access_private.work_plan_tasks set repeat_anchor=p_date,repeat_occurrence_on=p_date where id=p_id;
  end if;
 end if;
end $$;
revoke all on function studio_access_private.work_plan_set_date_repeat(uuid,integer,date,text,integer,date,boolean) from public,anon,authenticated;
grant execute on function studio_access_private.work_plan_set_date_repeat(uuid,integer,date,text,integer,date,boolean) to authenticated;
create function public.work_plan_set_date_repeat(p_id uuid,p_expected integer,p_date date,p_repeat text,p_interval integer,p_until date,p_reset boolean)
returns void language sql security invoker set search_path='' as $$select studio_access_private.work_plan_set_date_repeat(p_id,p_expected,p_date,p_repeat,p_interval,p_until,p_reset)$$;
revoke all on function public.work_plan_set_date_repeat(uuid,integer,date,text,integer,date,boolean) from public,anon;
grant execute on function public.work_plan_set_date_repeat(uuid,integer,date,text,integer,date,boolean) to authenticated;
create function public.work_plan_create_recurring(p_worker uuid,p_date date,p_title text,p_description text,p_priority text,p_repeat text,p_interval integer,p_until date)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid;
begin
 if p_date is null or p_repeat is null or p_repeat='none' then raise exception 'Selecciona la fecha y la repetición';end if;
 v_id:=public.work_plan_assign(null,p_worker,p_date-(extract(isodow from p_date)::int-1),p_date,p_title,p_description,p_priority,null);
 perform public.work_plan_configure(v_id,1,null,null,null,p_repeat,p_interval,p_until);
 return v_id;
end $$;
revoke all on function public.work_plan_create_recurring(uuid,date,text,text,text,text,integer,date) from public,anon;
grant execute on function public.work_plan_create_recurring(uuid,date,text,text,text,text,integer,date) to authenticated;
