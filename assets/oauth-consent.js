(() => {
  "use strict";
  const client = supabase.createClient("https://jhumvctocphyiwhszeaz.supabase.co", "sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn", {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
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
    status("Solicitud pendiente de revisión.");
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
