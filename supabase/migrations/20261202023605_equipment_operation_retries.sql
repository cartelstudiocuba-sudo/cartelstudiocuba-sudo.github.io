create table studio_access_private.equipment_operations (
 actor uuid not null, request_id uuid not null, action text not null, item_id uuid, payload jsonb not null, result uuid not null, created_at timestamptz not null default now(), primary key(actor,request_id)
);
alter table studio_access_private.equipment_operations enable row level security;
revoke all on studio_access_private.equipment_operations from public,anon,authenticated;
create function studio_access_private.equipment_action_once(p_action text,p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare req uuid:=nullif(p_data->>'operation_id','')::uuid; previous studio_access_private.equipment_operations%rowtype; result uuid; payload jsonb:=p_data-'operation_id';
begin
 if not (studio_access_private.equipment_caps()->>'access')::boolean then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if req is null then return studio_access_private.equipment_action(p_action,p_id,payload);end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||req::text,0));
 select * into previous from studio_access_private.equipment_operations where actor=auth.uid() and request_id=req;
 if found then
 if previous.action is distinct from p_action or previous.item_id is distinct from p_id or previous.payload is distinct from payload then raise exception 'La operación ya fue registrada con otros datos';end if;
 return previous.result;end if;
 result:=studio_access_private.equipment_action(p_action,p_id,payload);
 insert into studio_access_private.equipment_operations(actor,request_id,action,item_id,payload,result) values(auth.uid(),req,p_action,p_id,payload,result);
 return result;
end $$;
revoke all on function studio_access_private.equipment_action_once(text,uuid,jsonb) from public,anon;
grant execute on function studio_access_private.equipment_action_once(text,uuid,jsonb) to authenticated;
create or replace function public.equipment_action(p_action text,p_id uuid,p_data jsonb) returns uuid language sql security invoker set search_path='' as $$select studio_access_private.equipment_action_once(p_action,p_id,p_data)$$;