CREATE OR REPLACE FUNCTION public.work_plan_assign(p_id uuid, p_worker uuid, p_week date, p_date date, p_title text, p_description text, p_priority text, p_expected integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype; result uuid;
begin
 if auth.uid() is null or p_worker is null or p_week is null or extract(isodow from p_week)<>1 or (p_date is not null and (p_date<p_week or p_date>p_week+6)) or p_title is null or length(btrim(p_title)) not between 1 and 180 or p_priority is null or p_priority not in ('normal','high','urgent','low','none') or length(coalesce(p_description,''))>3000 or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=p_worker and (s.can_manage or (s.is_self and s.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'No puedes definir este plan o los datos son inválidos' using errcode='42501';end if;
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
 from studio_access_private.work_plan_directory() d 
 )
 select s.user_id,s.full_name,s.role_code,s.role_title,s.manage and s.user_id<>auth.uid(),s.user_id=auth.uid()
 from scoped s where auth.uid() is not null and (s.manage or s.user_id=auth.uid() or (s.role_code in ('gestor_tecnico','gestor_operativo_audiovisual','gestor_comercial_grafica') and exists(select 1 from me where role_code='manager_general')))
$function$;

CREATE OR REPLACE FUNCTION public.work_plan_configure(p_id uuid, p_expected integer, p_start time without time zone, p_end time without time zone, p_reminder integer, p_repeat text, p_interval integer, p_until date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype;
begin
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if auth.uid() is null or not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and s.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica') and (s.can_manage or (s.is_self and s.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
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
 if not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and (s.can_manage or (s.is_self and s.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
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
 if not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and (s.can_manage or (s.is_self and s.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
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
 for t in select a.* from studio_access_private.work_plan_tasks a where a.repeat_kind<>'none' and a.scheduled_on is not null and a.status not in ('cancelled','deleted') and (coalesce(a.repeat_occurrence_on,a.scheduled_on)<=local_now::date or a.status='done') and not exists(select 1 from studio_access_private.work_plan_tasks b where b.repeat_parent=a.id) and exists(select 1 from studio_access_private.work_plan_directory() x where x.user_id=a.worker_id and x.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica')) for update of a loop
 d:=studio_access_private.work_plan_repeat_next(t.repeat_kind,t.repeat_interval,coalesce(t.repeat_anchor,t.scheduled_on),coalesce(t.repeat_occurrence_on,t.scheduled_on));
 if t.repeat_until is null or d<=t.repeat_until then
 insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,week_start,title,description,priority,start_time,end_time,reminder_minutes,repeat_kind,repeat_interval,repeat_until,repeat_parent,repeat_anchor,repeat_occurrence_on) values(t.worker_id,t.created_by,t.updated_by,d,d-(extract(isodow from d)::int-1),t.title,t.description,t.priority,t.start_time,t.end_time,t.reminder_minutes,t.repeat_kind,t.repeat_interval,t.repeat_until,t.id,coalesce(t.repeat_anchor,t.scheduled_on),d) on conflict do nothing;
 end if;
 end loop;
 for t in select a.* from studio_access_private.work_plan_tasks a where a.status in ('pending','in_progress') and a.scheduled_on is not null and a.start_time is not null and a.reminder_minutes is not null and a.reminder_sent_at is null and (a.scheduled_on+a.start_time-make_interval(mins=>a.reminder_minutes))<=local_now and (a.scheduled_on+a.start_time)>=local_now-interval '1 day' and exists(select 1 from studio_access_private.work_plan_directory() x where x.user_id=a.worker_id and x.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica')) for update of a loop
 insert into public.management_notifications(recipient,title,body,route) values(t.worker_id,'Recordatorio · Plan de trabajo',t.title||' · '||to_char(t.scheduled_on,'DD/MM/YYYY')||' a las '||to_char(t.start_time,'HH24:MI'),'/plan-trabajo.html?week='||t.week_start||'&task='||t.id);
 update studio_access_private.work_plan_tasks set reminder_sent_at=now() where id=t.id;
 end loop;
end; $function$;

CREATE OR REPLACE FUNCTION studio_access_private.work_plan_set_date_repeat(p_id uuid, p_expected integer, p_date date, p_repeat text, p_interval integer, p_until date, p_reset boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype; w date;
begin
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if auth.uid() is null or not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and s.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador','gestor_operativo_audiovisual','gestor_comercial_grafica') and (s.can_manage or (s.is_self and s.role_code in ('manager_general','gestor_tecnico','jefe_audiovisuales','jefe_grafica','administrador')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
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
end $function$;

CREATE OR REPLACE FUNCTION studio_access_private.require_task_completion_scope(p_task uuid, p_write boolean DEFAULT false, p_config boolean DEFAULT false)
 RETURNS studio_access_private.work_plan_tasks
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype;
begin
 if auth.uid() is null then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 select * into t from studio_access_private.work_plan_tasks where id=p_task;
 if not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and (not p_write or s.is_self or s.can_manage) and (not p_config or s.can_manage or (s.is_self and t.created_by=auth.uid() and s.role_code in ('manager_general','gestor_tecnico','administrador','jefe_audiovisuales','jefe_grafica')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if p_write and (t.status in ('done','cancelled','deleted') or t.area_debt_id is not null or t.equipment_incident_id is not null or t.bar_restock) then raise exception 'Esta tarea no admite esta operación';end if;
 return t;
end;$function$;

CREATE OR REPLACE FUNCTION public.work_plan_completion_detail(p_task uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype; s studio_access_private.work_plan_completion_settings%rowtype; caps jsonb;
begin
 t:=studio_access_private.require_task_completion_scope(p_task); select * into s from studio_access_private.work_plan_completion_settings where task_id=p_task;
 caps:=public.purchase_budget_capabilities();
 return jsonb_build_object('title',t.title,'requirement',coalesce(s.evidence_requirement,'optional'),'budget_required',case when t.status in ('pending','in_progress') then s.budget_required else coalesce(s.budget_required,false) end,
 'can_request',coalesce((caps->>'request')::boolean,false) or coalesce(caps->>'request_role_title' in ('Jefe de Área','Administrador'),false),
 'can_configure',exists(select 1 from studio_access_private.work_plan_scope() v where v.user_id=t.worker_id and (v.can_manage or (v.is_self and t.created_by=auth.uid() and v.role_code in ('manager_general','gestor_tecnico','administrador','jefe_audiovisuales','jefe_grafica')))),
 'evidence',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'name',e.name,'created_by',e.created_by,'created_at',e.created_at) order by e.created_at) from studio_access_private.work_plan_evidence e where e.task_id=p_task),'[]'::jsonb),
 'budgets',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'status',b.status,'product',b.product) order by l.created_at desc) from studio_access_private.work_plan_budget_links l join public.purchase_budget_requests b on b.id=l.request_id where l.task_id=p_task),'[]'::jsonb));
end;$function$;