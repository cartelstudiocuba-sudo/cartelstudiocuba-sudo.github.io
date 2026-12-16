const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM('<dialog open><header class="plan-dialog-head"><h2>Detalle de tarea</h2><button>×</button></header><div class="plan-popup-body"></div></dialog>',{url:'https://example.test/plan-trabajo.html',runScripts:'outside-only'}).window,d=w.document;
 w.$=(tag,text='',cls='')=>{const e=d.createElement(tag);e.textContent=text;e.className=cls;return e};w.btn=(text,cls,click)=>{const x=w.$('button',text,cls);x.type='button';x.onclick=click;return x};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 const equipment={id:'item',name:'Pared B de carpa #2',code:'EQ-0156',unit_value:10,has_photo:false};
 const obligation={id:'ob1',kind:'preventive',status:'pending',task_id:'task',followup_responsible:'Gestor Técnico',description:'Reparar pared',notes:'Coserla'};
 let incident={id:'incident',item_id:'item',workflow_version:2,status:'repair',operational_state:'active',responsible:'Alejandro',detected_on:'2026-12-11',problem:'Corte',solution:'Revisar',history:[],obligations:[obligation,{...obligation,id:'other-ob',task_id:'other-task'}]};
 let calls=[],rendered=0,loaded=0,permission={manage:true},rejectRead=false,failSave=false,holdSave=null,committed=false;
 w.busy=false;w.rpc=async(name,args)=>{
  calls.push({name,args});
  if(name==='incident_task_followup'){if(rejectRead)throw Error('Incidencia no disponible');return {incident,equipment};}
  if(name==='incident_v2_caps')return permission;
  if(name==='incident_v2_evidence')return [1,2,3].map(n=>({filename:'foto-'+n+'.jpg',content:'data:image/jpeg;base64,/9j/2Q==',purpose:'registration'}));
  if(name==='incident_v2_change'){if(failSave)throw Error('No se pudo guardar');if(holdSave)await holdSave;committed=true;if(args.p_data.action==='update')incident={...incident,history:[...incident.history,{at:'2026-12-11T18:30:00Z',action:'update',note:args.p_data.note,actor_name:'Gestor Técnico',obligation_id:'ob1'}],obligations:incident.obligations.map(o=>o.id==='ob1'?{...o,initial_notes:o.initial_notes??o.notes,notes:args.p_data.note}:o)};if(args.p_data.action==='resolve')incident={...incident,obligations:incident.obligations.map(o=>o.id==='ob1'?{...o,status:'resolved'}:o)};return 'saved';}
  throw Error('Unexpected RPC '+name);
 };
 w.renderTaskMenu=(dialog,body,t,p)=>{rendered++;body.textContent=t.title};w.load=async()=>{loaded++};
 w.eval(fs.readFileSync('assets/incident-followup.js','utf8'));
 const js=fs.readFileSync('assets/work-plan.js','utf8');w.eval(js.slice(js.indexOf('function openIncidentFromTask('),js.indexOf('function renderTaskMenu(')));
 const dialog=d.querySelector('dialog'),body=d.querySelector('.plan-popup-body'),header=d.querySelector('header'),t={id:'task',equipment_incident_id:'incident',title:'Original',scheduled_on:null};
 const tick=()=>new Promise(r=>setTimeout(r,0));
 async function open(){w.openIncidentFromTask(body,t,{});const host=body.querySelector('.plan-incident-native-host');assert.ok(host);assert.equal(body.querySelector('iframe'),null);assert.equal(dialog.dataset.incidentMode,'1');assert.equal(host.hidden,true);const shadow=host.shadowRoot;shadow.querySelector('link').dispatchEvent(new w.Event('load'));await tick();return {host,shadow}}
 let {host,shadow}=await open();
 assert.equal(host.hidden,false);assert.equal(header.hidden,true);assert.equal(d.querySelectorAll('dialog').length,1);
 assert.deepEqual([...shadow.querySelectorAll('.incident-control-footer>button')].map(x=>x.textContent),['Volver a la tarea','Registrar avance','Registrar resolución']);
 assert.equal(shadow.querySelectorAll('.incident-control-obligation').length,1);assert.equal(shadow.querySelector('.incident-control-selector'),null);
 assert.equal(shadow.querySelector('.incident-control-planning').textContent,'Por distribuir');
 const accordions=[...shadow.querySelectorAll('.incident-control-accordion')];accordions.forEach(a=>a.open=true);
 assert.equal(accordions.length,2);assert.equal(accordions[0].nextElementSibling,accordions[1]);assert.ok(accordions.every(a=>a.open));
 assert.equal(shadow.querySelector('.incident-control-footer').closest('#fields'),null);
 assert.equal(new URL(shadow.querySelector('link').href).pathname+new URL(shadow.querySelector('link').href).search,fs.readFileSync('plan-trabajo.html','utf8').match(/\/assets\/equipment\.css\?v=[^"]+/)[0]);
 const photos=[...shadow.querySelectorAll('.incident-evidence-open')];assert.equal(photos.length,3);assert.equal(photos[0].parentElement.style.getPropertyValue('--evidence-columns'),'3');photos[0].click();
 const gallery=shadow.querySelector('.incident-evidence-viewer[open]');assert.ok(gallery);gallery.querySelector('.incident-evidence-arrow.next').click();assert.equal(gallery.querySelector('a[download]').download,'foto-2.jpg');
 gallery.querySelector('[aria-label="Acercar fotografía"]').click();assert.equal(gallery.querySelector('[aria-label="Restablecer zoom"]').textContent,'150%');gallery.querySelector('[aria-label="Cerrar fotografía"]').click();assert.equal(shadow.querySelector('.incident-evidence-viewer'),null);

 accordions.forEach(a=>a.open=false);
 assert.deepEqual(JSON.parse(JSON.stringify(calls[0].args)),{p_incident:'incident',p_task:'task'});
 assert.ok(!calls.some(c=>c.name==='equipment_list_light'||c.name==='equipment_list'||c.name==='work_plan_global'));
 const btn=label=>[...shadow.querySelectorAll('button')].find(x=>x.textContent===label);
 btn('Registrar avance').click();assert.equal(shadow.querySelector('#dialog-title').textContent,'Registrar avance');assert.match(shadow.querySelector('.incident-evidence-picker').textContent,/Galería.*Tomar foto/);assert.equal(shadow.querySelector('[name=note]').parentElement.textContent,'Actualización de seguimiento');assert.equal(shadow.querySelector('[name=note]').parentElement.nextElementSibling.classList.contains('incident-evidence-picker'),true);
 shadow.querySelector('[name=note]').value='Avance';
 failSave=true;await shadow.querySelector('form').onsubmit({preventDefault(){}});assert.match(shadow.querySelector('#form-error').textContent,/No se pudo guardar/);
 failSave=false;await shadow.querySelector('form').onsubmit({preventDefault(){}});assert.equal(committed,true);assert.equal(calls.filter(c=>c.name==='incident_v2_change').at(-1).args.p_data.obligation_id,'ob1');assert.equal(dialog.dataset.incidentMode,'1');
 assert.equal(shadow.querySelector('#dialog-title').textContent,'Seguimiento de incidencia');assert.match(shadow.querySelector('.incident-route-node[data-latest=true]').textContent,/Avance registrado.*Última actualización.*Avance/);assert.equal(shadow.querySelector('.incident-route-observation p').textContent,'Coserla');
 // Back from an action returns to the incident, never to another page.
 btn('Registrar resolución').click();btn('Volver').click();await tick();assert.equal(shadow.querySelector('#dialog-title').textContent,'Seguimiento de incidencia');
 btn('Registrar resolución').click();assert.equal(shadow.querySelector('[name=note]').parentElement.nextElementSibling.classList.contains('incident-resolution-technical'),true);assert.deepEqual([...shadow.querySelectorAll('.incident-resolution-control')].map(x=>x.dataset.kind),['date','cost','status']);const trigger=shadow.querySelector('.incident-resolution-status-trigger');trigger.click();assert.equal(shadow.querySelector('.incident-resolution-status-menu').hidden,false);shadow.querySelector('.incident-resolution-option[data-state=reviewed]').click();assert.equal(shadow.querySelector('[name=resulting_state]').value,'reviewed');shadow.querySelector('[name=note]').value='Resuelta';let release;holdSave=new Promise(r=>{release=r});const saving=shadow.querySelector('form').onsubmit({preventDefault(){}});
 dialog.dispatchEvent(new w.Event('cancel',{cancelable:true}));assert.equal(dialog.dataset.incidentMode,'1');release();await saving;holdSave=null;
 assert.deepEqual([...shadow.querySelectorAll('.incident-control-footer>button')].map(x=>x.textContent),['Volver a la tarea']);
 btn('Volver a la tarea').click();await tick();assert.equal(rendered,1);assert.ok(loaded>=1);assert.equal(dialog.dataset.incidentMode,'0');assert.equal(header.hidden,false);assert.equal(body.textContent,'Original');
 // Permission failure and targeted-load error leave a usable return action.
 rejectRead=true;({host,shadow}=await open());assert.equal(header.hidden,false);assert.match(body.textContent,/Incidencia no disponible/);header.querySelector('button').click();await tick();assert.equal(rendered,2);
 const css=fs.readFileSync('assets/work-plan.css','utf8');assert.match(css,/\.plan-task-menu\{grid-template-columns:none;grid-template-rows:auto;grid-auto-flow:column;grid-auto-columns:minmax\(65px,1fr\)/);assert.doesNotMatch(css,/\.plan-task-menu-item:nth-last-child\(1\):nth-child\(odd\)/);assert.match(css,/\.plan-task-menu-item:not\(:disabled\):hover\{transform:translateY\(-2px\)/);assert.match(css,/prefers-reduced-motion:reduce[\s\S]*?plan-task-menu-item,\.plan-task-menu-icon\{transition:none\}/);
 w.close();console.log('Native incident form: no iframe/full inventory, same modal, linked obligation, permissions, evidence, guarded save, reload and return OK');
})().catch(e=>{console.error(e);process.exit(1)});
