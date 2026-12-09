const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const runtime=fs.readFileSync(path.join(__dirname,'../assets/loading-runtime.js'),'utf8'),login=fs.readFileSync(path.join(__dirname,'../assets/login.js'),'utf8');
const token=iat=>'header.'+Buffer.from(JSON.stringify({iat})).toString('base64url')+'.signature';
(async()=>{
 const w=new JSDOM('<body></body>',{url:'https://example.test/rrhh-login.html',runScripts:'outside-only'}).window;
 w.Response=Response;w.Request=Request;w.AbortController=AbortController;let requests=0;const now=Math.floor(Date.now()/1000);
 w.fetch=async()=>{requests++;return new Response(JSON.stringify({access_token:token(now-3600)}),{status:200,headers:{'Content-Type':'application/json'}})};
 w.eval(runtime);assert.equal(w.CartelLoad.checkFreshSessionClock({access_token:token(now)}),'');
 assert.match(w.CartelLoad.checkFreshSessionClock({access_token:token(now-3600)}),/fecha u hora/);
 const blocked=await w.CartelLoad.fetch('https://example.test/auth/v1/token?grant_type=refresh_token',{method:'POST'});
 assert.equal(blocked.status,503);assert.equal(requests,0);
 // A new real password authentication is never blocked by the diagnostic.
 const signIn=await w.CartelLoad.fetch('https://example.test/auth/v1/token?grant_type=password',{method:'POST'});
 assert.equal(signIn.status,200);assert.equal(requests,1);assert.match(w.CartelLoad.clockProblem(),/Windows/);
 assert.equal(w.CartelLoad.checkFreshSessionClock({access_token:token(now)}),'');w.close();

 // Protected content stays concealed when session checks fail or the account changes.
 const protectedWindow=new JSDOM('<main>Private fixture</main>',{url:'https://example.test/dashboard.html',runScripts:'outside-only'}).window;
 protectedWindow.Response=Response;protectedWindow.Request=Request;protectedWindow.AbortController=AbortController;protectedWindow.fetch=async()=>new Response('{}');
 let redirect=null,authChange;protectedWindow.testRedirect=url=>redirect=url;
 protectedWindow.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'person'}}}}),onAuthStateChange:fn=>authChange=fn}})};
 protectedWindow.eval(runtime.replace("root.location.replace('/rrhh-login.html","root.testRedirect('/rrhh-login.html"));
 protectedWindow.CartelLoad.checkFreshSessionClock({access_token:token(now-3600)});
 protectedWindow.CartelLoad.createClient('https://example.test','synthetic');
 await new Promise(r=>setTimeout(r,10));
 assert.equal(protectedWindow.document.documentElement.hasAttribute('data-session-pending'),true);
 assert.equal(redirect,null);
 assert.match(protectedWindow.document.getElementById('cartel-load-notice').textContent,/fecha u hora/);
 protectedWindow.CartelLoad.checkFreshSessionClock({access_token:token(now)});
 protectedWindow.dispatchEvent(new protectedWindow.Event('pageshow'));await new Promise(r=>setTimeout(r,10));
 assert.equal(protectedWindow.document.documentElement.hasAttribute('data-session-pending'),false);
 authChange('SIGNED_OUT',null);assert.match(redirect,/reason=session-ended/);assert.equal(protectedWindow.document.documentElement.hasAttribute('data-session-pending'),true);
 protectedWindow.close();
 for(const mode of ['success','clock','lost','permission','rate','previous']){
  const dom=new JSDOM('<form id="loginForm"><input id="email" value="person@example.test"><input id="password" value="synthetic"><button id="btn"></button></form><div id="error"></div>',{url:'https://example.test/rrhh-login.html?next=%2Fdashboard.html'+(mode==='previous'?'&reason=session-ended':''),runScripts:'outside-only'}),win=dom.window;
  let permission=0,verified=0,redirected=null;win.testRedirect=url=>redirected=url;
  const session={user:{id:'person'},access_token:token(now)};
  const client={auth:{signInWithPassword:async()=>mode==='rate'?{error:{status:429}}:{data:{session}},getSession:async()=>({data:{session:mode==='lost'?null:session}}),getUser:async()=>{verified++;return {data:{user:session.user}};}},rpc:async()=>{permission++;return mode==='permission'?{error:{}}:{data:true};}};
  win.CartelLoad={createClient:()=>client,checkFreshSessionClock:()=>mode==='clock'?'La fecha u hora no coincide.':'',clockProblem:()=>mode==='clock'?'La fecha u hora no coincide.':''};
  win.eval(login.replace('location.replace(access.data','window.testRedirect(access.data'));
  const err=win.document.getElementById('error');
  if(mode==='previous'){assert.match(err.textContent,/sesión anterior/);win.close();continue;}
  win.document.getElementById('loginForm').dispatchEvent(new win.Event('submit',{cancelable:true,bubbles:true}));
  await new Promise(r=>setTimeout(r,10));
  assert.equal(win.document.getElementById('btn').disabled,false);
  assert.equal(win.document.getElementById('password').value,'');
  if(mode==='success'){assert.match(redirected,/dashboard.html/);assert.equal(permission,1);assert.equal(verified,1);}
  else{assert.equal(redirected,null);assert.equal(err.style.display,'block');assert.match(err.textContent,mode==='clock'?/fecha u hora/:mode==='lost'?/conservar/:mode==='permission'?/permisos/:/demasiados intentos/);}
  if(mode==='clock'||mode==='lost')assert.equal(permission,0);
  win.close();
 }
 console.log('Clock mismatch stops refresh retries, successful sessions verified before redirect, and failures remain visible.');
})().catch(e=>{console.error(e);process.exitCode=1});
