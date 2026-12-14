-- Three-state budget requirement; null means not yet decided.
alter table studio_access_private.work_plan_completion_settings alter column budget_required drop not null, alter column budget_required drop default;
update studio_access_private.work_plan_completion_settings s set budget_required=null
from studio_access_private.work_plan_tasks t
where s.task_id=t.id and t.status in ('pending','in_progress') and t.area_debt_id is null and t.equipment_incident_id is null and not coalesce(t.bar_restock,false)
and not exists(select 1 from studio_access_private.work_plan_budget_links l where l.task_id=t.id);
CREATE OR REPLACE FUNCTION public.work_plan_completion_config(p_task uuid, p_requirement text, p_budget boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform studio_access_private.require_task_completion_scope(p_task,true,true);
 perform 1 from studio_access_private.work_plan_tasks where id=p_task for update;
 perform studio_access_private.require_task_completion_scope(p_task,true,true);
 if p_requirement not in ('none','optional','any','photo','document','written') or p_requirement is null then raise exception 'Configuración inválida'; end if;
 if p_budget is distinct from true and exists(select 1 from studio_access_private.work_plan_budget_links where task_id=p_task) then raise exception 'La tarea ya tiene una solicitud vinculada';end if;
 insert into studio_access_private.work_plan_completion_settings(task_id,evidence_requirement,budget_required) values(p_task,p_requirement,p_budget) on conflict(task_id) do update set evidence_requirement=excluded.evidence_requirement,budget_required=excluded.budget_required;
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
 'can_configure',exists(select 1 from studio_access_private.work_plan_scope() v where v.user_id=t.worker_id and (v.can_manage or (v.is_self and t.created_by=auth.uid() and v.role_code in ('gestor_tecnico','administrador','jefe_audiovisuales','jefe_grafica')))),
 'evidence',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'name',e.name,'created_by',e.created_by,'created_at',e.created_at) order by e.created_at) from studio_access_private.work_plan_evidence e where e.task_id=p_task),'[]'::jsonb),
 'budgets',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'status',b.status,'product',b.product) order by l.created_at desc) from studio_access_private.work_plan_budget_links l join public.purchase_budget_requests b on b.id=l.request_id where l.task_id=p_task),'[]'::jsonb));
end;$function$;

create function public.work_plan_budget_requirement(p_task uuid,p_budget boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform studio_access_private.require_task_completion_scope(p_task,true,false);
 perform 1 from studio_access_private.work_plan_tasks where id=p_task for update;
 perform studio_access_private.require_task_completion_scope(p_task,true,false);
 if p_budget is distinct from true and exists(select 1 from studio_access_private.work_plan_budget_links where task_id=p_task) then raise exception 'La tarea ya tiene una solicitud vinculada';end if;
 insert into studio_access_private.work_plan_completion_settings(task_id,budget_required) values(p_task,p_budget)
 on conflict(task_id) do update set budget_required=excluded.budget_required;
end;$$;
revoke all on function public.work_plan_budget_requirement(uuid,boolean) from public,anon;
grant execute on function public.work_plan_budget_requirement(uuid,boolean) to authenticated;
