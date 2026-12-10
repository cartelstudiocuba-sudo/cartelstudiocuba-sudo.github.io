-- Task reference photos are private and fetched on demand using existing work-plan scope.
create table studio_access_private.work_plan_task_photos(
 task_id uuid primary key references studio_access_private.work_plan_tasks(id) on delete cascade,
 photo text not null check(length(photo)<=280000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
 created_at timestamptz not null default now()
);
alter table studio_access_private.work_plan_task_photos enable row level security;
revoke all on studio_access_private.work_plan_task_photos from public,anon,authenticated;
create function studio_access_private.work_plan_task_photo(p_id uuid) returns text
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from studio_access_private.work_plan_tasks t join studio_access_private.work_plan_scope() s on s.user_id=t.worker_id where t.id=p_id) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 return (select photo from studio_access_private.work_plan_task_photos where task_id=p_id);
end $$;
revoke all on function studio_access_private.work_plan_task_photo(uuid) from public,anon,authenticated;
grant execute on function studio_access_private.work_plan_task_photo(uuid) to authenticated;
create function public.work_plan_task_photo(p_id uuid) returns text language sql stable security invoker set search_path='' as $$select studio_access_private.work_plan_task_photo(p_id)$$;
revoke all on function public.work_plan_task_photo(uuid) from public,anon;
grant execute on function public.work_plan_task_photo(uuid) to authenticated;
