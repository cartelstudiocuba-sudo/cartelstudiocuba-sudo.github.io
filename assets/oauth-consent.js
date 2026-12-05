(() => {
  "use strict";
  const client = supabase.createClient("https://jhumvctocphyiwhszeaz.supabase.co", "sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn", {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  const registeredClient = "f5dc132a-cdb4-4b1d-8984-4aa72739e3c6";
  const registeredCallback = "https://chatgpt.com/connector/oauth/8PLacK4p_wcS";
  const allowedScopes = new Set(["openid", "email", "offline_access"]);
  const $ = id => document.getElementById(id);
  const authorizationId = new URLSearchParams(location.search).get("authorization_id");
  const status = message => { $("status").textContent = message; };
  async function load(){
    if (!authorizationId || authorizationId.length > 200) {status("Abre esta página desde una solicitud de conexión válida.");return;}
    const {data:user,error} = await client.auth.getUser();
    if(error || !user?.user){
      const next = location.pathname + location.search;
      $("signin").href = "/?next=" + encodeURIComponent(next);
      $("signin").hidden = false;
      status("Inicia sesión con tu cuenta de Gestión para revisar la solicitud.");
      return;
    }
    const result = await client.auth.oauth.getAuthorizationDetails(authorizationId);
    if(result.error || !result.data || !result.data.authorization_id){
      status("La solicitud caducó o no se puede revisar. Vuelve a iniciar la conexión desde ChatGPT.");
      return;
    }
    $("client").textContent = result.data.client?.name || "Aplicación externa";
    $("scopes").textContent = String(result.data.scope || "Sin ámbitos declarados");
    $("details").hidden = false;
    const approve = document.querySelector("#details footer button:last-child");
    const warning = document.querySelector("#details .warning");
    const scopes = String(result.data.scope || "").trim().split(/\s+/).filter(Boolean);
    const authorized = result.data.client?.id === registeredClient &&
      result.data.redirect_uri === registeredCallback &&
      scopes.every(scope => allowedScopes.has(scope));
    if (authorized) {
      warning.textContent = "Acceso de consulta sujeto a tus permisos de Gestión.";
      status("Solicitud pendiente de revisión.");
      approve.disabled = false;
      approve.onclick = async () => {
        approve.disabled = true;
        $("deny").disabled = true;
        status("Autorizando conexión…");
        try {
          const response = await client.auth.oauth.approveAuthorization(authorizationId, {skipBrowserRedirect:true});
          if (response.error) throw response.error;
          const destination = new URL(response.data.redirect_url);
          if (destination.origin + destination.pathname !== registeredCallback) throw new Error("Destino no autorizado");
          location.assign(destination.href);
        } catch {
          approve.disabled = false;
          $("deny").disabled = false;
          status("No se pudo completar la autorización. Inténtalo de nuevo.");
        }
      };
    } else {
      warning.textContent = "Esta solicitud no coincide con el cliente y los permisos registrados.";
      status("Solicitud no autorizada.");
    }
    $("deny").onclick = async () => {
      $("deny").disabled = true;
      try {
        const response = await client.auth.oauth.denyAuthorization(authorizationId);
        if(response.error)throw response.error;
        $("details").hidden = true;
        status("Solicitud rechazada.");
      } catch {
        $("deny").disabled = false;
        status("No se pudo rechazar la solicitud. Inténtalo de nuevo.");
      }
    };
  }
  load().catch(()=>status("No se pudo comprobar la solicitud. Inténtalo de nuevo."));
})();
