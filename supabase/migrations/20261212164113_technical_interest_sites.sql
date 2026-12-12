-- A shared directory of ordinary website bookmarks, separate from credentials.
create table studio_access_private.technical_interest_sites(
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(btrim(title)) between 1 and 120),
 url text not null check(length(url)<=2000 and url ~ '^https://[^/?#@[:space:]]+([/?#][^[:space:]]*)?$'),
 category text not null check(category in ('cartel','shopping','support','tools')),
 description text not null default '' check(length(description)<=300),
 sort_order integer not null default 100,
 archived_at timestamptz,
 updated_at timestamptz not null default now()
);
alter table studio_access_private.technical_interest_sites enable row level security;
revoke all on studio_access_private.technical_interest_sites from public,anon,authenticated;
create unique index technical_interest_sites_active_url on studio_access_private.technical_interest_sites(lower(url)) where archived_at is null;
insert into studio_access_private.technical_interest_sites(title,url,category,description,sort_order) values
 ('Instagram de El Cartel','https://www.instagram.com/cartelstudiocuba/','cartel','Publicaciones, trabajos y referencias del estudio.',10),
 ('Facebook de El Cartel','https://www.facebook.com/979778468740448','cartel','Página oficial y publicaciones del estudio.',20),
 ('YouTube de El Cartel','https://www.youtube.com/channel/UC5ZFLJ0h74SPjO5K5x2V_dw','cartel','Canal oficial, videoclips y portafolio audiovisual.',30),
 ('Revolico','https://www.revolico.com/','shopping','Buscar equipos, piezas, accesorios y proveedores locales.',10),
 ('B&H Photo Video','https://www.bhphotovideo.com/','shopping','Consultar especificaciones, compatibilidad y precios de tecnología audiovisual.',20),
 ('Amazon','https://www.amazon.com/','shopping','Comparar accesorios, repuestos y referencias de compra.',30),
 ('Soporte RED','https://support.reddigitalcinema.com/hc/en-us','support','Manuales, medios de almacenamiento, firmware y soporte técnico de las cámaras RED.',10),
 ('Blackmagic Design','https://www.blackmagicdesign.com/Support','support','Actualizaciones, manuales y soporte de cámaras y producción.',20),
 ('DJI Support','https://www.dji.com/support/product','support','Manuales, actualizaciones y asistencia para equipos DJI.',30),
 ('Sony Support','https://www.sony.com/electronics/support','support','Manuales, firmware y documentación de equipos Sony.',40),
 ('iFixit','https://www.ifixit.com/','support','Guías de reparación y mantenimiento de dispositivos.',50),
 ('ChatGPT','https://chatgpt.com/','tools','Consultas técnicas, investigación y apoyo para documentación.',10),
 ('Dropbox','https://www.dropbox.com/','tools','Acceso a archivos de trabajo y documentación compartida.',20),
 ('Google Maps','https://maps.google.com/','tools','Localizar proveedores, talleres y direcciones de interés.',30);
create function studio_access_private.technical_interest_sites_list() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not studio_access_private.technical_access_allowed() then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'url',url,'category',category,'description',description,'updated_at',updated_at) order by sort_order,title),'[]'::jsonb) from studio_access_private.technical_interest_sites where archived_at is null);
end $$;
create function studio_access_private.technical_interest_sites_save(p_id uuid,p_title text,p_url text,p_category text,p_description text,p_expected timestamptz) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not studio_access_private.technical_access_allowed() then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if p_id is null then
  insert into studio_access_private.technical_interest_sites(title,url,category,description) values(btrim(p_title),btrim(p_url),p_category,btrim(coalesce(p_description,''))) returning id into result;
 else
  update studio_access_private.technical_interest_sites set title=btrim(p_title),url=btrim(p_url),category=p_category,description=btrim(coalesce(p_description,'')),updated_at=now()
  where id=p_id and archived_at is null and updated_at=p_expected returning id into result;
  if result is null then raise exception 'El sitio cambió. Actualiza el directorio';end if;
 end if;
 return result;
end $$;
create function studio_access_private.technical_interest_sites_archive(p_id uuid,p_expected timestamptz) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not studio_access_private.technical_access_allowed() then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 update studio_access_private.technical_interest_sites set archived_at=now(),updated_at=now() where id=p_id and archived_at is null and updated_at=p_expected returning id into result;
 if result is null then raise exception 'El sitio cambió. Actualiza el directorio';end if;
 return result;
end $$;
revoke all on function studio_access_private.technical_interest_sites_list(),studio_access_private.technical_interest_sites_save(uuid,text,text,text,text,timestamptz),studio_access_private.technical_interest_sites_archive(uuid,timestamptz) from public,anon,authenticated;
grant execute on function studio_access_private.technical_interest_sites_list(),studio_access_private.technical_interest_sites_save(uuid,text,text,text,text,timestamptz),studio_access_private.technical_interest_sites_archive(uuid,timestamptz) to authenticated;
create function public.technical_interest_sites_list() returns jsonb language sql stable security invoker set search_path='' as $$select studio_access_private.technical_interest_sites_list()$$;
create function public.technical_interest_sites_save(p_id uuid,p_title text,p_url text,p_category text,p_description text,p_expected timestamptz) returns uuid language sql security invoker set search_path='' as $$select studio_access_private.technical_interest_sites_save(p_id,p_title,p_url,p_category,p_description,p_expected)$$;
create function public.technical_interest_sites_archive(p_id uuid,p_expected timestamptz) returns uuid language sql security invoker set search_path='' as $$select studio_access_private.technical_interest_sites_archive(p_id,p_expected)$$;
revoke all on function public.technical_interest_sites_list(),public.technical_interest_sites_save(uuid,text,text,text,text,timestamptz),public.technical_interest_sites_archive(uuid,timestamptz) from public,anon;
grant execute on function public.technical_interest_sites_list(),public.technical_interest_sites_save(uuid,text,text,text,text,timestamptz),public.technical_interest_sites_archive(uuid,timestamptz) to authenticated;
