create table public.audiovisual_investment_proposals (
 id uuid primary key default gen_random_uuid(),
 created_by uuid not null default auth.uid(),
 proposed_on date not null default current_date,
 category text not null check(length(btrim(category)) between 1 and 100),
 equipment text not null check(length(btrim(equipment)) between 1 and 120),
 model text not null default '' check(length(model)<=120),
 quantity numeric(12,3) not null check(quantity>0 and quantity<1000000),
 unit_price numeric(14,2) not null check(unit_price>0 and unit_price<100000000000),
 currency text not null check(currency in ('USD','CUP')),
 purchase_url text not null default '' check(length(purchase_url)<=2000 and (purchase_url='' or purchase_url ~* '^https?://')),
 priority text not null check(priority in ('Baja','Normal','Alta','Urgente')),
 justification text not null check(length(btrim(justification)) between 1 and 1000),
 notes text not null default '' check(length(notes)<=2000),
 photo text not null default '' check(length(photo)<=350000 and (photo='' or photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')),
 status text not null default 'review' check(status in ('review','planned','rejected','requested','realized')),
 budget_id uuid references public.purchase_budget_requests(id) on delete set null,
 review_note text not null default '',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(round(quantity*unit_price,2)>0 and round(quantity*unit_price,2)<100000000000)
);
alter table public.audiovisual_investment_proposals enable row level security;
revoke all on public.audiovisual_investment_proposals from public,anon,authenticated;
create function studio_access_private.investment_caps() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('create',coalesce((c->>'request')::boolean,false) or coalesce((c->>'audiovisual')::boolean,false),'review',coalesce((c->>'audiovisual')::boolean,false) or coalesce((c->>'owner')::boolean,false),'access',auth.uid() is not null and (coalesce((c->>'request')::boolean,false) or coalesce((c->>'audiovisual')::boolean,false) or coalesce((c->>'owner')::boolean,false) or coalesce((c->>'manager')::boolean,false))) from public.purchase_budget_capabilities() c
$$;
create function studio_access_private.investment_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caps jsonb:=studio_access_private.investment_caps(); result jsonb;
begin
 if auth.uid() is null or not (caps->>'access')::boolean then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(p)||jsonb_build_object('budget_status',b.status) order by p.proposed_on desc,p.created_at desc),'[]'::jsonb) into result from public.audiovisual_investment_proposals p left join public.purchase_budget_requests b on b.id=p.budget_id;
 return jsonb_build_object('caps',caps,'proposals',result);
end $$;
create function studio_access_private.investment_action(p_action text,p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare caps jsonb:=studio_access_private.investment_caps(); p public.audiovisual_investment_proposals%rowtype; review_allowed boolean:=(caps->>'review')::boolean; create_allowed boolean:=(caps->>'create')::boolean; result uuid; budget_state text; payload jsonb:=p_data;
begin
 if auth.uid() is null or not (caps->>'access')::boolean then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if p_id is not null then
  select * into p from public.audiovisual_investment_proposals where id=p_id for update;
  if not found then raise exception 'Propuesta no encontrada';end if;
  if p.budget_id is not null then select status into budget_state from public.purchase_budget_requests where id=p.budget_id;end if;
 end if;
 if p_action='save' then
  if not create_allowed or (p_id is not null and (p.created_by<>auth.uid() or p.status not in ('review','rejected'))) then raise exception 'No puedes editar esta propuesta' using errcode='42501';end if;
  if p_id is null then
   insert into public.audiovisual_investment_proposals(proposed_on,category,equipment,model,quantity,unit_price,currency,purchase_url,priority,justification,notes,photo)
   values((payload->>'proposed_on')::date,btrim(payload->>'category'),btrim(payload->>'equipment'),coalesce(payload->>'model',''),(payload->>'quantity')::numeric,(payload->>'unit_price')::numeric,payload->>'currency',coalesce(payload->>'purchase_url',''),payload->>'priority',btrim(payload->>'justification'),coalesce(payload->>'notes',''),coalesce(payload->>'photo','')) returning id into result;
  else
   if payload->>'updated_at' is distinct from p.updated_at::text and (payload->>'updated_at')::timestamptz is distinct from p.updated_at then raise exception 'La propuesta cambió. Actualiza la lista.';end if;
   update public.audiovisual_investment_proposals set proposed_on=(payload->>'proposed_on')::date,category=btrim(payload->>'category'),equipment=btrim(payload->>'equipment'),model=coalesce(payload->>'model',''),quantity=(payload->>'quantity')::numeric,unit_price=(payload->>'unit_price')::numeric,currency=payload->>'currency',purchase_url=coalesce(payload->>'purchase_url',''),priority=payload->>'priority',justification=btrim(payload->>'justification'),notes=coalesce(payload->>'notes',''),photo=coalesce(payload->>'photo',''),status='review',review_note='',updated_at=now() where id=p_id returning id into result;
  end if;
 elsif p_action in ('approve','reject') then
  if not review_allowed or p_id is null or p.status<>'review' then raise exception 'No puedes revisar esta propuesta' using errcode='42501';end if;
  if p_action='reject' and length(btrim(coalesce(payload->>'note',''))) = 0 then raise exception 'Indica el motivo del rechazo';end if;
  update public.audiovisual_investment_proposals set status=case when p_action='approve' then 'planned' else 'rejected' end,review_note=left(coalesce(payload->>'note',''),2000),updated_at=now() where id=p_id returning id into result;
 elsif p_action='realize' then
  if not review_allowed or p_id is null or p.status<>'requested' or budget_state is distinct from 'approved' then raise exception 'Se requiere un presupuesto aprobado';end if;
  update public.audiovisual_investment_proposals set status='realized',updated_at=now() where id=p_id returning id into result;
 elsif p_action='budget' then
  if not create_allowed or p_id is null or (not review_allowed and p.created_by<>auth.uid()) then raise exception 'No puedes solicitar este presupuesto' using errcode='42501';end if;
  if p.budget_id is not null and p.budget_id=(payload->>'request_id')::uuid then return p.budget_id;end if;
  if not (p.status='planned' or (p.status='requested' and budget_state in ('rejected'))) then raise exception 'La propuesta aún no permite solicitar otro presupuesto';end if;
  if payload->'form'->>'kind' is distinct from 'Inversión' then raise exception 'Selecciona Inversión como tipo de presupuesto';end if;
  if (public.purchase_budget_capabilities()->>'request_area') is distinct from 'Audiovisual' then raise exception 'Se requiere acceso de solicitud audiovisual';end if;
  result:=(payload->>'request_id')::uuid;
  perform public.purchase_budget_submit_form(result,jsonb_set(payload->'form','{details}',coalesce(payload->'form'->'details','{}')||jsonb_build_object('investment_proposal_id',p_id,'purchase_url',p.purchase_url,'category',p.category,'model',p.model,'proposal_date',p.proposed_on,'proposal_notes',p.notes)));
  update public.audiovisual_investment_proposals set status='requested',budget_id=result,updated_at=now() where id=p_id;
 else raise exception 'Acción inválida';end if;
 return result;
end $$;
revoke all on function studio_access_private.investment_caps(),studio_access_private.investment_list(),studio_access_private.investment_action(text,uuid,jsonb) from public,anon;
grant execute on function studio_access_private.investment_caps(),studio_access_private.investment_list(),studio_access_private.investment_action(text,uuid,jsonb) to authenticated;
create function public.investment_proposal_caps() returns jsonb language sql stable security invoker set search_path='' as $$ select studio_access_private.investment_caps() $$;
create function public.investment_proposal_list() returns jsonb language sql stable security invoker set search_path='' as $$ select studio_access_private.investment_list() $$;
create function public.investment_proposal_action(p_action text,p_id uuid,p_data jsonb) returns uuid language sql security invoker set search_path='' as $$ select studio_access_private.investment_action(p_action,p_id,p_data) $$;
revoke all on function public.investment_proposal_caps(),public.investment_proposal_list(),public.investment_proposal_action(text,uuid,jsonb) from public,anon;
grant execute on function public.investment_proposal_caps(),public.investment_proposal_list(),public.investment_proposal_action(text,uuid,jsonb) to authenticated;