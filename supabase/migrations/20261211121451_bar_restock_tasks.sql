alter table studio_access_private.work_plan_tasks add column bar_restock boolean not null default false;
create unique index work_plan_one_open_bar_restock on studio_access_private.work_plan_tasks ((bar_restock)) where bar_restock and status in ('pending','in_progress');
create table studio_access_private.bar_restock_budgets(task_id uuid not null references studio_access_private.work_plan_tasks(id),budget_id uuid primary key references public.purchase_budget_requests(id));
alter table studio_access_private.bar_restock_budgets enable row level security;
revoke all on studio_access_private.bar_restock_budgets from public,anon,authenticated;

create function studio_access_private.bar_restock_needs() returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'stock',stock,'minimum',minimum,'suggested',greatest(1,2*minimum-stock),'photo_path',photo_path) order by stock,name),'[]'::jsonb)
 from studio_access_private.fridge_products where active and product_type='resale' and stock<=minimum
$$;
revoke all on function studio_access_private.bar_restock_needs() from public,anon,authenticated;
create function studio_access_private.sync_bar_restock() returns void language plpgsql security definer set search_path='' as $$
declare worker uuid; existing uuid; needs jsonb; descr text; actor uuid; 
begin
 perform pg_advisory_xact_lock(hashtextextended('bar_restock_task',0));
 select user_id into worker from studio_access_private.work_plan_directory() where role_code='gestor_tecnico' order by user_id limit 1;
 if worker is null then return; end if;
 needs:=studio_access_private.bar_restock_needs();
 select id into existing from studio_access_private.work_plan_tasks where bar_restock and status in ('pending','in_progress') for update;
 select left('Abastecimiento del bar · cantidades sugeridas según existencias y mínimo configurado (objetivo: dos veces el mínimo). '||coalesce(E'\n'||string_agg('• '||(x->>'name')||': comprar '||(x->>'suggested')||' (existencias: '||(x->>'stock')||')',E'\n'),'Sin productos por reponer. Confirma la finalización de la tarea.'),3000)
 into descr from jsonb_array_elements(needs) x;
 if existing is null and jsonb_array_length(needs)>0 then
 actor:=coalesce(auth.uid(),worker);
 insert into studio_access_private.work_plan_tasks(worker_id,created_by,updated_by,week_start,scheduled_on,title,description,priority,status,bar_restock)
 values(worker,actor,actor,date_trunc('week',(now() at time zone 'America/Havana'))::date,null,'Abastecer productos del bar',descr,'normal','pending',true);
 elsif existing is not null then
 update studio_access_private.work_plan_tasks set description=descr,revision=revision+1,updated_at=now()
 where id=existing and description is distinct from descr;
 end if;
end $$;
revoke all on function studio_access_private.sync_bar_restock() from public,anon,authenticated;
create function studio_access_private.bar_restock_after_stock() returns trigger language plpgsql security definer set search_path='' as $$
begin perform studio_access_private.sync_bar_restock(); return null; end $$;
revoke all on function studio_access_private.bar_restock_after_stock() from public,anon,authenticated;
create trigger bar_restock_after_stock after insert or update of stock,minimum,active,name,product_type or delete on studio_access_private.fridge_products for each statement execute function studio_access_private.bar_restock_after_stock();

create function studio_access_private.bar_restock_task_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not old.bar_restock then return case when TG_OP='DELETE' then old else new end; end if;
 if TG_OP='DELETE' then raise exception 'Esta tarea conserva su historial de abastecimiento'; end if;
 if new.bar_restock is distinct from old.bar_restock or new.worker_id is distinct from old.worker_id or new.repeat_kind is distinct from old.repeat_kind or new.title is distinct from old.title then raise exception 'La tarea automática conserva su origen y responsable'; end if;
 if new.status in ('cancelled','deleted') then raise exception 'Completa la tarea después de abastecer el bar'; end if;
 if old.status='done' and new.status<>'done' then raise exception 'El historial de abastecimiento no se reabre'; end if;
 if new.status='done' and old.status<>'done' and jsonb_array_length(studio_access_private.bar_restock_needs())>0 then raise exception 'Todavía hay productos por reponer. Registra las entradas antes de completar la tarea.'; end if;
 return new;
end $$;
revoke all on function studio_access_private.bar_restock_task_guard() from public,anon,authenticated;
create trigger bar_restock_task_guard before update or delete on studio_access_private.work_plan_tasks for each row execute function studio_access_private.bar_restock_task_guard();

create function studio_access_private.bar_restock_detail(p_task uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t studio_access_private.work_plan_tasks%rowtype; allowed boolean; can_request boolean;
begin
 select * into t from studio_access_private.work_plan_tasks where id=p_task and bar_restock;
 if auth.uid() is null or t.id is null then raise exception 'Tarea no disponible' using errcode='42501'; end if;
 select exists(select 1 from studio_access_private.work_plan_scope() s where s.user_id=t.worker_id) into allowed;
 if not allowed then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 can_request:=t.worker_id=auth.uid() and t.status in ('pending','in_progress') and coalesce((public.purchase_budget_capabilities()->>'request')::boolean,false);
 return jsonb_build_object('can_request',can_request,'items',case when t.status in ('pending','in_progress') then studio_access_private.bar_restock_needs() else '[]'::jsonb end,'budgets',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'status',r.status,'created_at',r.created_at,'items',r.items,'totals',r.totals) order by r.created_at desc) from studio_access_private.bar_restock_budgets b join public.purchase_budget_requests r on r.id=b.budget_id where b.task_id=p_task),'[]'::jsonb));
end $$;
revoke all on function studio_access_private.bar_restock_detail(uuid) from public,anon,authenticated;
grant execute on function studio_access_private.bar_restock_detail(uuid) to authenticated;
create function public.bar_restock_detail(p_task uuid) returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.bar_restock_detail(p_task)$$;
revoke all on function public.bar_restock_detail(uuid) from public,anon,authenticated;
grant execute on function public.bar_restock_detail(uuid) to authenticated;

create function studio_access_private.bar_restock_submit(p_task uuid,p_id uuid,p_form jsonb) returns void language plpgsql security definer set search_path='' as $$
declare t studio_access_private.work_plan_tasks%rowtype; existing uuid;
begin
 select * into t from studio_access_private.work_plan_tasks where id=p_task and bar_restock for update;
 if auth.uid() is null or t.id is null or t.worker_id<>auth.uid() or not coalesce((public.purchase_budget_capabilities()->>'request')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 if p_form->>'kind' is distinct from 'Abastecimiento de nevera' then raise exception 'Tipo de presupuesto incorrecto'; end if;
 select task_id into existing from studio_access_private.bar_restock_budgets where budget_id=p_id;
 if existing is not null and existing<>p_task then raise exception 'Solicitud vinculada a otra tarea'; end if;
 if existing is null and (t.status not in ('pending','in_progress') or jsonb_array_length(studio_access_private.bar_restock_needs())=0) then raise exception 'No hay abastecimiento pendiente'; end if;
 if existing is null and exists(select 1 from public.purchase_budget_requests where id=p_id) then raise exception 'Solicitud ya existente'; end if;
 perform public.purchase_budget_submit_form(p_id,p_form);
 insert into studio_access_private.bar_restock_budgets(task_id,budget_id) values(p_task,p_id) on conflict(budget_id) do nothing;
end $$;
revoke all on function studio_access_private.bar_restock_submit(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function studio_access_private.bar_restock_submit(uuid,uuid,jsonb) to authenticated;
create function public.bar_restock_submit(p_task uuid,p_id uuid,p_form jsonb) returns void language sql security invoker set search_path='' as $$select studio_access_private.bar_restock_submit(p_task,p_id,p_form)$$;
revoke all on function public.bar_restock_submit(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.bar_restock_submit(uuid,uuid,jsonb) to authenticated;
select studio_access_private.sync_bar_restock();
