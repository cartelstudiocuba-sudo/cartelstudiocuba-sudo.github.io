create or replace function public.treasury_monthly(p_month date, p_workers boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not studio_access_private.fridge_manager() then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(t) order by day,currency) from (
 select l.occurred_on as day,l.currency,sum(greatest(l.amount,0)) as income,sum(greatest(-l.amount,0)) as expense,
 sum(case when l.fund='profit' then greatest(l.amount,0) else 0 end) as profit_income
 from studio_access_private.treasury_ledger l join studio_access_private.treasury_funds f on f.code=l.fund
 where f.worker=p_workers and l.source<>'transfer' and l.occurred_on>=date_trunc('month',p_month)::date
 and l.occurred_on<(date_trunc('month',p_month)+interval '1 month')::date
 group by l.occurred_on,l.currency) t),'[]'::jsonb);
end $$;
