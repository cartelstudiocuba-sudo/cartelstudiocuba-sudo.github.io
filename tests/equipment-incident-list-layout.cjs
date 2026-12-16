const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{const w=new JSDOM(fs.readFileSync('equipamiento.html','utf8'),{url:'https://example.test/equipamiento.html',runScripts:'outside-only'}).window;
w.CartelLoad={createClient:()=>({auth:{onAuthStateChange(){}},rpc:async(name)=>({data:name==='incident_v2_caps'?{manage:true,finance:true}:[]})})};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
w.eval(fs.readFileSync('assets/incident-followup.js','utf8'));
w.eval(fs.readFileSync('assets/equipment.js','utf8').replace('void initialEquipmentLoad();\n})();','window.test={setData(v){data=equipmentVisibleData(v);},setStatus(v){status=v;},equipmentIncidentRecords,incidentV2List};\n})();'));
const items=[{id:'wall',name:'Pared B de carpa #2',code:'EQ-0156'},{id:'case',name:'Forro de carpa #2',code:'EQ-0151'},{id:'c',name:'Copas para espumoso',code:'EQ-0054',quantity:1,on_hand:0,retired:1},{id:'a',name:'Nevera',code:'EQ-01',condition:'issue',quantity:1,on_hand:1,retired:0},{id:'b',name:'Plancha a Vapor Isteam',code:'EQ-0328',condition:'good',quantity:1,on_hand:1,retired:0}];
const base={item_id:'a',status:'detected',problem:'Daño de rueda',detected_on:'2026-12-03',responsible:'Julio'};
w.test.setData({caps:{manage:true},items,containers:[],orders:[],movements:[],incidents:[
 {...base,item_id:'case',id:'wrong',status:'resolved',archived_at:'2026-12-16',history:[{action:'Anulación administrativa',reason:'wrong_item'}]},
 {...base,item_id:'wall',id:'cut',problem:'Corte durante montaje',status:'repair',workflow_version:2,operational_state:'active',obligations:[{kind:'preventive',status:'pending',followup_responsible:'Gestor Técnico'}]},
 {...base,id:'void',status:'resolved',archived_at:'2026-12-11',resulting_state:'preventive',history:[{action:'Anulación administrativa'}],problem:'Forro anulado'},
 {...base,id:'legacy',created_at:'2026-12-04',updated_at:'2026-12-05',status:'resolved',workflow_version:1,resulting_state:'repaired',problem:'Tapa reparada'},
 {...base,item_id:'c',id:'closed',resulting_state:'retired',created_at:'2026-04-24',updated_at:'2026-12-16',status:'resolved',workflow_version:2,obligations:[{kind:'economic',status:'paid',amount:2,recovered:2,currency:'USD'}]},{...base,id:'old'},{...base,id:'legacy-review',status:'review',problem:'Revisión anterior'},{...base,id:'new',item_id:'b',status:'repair',workflow_version:2,operational_state:'active',obligations:[{kind:'economic',id:'ob',status:'partial',amount:25,recovered:21,currency:'USD',due_on:'2026-12-20',payer:'Julio'}]}]});
w.test.incidentV2List();const $=s=>w.document.querySelector(s),nav=[...w.document.querySelectorAll('.equipment-incident-metric')];
assert.deepEqual(nav.map(x=>x.querySelector('.incident-guide-copy strong').textContent),['Detectadas','En seguimiento','Reposiciones económicas','Cerradas']);assert.equal(nav[0].querySelector('strong').textContent,'1');assert.equal($('.incident-v2-list-card'),null);assert.match($('.equipment-incident-panel table').textContent,/Nevera.*Daño de rueda/);assert.equal($('.equipment-incident-clickable tbody tr').tabIndex,0);$('.equipment-incident-clickable tbody tr').click();assert.match($('#dialog-title').textContent,/Gestión de incidencia/);
assert.equal(w.test.equipmentIncidentRecords(items[1]).length,0);
nav[1].click();assert.equal($('.equipment-incident-metric[aria-pressed=true] strong').textContent,'3');
const input=$('.equipment-incident-filters input[type=search]');
for(const term of ['Pared B','EQ-0156','reparacion preventiva','carpa 2']){
 input.value=term;input.dispatchEvent(new w.Event('input'));
 assert.match($('.equipment-incident-panel').textContent,/Pared B de carpa #2/);
 assert.doesNotMatch($('.equipment-incident-panel').textContent,/Forro de carpa/);
}
input.value='';input.dispatchEvent(new w.Event('input'));
assert.match($('.equipment-incident-panel table').textContent,/Plancha a Vapor Isteam.*Cobro parcial/);assert.match($('.equipment-incident-panel table').textContent,/Revisión anterior/);assert.equal($('.equipment-incident-filters select').hidden,false);
const all=[...w.document.querySelectorAll('.equipment-incident-metric')];all[2].click();await new Promise(r=>setTimeout(r,0));assert.equal($('.equipment-incident-metric[aria-pressed=true] strong').textContent,'1');
assert.equal(w.document.querySelectorAll('.equipment-incident-panel tbody tr').length,1);
assert.match($('.equipment-incident-panel table').textContent,/Plancha a Vapor Isteam.*25.00 USD.*21.00 USD.*4.00 USD/);
assert.doesNotMatch($('.equipment-incident-panel').textContent,/Copas para espumoso/);
const view=$('[aria-label="Tipo de vista"]');view.value='cards';view.dispatchEvent(new w.Event('change'));
assert.equal(w.document.querySelectorAll('.incident-economic-card-compact').length,1);
assert.match($('.incident-economic-card-compact').textContent,/25/);
$('.equipment-incident-metric[data-tone=resolved]').click();
assert.match($('.equipment-incident-panel').textContent,/Copas para espumoso/);
assert.equal($('.equipment-incident-metric[aria-pressed=true] strong').textContent,'2');
const order=$('[aria-label="Orden de incidencias"]');
assert.equal(order.value,'modified');
assert.equal($('.incident-closed-list-stage[data-kind=retired]').textContent,'Baja definitiva');
assert.match($('.equipment-incident-panel tbody tr').textContent,/Copas para espumoso/);
order.value='created';order.dispatchEvent(new w.Event('change'));
assert.match($('.equipment-incident-panel tbody tr').textContent,/Tapa reparada/);
order.value='modified';order.dispatchEvent(new w.Event('change'));
assert.match($('.equipment-incident-panel').textContent,/Reparado y funcional/);
assert.doesNotMatch($('.equipment-incident-panel').textContent,/Forro anulado|Pendiente de reparación preventiva/);
view.value='cards';view.dispatchEvent(new w.Event('change'));
assert.equal(w.document.querySelectorAll('.equipment-incident-panel .equipment-incident-summary-card').length,2);
assert.doesNotMatch($('.equipment-incident-panel').textContent,/Forro anulado/);
assert.match($('.equipment-incident-panel .equipment-incident-summary-card').textContent,/Copas para espumoso/);
const detect=[...w.document.querySelectorAll('.equipment-incident-metric')][0];detect.click();const date=$('[aria-label="Desde"]');date.value='2026-12-04';date.dispatchEvent(new w.Event('change'));assert.match($('.equipment-incident-panel').textContent,/No hay incidencias/);
w.document.querySelector('#content').replaceChildren();w.test.setStatus('review');w.test.incidentV2List();assert.equal($('.equipment-incident-metric[aria-pressed=true] .incident-guide-copy strong').textContent,'En seguimiento');
console.log('Formato restaurado: métricas, tabla, filtros, detalle y reposiciones económicas OK');w.close();})().catch(e=>{console.error(e);process.exit(1)});
