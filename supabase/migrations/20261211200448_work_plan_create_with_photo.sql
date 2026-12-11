-- Atomic creation: reuse the existing assignment authorization and validation.
-- The image remains private and uses the existing scoped photo reader.
create function studio_access_private.work_plan_create_with_photo(
 p_worker uuid,p_week date,p_date date,p_title text,p_description text,p_priority text,p_photo text
) returns uuid language plpgsql security definer set search_path='' as $$
declare task uuid;
begin
 if auth.uid() is null then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 if p_photo is null or length(p_photo)>280000 or p_photo !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$' then
  raise exception 'La fotografía de referencia no es válida';
 end if;
 task:=public.work_plan_assign(null,p_worker,p_week,p_date,p_title,p_description,p_priority,null);
 insert into studio_access_private.work_plan_task_photos(task_id,photo) values(task,p_photo);
 return task;
end $$;
revoke all on function studio_access_private.work_plan_create_with_photo(uuid,date,date,text,text,text,text) from public,anon,authenticated;
grant execute on function studio_access_private.work_plan_create_with_photo(uuid,date,date,text,text,text,text) to authenticated;
create function public.work_plan_create_with_photo(
 p_worker uuid,p_week date,p_date date,p_title text,p_description text,p_priority text,p_photo text
) returns uuid language sql security invoker set search_path='' as $$
 select studio_access_private.work_plan_create_with_photo(p_worker,p_week,p_date,p_title,p_description,p_priority,p_photo)
$$;
revoke all on function public.work_plan_create_with_photo(uuid,date,date,text,text,text,text) from public,anon;
grant execute on function public.work_plan_create_with_photo(uuid,date,date,text,text,text,text) to authenticated;
