const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM('<dialog open><header class="plan-dialog-head"><h2>Detalle de tarea</h2><button>×</button></header><div class="plan-popup-body"></div></dialog>',{url:'https://example.test/plan-trabajo.html',runScripts:'outside-only'}).window,d=w.document;
 w.$=(tag,text='',cls='')=>{const e=d.createElement(tag);e.textContent=text;e.className=cls;return e;};w.busy=false;let rendered=0,loaded=0;w.renderTaskMenu=(dialog,body,t,p)=>{rendered++;body.textContent=t.title};w.load=async()=>{loaded++};
 const js=fs.readFileSync('assets/work-plan.js','utf8');w.eval(js.slice(js.indexOf('function openIncidentFromTask('),js.indexOf('function renderTaskMenu(')));
 const dialog=d.querySelector('dialog'),body=d.querySelector('.plan-popup-body'),header=d.querySelector('header'),t={id:'task',equipment_incident_id:'incident',title:'Original'};
 w.openIncidentFromTask(body,t,{});const frame=body.querySelector('iframe');assert.ok(frame);assert.match(frame.src,/taskReturn=1&task=task/);assert.equal(dialog.dataset.incidentMode,'1');
 const send=(type,extra={},origin=w.location.origin,source=frame.contentWindow)=>w.dispatchEvent(new w.MessageEvent('message',{origin,source,data:{type,...extra}}));
 send('task-incidence-ready');assert.equal(header.hidden,true);send('task-incidence-return',{},'https://other.test');assert.equal(rendered,0);
 send('task-incidence-busy',{busy:true});send('task-incidence-return');assert.equal(rendered,0);send('task-incidence-busy',{busy:false});send('task-incidence-return');await Promise.resolve();
 assert.equal(rendered,1);assert.equal(loaded,1);assert.equal(dialog.dataset.incidentMode,'0');assert.equal(header.hidden,false);assert.equal(body.textContent,'Original');assert.equal(body.querySelector('iframe'),null);
 const eq=fs.readFileSync('assets/equipment.js','utf8');assert.match(eq,/taskIncidentMode\?'Volver a la tarea':'Volver'/);assert.match(eq,/taskIncidentMessage\('task-incidence-return'\)/);assert.match(eq,/o\.task_id===params\.get\('task'\)/);
 const css=fs.readFileSync('assets/work-plan.css','utf8');assert.match(css,/\.plan-task-menu\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);w.close();console.log('Incident navigation: same dialog, verified message source, busy guard, return and reload, common 2-column controls OK');
})().catch(e=>{console.error(e);process.exit(1)});
