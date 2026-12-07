-- Only area chiefs may transfer active tasks within their own managed area.
create or replace function studio_access_private.work_plan_reassign(p_id uuid,p_worker uuid,p_expected integer)
returns void language plpgsql security definer set search_path to '' as $$
declare t studio_access_private.work_plan_tasks%rowtype; me text; allowed text[];
begin
 select s.role_code into me from studio_access_private.work_plan_scope() s where s.is_self and s.user_id=auth.uid();
 if me='jefe_audiovisuales' then allowed:=array['gestor_tecnico','gestor_operativo_audiovisual'];
 elsif me='jefe_grafica' then allowed:=array['gestor_comercial_grafica'];
 else raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and (s.is_self or (s.can_manage and s.role_code=any(allowed)))) or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=p_worker and (s.is_self or (s.can_manage and s.role_code=any(allowed)))) then
  raise exception 'Acceso no autorizado' using errcode='42501';
 end if;
 if t.status not in ('pending','in_progress') or t.revision is distinct from p_expected then raise exception 'La tarea cambió o está cerrada. Actualiza el plan'; end if;
 if t.worker_id=p_worker then return; end if;
 update studio_access_private.work_plan_tasks set worker_id=p_worker,revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=p_id;
end; $$;
revoke all on function studio_access_private.work_plan_reassign(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function studio_access_private.work_plan_reassign(uuid,uuid,integer) to authenticated;
create or replace function public.work_plan_reassign(p_id uuid,p_worker uuid,p_expected integer)
returns void language sql security invoker set search_path to '' as $$
 select studio_access_private.work_plan_reassign(p_id,p_worker,p_expected);
$$;
revoke all on function public.work_plan_reassign(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.work_plan_reassign(uuid,uuid,integer) to authenticated;
