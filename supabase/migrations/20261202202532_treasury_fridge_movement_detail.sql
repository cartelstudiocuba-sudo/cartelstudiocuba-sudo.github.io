CREATE OR REPLACE FUNCTION studio_access_private.treasury_movement_detail(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   'fridge_report',case when fr.id is not null then jsonb_build_object(
    'number',fr.number,'created_by_name',fr.created_by_name,'confirmed_by_name',fr.confirmed_by_name,
    'confirmed_at',fr.confirmed_at,'note',fr.note,'manager_note',fr.manager_note,
    'distribution_key',l.metadata->>'distribution_key','basis_usd',l.metadata->'basis_usd',
    'products',coalesce(fr.snapshot->'cost_settlement'->'products','[]'::jsonb),
    'components',coalesce(fr.snapshot->'cost_settlement'->'components','[]'::jsonb)
   ) else null end,
   'inventory_order',case when o.id is not null then jsonb_build_object(
    'number',o.number,'requester_name',o.created_by_name,'recipient_name',o.recipient_name,'project_reference',o.project_reference,'notes',o.notes,
    'items',coalesce((select jsonb_agg(jsonb_build_object('name',i.product_name,'unit',i.unit,'requested',i.requested_quantity,'delivered_this_movement',di.quantity) order by i.product_name,i.id) from public.inventory_order_items i left join public.inventory_delivery_items di on di.order_item_id=i.id and di.delivery_id=d.id where i.order_id=o.id),'[]'::jsonb)
   ) else null end,
   'budget',case when b.id is not null then jsonb_build_object(
    'product',b.product,'reason',b.reason,'requester_name',b.requester_name,'items',b.items,
    'manager_note',b.manager_note,'chief_note',b.chief_note
   ) else null end
  )
  from studio_access_private.treasury_ledger l
  join studio_access_private.treasury_funds f on f.code=l.fund
  left join public.purchase_budget_requests b on l.source='budget' and l.source_key='budget:'||b.id::text
  left join public.inventory_orders o on l.source='inventory_order_transfer' and o.id::text=l.metadata->>'order_id'
  left join public.inventory_deliveries d on d.order_id=o.id and d.id::text=l.metadata->>'delivery_id'
  left join studio_access_private.fridge_reconciliations fr on l.source='bar' and fr.id::text=l.metadata->>'report_id'
  where l.id=p_id
 );
end $function$
;
