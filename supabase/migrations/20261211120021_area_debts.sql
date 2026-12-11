create function studio_access_private.area_debts() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare av boolean:=coalesce(studio_access_private.inventory_order_role('jefe_audiovisuales'),false);
 gr boolean:=coalesce(studio_access_private.inventory_order_role('jefe_grafica'),false);
 admin boolean:=coalesce(studio_access_private.is_owner(),false) or coalesce(studio_access_private.inventory_order_role('manager_general'),false);
 records jsonb:='[]';
begin
 if auth.uid() is null or not (av or gr or admin) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 -- The equipment inventory is exclusively audiovisual. Never expose it to graphics-only chiefs.
 if av or admin then
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',o->>'id','type','economic','area','Audiovisual','title',p.name,'code',p.code,
 'item_id',p.id,'incident_id',i.id,'payer',o->>'payer','currency',o->>'currency',
 'amount',(o->>'amount')::numeric,'paid',coalesce((o->>'recovered')::numeric,0),
 'status',o->>'status','date',i.detected_on,'due',o->>'due_on','project',i.project,
 'problem',i.problem,'solution',i.solution,'agreement',o->>'description',
 'payments',coalesce((select jsonb_agg(jsonb_build_object('date',pay->>'date','amount',pay->'amount','method',pay->>'method') order by pay->>'date' desc) from jsonb_array_elements(coalesce(o->'payments','[]'::jsonb)) pay),'[]'::jsonb)
 ) order by i.detected_on desc,p.code),'[]'::jsonb) into records
 from studio_access_private.equipment_incidents i join studio_access_private.equipment_items p on p.id=i.item_id
 cross join lateral jsonb_array_elements(i.obligations) o
 where i.workflow_version=2 and o->>'kind'='economic' and o->>'currency' in ('USD','CUP','EUR');
 end if;
 return jsonb_build_object('areas',to_jsonb(array_remove(array[case when av or admin then 'Audiovisual' end,case when gr or admin then 'Gráfica' end],null)), 'rows',records);
end $$;
revoke all on function studio_access_private.area_debts() from public,anon,authenticated;
grant execute on function studio_access_private.area_debts() to authenticated;
create function public.area_debts() returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.area_debts()$$;
revoke all on function public.area_debts() from public,anon,authenticated;
grant execute on function public.area_debts() to authenticated;
