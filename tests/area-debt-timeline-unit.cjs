const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Node{
 constructor(tag,text,cls){this.tag=tag;this.textContent=text??'';this.className=cls;this.children=[];this.attrs={};this.hidden=false;}
 append(...nodes){this.children.push(...nodes)}replaceChildren(...nodes){this.children=nodes}setAttribute(key,value){this.attrs[key]=value}
}
let calls=[];const ctx={el:(...a)=>new Node(...a),button:(label,fn,cls)=>Object.assign(new Node('button',label,cls),{onclick:fn}),debtIcon:key=>new Node('icon',key),date:s=>String(s||'').slice(0,10).split('-').reverse().join('/'),money:(n,c)=>Number(n).toFixed(2)+' '+c,rpc:async(name,args)=>{assert.equal(name,'area_debt_signature');calls.push(args.p_operation);return 'data:image/png;base64,AAAA'}};
vm.createContext(ctx);const js=fs.readFileSync('assets/area-debts.js','utf8');vm.runInContext(js.slice(js.indexOf('function signatureControl'),js.indexOf('function open(r)'))+';globalThis.timeline=paymentTimeline;',ctx);
(async()=>{
 const p=(id,actor_name='Alejandro')=>({id,actor_name,source:'area_chief',date:'2026-12-12',amount:2});
 const e=(id,at)=>({id,stage:'collect',at,signer:'Trabajador',actor:'Alejandro',amount:2});
 const r={currency:'USD',payments:[p('2'),p('1')],evidence:[e('1','2026-12-12T10:00:00Z'),e('2','2026-12-12T11:00:00Z')]};
 const list=ctx.timeline(r);assert.equal(list.children.length,2);
 for(const item of list.children){const [node,line,box]=item.children;assert.equal(node.className,'debt-timeline-node');assert.equal(line.children.length,5);assert.equal(line.children[0].textContent,'12/12/2026');assert.equal(line.children[1].textContent,'Cobro del área');assert.deepEqual(line.children[2].children.slice(1).map(n=>n.textContent),['Alejandro','· Jefe de Área']);assert.equal(line.children[4].textContent,'2.00 USD');assert(box.hidden);await line.children[3].onclick();assert(!box.hidden);assert.equal(box.children[0].textContent,'Firma del trabajador: Trabajador');await line.children[3].onclick();assert(box.hidden);}
 assert.deepEqual(calls,['1','2']);
 const old=ctx.timeline({currency:'USD',payments:[{id:'legacy',date:'2026-12-10',amount:1}],evidence:[]});assert.equal(old.children[0].children[1].children[3].textContent,'Sin firma');
 assert.equal(ctx.timeline({payments:[],evidence:[]}).children.length,0);
 r.handover={date:'2026-12-12',actor_name:'Manager General',amount:4};r.evidence.push({id:'receipt',stage:'handover',signer:'Manager General',amount:4});const receipt=ctx.timeline(r).children.at(-1).children[1];assert.equal(receipt.children[1].textContent,'Recepción del Manager General');assert.equal(receipt.children[4].textContent,'4.00 USD');
 console.log('Timeline unit: ordering, actor role, signature operation, unsigned legacy rows, manager receipt and empty history OK');
})().catch(e=>{console.error(e);process.exit(1)});
