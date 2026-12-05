begin;
create or replace function public.cartel_mcp_access_token_hook(event jsonb)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  claims jsonb := event->'claims';
  requested_client text := nullif(claims->>'client_id','');
  session_client text;
  registered_client constant text := 'f5dc132a-cdb4-4b1d-8984-4aa72739e3c6';
begin
  if jsonb_typeof(claims) is distinct from 'object' then
    raise exception 'Invalid token claims' using errcode='42501';
  end if;
  if nullif(claims->>'session_id','') is not null then
    select s.oauth_client_id::text into session_client
    from auth.sessions s
    where s.id=(claims->>'session_id')::uuid
      and s.user_id=(event->>'user_id')::uuid;
  end if;
  if requested_client is null and session_client is null
     and coalesce(event->>'authentication_method','') <> 'oauth_provider/authorization_code' then
    return jsonb_build_object('claims',claims);
  end if;
  if coalesce(requested_client,session_client) is distinct from registered_client
     or (requested_client is not null and session_client is not null and requested_client<>session_client) then
    raise exception 'OAuth client not authorized' using errcode='42501';
  end if;
  claims := jsonb_set(claims,'{role}',to_jsonb('cartel_mcp_reader'::text));
  claims := jsonb_set(claims,'{client_id}',to_jsonb(registered_client));
  return jsonb_build_object('claims',claims);
end;
$$;
revoke all on function public.cartel_mcp_access_token_hook(jsonb) from public, anon, authenticated, cartel_mcp_reader;
grant execute on function public.cartel_mcp_access_token_hook(jsonb) to supabase_auth_admin;
commit;
