create or replace function public.work_plan_contracted_reports(p_manager uuid)
returns table(user_id uuid, full_name text, role_code text, role_title text)
language sql stable security definer set search_path to ''
as $function$
 with scoped as (select * from studio_access_private.work_plan_scope()),
 target as (select s.* from scoped s where s.user_id=p_manager and s.role_code in ('manager_general','administrador','jefe_grafica','jefe_audiovisuales') and (s.is_self or s.can_manage))
 select distinct s.user_id,s.full_name,s.role_code,s.role_title
 from target m
 join scoped s on s.user_id<>m.user_id
 join public.hr_employees e on e.system_auth_user_id=s.user_id and e.hired_at is not null and e.status<>'terminated' and e.system_access_enabled
 left join public.hr_roles h on h.id=e.role_id
 left join public.system_access_roles a on a.code=s.role_code and a.is_active
 where (a.reports_to_code=m.role_code
    or lower(btrim(coalesce(h.direct_manager,'')))=lower(btrim(m.role_title))
    or (m.role_code='manager_general' and s.role_code in ('administrador','jefe_grafica','jefe_audiovisuales'))
    or (m.role_code='jefe_audiovisuales' and s.role_code in ('gestor_tecnico','gestor_operativo_audiovisual'))
    or (m.role_code='jefe_grafica' and s.role_code='gestor_comercial_grafica'))
 order by s.full_name,s.user_id
$function$;
revoke all on function public.work_plan_contracted_reports(uuid) from public,anon,authenticated;
grant execute on function public.work_plan_contracted_reports(uuid) to authenticated;
