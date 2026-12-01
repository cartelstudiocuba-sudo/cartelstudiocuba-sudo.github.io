create table studio_access_private.technical_access_cards (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(btrim(title)) between 1 and 120),
 area text not null default 'Audiovisuales' check(length(btrim(area)) between 1 and 100),
 icon text not null default 'general' check(icon in ('spreadsheet','alarm','computer','wifi','cloud','key','general')),
 credential_kind text not null default 'password' check(credential_kind in ('password','code')),
 url text not null default '' check(length(url)<=2000 and (url='' or url ~* '^https?://')),
 secret_id uuid not null unique,
 updated_at timestamptz not null default now()
);
create table studio_access_private.technical_access_audit (
 id bigint generated always as identity primary key,
 actor uuid not null,
 action text not null check(action in ('list','create','update')),
 card_id uuid,
 occurred_at timestamptz not null default now()
);
alter table studio_access_private.technical_access_cards enable row level security;
alter table studio_access_private.technical_access_audit enable row level security;
revoke all on studio_access_private.technical_access_cards,studio_access_private.technical_access_audit from public,anon,authenticated;
create function studio_access_private.technical_access_allowed() returns boolean language sql stable security definer set search_path='' as $$
select auth.uid() is not null and exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) and (studio_access_private.is_owner() or studio_access_private.inventory_order_role('gestor_tecnico'))
$$;
create function studio_access_private.technical_access_list() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not studio_access_private.technical_access_allowed() then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 insert into studio_access_private.technical_access_audit(actor,action) values(auth.uid(),'list');
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'area',c.area,'icon',c.icon,'credential_kind',c.credential_kind,'url',c.url,'updated_at',c.updated_at,'username',coalesce(v.decrypted_secret::jsonb->>'username',''),'credential',coalesce(v.decrypted_secret::jsonb->>'credential','')) order by c.title),'[]'::jsonb) into result from studio_access_private.technical_access_cards c join vault.decrypted_secrets v on v.id=c.secret_id;
 return result;
end $$;
create function studio_access_private.technical_access_save(p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare card studio_access_private.technical_access_cards%rowtype; result uuid; sid uuid; secret_text text;
begin
 if not studio_access_private.technical_access_allowed() then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if jsonb_typeof(p_data) is distinct from 'object' or length(coalesce(p_data->>'username',''))>500 or length(coalesce(p_data->>'credential',''))>2000 then raise exception 'Datos inválidos';end if;
 secret_text:=jsonb_build_object('username',coalesce(p_data->>'username',''),'credential',coalesce(p_data->>'credential',''))::text;
 if p_id is null then
  sid:=vault.create_secret(secret_text);
  insert into studio_access_private.technical_access_cards(title,area,icon,credential_kind,url,secret_id)
   values(btrim(p_data->>'title'),btrim(p_data->>'area'),p_data->>'icon',p_data->>'credential_kind',coalesce(p_data->>'url',''),sid) returning id into result;
  insert into studio_access_private.technical_access_audit(actor,action,card_id) values(auth.uid(),'create',result);
 else
  select * into card from studio_access_private.technical_access_cards where id=p_id for update;
  if not found then raise exception 'Acceso no encontrado';end if;
  if (p_data->>'updated_at')::timestamptz is distinct from card.updated_at then raise exception 'El acceso cambió. Actualiza la lista.';end if;
  perform vault.update_secret(card.secret_id,secret_text);
  update studio_access_private.technical_access_cards set title=btrim(p_data->>'title'),area=btrim(p_data->>'area'),icon=p_data->>'icon',credential_kind=p_data->>'credential_kind',url=coalesce(p_data->>'url',''),updated_at=now() where id=p_id returning id into result;
  insert into studio_access_private.technical_access_audit(actor,action,card_id) values(auth.uid(),'update',result);
 end if;
 return result;
end $$;
revoke all on function studio_access_private.technical_access_allowed(),studio_access_private.technical_access_list(),studio_access_private.technical_access_save(uuid,jsonb) from public,anon;
grant execute on function studio_access_private.technical_access_allowed(),studio_access_private.technical_access_list(),studio_access_private.technical_access_save(uuid,jsonb) to authenticated;
create function public.technical_access_allowed() returns boolean language sql stable security invoker set search_path='' as $$select studio_access_private.technical_access_allowed()$$;
create function public.technical_access_list() returns jsonb language sql security invoker set search_path='' as $$select studio_access_private.technical_access_list()$$;
create function public.technical_access_save(p_id uuid,p_data jsonb) returns uuid language sql security invoker set search_path='' as $$select studio_access_private.technical_access_save(p_id,p_data)$$;
revoke all on function public.technical_access_allowed(),public.technical_access_list(),public.technical_access_save(uuid,jsonb) from public,anon;
grant execute on function public.technical_access_allowed(),public.technical_access_list(),public.technical_access_save(uuid,jsonb) to authenticated;