const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM('<dialog open class="plan-task-list-dialog"></dialog>',{runScripts:'outside-only'}).window,d=w.document;
 const js=fs.readFileSync('assets/work-plan.js','utf8'),requests=[],shown=[];
 w.busy=false;w.rpc=()=>{};w.taskOrigin=()=> 'finance';
 w.HTMLDialogElement.prototype.showModal=function(){shown.push(this.textContent);this.open=true;};
 w.CartelIncidentFollowup={mountTask(host,{task}){return {
  start:()=>new Promise((resolve,reject)=>requests.push({resolve(){host.textContent='Entrega '+task.id;resolve()},reject})),dispose(){}
 }}};
 w.eval(js.slice(js.indexOf('const $='),js.indexOf('const labels='))+
  js.slice(js.indexOf('function taskDialog('),js.indexOf('function openTaskList('))+
  js.slice(js.indexOf('let pendingIncident='),js.indexOf('const incidentTaskKinds='))+
  js.slice(js.indexOf('function openIncidentFromTask('),js.indexOf('function renderRecurringTaskHeader(')));
 const open=id=>w.openTaskMenu({id,equipment_incident_id:'i'},{}),tick=()=>new Promise(r=>setTimeout(r,0));
 open('a');open('a');await tick();assert.equal(requests.length,1);assert.equal(shown.length,0);
 assert.equal(d.querySelector('.plan-incident-loading'),null);
 open('b');requests[0].resolve();await tick();assert.equal(shown.length,0);
 w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));requests[1].resolve();await tick();
 assert.equal(d.querySelectorAll('.plan-task-menu-dialog').length,0);
 open('c');requests[2].reject(Error('Sin conexión'));await tick();
 assert.match(shown[0],/Sin conexión.*Reintentar/);
 d.querySelector('.plan-secondary').click();requests[3].resolve();await tick();
 assert.equal(shown.length,1);assert.match(d.body.textContent,/Entrega c/);
 d.querySelector('.plan-task-menu-dialog').dispatchEvent(new w.Event('close'));
 open('d');requests[4].resolve();await tick();assert.equal(shown.length,2);
 assert.match(shown[1],/Entrega d/);assert.doesNotMatch(shown[1],/Cargando/);
 w.close();console.log('OK: deferred opening, duplicate click, stale response, Escape and retry');
})().catch(e=>{console.error(e);process.exit(1)});
