const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM('<main></main>',{url:'https://example.test/plan-trabajo.html',runScripts:'outside-only'}).window,d=w.document;
 w.$=(tag,text='',cls='')=>{const el=d.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;};
 w.btn=(text,cls,fn)=>{const b=w.$('button',text,cls);b.onclick=fn;return b;};w.taskOrigin=()=> 'equipment';w.taskOriginIcon=()=>w.$('span','🔧');w.priorities={normal:'Normal'};w.labels={pending:'Pendiente'};w.human=s=>s;
 let data={items:[{id:'p',name:'Nevera con ruedas',code:'EQ-0121',category:'Otros'}],incidents:[{id:'i',problem:'Tapón extraviado',solution:'Reponer tapón',obligations:[{task_id:'t',kind:'accessory',description:'Pendiente de reposición'}]}]};
 w.rpc=async(name)=>name==='incident_task_followup'?{incident:data.incidents[0],equipment:data.items[0]}:[{photo:'data:image/jpeg;base64,AAAA'}];
 w.eval(fs.readFileSync('assets/work-plan.js','utf8').split('const incidentTaskKinds=')[1].split('function renderTaskMenu(')[0].replace(/^/,'const incidentTaskKinds='));
 const task={id:'t',equipment_incident_id:'i',equipment_item_id:'p',title:'Gestionar reposición · Nevera',description:'EQ-0121 · Reponer\n/equipamiento.html?view=incidents&incident=i',status:'pending',priority:'normal'};
 const body=d.querySelector('main');w.renderIncidentTask(body,task,{role_title:'Gestor Técnico'},false);await new Promise(r=>setTimeout(r,10));
 assert.match(body.textContent,/Nevera con ruedas/);assert.match(body.textContent,/Reposición de accesorio/);assert.match(body.textContent,/Tapón extraviado/);assert.match(body.textContent,/Reponer tapón/);assert.doesNotMatch(body.textContent,/equipamiento.html/);assert.equal(body.querySelectorAll('.plan-incident-actions button').length,1);assert.match(body.querySelector('.plan-incident-actions button').textContent,/Abrir incidencia/);assert.equal(body.querySelector('.plan-task-text-edit'),null);assert.equal(body.querySelector('.plan-incident-picture').disabled,false);
 data.incidents[0].obligations=[{task_id:'t',kind:'economic',amount:5,recovered:2,currency:'USD',payer:'Persona',status:'partial',payments:[{date:'2026-12-11',amount:2}]}];body.replaceChildren();w.renderIncidentTask(body,task,{role_title:'Gestor Técnico'},false);await new Promise(r=>setTimeout(r,10));assert.match(body.textContent,/Saldo pendiente/);assert.match(body.textContent,/3[,.]00 USD/);assert.match(body.textContent,/2026-12-11/);
 console.log('Incident task design: photo, clean description, actual detail, links and economic payment history OK');w.close();
})().catch(e=>{console.error(e);process.exit(1)});
