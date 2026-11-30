-- Validate the combined CUP/USD balance just as Treasury does.
alter table public.inventory_orders add column if not exists funding_exchange_rate numeric check (funding_exchange_rate>0 and funding_exchange_rate<1000000);
CREATE OR REPLACE FUNCTION public.inventory_order_approve_funded(p_order_id uuid, p_expected_revision integer, p_quantities jsonb, p_note text, p_fund text, p_project text, p_currency text, p_rate numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o public.inventory_orders; total numeric; exchange_rate numeric; available_cup numeric;
begin
 if auth.uid() is null or not coalesce((studio_access_private.inventory_order_capabilities()->>'approve')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 if p_fund is null or p_fund not in ('fixed','investment','stimulus','profit','surplus','advertising','project') or p_currency is null or p_currency not in ('USD','CUP') or p_rate is null or p_rate<=0 or p_rate>=1000000 or (p_fund='project' and coalesce(length(trim(p_project)),0) not between 1 and 200) then raise exception 'Indica un origen financiero válido'; end if;
 exchange_rate:=p_rate;
 if p_currency='USD' and p_rate=1 then
  select (rates->>'USD')::numeric into exchange_rate from public.dashboard_exchange_rate_cache where id='eltoque-informal' and fetched_at>=now()-interval '24 hours';
 end if;
 if exchange_rate is null or exchange_rate<=0 or exchange_rate>=1000000 then raise exception 'No hay tasa de referencia válida. Actualiza o declara una tasa'; end if;
 perform pg_advisory_xact_lock(761820261018::bigint);
 perform pg_advisory_xact_lock(hashtextextended('cartel.treasury',0));
 select * into strict o from public.inventory_orders where id=p_order_id for update;
 if o.status<>'pending' or o.revision is distinct from p_expected_revision then raise exception 'La solicitud cambió. Actualiza antes de aprobar'; end if;
 update public.inventory_orders set funding_source=p_fund,funding_project=case when p_fund='project' then trim(p_project) end,funding_currency=p_currency,funding_rate=case when p_currency='USD' then 1 else exchange_rate end,funding_exchange_rate=exchange_rate where id=p_order_id;
 perform studio_access_private.inventory_order_decide_versioned(p_order_id,p_expected_revision,'approve',p_quantities,p_note);
 select round(coalesce(sum(i.approved_quantity*p.unit_cost),0)*case when p_currency='USD' then 1 else exchange_rate end,2) into total from public.inventory_order_items i join public.inventory_products p on p.id=i.product_id where i.order_id=p_order_id;
 available_cup:=studio_access_private.treasury_available(p_fund,'CUP')+studio_access_private.treasury_available(p_fund,'USD')*exchange_rate;
 if p_fund not in ('project','investment') and available_cup<total*(case when p_currency='USD' then exchange_rate else 1 end) then raise exception 'Saldo disponible total insuficiente (CUP + USD)'; end if;
end; $function$
;
CREATE OR REPLACE FUNCTION studio_access_private.inventory_delivery_replenish()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o public.inventory_orders; total numeric; value_usd numeric; memo text; meta jsonb; exchange_rate numeric; available_cup numeric;
begin
 if new.status<>'complete' or old.status='complete' then return new; end if;
 select * into strict o from public.inventory_orders where id=new.order_id;
 if o.funding_source is null then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended('cartel.treasury',0));
 select coalesce(sum(di.quantity*m.usd_unit_cost),0) into value_usd from public.inventory_delivery_items di join public.inventory_movements m on m.id=di.movement_id where di.delivery_id=new.id;
 total=round(value_usd*o.funding_rate,2);
 if total=0 then return new; end if;
 if total<0 then raise exception 'Costo inválido de entrega'; end if;
 memo='Reposición de insumos · Pedido #'||o.number||case when o.funding_source='project' then ' · Proyecto: '||o.funding_project else '' end;
 meta=jsonb_build_object('order_id',o.id,'delivery_id',new.id,'origin',o.funding_source,'project_reference',o.funding_project,'usd_cost',value_usd,'rate',o.funding_rate);
 exchange_rate:=coalesce(o.funding_exchange_rate,case when o.funding_currency='CUP' then o.funding_rate end);
 if exchange_rate is null then
  select (rates->>'USD')::numeric into exchange_rate from public.dashboard_exchange_rate_cache where id='eltoque-informal' and fetched_at>=now()-interval '24 hours';
 end if;
 meta:=meta||jsonb_build_object('exchange_rate',exchange_rate);
 if o.funding_source<>'project' then
 if exchange_rate is null or exchange_rate<=0 or exchange_rate>=1000000 then raise exception 'Tasa de referencia no disponible para validar la entrega'; end if;
 available_cup:=studio_access_private.treasury_available(o.funding_source,'CUP')+studio_access_private.treasury_available(o.funding_source,'USD')*exchange_rate;
 if available_cup<total*(case when o.funding_currency='USD' then exchange_rate else 1 end) and (o.funding_source<>'investment' or exists(select 1 from studio_access_private.treasury_reservations where fund=o.funding_source and status='reserved')) then raise exception 'Saldo disponible total insuficiente en el fondo de origen para esta entrega';end if;
 insert into studio_access_private.treasury_ledger(fund,currency,amount,occurred_on,concept,area,source,source_key,actor,metadata) values(o.funding_source,o.funding_currency,-total,(now() at time zone 'America/Havana')::date,memo,o.area,'inventory_order_transfer','inventory:delivery:'||new.id||':debit',auth.uid(),meta);
 end if;
 insert into studio_access_private.treasury_ledger(fund,currency,amount,occurred_on,concept,area,source,source_key,actor,metadata) values('supplies',o.funding_currency,total,(now() at time zone 'America/Havana')::date,memo,o.area,'inventory_order_transfer','inventory:delivery:'||new.id||':credit',auth.uid(),meta);
 return new;
end; $function$
;
