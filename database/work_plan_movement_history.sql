create table if not exists studio_access_private.work_plan_history (
 id bigint generated always as identity primary key,
 task_id uuid not null, worker_id uuid not null, actor_id uuid, actor_name text not null,
 occurred_at timestamptz not null default now(), event text not null check(event in ('created','changed','deleted','baseline')),
 title text not null, changes jsonb not null default '{}'::jsonb, snapshot_status text not null
);
create index if not exists work_plan_history_worker_time on studio_access_private.work_plan_history(worker_id,occurred_at desc,id desc);
revoke all on studio_access_private.work_plan_history from public,anon,authenticated;
alter table studio_access_private.work_plan_history enable row level security;
create or replace function studio_access_private.work_plan_history_capture()
returns trigger language plpgsql security definer set search_path='' as $$
declare row_data jsonb; old_data jsonb; diff jsonb; actor uuid; actor_label text; operation text;
begin
 row_data:=case when TG_OP='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 old_data:=case when TG_OP='UPDATE' then to_jsonb(old) else '{}'::jsonb end;
 actor:=auth.uid();
 select d.full_name into actor_label from studio_access_private.work_plan_directory() d where d.user_id=actor limit 1;
 if actor_label is null and actor is not null then
  select coalesce(nullif(raw_user_meta_data->>'full_name',''),nullif(raw_user_meta_data->>'name','')) into actor_label from auth.users where id=actor;
 end if;
 actor_label:=coalesce(actor_label,case when actor is null then 'Sistema' else 'Usuario autorizado' end);
 if TG_OP='UPDATE' then
  select coalesce(jsonb_object_agg(k,jsonb_build_object('before',old_data->k,'after',row_data->k)), '{}'::jsonb) into diff
  from jsonb_object_keys(row_data) k
  where k not in ('id','created_at','created_by','updated_at','updated_by','revision') and old_data->k is distinct from row_data->k;
  if diff='{}'::jsonb then return new; end if;
  operation:='changed';
 else
  operation:=case when TG_OP='INSERT' then 'created' else 'deleted' end;
  diff:=jsonb_build_object('status',jsonb_build_object('after',row_data->'status'),'priority',jsonb_build_object('after',row_data->'priority'),'scheduled_on',jsonb_build_object('after',row_data->'scheduled_on'),'week_start',jsonb_build_object('after',row_data->'week_start'));
 end if;
 insert into studio_access_private.work_plan_history(task_id,worker_id,actor_id,actor_name,event,title,changes,snapshot_status)
 values((row_data->>'id')::uuid,(row_data->>'worker_id')::uuid,actor,actor_label,operation,row_data->>'title',diff,row_data->>'status');
 if TG_OP='DELETE' then return old;end if;return new;
end; $$;
revoke all on function studio_access_private.work_plan_history_capture() from public,anon,authenticated;
-- Existing tasks retain a faithful last-known snapshot. Earlier individual changes were not recorded.
insert into studio_access_private.work_plan_history(task_id,worker_id,actor_id,actor_name,occurred_at,event,title,changes,snapshot_status)
select t.id,t.worker_id,t.updated_by,coalesce(d.full_name,'Usuario autorizado'),coalesce(t.updated_at,t.created_at),'baseline',t.title,
jsonb_build_object('status',jsonb_build_object('after',t.status),'priority',jsonb_build_object('after',t.priority),'scheduled_on',jsonb_build_object('after',t.scheduled_on),'week_start',jsonb_build_object('after',t.week_start)),t.status
from studio_access_private.work_plan_tasks t left join lateral (select full_name from studio_access_private.work_plan_directory() where user_id=t.updated_by limit 1) d on true
where not exists(select 1 from studio_access_private.work_plan_history h where h.task_id=t.id);
drop trigger if exists work_plan_history_capture on studio_access_private.work_plan_tasks;
create trigger work_plan_history_capture after insert or update or delete on studio_access_private.work_plan_tasks for each row execute function studio_access_private.work_plan_history_capture();
create or replace function public.work_plan_history(p_week date default null,p_worker uuid default null,p_kind text default 'all',p_search text default '',p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or (p_week is not null and extract(isodow from p_week)<>1) or p_offset is null or p_offset<0 or p_kind not in ('all','created','changed','done','cancelled','deleted','baseline') then raise exception 'Consulta inválida';end if;
 with scoped as (select distinct user_id,full_name from studio_access_private.work_plan_scope()),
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
end; $$;
revoke all on function public.work_plan_history(date,uuid,text,text,integer) from public,anon;
grant execute on function public.work_plan_history(date,uuid,text,text,integer) to authenticated,service_role;
