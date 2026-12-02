create or replace function studio_access_private.treasury_movement_detail(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not studio_access_private.fridge_manager() then
  raise exception 'Acceso no autorizado' using errcode='42501';
 end if;
 return (
  select jsonb_build_object(
   'id',l.id,'fund_label',f.label,'concept',l.concept,'amount',l.amount,'currency',l.currency,
   'occurred_on',l.occurred_on,'area',l.area,'source',l.source,
   'category',l.metadata->'registration'->>'category',
   'declared_rate',coalesce(l.metadata->'registration'->>'rate',l.metadata->>'exchange_rate',l.metadata->>'rate'),
   'project_reference',l.metadata->>'project_reference',
   'has_receipt',exists(select 1 from studio_access_private.treasury_receipts t where t.movement_id=l.id),
   'budget',case when b.id is not null then jsonb_build_object(
    'product',b.product,'reason',b.reason,'requester_name',b.requester_name,'items',b.items,
    'manager_note',b.manager_note,'chief_note',b.chief_note
   ) else null end
  )
  from studio_access_private.treasury_ledger l
  join studio_access_private.treasury_funds f on f.code=l.fund
  left join public.purchase_budget_requests b on l.source='budget' and l.source_key='budget:'||b.id::text
  where l.id=p_id
 );
end $$;
revoke all on function studio_access_private.treasury_movement_detail(uuid) from public,anon,authenticated;
grant execute on function studio_access_private.treasury_movement_detail(uuid) to authenticated;
create or replace function public.treasury_movement_detail(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select studio_access_private.treasury_movement_detail(p_id);
$$;
revoke all on function public.treasury_movement_detail(uuid) from public,anon,authenticated;
grant execute on function public.treasury_movement_detail(uuid) to authenticated;
