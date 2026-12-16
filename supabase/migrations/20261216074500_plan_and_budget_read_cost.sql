-- No changes to policy roles, row conditions or write permissions.
-- Derive USING from the live policy so a role-specific filter is never replaced.
set local lock_timeout='3s';
do $migration$
declare pol record; original text; optimized text;
begin
 for pol in select policyname,qual from pg_policies
  where schemaname='public' and tablename='purchase_budget_requests' and cmd='SELECT'
   and policyname in ('purchase_budget_manager_reporting','purchase_budget_read')
 loop
  original:=pol.qual;
  if original like '%SELECT %' then continue; end if;
  optimized:=replace(original,'public.purchase_budget_capabilities()','purchase_budget_capabilities()');
  optimized:=replace(optimized,'purchase_budget_capabilities()','(select public.purchase_budget_capabilities())');
  optimized:=replace(optimized,'auth.uid()','(select auth.uid())');
  if optimized<>original then
   execute format('alter policy %I on public.purchase_budget_requests using (%s)',pol.policyname,optimized);
  end if;
 end loop;
end $migration$;

-- Small partial indexes for the two scans made every minute.
create index if not exists work_plan_repeat_due on studio_access_private.work_plan_tasks
 ((coalesce(repeat_occurrence_on,scheduled_on)),id)
 where repeat_kind<>'none' and scheduled_on is not null and status not in ('cancelled','deleted');
create index if not exists work_plan_reminder_due on studio_access_private.work_plan_tasks
 (scheduled_on,start_time)
 where status in ('pending','in_progress') and scheduled_on is not null and start_time is not null
 and reminder_minutes is not null and reminder_sent_at is null;
