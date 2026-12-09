const sb=CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:false,detectSessionInUrl:false}});
const form=document.getElementById('loginForm'),btn=document.getElementById('btn'),err=document.getElementById('error');
function showError(message){err.textContent=message;err.style.display='block';}
function checkClock(session){const issue=CartelLoad.checkFreshSessionClock?.(session);if(issue)throw Error(issue);}
function loginError(error){if(error?.status===429||error?.code==='over_request_rate_limit')return 'Hay demasiados intentos de acceso. Espera un momento antes de volver a intentar.';if(error?.status>=500||error?.name==='AuthRetryableFetchError')return 'La conexión con el servidor de acceso no está disponible. Comprueba Internet y vuelve a intentar.';return 'Usuario o contraseña incorrectos, o correo sin confirmar.';}
let submitting=false;
form.addEventListener('submit',async event=>{
 event.preventDefault();if(submitting)return;submitting=true;err.style.display='none';btn.disabled=true;btn.textContent='Entrando…';
 const username=document.getElementById('email').value.trim().toLowerCase(),password=document.getElementById('password').value;
 let authenticated=false;
 try{
  let result;
  if(username.includes('@'))result=await sb.auth.signInWithPassword({email:username,password});
  else{
   const r=await sb.functions.invoke('system-account',{body:{action:'login',username,password}});
   if(r.error||r.data?.error||!r.data?.session)throw Error(loginError(r.error));
   checkClock(r.data.session);result=await sb.auth.setSession(r.data.session);
  }
  if(result.error||!result.data?.session)throw Error(loginError(result.error));
  authenticated=true;checkClock(result.data.session);
  const persisted=await sb.auth.getSession();
  if(persisted.error||!persisted.data?.session||persisted.data.session.user?.id!==result.data.session.user?.id)throw Error('La sesión no se pudo conservar en este navegador. Comprueba que permite guardar datos del sitio e intenta de nuevo.');
  const access=await sb.rpc('system_has_permission',{module:'rrhh',operation:'read'},{get:true});
  if(access.error)throw Error('La contraseña es correcta, pero no se pudieron comprobar tus permisos. Comprueba Internet y vuelve a intentar.');
  const verified=await sb.auth.getUser();
  if(verified.error||verified.data?.user?.id!==result.data.session.user?.id)throw Error('No se pudo confirmar la sesión con el servidor. Comprueba la conexión y vuelve a intentar.');
  if(CartelLoad.clockProblem?.())throw Error(CartelLoad.clockProblem());
  const next=new URLSearchParams(location.search).get('next');
  const destination=next?new URL(next,location.origin):null;
  location.replace(access.data&&destination?.origin===location.origin?destination.href:'/dashboard.html');
 }catch(e){showError(CartelLoad.clockProblem?.()||(authenticated&&['timeout','read_failed','offline'].includes(e.code)?'La contraseña es correcta. No se pudo completar la comprobación de la sesión; revisa Internet y vuelve a intentar.':e.message||'No se pudo iniciar sesión. Inténtalo nuevamente.'));}
 finally{document.getElementById('password').value='';btn.disabled=false;btn.textContent='Entrar →';submitting=false;}
});
const query=new URLSearchParams(location.search);
if(query.get('logout')==='local-only')showError('La sesión se cerró en este navegador, pero no se pudo confirmar el cierre en el servidor. Comprueba la conexión.');
else if(query.get('reason')==='session-ended')showError('No se pudo conservar la sesión anterior. Comprueba que la fecha y hora del equipo estén configuradas automáticamente y vuelve a iniciar sesión.');
else if(query.get('reason')==='account-changed')showError('La cuenta activa cambió en este navegador. Inicia sesión nuevamente.');
