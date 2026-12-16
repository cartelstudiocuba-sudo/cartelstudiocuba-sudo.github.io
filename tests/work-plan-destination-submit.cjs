const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function check(direct,rejected,delivery=false){
 const w=new JSDOM('<dialog open><header class="plan-dialog-head"><h2></h2><button>×</button></header><div class="plan-popup-body"></div></dialog>',{url:'https://example.test/plan-trabajo.html',runScripts:'outside-only'}).window;
 const d=w.document,dialog=d.querySelector('dialog'),body=d.querySelector('.plan-popup-body');
 w.$=(tag,text,cls)=>{const el=d.createElement(tag);el.textContent=text;el.className=cls;return el};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 const o={id:'debt',task_id:'tech',kind:'economic',amount:2,recovered:2,currency:'USD',payer:'Test',status:'destination_pending'};
 if(delivery){
  o.destination_plan={stage:'approved',kind:'deliver',proposed_at:'test'};
  w.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}});
  w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/png;base64,TEST';
 }
 if(rejected)o.destination_plan={stage:'rejected',kind:'retire',authorisation_note:'Revisar'};
 let reads=0,loads=0,menus=0,fail=true,submits=0;
 w.busy=false;w.load=async()=>loads++;w.renderTaskMenu=()=>menus++;
 w.rpc=async(name,args)=>{
  if(name==='incident_task_followup'){
   reads++;
   return {equipment:{id:'item',name:'Equipo'},incident:{id:'i',item_id:'item',workflow_version:2,status:'repair',obligations:[o],history:[]}};
  }
  if(name==='incident_v2_caps')return {manage:true};
  if(name==='incident_v2_evidence')return [];
  assert.equal(name,'incident_v2_change');assert.equal(args.p_data.action,delivery?'destination':'destination_propose');
  assert.equal(args.p_data.destination,'deliver');submits++;
  if(fail)throw Error('Sin conexión');
  await tick();
 };
 w.eval(fs.readFileSync('assets/incident-followup.js','utf8'));
 const src=fs.readFileSync('assets/work-plan.js','utf8');
 w.eval(src.slice(src.indexOf('function openIncidentFromTask('),src.indexOf('function renderRecurringTaskHeader(')));
 w.openIncidentFromTask(body,{id:'tech',equipment_incident_id:'i'}, {},direct);
 const root=body.querySelector('.plan-incident-native-host').shadowRoot;
 root.querySelector('link').dispatchEvent(new w.Event('load'));await tick();
 if(delivery){
  const pad=root.querySelector('canvas'),save=root.querySelector('#save');
  assert(save.disabled);pad.getBoundingClientRect=()=>({left:0,top:0,width:640,height:220});
  pad.onpointerdown({clientX:1,clientY:1});pad.onpointermove({clientX:5,clientY:6});pad.onpointerup();
  assert(!save.disabled);save.click();await tick();
  assert.match(root.querySelector('#form-error').textContent,/Sin conexión/);
  assert(dialog.open);assert.equal(root.querySelector('canvas'),pad);assert(root.querySelector('.ticket-pad.signed'));
  fail=false;save.click();save.click();await tick();await tick();
  assert.equal(submits,2);assert.equal(reads,1);assert.equal(loads,1);assert(!dialog.open);assert.equal(menus,0);
  w.close();return;
 }
 if(!rejected)root.querySelector('.incident-disposition-primary').click();
 root.querySelector('[data-tone=deliver]').click();
 const note=root.querySelector('textarea');note.value='Nueva propuesta';note.oninput();
 const save=root.querySelector('#save');save.click();await tick();
 assert(dialog.open);assert.equal(note.value,'Nueva propuesta');assert.match(root.querySelector('#form-error').textContent,/Sin conexión/);
 fail=false;save.click();save.click();await tick();await tick();
 assert.equal(submits,2);assert.equal(reads,1,'No volver a consultar el seguimiento después de enviar');
 assert.equal(dialog.open,false);assert.equal(menus,0);assert.equal(loads,1);
 w.close();
}
(async()=>{for(const direct of [true,false])for(const rejected of [true,false])await check(direct,rejected);
for(const direct of [true,false])await check(direct,false,true);
console.log('OK: physical delivery, initial proposal, resubmission, error and double-click from both task entry points')})().catch(e=>{console.error(e);process.exit(1)});
