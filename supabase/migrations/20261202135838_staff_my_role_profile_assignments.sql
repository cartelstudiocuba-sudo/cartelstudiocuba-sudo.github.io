create or replace function studio_access_private.staff_my_role_profile()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); own boolean;
begin
 if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then
  raise exception 'Acceso no autorizado' using errcode='42501';
 end if;
 own:=coalesce(studio_access_private.is_owner(),false);
 if not (own or exists(select 1 from public.hr_employees e where e.system_auth_user_id=uid and e.system_access_enabled and e.status<>'terminated') or studio_access_private.trial_account_role() is not null) then
  raise exception 'Acceso no autorizado' using errcode='42501';
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
  'id',r.id,'title',r.title,'area',r.area,'direct_manager',r.direct_manager,
  'description',r.description,'functions',r.functions,'work_days',r.work_days,'schedule',r.schedule,
  'modality',r.modality,'employment_type',r.employment_type,'location',r.location,
  'compensation',r.compensation,'currency',r.currency,'payment_frequency',r.payment_frequency,
  'payment_method',r.payment_method,'extra_availability_required',r.extra_availability_required,
  'extra_availability_details',r.extra_availability_details,'training_period',r.training_period,
  'trial_period',r.trial_period,'updated_at',r.updated_at,
  'policy_ids',coalesce(r.work_content->'policy_ids','[]'::jsonb),'discipline_ids',coalesce(r.work_content->'discipline_ids','[]'::jsonb),'institutional_info_ids',coalesce(r.work_content->'institutional_info_ids','[]'::jsonb)
 ) order by r.title,r.id)
 from public.hr_roles r
 where own or exists(select 1 from public.hr_employees e where e.system_auth_user_id=uid and e.system_access_enabled and e.status<>'terminated' and e.role_id=r.id)
 or exists(select 1 from public.system_access_roles a where a.id=studio_access_private.trial_account_role() and a.title=r.title)), '[]'::jsonb);
end $$;
revoke all on function studio_access_private.staff_my_role_profile() from public,anon,authenticated;
grant execute on function studio_access_private.staff_my_role_profile() to authenticated;
create or replace function public.staff_my_role_profile()
returns jsonb language sql stable security invoker set search_path='' as $$
 select studio_access_private.staff_my_role_profile();
$$;
revoke all on function public.staff_my_role_profile() from public,anon,authenticated;
grant execute on function public.staff_my_role_profile() to authenticated;
