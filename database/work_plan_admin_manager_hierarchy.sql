CREATE OR REPLACE FUNCTION studio_access_private.work_plan_scope()
 RETURNS TABLE(user_id uuid, full_name text, role_code text, role_title text, can_manage boolean, is_self boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with me as (select d.role_code from studio_access_private.work_plan_directory() d where d.user_id=auth.uid()),
 owner_ok as (select coalesce(studio_access_private.is_owner(),false) and exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) as ok),
 scoped as (
 select d.*, (select ok from owner_ok) or exists(select 1 from me m where
   (m.role_code='manager_general' and d.role_code in ('jefe_audiovisuales','jefe_grafica','administrador')) or
   (m.role_code='jefe_audiovisuales' and d.role_code in ('gestor_tecnico','gestor_operativo_audiovisual')) or
   (m.role_code='jefe_grafica' and d.role_code='gestor_comercial_grafica')) as manage
 from studio_access_private.work_plan_directory() d where d.role_code<>'manager_general'
 )
 select s.user_id,s.full_name,s.role_code,s.role_title,s.manage and s.user_id<>auth.uid(),s.user_id=auth.uid()
 from scoped s where auth.uid() is not null and (s.manage or s.user_id=auth.uid() or (s.role_code in ('gestor_tecnico','gestor_operativo_audiovisual','gestor_comercial_grafica') and exists(select 1 from me where role_code='manager_general')))
$function$;

CREATE OR REPLACE FUNCTION public.work_plan_history(p_week date DEFAULT NULL::date, p_worker uuid DEFAULT NULL::uuid, p_kind text DEFAULT 'all'::text, p_search text DEFAULT ''::text, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or (p_week is not null and extract(isodow from p_week)<>1) or p_offset is null or p_offset<0 or p_kind not in ('all','created','changed','done','cancelled','deleted','baseline') then raise exception 'Consulta inválida';end if;
 with scoped as (select distinct user_id,full_name from studio_access_private.work_plan_scope() where p_worker is not null or can_manage or is_self),
 page as (
 select h.id,h.task_id,h.worker_id,s.full_name as worker_name,h.actor_name,h.occurred_at,h.event,h.title,h.changes,h.snapshot_status
 from studio_access_private.work_plan_history h join scoped s on s.user_id=h.worker_id
 where (p_worker is null or h.worker_id=p_worker)
 and (p_week is null or ((h.occurred_at at time zone 'America/Havana')::date between p_week and p_week+6))
 and (p_kind='all' or (p_kind in ('created','changed','baseline') and h.event=p_kind) or (p_kind in ('done','cancelled','deleted') and ((h.event='baseline' and h.snapshot_status=p_kind) or h.changes->'status'->>'after'=p_kind or (p_kind='deleted' and h.event='deleted'))))
 and (coalesce(p_search,'')='' or strpos(lower(concat_ws(' ',h.title,h.actor_name,s.full_name,h.changes::text)),lower(left(p_search,300)))>0)
 order by h.occurred_at desc,h.id desc limit 101 offset p_offset
 )
 select coalesce(jsonb_agg(to_jsonb(page) order by occurred_at desc,id desc),'[]'::jsonb) into result from page;
 return result;
end; $function$;

CREATE OR REPLACE FUNCTION public.work_plan_assign(p_id uuid, p_worker uuid, p_week date, p_date date, p_title text, p_description text, p_priority text, p_expected integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype; result uuid;
begin
 if auth.uid() is null or p_worker is null or p_week is null or extract(isodow from p_week)<>1 or (p_date is not null and (p_date<p_week or p_date>p_week+6)) or p_title is null or length(btrim(p_title)) not between 1 and 180 or p_priority is null or p_priority not in ('normal','high','urgent','low','none') or length(coalesce(p_description,''))>3000 or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=p_worker and (s.can_manage or (s.is_self and s.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'No puedes definir este plan o los datos son inválidos' using errcode='42501';end if;
 if p_id is null then
 insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,week_start,scheduled_on,title,description,priority) values(p_worker,auth.uid(),auth.uid(),p_week,p_date,btrim(p_title),coalesce(p_description,''),p_priority) returning id into result;
 else
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if not found or t.worker_id<>p_worker or t.week_start<>p_week or t.status in ('cancelled','deleted') or t.revision is distinct from p_expected then raise exception 'La tarea cambió o no está disponible. Actualiza el plan';end if;
 if t.created_by<>auth.uid() and not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=p_worker and s.can_manage) then raise exception 'Solo puedes editar las tareas que has creado' using errcode='42501';end if;
 update studio_access_private.work_plan_tasks set week_start=p_week,scheduled_on=p_date,title=btrim(p_title),description=coalesce(p_description,''),priority=p_priority,revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=p_id returning id into result;
 end if;
 return result;
end; $function$;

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
 if p_repeat is null or p_interval is null or p_repeat not in ('none','daily','weekly','monthly','yearly','weekdays','workweek') or p_interval not between 1 and 365 or (p_end is not null and (p_start is null or p_end<=p_start)) or (p_reminder is not null and (p_start is null or p_reminder not between 0 and 10080)) or ((p_repeat<>'none' or p_reminder is not null) and t.scheduled_on is null) or (p_until is not null and (p_repeat='none' or p_until<t.scheduled_on)) then raise exception 'Verifica la fecha, horario, aviso y repetición';end if;
 update studio_access_private.work_plan_tasks set start_time=p_start,end_time=p_end,reminder_minutes=p_reminder,repeat_kind=p_repeat,repeat_interval=p_interval,repeat_until=p_until,reminder_sent_at=case when start_time is distinct from p_start or reminder_minutes is distinct from p_reminder then null else reminder_sent_at end,revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=p_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.work_plan_edit_text(p_id uuid, p_title text, p_description text, p_expected integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype;
begin
 if auth.uid() is null or p_title is null or length(btrim(p_title)) not between 1 and 180 or length(coalesce(p_description,''))>3000 then raise exception 'Introduce un título válido y unas indicaciones de hasta 3000 caracteres';end if;
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and (s.can_manage or (s.is_self and s.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if t.status in ('done','cancelled','deleted') or t.revision is distinct from p_expected then raise exception 'La tarea cambió o está cerrada. Actualiza el plan';end if;
 update studio_access_private.work_plan_tasks set title=btrim(p_title),description=coalesce(p_description,''),revision=revision+1,updated_by=auth.uid(),updated_at=now() where id=p_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.work_plan_priority(p_id uuid, p_priority text, p_expected integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype;
begin
 if auth.uid() is null or p_priority is null or p_priority not in ('normal','high','urgent','low','none') then raise exception 'Datos inválidos';end if;
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and (s.can_manage or (s.is_self and s.role_code in ('gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if t.status in ('done','cancelled','deleted') or t.revision is distinct from p_expected then raise exception 'La tarea cambió o está cerrada. Actualiza el plan';end if;
 update studio_access_private.work_plan_tasks set priority=p_priority,revision=revision+1,updated_by=auth.uid(),updated_at=now() where id=p_id;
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
 d:=case t.repeat_kind when 'daily' then t.scheduled_on+t.repeat_interval when 'weekly' then t.scheduled_on+7*t.repeat_interval when 'monthly' then (t.scheduled_on+make_interval(months=>t.repeat_interval))::date when 'yearly' then (t.scheduled_on+make_interval(years=>t.repeat_interval))::date else t.scheduled_on+1 end;
 if t.repeat_kind in ('weekdays','workweek') then while extract(isodow from d)>case when t.repeat_kind='weekdays' then 5 else 6 end loop d:=d+1;end loop;end if;
 if t.repeat_until is null or d<=t.repeat_until then
 insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,start_time,end_time,reminder_minutes,repeat_kind,repeat_interval,repeat_until,repeat_parent) values(t.worker_id,t.created_by,t.updated_by,d,d-(extract(isodow from d)::int-1),t.title,t.description,t.priority,t.start_time,t.end_time,t.reminder_minutes,t.repeat_kind,t.repeat_interval,t.repeat_until,t.id) on conflict do nothing;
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
 select jsonb_build_object('viewer_role',(select d.role_code from studio_access_private.work_plan_directory() d where d.user_id=auth.uid() limit 1),'people',coalesce((select jsonb_agg(to_jsonb(s) order by is_self desc,full_name) from scope s),'[]'::jsonb),'tasks',coalesce((select jsonb_agg(to_jsonb(t) order by scheduled_on,created_at) from available t where t.week_start=p_week),'[]'::jsonb),'global',coalesce((select jsonb_agg(to_jsonb(t) order by week_start,scheduled_on,created_at) from available t where t.status in ('pending','in_progress')),'[]'::jsonb)) into result;
 return result;
end $function$;
