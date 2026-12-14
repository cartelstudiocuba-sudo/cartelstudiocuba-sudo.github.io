CREATE OR REPLACE FUNCTION studio_access_private.work_plan_scope()
 RETURNS TABLE(user_id uuid, full_name text, role_code text, role_title text, can_manage boolean, is_self boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with me as (select d.role_code from studio_access_private.work_plan_directory() d where d.user_id=auth.uid()),
 owner_ok as (select coalesce(studio_access_private.is_owner(),false) and exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) as ok),
 scoped as (
 select d.*, (select ok from owner_ok) or exists(select 1 from me m where
   (m.role_code='manager_general' and d.role_code in ('jefe_audiovisuales','jefe_grafica','administrador')) or
   (m.role_code='jefe_audiovisuales' and d.role_code in ('gestor_tecnico','gestor_operativo_audiovisual')) or
   (m.role_code='jefe_grafica' and d.role_code='gestor_comercial_grafica')) as manage
 from studio_access_private.work_plan_directory() d 
 )
 select s.user_id,s.full_name,s.role_code,s.role_title,s.manage and s.user_id<>auth.uid(),s.user_id=auth.uid()
 from scoped s where auth.uid() is not null and (s.manage or s.user_id=auth.uid() or (s.role_code in ('gestor_tecnico','gestor_operativo_audiovisual','gestor_comercial_grafica') and exists(select 1 from me where role_code='manager_general')))
$function$;