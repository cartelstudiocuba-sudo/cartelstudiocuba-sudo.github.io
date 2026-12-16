const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Node{
 constructor(tag,text='',cls=''){this.tag=tag;this.text=text??'';this.cls=cls??'';this.children=[];this.dataset={};this.attrs={};this.isConnected=true;this.disabled=false;this.classList={add:(...xs)=>this.cls+=' '+xs.join(' ')};}
 remove(){this.isConnected=false} append(...nodes){this.children.push(...nodes)}setAttribute(k,v){this.attrs[k]=v}
 querySelector(){return n('span')}get textContent(){return this.text+this.children.map(c=>c.textContent).join(' ')}
 all(cls){return [...(this.cls.split(' ').includes(cls)?[this]:[]),...this.children.flatMap(c=>c.all(cls))]}
}
const n=(...args)=>new Node(...args),b=(label,cls,fn)=>Object.assign(n('button',label,cls),{onclick:fn}),dialog=n('dialog'),footer=n('footer'),save=n('button'),cancel=n('button');let root,submit,note,epoch=0;const calls=[],returns=[];
const source=fs.readFileSync('assets/incident-followup.js','utf8'),css=fs.readFileSync('assets/equipment.css','utf8');
const c={n,b,dialog,form:{querySelector:()=>footer},$:id=>id==='save'?save:cancel,recordIcon:key=>n('span',key),heading:text=>n('h3',text),item:()=>({}),incidentHero:()=>n('section','Equipo'),appendEquipmentZoomTrigger:()=>{},economicBadge:()=>n('span','Estado'),economicBalances:()=>n('div','Saldos'),economicProgress:()=>n('div','100%'),showDialog:(t,action)=>{root=n('div');submit=action;epoch++;return root},getEpoch:()=>epoch,setReturn:v=>returns.push(v),closeEditor:()=>{},taskIncidentMode:false,validEvidence:()=>false,renderEvidenceGallery:()=>{},rpc:async(name,args)=>{if(name==='incident_v2_caps')return {manage:true};if(name==='incident_v2_evidence')return [];calls.push({name,args});return 'ok'},money:x=>x+' USD',currencyAmount:(x,c)=>x+' '+c,obBalance:o=>o.amount-o.recovered,overdueOb:()=>false,incidentEconomicNames:{destination_pending:'Pagado · Pendiente de destino'},economicDestinations:{retire:'Dar de baja',deliver:'Entregar al pagador'},crypto:{randomUUID:()=> 'op'},field:(root,...args)=>{note=n('textarea');note.value='';root.append(note);return note},values:()=>({note:note?.value||''}),facts:()=>n('div'),incidentV2Action:()=>{throw Error('Unexpected action')},};
vm.createContext(c);const start=source.indexOf('function economicDisclosure('),end=source.indexOf('async function incidentV2Detail(',start);vm.runInContext(source.slice(start,end)+';globalThis.open=economicDetail;globalThis.pick=chooseEconomicDestination;',c);
(async()=>{
 const i={id:'inc',item_id:'item',history:[{action:'payment',at:'2026-12-12',actor_name:'Jefe de Área'}],problem:'Tapón',solution:'Reposición',operational_state:'active',detected_on:'2026-12-08'};
 const o={id:'ob',status:'destination_pending',amount:5,recovered:5,currency:'USD',payer:'Alejandro',area_collected:5,equipment_value:5,due_on:'2026-12-25',description:'Por cuotas',payments:[{date:'2026-12-12',source:'area_chief',actor_name:'Jefe',amount:2,currency:'USD'},{date:'2026-12-12',source:'area_chief',actor_name:'Jefe',amount:3,currency:'USD'}]};
 await c.open(i,o);assert.equal(root.all('economic-accordion').length,3);assert.equal(root.children.at(-1).cls.includes('economic-final-step'),true);assert.match(root.children.at(-1).textContent,/En custodia del Jefe/);assert.match(root.textContent,/25\/12\/2026/);assert.equal(root.all('economic-payment-amount').length,2);assert.match(root.textContent,/Por cuotas/);assert.equal(calls.length,0);
 assert.equal(root.all('economic-branch-node').length,5);
 assert.equal(root.all('economic-branch-action').length,0);
 assert.doesNotMatch(root.textContent,/Definir destino/);
 const phases=()=>root.all('economic-branch-tile').map(x=>x.dataset.state);
 assert.deepEqual(phases(),['done','done','done','done','active']);
 await c.open(i,{...o,status:'approval',recovered:0,area_collected:0,payments:[]});
 assert.deepEqual(phases(),['done','active']);
 await c.open(i,{...o,status:'partial',recovered:2,area_collected:2,payments:o.payments.slice(0,1)});
 assert.deepEqual(phases(),['done','done','done','active']);assert.match(root.textContent,/Cobrar 3 USD/);
 await c.open(i,{...o,payments:[{amount:5}],area_handover:{amount:5,receiver_name:'Gerencia'}});
 assert.deepEqual(phases(),['done','done','done','done','active']);
 assert.match(root.textContent,/Gerencia/);
 assert.match(root.textContent,/Paso actual/);const arrow=root.all('economic-branch-action')[0];assert.equal(arrow.attrs['aria-label'],'Definir destino');assert.equal(arrow.disabled,false);arrow.onclick();assert.equal(root.all('economic-picker-option').length,2);assert(save.disabled);assert.match(root.textContent,/Recibe el Manager General/);assert.equal(calls.length,0);assert.equal(returns.at(-1).economicId,'ob');
 await assert.rejects(()=>submit(),/Selecciona/);assert(note.disabled);root.all('economic-picker-option')[0].onclick();assert(!note.disabled);assert(save.disabled);note.value='   ';note.oninput();assert(save.disabled);await assert.rejects(()=>submit(),/motivo/);note.value='Motivo de prueba';note.oninput();assert(!save.disabled);note.value='';note.oninput();assert(save.disabled);note.value='Motivo de prueba';note.oninput();await submit();assert.equal(calls[0].args.p_data.destination,'retire');assert.equal(calls[0].args.p_data.action,'destination_propose');assert.equal(calls[0].args.p_data.obligation_id,'ob');
 c.pick(i,o);root.all('economic-picker-option')[1].onclick();note.value='Entrega';await submit();assert.equal(calls[1].args.p_data.destination,'deliver');assert.equal(calls[1].args.p_data.action,'destination_propose');
 assert(css.includes('economic-accordion[open] .economic-accordion-arrow'));assert(css.includes('::-webkit-details-marker'));assert(css.includes('economic-picker-option[aria-pressed=true]'));
 for(const file of ['equipamiento.html','plan-trabajo.html'])assert(fs.readFileSync(file,'utf8').includes('293-comprobante'));
 console.log('Accordions, payment chronology, final action, and both destination proposals verified without live mutations');
})().catch(e=>{console.error(e);process.exit(1)});
