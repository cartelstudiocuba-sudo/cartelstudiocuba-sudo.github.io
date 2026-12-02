alter table studio_access_private.technical_access_cards add column color text not null default 'yellow' check(color in ('yellow','blue','green','purple','orange','pink','red','cyan','white','slate')), drop constraint technical_access_cards_icon_check, add constraint technical_access_cards_icon_check check(icon in ('spreadsheet','alarm','computer','wifi','cloud','key','general','mail','web','folder','database','server','shield','document','social','code','qr','camera','lens','tripod','lighting','electronics','solder','tools','mechanics','tricycle','truck','battery','plug','monitor','printer','phone','audio','microphone','speaker','headphones','cables','memory','storage','drone','makeup','costume','cleaning','water','coffee','food','smoke','liquid','powder','ac','paint','carpentry','lock','transport','delivery')), drop constraint technical_access_cards_credential_kind_check, add constraint technical_access_cards_credential_kind_check check(credential_kind in ('password','code','pin','account','email','license','token','link','other'));
create or replace function studio_access_private.technical_access_list() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not studio_access_private.technical_access_allowed() then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 insert into studio_access_private.technical_access_audit(actor,action) values(auth.uid(),'list');
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'area',c.area,'icon',c.icon,'color',c.color,'credential_kind',c.credential_kind,'url',c.url,'updated_at',c.updated_at,'username',coalesce(v.decrypted_secret::jsonb->>'username',''),'credential',coalesce(v.decrypted_secret::jsonb->>'credential','')) order by c.title),'[]'::jsonb) into result from studio_access_private.technical_access_cards c join vault.decrypted_secrets v on v.id=c.secret_id;
 return result;
end $$;
create or replace function studio_access_private.technical_access_save(p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare card studio_access_private.technical_access_cards%rowtype; result uuid; sid uuid; secret_text text;
begin
 if not studio_access_private.technical_access_allowed() then raise exception 'Acceso no autorizado' using errcode='42501';end if;
 if jsonb_typeof(p_data) is distinct from 'object' or length(coalesce(p_data->>'username',''))>500 or length(coalesce(p_data->>'credential',''))>2000 then raise exception 'Datos inválidos';end if;
 secret_text:=jsonb_build_object('username',coalesce(p_data->>'username',''),'credential',coalesce(p_data->>'credential',''))::text;
 if p_id is null then
  sid:=vault.create_secret(secret_text);
  insert into studio_access_private.technical_access_cards(title,area,icon,color,credential_kind,url,secret_id)
   values(btrim(p_data->>'title'),'Audiovisuales',p_data->>'icon',coalesce(p_data->>'color','yellow'),p_data->>'credential_kind',coalesce(p_data->>'url',''),sid) returning id into result;
  insert into studio_access_private.technical_access_audit(actor,action,card_id) values(auth.uid(),'create',result);
 else
  select * into card from studio_access_private.technical_access_cards where id=p_id for update;
  if not found then raise exception 'Acceso no encontrado';end if;
  if (p_data->>'updated_at')::timestamptz is distinct from card.updated_at then raise exception 'El acceso cambió. Actualiza la lista.';end if;
  perform vault.update_secret(card.secret_id,secret_text);
  update studio_access_private.technical_access_cards set title=btrim(p_data->>'title'),icon=p_data->>'icon',color=coalesce(p_data->>'color',card.color),credential_kind=p_data->>'credential_kind',url=coalesce(p_data->>'url',''),updated_at=now() where id=p_id returning id into result;
  insert into studio_access_private.technical_access_audit(actor,action,card_id) values(auth.uid(),'update',result);
 end if;
 return result;
end $$;
