-- Task completion evidence and links to the existing purchase budget workflow.
create table studio_access_private.work_plan_completion_settings (
 task_id uuid primary key references studio_access_private.work_plan_tasks(id) on delete cascade,
 evidence_requirement text not null default 'optional' check (evidence_requirement in ('none','optional','any','photo','document','written')),
 budget_required boolean not null default false
);
create table studio_access_private.work_plan_evidence (
 id uuid primary key, task_id uuid not null references studio_access_private.work_plan_tasks(id) on delete cascade,
 kind text not null check (kind in ('photo','document','link','written')), name text not null, content text not null,
 created_by uuid not null, created_at timestamptz not null default now()
);
create index work_plan_evidence_task_idx on studio_access_private.work_plan_evidence(task_id,created_at);
create table studio_access_private.work_plan_budget_links (
 task_id uuid not null references studio_access_private.work_plan_tasks(id) on delete cascade,
 request_id uuid primary key references public.purchase_budget_requests(id), created_at timestamptz not null default now()
);
create index work_plan_budget_links_task_idx on studio_access_private.work_plan_budget_links(task_id);
alter table studio_access_private.work_plan_completion_settings enable row level security;
alter table studio_access_private.work_plan_evidence enable row level security;
alter table studio_access_private.work_plan_budget_links enable row level security;
revoke all on studio_access_private.work_plan_completion_settings,studio_access_private.work_plan_evidence,studio_access_private.work_plan_budget_links from public,anon,authenticated;
-- Reuse the same scope used by the existing work plan functions.
create function studio_access_private.require_task_completion_scope(p_task uuid,p_write boolean default false,p_config boolean default false) returns studio_access_private.work_plan_tasks language plpgsql security definer set search_path='' as $$
declare t studio_access_private.work_plan_tasks%rowtype;
begin
 if auth.uid() is null then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 select * into t from studio_access_private.work_plan_tasks where id=p_task;
 if not found or not exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id and (not p_write or s.is_self or s.can_manage) and (not p_config or s.can_manage or (s.is_self and t.created_by=auth.uid() and s.role_code in ('gestor_tecnico','administrador','jefe_audiovisuales','jefe_grafica')))) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if p_write and (t.status in ('done','cancelled','deleted') or t.area_debt_id is not null or t.equipment_incident_id is not null or t.bar_restock) then raise exception 'Esta tarea no admite esta operación';end if;
 return t;
end;$$;
revoke all on function studio_access_private.require_task_completion_scope(uuid,boolean,boolean) from public,anon,authenticated;
create function public.work_plan_completion_detail(p_task uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare t studio_access_private.work_plan_tasks%rowtype; s studio_access_private.work_plan_completion_settings%rowtype; caps jsonb;
begin
 t:=studio_access_private.require_task_completion_scope(p_task); select * into s from studio_access_private.work_plan_completion_settings where task_id=p_task;
 caps:=public.purchase_budget_capabilities();
 return jsonb_build_object('title',t.title,'requirement',coalesce(s.evidence_requirement,'optional'),'budget_required',coalesce(s.budget_required,false),
 'can_request',coalesce((caps->>'request')::boolean,false) or coalesce(caps->>'request_role_title' in ('Jefe de Área','Administrador'),false),
 'can_configure',exists(select 1 from studio_access_private.work_plan_scope() v where v.user_id=t.worker_id and (v.can_manage or (v.is_self and t.created_by=auth.uid() and v.role_code in ('gestor_tecnico','administrador','jefe_audiovisuales','jefe_grafica')))),
 'evidence',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'name',e.name,'created_by',e.created_by,'created_at',e.created_at) order by e.created_at) from studio_access_private.work_plan_evidence e where e.task_id=p_task),'[]'::jsonb),
 'budgets',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'status',b.status,'product',b.product) order by l.created_at desc) from studio_access_private.work_plan_budget_links l join public.purchase_budget_requests b on b.id=l.request_id where l.task_id=p_task),'[]'::jsonb));
end;$$;
create function public.work_plan_completion_config(p_task uuid,p_requirement text,p_budget boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 perform studio_access_private.require_task_completion_scope(p_task,true,true);
 perform 1 from studio_access_private.work_plan_tasks where id=p_task for update;
 perform studio_access_private.require_task_completion_scope(p_task,true,true);
 if p_requirement not in ('none','optional','any','photo','document','written') or p_requirement is null or p_budget is null then raise exception 'Configuración inválida'; end if;
 if not p_budget and exists(select 1 from studio_access_private.work_plan_budget_links where task_id=p_task) then raise exception 'La tarea ya tiene una solicitud vinculada';end if;
 insert into studio_access_private.work_plan_completion_settings(task_id,evidence_requirement,budget_required) values(p_task,p_requirement,p_budget) on conflict(task_id) do update set evidence_requirement=excluded.evidence_requirement,budget_required=excluded.budget_required;
end;$$;
create function public.work_plan_evidence_add(p_task uuid,p_id uuid,p_kind text,p_name text,p_content text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform studio_access_private.require_task_completion_scope(p_task,true,false);
 perform 1 from studio_access_private.work_plan_tasks where id=p_task for update;
 perform studio_access_private.require_task_completion_scope(p_task,true,false);
 if p_id is null or p_name is null or length(btrim(p_name)) not between 1 and 180 or p_content is null or not coalesce(case p_kind when 'photo' then length(p_content)<=280000 and p_content ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$' when 'document' then length(p_content)<=2800000 and p_content ~ '^data:application/pdf;base64,JVBERi0[A-Za-z0-9+/=]+$' when 'link' then length(p_content)<=2000 and p_content ~ '^https?://[^[:space:]]+$' when 'written' then length(btrim(p_content)) between 1 and 3000 else false end,false) then raise exception 'Evidencia inválida o archivo demasiado grande';end if;
 if exists(select 1 from studio_access_private.work_plan_evidence where id=p_id and task_id=p_task and created_by=auth.uid() and kind=p_kind and content=p_content and name=btrim(p_name)) then return;end if;
 if (select count(*) from studio_access_private.work_plan_evidence where task_id=p_task)>=30 then raise exception 'Máximo de 30 evidencias por tarea';end if;
 insert into studio_access_private.work_plan_evidence(id,task_id,kind,name,content,created_by) values(p_id,p_task,p_kind,btrim(p_name),p_content,auth.uid());
end;$$;
create function public.work_plan_evidence_content(p_task uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform studio_access_private.require_task_completion_scope(p_task);
 return (select jsonb_build_object('kind',kind,'name',name,'content',content) from studio_access_private.work_plan_evidence where task_id=p_task and id=p_id);
end;$$;
create function public.work_plan_budget_submit(p_task uuid,p_id uuid,p_form jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 perform studio_access_private.require_task_completion_scope(p_task,true,false);
 perform 1 from studio_access_private.work_plan_tasks where id=p_task for update;
 perform studio_access_private.require_task_completion_scope(p_task,true,false);
 if not exists(select 1 from studio_access_private.work_plan_completion_settings where task_id=p_task and budget_required) then raise exception 'Define primero que la tarea requiere presupuesto';end if;
 if exists(select 1 from studio_access_private.work_plan_budget_links where task_id=p_task and request_id=p_id) then perform public.purchase_budget_submit_form(p_id,p_form);return;end if;
 if exists(select 1 from studio_access_private.work_plan_budget_links l join public.purchase_budget_requests b on b.id=l.request_id where l.task_id=p_task and b.status in ('chief_pending','manager_pending','approved')) then raise exception 'Ya existe una solicitud pendiente o aprobada para esta tarea';end if;
 perform public.purchase_budget_submit_form(p_id,p_form);
 insert into studio_access_private.work_plan_budget_links(task_id,request_id) values(p_task,p_id);
end;$$;
create function public.work_plan_create_configured(p_worker uuid,p_week date,p_date date,p_title text,p_description text,p_priority text,p_photo text,p_requirement text,p_budget boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid;
begin
 if p_photo is null then i:=public.work_plan_assign(null,p_worker,p_week,p_date,p_title,p_description,p_priority,null);else i:=public.work_plan_create_with_photo(p_worker,p_week,p_date,p_title,p_description,p_priority,p_photo);end if;
 perform public.work_plan_completion_config(i,p_requirement,p_budget);return i;
end;$$;
-- Completion is enforced server-side regardless of which work-plan control is used.
create function studio_access_private.work_plan_require_evidence() returns trigger language plpgsql security definer set search_path='' as $$
declare req text;
begin
 if new.status='done' and old.status is distinct from 'done' then
 select evidence_requirement into req from studio_access_private.work_plan_completion_settings where task_id=new.id;
 if req in ('any','photo','document','written') and not exists(select 1 from studio_access_private.work_plan_evidence e where e.task_id=new.id and (req='any' or e.kind=req or (req='document' and e.kind='link'))) then raise exception 'Adjunta la evidencia requerida antes de completar la tarea.';end if;
 end if; return new;
end;$$;
revoke all on function studio_access_private.work_plan_require_evidence() from public,anon,authenticated;
create trigger work_plan_require_evidence_before_done before update of status on studio_access_private.work_plan_tasks for each row execute function studio_access_private.work_plan_require_evidence();
revoke all on function public.work_plan_completion_detail(uuid),public.work_plan_completion_config(uuid,text,boolean),public.work_plan_evidence_add(uuid,uuid,text,text,text),public.work_plan_evidence_content(uuid,uuid),public.work_plan_budget_submit(uuid,uuid,jsonb),public.work_plan_create_configured(uuid,date,date,text,text,text,text,text,boolean) from public,anon;
grant execute on function public.work_plan_completion_detail(uuid),public.work_plan_completion_config(uuid,text,boolean),public.work_plan_evidence_add(uuid,uuid,text,text,text),public.work_plan_evidence_content(uuid,uuid),public.work_plan_budget_submit(uuid,uuid,jsonb),public.work_plan_create_configured(uuid,date,date,text,text,text,text,text,boolean) to authenticated;
