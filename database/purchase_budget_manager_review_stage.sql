-- The Manager General receives a request only when it reaches their stage.
alter policy purchase_budget_manager_reporting on public.purchase_budget_requests
using (
 coalesce((public.purchase_budget_capabilities()->>'manager')::boolean,false)
 and (direct_to_manager or chief_at is not null)
 and status <> 'chief_pending'
 and (status <> 'rejected' or manager_at is not null)
);
