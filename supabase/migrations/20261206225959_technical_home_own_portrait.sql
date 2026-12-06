-- Self-only technical dashboard portrait. No HR records or photographs are copied.
create function studio_access_private.technical_home_portrait() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('bucket',p.bucket_id,'path',p.name)
 from public.hr_employees e
 cross join lateral (
   select o.bucket_id,o.name,1 as priority
   from public.hr_trial_periods t
   join public.hr_hiring_cases h on h.trial_id=t.id
   join storage.objects o on o.bucket_id='hr-hiring-private' and o.name=t.id::text||'/portrait'
   where t.candidate_id=e.candidate_id and (h.employee_id is null or h.employee_id=e.id)
   and o.metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
   union all
   select o.bucket_id,o.name,2
   from public.hr_candidate_answers a
   join storage.objects o on o.bucket_id='hr-candidate-files' and o.name=a.answer#>>'{}'
   where a.candidate_id=e.candidate_id and a.question_key='photo_path'
     and o.name like 'interview-photos/'||e.candidate_id::text||'/%'
     and o.metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
 ) p
 where auth.uid() is not null and e.system_auth_user_id=auth.uid()
   and e.status='active' and e.system_access_enabled is true and e.role_title='Gestor Técnico'
 order by p.priority,p.name limit 1
$$;
revoke all on function studio_access_private.technical_home_portrait() from public,anon;
grant execute on function studio_access_private.technical_home_portrait() to authenticated;
create function public.technical_home_portrait() returns jsonb
language sql stable security invoker set search_path='' as $$select studio_access_private.technical_home_portrait()$$;
revoke all on function public.technical_home_portrait() from public,anon;
grant execute on function public.technical_home_portrait() to authenticated;
create policy technical_home_own_portrait_read on storage.objects for select to authenticated
using (bucket_id in ('hr-hiring-private','hr-candidate-files') and bucket_id=(select studio_access_private.technical_home_portrait()->>'bucket') and name=(select studio_access_private.technical_home_portrait()->>'path'));

