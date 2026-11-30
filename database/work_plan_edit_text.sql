create or replace function public.work_plan_edit_text(p_id uuid,p_title text,p_description text,p_expected integer)
returns void language plpgsql security definer set search_path='' as $$
declare t studio_access_private.work_plan_tasks%rowtype;
begin
 if auth.uid() is null or p_title is null or length(btrim(p_title)) not between 1 and 180 or length(coalesce(p_description,''))>3000 then raise exception 'Introduce un título válido y unas indicaciones de hasta 3000 caracteres';end if;
 select * into t from studio_access_private.work_plan_tasks where id=p_id for update;
 if not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and (s.can_manage or (s.is_self and s.role_code='gestor_tecnico'))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if t.status in ('done','cancelled','deleted') or t.revision is distinct from p_expected then raise exception 'La tarea cambió o está cerrada. Actualiza el plan';end if;
 update studio_access_private.work_plan_tasks set title=btrim(p_title),description=coalesce(p_description,''),revision=revision+1,updated_by=auth.uid(),updated_at=now() where id=p_id;
end; $$;
revoke all on function public.work_plan_edit_text(uuid,text,text,integer) from public,anon;
grant execute on function public.work_plan_edit_text(uuid,text,text,integer) to authenticated,service_role;
