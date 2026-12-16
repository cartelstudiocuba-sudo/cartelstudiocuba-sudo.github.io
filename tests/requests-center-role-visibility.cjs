const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM(fs.readFileSync('solicitudes.html','utf8'),{url:'https://example.test/solicitudes.html',runScripts:'outside-only'}).window;
 const calls=[];w.CartelLoad={deadline:fn=>fn(),createClient:()=>({auth:{getUser:async()=>({data:{user:{id:'tech'}}})},rpc:async name=>{calls.push(name);return {data:{home_role:'gestor_tecnico'},error:null};}})};
 w.eval(fs.readFileSync('assets/requests-center.js','utf8'));const api=w.CartelRequestsCenter;
 for(const role of ['gestor_tecnico','administrador','gestor_operativo_audiovisual',null])assert.equal(api.canAccess({home_role:role}),false);
 for(const role of ['jefe_audiovisuales','jefe_grafica','manager_general'])assert.equal(api.canAccess({home_role:role}),true);
 assert.equal(api.canAccess({is_owner:true}),true);
 api.mountDashboard({home:w.document.body,client:{},userId:'tech',navigation:{home_role:'gestor_tecnico'},open:()=>{}});assert.equal(w.document.querySelector('.request-center-home'),null);
 w.eval(fs.readFileSync('assets/requests-center-page.js','utf8'));await new Promise(r=>setTimeout(r,10));
 assert.deepEqual(calls,['system_my_navigation']);assert.match(w.document.getElementById('request-status').textContent,/reservada/);assert.equal(w.document.querySelector('.request-center-toolbar').hidden,true);
 console.log('Requests visibility: technical dashboard and direct page blocked; chief and general management retained.');w.close();
})().catch(e=>{console.error(e);process.exit(1)});
