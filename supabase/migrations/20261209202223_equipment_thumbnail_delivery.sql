-- Thumbnails never replace the original photographs. Invalidate only on image changes.
alter table studio_access_private.equipment_items add column photo_thumbnail text not null default ''
  check (length(photo_thumbnail)<=16000 and (photo_thumbnail='' or photo_thumbnail ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'));
create function studio_access_private.equipment_invalidate_thumbnail() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.photo is distinct from old.photo then new.photo_thumbnail:='';end if;
 return new;
end $$;
revoke all on function studio_access_private.equipment_invalidate_thumbnail() from public,anon,authenticated;
create trigger equipment_invalidate_thumbnail before update of photo on studio_access_private.equipment_items
 for each row execute function studio_access_private.equipment_invalidate_thumbnail();

-- Keep the first inventory response lean as before.
do $migration$
declare definition text:=pg_get_functiondef('studio_access_private.equipment_list_light()'::regprocedure);
begin
 if strpos(definition,'to_jsonb(t)-''photo''')=0 then raise exception 'Unexpected light snapshot definition';end if;
 execute replace(definition,'to_jsonb(t)-''photo''','to_jsonb(t)-''photo''-''photo_thumbnail''');
end $migration$;

create function studio_access_private.equipment_thumbnails(p_ids uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce((studio_access_private.equipment_caps()->>'access')::boolean,false) then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if p_ids is null or cardinality(p_ids)>24 then raise exception 'Selección de fotografías inválida';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'updated_at',i.updated_at,'photo',i.photo_thumbnail)),'[]') from studio_access_private.equipment_items i where i.id=any(p_ids));
end $$;
revoke all on function studio_access_private.equipment_thumbnails(uuid[]) from public,anon;
grant execute on function studio_access_private.equipment_thumbnails(uuid[]) to authenticated;
create function public.equipment_thumbnails(p_ids uuid[]) returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.equipment_thumbnails(p_ids)$$;
revoke all on function public.equipment_thumbnails(uuid[]) from public,anon;
grant execute on function public.equipment_thumbnails(uuid[]) to authenticated;

-- Store thumbnails of future uploads atomically through the existing authorized equipment action.
do $migration$
declare definition text:=pg_get_functiondef('studio_access_private.equipment_action(text,uuid,jsonb)'::regprocedure);
 start_at integer:=strpos(definition,'elsif p_action=''item'' then');
 stop_at integer;
begin
 if start_at=0 or strpos(left(definition,start_at),'if not (caps->>''manage'')::boolean')=0 then raise exception 'Unexpected item action';end if;
 stop_at:=start_at+strpos(substr(definition,start_at),'elsif p_action=''prepare'' then')-1;
 if stop_at<=start_at then raise exception 'Unexpected item action boundary';end if;
 execute left(definition,stop_at-1) || $body$
  if p_data ? 'photo' and p_data ? 'photo_thumbnail' then
   if jsonb_typeof(p_data->'photo_thumbnail') is distinct from 'string' or length(p_data->>'photo_thumbnail')>16000 or (p_data->>'photo_thumbnail'<>'' and p_data->>'photo_thumbnail' !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') then raise exception 'Miniatura inválida';end if;
   update studio_access_private.equipment_items set photo_thumbnail=case when photo='' then '' else p_data->>'photo_thumbnail' end where id=v_id;
  end if;
 $body$ || substr(definition,stop_at);
end $migration$;
