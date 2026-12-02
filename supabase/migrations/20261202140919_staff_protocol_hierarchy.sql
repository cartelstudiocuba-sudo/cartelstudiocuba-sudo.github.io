create or replace function studio_access_private.protocol_role_scope()
returns table(role_id uuid,title text,area text,is_self boolean,role_code text)
language sql stable security definer set search_path='' as $$
 with recursive
 verified as (
  select auth.uid() as uid where auth.uid() is not null and exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()))
 ),
 access_ok as (
  select uid,coalesce(studio_access_private.is_owner(),false) or coalesce(studio_access_private.inventory_order_role('manager_general'),false) as all_roles
  from verified where coalesce(studio_access_private.is_owner(),false) or exists(select 1 from public.hr_employees e where e.system_auth_user_id=uid and e.system_access_enabled and e.status<>'terminated') or studio_access_private.trial_account_role() is not null
 ),
 catalog as (
  select h.id,h.title,coalesce(d.name,h.area,s.area,'Gerencia') as raw_area,h.direct_manager,s.code,s.reports_to_code,h.department_id
  from public.hr_roles h left join public.hr_departments d on d.id=h.department_id
  left join lateral (select a.code,a.area,a.reports_to_code from public.system_access_roles a where a.is_active and a.is_catalog_role and a.title=h.title order by a.code limit 1) s on true
  union all
  select s.id,s.title,s.area,null,s.code,s.reports_to_code,null::uuid from public.system_access_roles s
  where s.is_active and s.is_catalog_role and not exists(select 1 from public.hr_roles h where h.title=s.title)
 ),
 normalized as (
  select c.*,regexp_replace(regexp_replace(lower(translate(c.title,'ÁÉÍÓÚáéíóú','AEIOUaeiou')),'dpto[.]?','', 'g'),'[^a-z0-9]','','g') as title_key,
    regexp_replace(regexp_replace(lower(translate(coalesce(c.direct_manager,''),'ÁÉÍÓÚáéíóú','AEIOUaeiou')),'dpto[.]?','', 'g'),'[^a-z0-9]','','g') as manager_key
  from catalog c
 ),
 mine as (
  select n.id from normalized n cross join access_ok a
  where exists(select 1 from public.hr_employees e where e.system_auth_user_id=a.uid and e.system_access_enabled and e.status<>'terminated' and e.role_id=n.id)
   or (n.code is not null and coalesce(studio_access_private.inventory_order_role(n.code),false))
   or exists(select 1 from public.system_access_roles s where s.id=studio_access_private.trial_account_role() and s.title=n.title)
 ),
 edges as (
  select p.id as parent_id,c.id as child_id from normalized p join normalized c on p.id<>c.id and (
    (c.manager_key<>'' and c.manager_key=p.title_key and (select count(*) from normalized x where x.title_key=p.title_key)=1)
    or (p.code is not null and c.reports_to_code=p.code)
    or (p.code='jefe_audiovisuales' and c.code in ('gestor_tecnico','gestor_operativo_audiovisual') and (c.manager_key='' or c.manager_key=p.title_key))
    or (p.code='jefe_grafica' and c.code='gestor_comercial_grafica' and c.manager_key='')
  )
 ),
 reachable(id) as (select id from mine union select e.child_id from reachable r join edges e on e.parent_id=r.id)
 select n.id,n.title,
 case when n.code in ('manager_general','administrador','publicista','project_manager') or n.raw_area in ('Gerencia','Dirección General','Dirección Operativa','Administración y Operaciones','Publicidad') and n.code is distinct from 'gestor_tecnico' then 'Gerencia'
 when n.code='gestor_tecnico' or lower(n.raw_area) like '%audiovisual%' then 'Audiovisuales'
 when n.code='disenador_grafico' or lower(n.raw_area) like '%diseño%' and lower(n.raw_area) not like '%gráfica%' then 'Diseño'
 when lower(n.raw_area) like '%gráfica%' then 'Producciones Gráficas'
 else coalesce(n.raw_area,'Gerencia') end,
 exists(select 1 from mine m where m.id=n.id),n.code
 from normalized n cross join access_ok a
 where a.all_roles or exists(select 1 from reachable r where r.id=n.id)
$$;
revoke all on function studio_access_private.protocol_role_scope() from public,anon,authenticated;
create or replace function public.staff_protocol_directory()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(s) order by s.area, s.is_self desc, s.title),'[]'::jsonb) from studio_access_private.protocol_role_scope() s
$$;
revoke all on function public.staff_protocol_directory() from public,anon,authenticated;
grant execute on function public.staff_protocol_directory() to authenticated;

CREATE OR REPLACE FUNCTION public.staff_protocol_library()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); own boolean; role_ids uuid[]; access_ok boolean; result jsonb;
begin
 if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then
  raise exception 'Acceso no autorizado' using errcode='42501';
 end if;
 own:=coalesce(studio_access_private.is_owner(),false);
 access_ok:=own or exists(select 1 from public.hr_employees e where e.system_auth_user_id=uid and e.system_access_enabled and e.status<>'terminated') or studio_access_private.trial_account_role() is not null;
 if not access_ok then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 select coalesce(array_agg(distinct r.id),'{}'::uuid[]) into role_ids
 from public.hr_roles r
 where own or exists(select 1 from public.hr_employees e where e.system_auth_user_id=uid and e.system_access_enabled and e.status<>'terminated' and e.role_id=r.id)
 or exists(select 1 from public.system_access_roles a where a.id=studio_access_private.trial_account_role() and a.title=r.title);
 with roles as (select * from public.hr_roles where id=any(role_ids)),
 protocol_roles as (select r.* from public.hr_roles r join studio_access_private.protocol_role_scope() s on s.role_id=r.id),
 docs as (
 select r.id::text||':protocol:'||coalesce(b->>'id',ord::text) as id,coalesce(nullif(b->>'title',''),'Protocolo') as title,
 'Protocolos'::text as category,r.title as scope,r.updated_at,
 concat_ws(E'\n\n',nullif(b->>'objective',''),(select string_agg(i::text||'. '||step,E'\n' order by i) from jsonb_array_elements_text(case when jsonb_typeof(b->'steps')='array' then b->'steps' else '[]'::jsonb end) with ordinality s(step,i)),nullif(b->>'closure','')) as body
 from protocol_roles r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.work_content->'protocol_blocks')='array' then r.work_content->'protocol_blocks' else '[]'::jsonb end) with ordinality x(b,ord)
 union all
 select r.id::text||':legacy','Protocolos de la plaza','Protocolos',r.title,r.updated_at,r.protocols from protocol_roles r where nullif(btrim(r.protocols),'') is not null
 union all
 select r.id::text||':custom:'||coalesce(b->>'id',ord::text),coalesce(nullif(b->>'title',''),'Contenido de la plaza'),'Funciones y rutinas',r.title,r.updated_at,b->>'text'
 from roles r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.work_content->'custom')='array' then r.work_content->'custom' else '[]'::jsonb end) with ordinality x(b,ord)
 union all
 select r.id::text||':functions','Funciones y responsabilidades','Funciones y rutinas',r.title,r.updated_at,r.functions from roles r
 union all
 select r.id::text||':schedule','Horario y días laborables','Funciones y rutinas',r.title,r.updated_at,concat_ws(E'\n',nullif(r.schedule,''),nullif(r.work_days,'')) from roles r
 union all
 select n.id::text,n.label,case n.category when 'normas_politicas' then 'Normas y políticas' when 'regimen_disciplinario' then 'Régimen disciplinario' else 'Información institucional' end,
 case when n.applies_to_all_roles then 'El Cartel Studio' else 'Asignado a tu plaza' end,n.updated_at,n.value
 from public.hr_nomenclators n where n.active and n.category in ('normas_politicas','regimen_disciplinario','informacion_institucional') and
 (n.applies_to_all_roles or own or exists(select 1 from roles r where coalesce(r.work_content->'policy_ids','[]'::jsonb) ? n.id::text or coalesce(r.work_content->'discipline_ids','[]'::jsonb) ? n.id::text or coalesce(r.work_content->'institutional_info_ids','[]'::jsonb) ? n.id::text))
 )
 select jsonb_build_object('roles',coalesce((select jsonb_agg(title order by title) from roles),'[]'::jsonb),'documents',coalesce((select jsonb_agg(to_jsonb(d) order by category,title,id) from docs d where nullif(btrim(body),'') is not null),'[]'::jsonb)) into result;
 return result;
end
$function$
;
