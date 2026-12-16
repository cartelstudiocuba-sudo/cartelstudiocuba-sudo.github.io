const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{const w=new JSDOM(fs.readFileSync('equipamiento.html','utf8'),{url:'https://example.test/equipamiento.html',runScripts:'outside-only'}).window;
w.CartelLoad={createClient:()=>({auth:{onAuthStateChange(){}},rpc:async(name)=>({data:name==='incident_v2_caps'?{manage:true,finance:true}:[]})})};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
w.eval(fs.readFileSync('assets/incident-followup.js','utf8'));
w.eval(fs.readFileSync('assets/equipment.js','utf8').replace('void initialEquipmentLoad();\n})();','window.test={setData(v){data=equipmentVisibleData(v);},incidentDetail};\n})();'));
const i={id:'closed',item_id:'a',status:'resolved',workflow_version:2,operational_state:'inactive',resulting_state:'retired',problem:'Pérdida',solution:'Pagar el medio',history:[{action:'approve',at:'2026-12-12'},{action:'payment',at:'2026-12-15',note:'Pago original'},{action:'update',at:'2026-12-16',note:'Última nota'}],obligations:[{id:'o',kind:'economic',status:'paid',amount:2,recovered:2,currency:'USD',payer:'Daniel',description:'Pago único',notes:'Ya se pagó',payments:[{amount:2,currency:'USD',actor_name:'Alejandro',date:'2026-12-15'}],destination:{kind:'deliver',recipient:'Daniel',receipt_signed:true}}]};
w.test.setData({caps:{manage:true},items:[{id:'a',name:'Copas para espumoso',code:'EQ-0054'}],incidents:[i],orders:[],containers:[],movements:[]});
w.test.incidentDetail(i);
await new Promise(r=>setTimeout(r,20));
const panel=w.document.querySelector('.route-economic');
assert(panel&&!panel.open);
function checkHistory(){
 const updates=panel.closest('.incident-control-obligations').nextElementSibling;
 assert(updates.matches('.incident-route-updates'));
 assert(!updates.closest('details'));
 assert.deepEqual([...updates.children].map(el=>el.dataset.eventAction),['approve','payment','update']);
 assert.match(updates.textContent,/Aprobación.*Pago original.*Última nota/);
}
checkHistory();
const title=panel.querySelector('summary');
assert.match(title.textContent,/Reposición económica.*2.00 USD/);
title.click();assert(panel.open);checkHistory();
const groups=[...panel.querySelectorAll('details')];
assert.equal(groups.length,3);
for(const group of groups){assert(!group.open);group.querySelector('summary').click();assert(group.open)}
for(const value of ['Pago único','Ya se pagó','Alejandro','Firmada'])assert(panel.textContent.includes(value),value);
title.click();assert(!panel.open);checkHistory();
assert(w.document.querySelector('.incident-control-footer'));
w.close();console.log('OK ficha económica desplegable');
})().catch(e=>{console.error(e);process.exitCode=1});
