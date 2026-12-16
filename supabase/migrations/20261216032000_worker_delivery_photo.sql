-- Preserve signature requirements for manager receipts and all cash operations.
do $migration$
declare src text; old_block text:=$old$   if p_data->>'signature' is null or length(p_data->>'signature') not between 150 and 350000 or (p_data->>'signature') !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$' then raise exception 'Se requiere firma manuscrita del receptor';end if;
   if substring(decode(substr(p_data->>'signature',23),'base64') from 1 for 24)<>decode('89504e470d0a1a0a0000000d4948445200000280000000dc','hex') then raise exception 'Formato de firma inválido';end if;
   note:=ob->'destination_plan'->>'note';
   perform studio_access_private.incident_attach(p_incident,jsonb_build_array(jsonb_build_object('filename',case when destination='retire' then 'Firma de recepción de baja por Manager General' else 'Firma de entrega al pagador' end,'content',p_data->>'signature')),'destination_receipt');
$old$;
begin
 src:=pg_get_functiondef('studio_access_private.incident_v2_change(uuid,jsonb)'::regprocedure);
 if position(old_block in src)=0 or position('''authorisation'',ob->''destination_plan'',''receipt_signed'',true' in src)=0 then
  raise exception 'Revisar la versión del procedimiento de bajas';
 end if;
 src:=replace(src,old_block,$new$   if p_data ? 'proposal_at' and p_data->>'proposal_at' is distinct from ob#>>'{destination_plan,proposed_at}' then
    raise exception 'El destino ha cambiado. Vuelve a abrir la tarea.';
   end if;
   if p_data->>'proof_type'='photo' then
    if destination is distinct from 'deliver' or p_data ? 'signature' or coalesce(p_data->'evidence','[]'::jsonb)<>'[]'::jsonb then
     raise exception 'La fotografía solo corresponde a la entrega al pagador';
    end if;
    declare image text:=p_data->>'photo'; bytes bytea;
    begin
     if image is null or length(image) not between 300 and 1500000 or image !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$' then
      raise exception 'Adjunta una fotografía JPEG de la entrega';
     end if;
     bytes:=decode(substr(image,24),'base64');
     if right(encode(substring(bytes from length(bytes)-1),'hex'),4)<>'ffd9'
       or position(decode('ffda','hex') in bytes)=0
       or (position(decode('ffc0','hex') in bytes)=0 and position(decode('ffc2','hex') in bytes)=0) then
      raise exception 'Fotografía de entrega incompleta';
     end if;
     perform studio_access_private.incident_attach(p_incident,jsonb_build_array(jsonb_build_object('filename','Entrega al pagador.jpg','content',image)),'destination_photo');
    end;
   else
$new$||old_block||$new$   end if;
   note:=ob->'destination_plan'->>'note';
$new$);
 src:=replace(src,$x$'authorisation',ob->'destination_plan','receipt_signed',true$x$,
  $x$'authorisation',ob->'destination_plan','receipt_signed',p_data->>'proof_type' is distinct from 'photo','proof_type',case when p_data->>'proof_type'='photo' then 'photo' else 'signature' end$x$);
 execute src;
 src:=pg_get_functiondef('studio_access_private.sync_area_debt_tasks()'::regprocedure);
 src:=replace(src,$x$when ob->'destination_plan'->>'stage'='proposed' then 'Pendiente autorización de baja por Jefe de Área'$x$,
  $x$when ob->'destination_plan'->>'stage'='rejected' then left('Propuesta rechazada · '||coalesce(ob#>>'{destination_plan,authorisation_note}','Revisar destino'),2000)
    when ob->'destination_plan'->>'stage'='proposed' then 'Pendiente autorización de baja por Jefe de Área'$x$);
 execute replace(src,'Pendiente entrega firmada al trabajador que pagó','Pendiente entrega al trabajador que pagó con firma o fotografía');
end
$migration$;
