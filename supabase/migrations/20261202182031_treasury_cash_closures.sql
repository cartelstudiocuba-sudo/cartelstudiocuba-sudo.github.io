create table studio_access_private.treasury_cash_closures (
 id uuid primary key, start_on date not null, end_on date not null, created_at timestamptz not null default now(), actor uuid not null, rows jsonb not null,
 check(start_on<=end_on)
);
alter table studio_access_private.treasury_cash_closures enable row level security;
revoke all on studio_access_private.treasury_cash_closures from public,anon,authenticated;
create or replace function studio_access_private.cash_closure_rows(p_start date,p_end date)
returns jsonb language sql stable set search_path='' as $$
 with base as (
 select l.id,l.fund,f.label as fund_label,l.currency,l.amount,l.occurred_on,l.concept,l.area,l.source,
 coalesce(o.created_by_name,b.requester_name) as requester,
 l.metadata->>'origin' as origin,
 case when l.source='transfer' then split_part(l.source_key,':',2) when l.source='inventory_order_transfer' then l.metadata->>'delivery_id' else null end as transfer_ref,
 md5(jsonb_build_array(l.fund,l.currency,l.amount,l.occurred_on,l.concept,l.area,l.source,l.metadata)::text) as version
 from studio_access_private.treasury_ledger l join studio_access_private.treasury_funds f on f.code=l.fund
 left join public.inventory_orders o on l.source='inventory_order_transfer' and o.id::text=l.metadata->>'order_id'
 left join public.purchase_budget_requests b on l.source='budget' and l.source_key='budget:'||b.id::text
 where l.amount<>0
 ), previous as (
 select distinct on (r->>'id') r from studio_access_private.treasury_cash_closures c cross join lateral jsonb_array_elements(c.rows) r
 order by r->>'id',c.created_at desc,c.id desc
 )
 select coalesce(jsonb_agg(to_jsonb(b)||jsonb_build_object('settled',coalesce(p.r->>'version'=b.version and p.r->>'status' in ('already','executed'),false),'carried',not coalesce(b.occurred_on between p_start and p_end,false)) order by b.fund_label,b.occurred_on,b.id),'[]'::jsonb)
 from base b left join previous p on p.r->>'id'=b.id::text
 where b.occurred_on between p_start and p_end or (p.r->>'status'='pending' and b.occurred_on<=p_end)
$$;
revoke all on function studio_access_private.cash_closure_rows(date,date) from public,anon,authenticated;
create function public.treasury_cash_preview(p_start date,p_end date) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not studio_access_private.fridge_manager() then raise exception 'Acceso no autorizado';end if;
 if p_start is null or p_end is null or p_end<p_start or p_end-p_start>366 then raise exception 'Selecciona un período válido (hasta un año)';end if;
 return studio_access_private.cash_closure_rows(p_start,p_end);
end $$;
create function public.treasury_cash_close(p_id uuid,p_start date,p_end date,p_rows jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare current_rows jsonb; saved jsonb; prior studio_access_private.treasury_cash_closures;
begin
 if not studio_access_private.fridge_manager() then raise exception 'Acceso no autorizado';end if;
 if p_id is null or jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Cuadre inválido';end if;
 perform pg_advisory_xact_lock(hashtextextended('cartel.treasury',0));
 select * into prior from studio_access_private.treasury_cash_closures where id=p_id;
 if found then return to_jsonb(prior)-'actor';end if;
 current_rows:=public.treasury_cash_preview(p_start,p_end);
 if jsonb_array_length(current_rows)<>jsonb_array_length(p_rows) or exists(
 select 1 from jsonb_array_elements(current_rows) c where (select count(*) from jsonb_array_elements(p_rows) r where r->>'id'=c->>'id' and r->>'version'=c->>'version' and ((c->>'settled'='true' and r->>'status'='previous') or (c->>'settled'='false' and r->>'status' in ('already','executed','pending'))))<>1
 ) then raise exception 'Los movimientos cambiaron. Vuelve a revisar el período.';end if;
 select coalesce(jsonb_agg(c||jsonb_build_object('status',case when r->>'status'='previous' then 'already' else r->>'status' end,'previous',r->>'status'='previous') order by c->>'fund_label',c->>'occurred_on',c->>'id'),'[]') into saved from jsonb_array_elements(current_rows) c join jsonb_array_elements(p_rows) r on c->>'id'=r->>'id';
 insert into studio_access_private.treasury_cash_closures values(p_id,p_start,p_end,now(),auth.uid(),saved) returning * into prior;
 return to_jsonb(prior)-'actor';
end $$;
create function public.treasury_cash_history() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not studio_access_private.fridge_manager() then raise exception 'Acceso no autorizado';end if;
 return coalesce((select jsonb_agg(to_jsonb(c)-'actor' order by c.created_at desc) from studio_access_private.treasury_cash_closures c),'[]');
end $$;
revoke all on function public.treasury_cash_preview(date,date),public.treasury_cash_close(uuid,date,date,jsonb),public.treasury_cash_history() from public,anon;
grant execute on function public.treasury_cash_preview(date,date),public.treasury_cash_close(uuid,date,date,jsonb),public.treasury_cash_history() to authenticated;
