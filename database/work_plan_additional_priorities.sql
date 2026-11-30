alter table studio_access_private.work_plan_tasks drop constraint work_plan_tasks_priority_check, add constraint work_plan_tasks_priority_check check (priority in ('normal','high','urgent','low','none'));
CREATE OR REPLACE FUNCTION public.work_plan_save(p_id uuid, p_worker uuid, p_date date, p_title text, p_description text, p_priority text, p_expected integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype; result uuid;
begin
 if auth.uid() is null or p_worker is null or p_date is null or p_title is null or length(btrim(p_title)) not between 1 and 180 or p_priority is null or p_priority not in ('normal','high','urgent','low','none') or length(coalesce(p_description,''))>3000 or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=p_worker and s.can_manage) then raise exception 'No puedes definir este plan o los datos son inválidos' using errcode='42501';end if;
 if p_id is null then
 insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,scheduled_on,title,description,priority) values(p_worker,auth.uid(),auth.uid(),p_date,btrim(p_title),coalesce(p_description,''),p_priority) returning id into result;
 else
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if not found or t.worker_id<>p_worker or t.status='cancelled' or t.revision is distinct from p_expected then raise exception 'La tarea cambió o no está disponible. Actualiza el plan';end if;
 update studio_access_private.work_plan_tasks set scheduled_on=p_date,title=btrim(p_title),description=coalesce(p_description,''),priority=p_priority,revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=p_id returning id into result;
 end if;
 return result;
end; $function$
;
CREATE OR REPLACE FUNCTION public.work_plan_assign(p_id uuid, p_worker uuid, p_week date, p_date date, p_title text, p_description text, p_priority text, p_expected integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t studio_access_private.work_plan_tasks%rowtype; result uuid;
begin
 if auth.uid() is null or p_worker is null or p_week is null or extract(isodow from p_week)<>1 or (p_date is not null and (p_date<p_week or p_date>p_week+6)) or p_title is null or length(btrim(p_title)) not between 1 and 180 or p_priority is null or p_priority not in ('normal','high','urgent','low','none') or length(coalesce(p_description,''))>3000 or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=p_worker and (s.can_manage or (s.is_self and s.role_code='gestor_tecnico'))) then raise exception 'No puedes definir este plan o los datos son inválidos' using errcode='42501';end if;
 if p_id is null then
 insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,week_start,scheduled_on,title,description,priority) values(p_worker,auth.uid(),auth.uid(),p_week,p_date,btrim(p_title),coalesce(p_description,''),p_priority) returning id into result;
 else
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if not found or t.worker_id<>p_worker or t.week_start<>p_week or t.status='cancelled' or t.revision is distinct from p_expected then raise exception 'La tarea cambió o no está disponible. Actualiza el plan';end if;
 if t.created_by<>auth.uid() and not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=p_worker and s.can_manage) then raise exception 'Solo puedes editar las tareas que has creado' using errcode='42501';end if;
 update studio_access_private.work_plan_tasks set week_start=p_week,scheduled_on=p_date,title=btrim(p_title),description=coalesce(p_description,''),priority=p_priority,revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=p_id returning id into result;
 end if;
 return result;
end; $function$
;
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
 if not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and (s.can_manage or (s.is_self and s.role_code='gestor_tecnico'))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if t.status in ('done','cancelled') or t.revision is distinct from p_expected then raise exception 'La tarea cambió o está cerrada. Actualiza el plan';end if;
 update studio_access_private.work_plan_tasks set priority=p_priority,revision=revision+1,updated_by=auth.uid(),updated_at=now() where id=p_id;
end; $function$
;