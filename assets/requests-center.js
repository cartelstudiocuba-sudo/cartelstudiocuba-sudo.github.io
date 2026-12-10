/* Unified, read-only approval queue. Decisions remain in their original, permission-checked modules. */
(()=>{'use strict';
const types={budget:'Presupuestos',economic:'Reposiciones económicas',supplies:'Solicitudes de insumos',fridge:'Cuadres de nevera',investment:'Propuestas de inversión',retirement:'Bajas de equipos'};
const icons={budget:'▥',economic:'◉',supplies:'▣',fridge:'▤',investment:'↗',retirement:'⚠'};
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const money=(amount,currency)=>Number.isFinite(Number(amount))&&currency?new Intl.NumberFormat('es-CU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(amount))+' '+currency:'';
const totals=r=>Object.entries(r.totals||{[r.currency]:r.amount}).filter(([c,v])=>c&&Number(v)>0).map(([c,v])=>money(v,c)).join(' · ');
const route=(path,params)=>path+'?'+new URLSearchParams(params).toString();
async function rpc(client,name,args){const r=await client.rpc(name,args||{});if(r.error)throw r.error;return r.data;}
async function pages(query){const out=[];for(let start=0;;start+=500){const r=await query().range(start,start+499);if(r.error)throw r.error;out.push(...(r.data||[]));if((r.data||[]).length<500)return out;}}
function row(type,id,title,person,date,amount,stage,url){return {type,id,title,person,date,amount,stage,url,key:type+':'+id};}
async function collect(client,userId,navigation){
 const jobs={
  budget:async()=>{const c=await rpc(client,'purchase_budget_capabilities');if(!c?.audiovisual&&!c?.graphics&&!c?.manager)return [];
   const rows=await pages(()=>client.from('purchase_budget_requests').select('id,product,kind,requester_name,requester,area,status,chief_by,chief_at,direct_to_manager,created_at,amount,currency,totals').in('status',['chief_pending','manager_pending']).neq('requester',userId).order('created_at',{ascending:false}).order('id'));
   return rows.filter(r=>!c.manager&&r.status==='chief_pending'&&(r.area==='Audiovisual'?c.audiovisual:r.area==='Gráfica'&&c.graphics)||r.status==='manager_pending'&&c.manager&&r.chief_by!==userId&&(r.direct_to_manager===true||r.chief_at!=null)).map(r=>row('budget',r.id,r.product||r.kind||'Solicitud de presupuesto',r.requester_name,r.created_at,totals(r),r.status==='chief_pending'?'Aprobación del área':'Aprobación final',route('/inventario-presupuesto.html',{request:r.id})));},
  supplies:async()=>{const c=await rpc(client,'inventory_order_capabilities');if(!c?.approve)return[];
   const rows=await pages(()=>client.from('inventory_orders').select('id,number,created_by,created_by_name,created_at,area,status').eq('status','pending').neq('created_by',userId).order('created_at',{ascending:false}).order('id'));
   return rows.map(r=>row('supplies',r.id,'Solicitud de insumos #'+r.number,r.created_by_name,r.created_at,'',r.area||'Por aprobar',route('/inventario-aprobaciones.html',{request:r.id})));},
  economic:async()=>{const c=await rpc(client,'incident_v2_caps');const rows=[];
   if(c?.economic_approve||c?.approve){const queue=await rpc(client,'incident_economic_approval_queue');for(const r of queue||[])rows.push(row('economic',r.obligation_id,r.name,r.payer,r.detected_on,money(r.amount,r.currency),'Aprobar reposición',route('/equipamiento.html',{view:'incidents',status:'economic',incident:r.incident_id,economic:r.obligation_id})));}
   if(c?.approve){const data=await rpc(client,'equipment_list');const items=new Map((data.items||[]).map(p=>[p.id,p]));for(const i of data.incidents||[]){if(i.archived_at)continue;for(const o of i.obligations||[]){const p=items.get(i.item_id);if(o.kind==='economic'&&o.status==='destination_pending')rows.push(row('economic',o.id,p?.name||'Equipo',o.payer,i.detected_on,money(o.amount,o.currency),'Definir destino',route('/equipamiento.html',{view:'incidents',status:'economic',incident:i.id,economic:o.id})));
   if(o.kind==='retirement'&& !['resolved','paid','exempt'].includes(o.status))rows.push(row('retirement',o.id,p?.name||'Equipo',i.responsible,i.detected_on,'','Aprobar baja',route('/equipamiento.html',{view:'incidents',incident:i.id})));}}}
   return rows;},
  fridge:async()=>{const nav=navigation||await rpc(client,'system_my_navigation');if(!nav?.fridge_manager&&!nav?.is_owner)return[];const state=await rpc(client,'fridge_reconciliation_state');if(!state?.manager)return[];
   return (state.reports||[]).filter(r=>r.status==='pending').map(r=>row('fridge',r.id,'Cuadre #'+String(r.number||'').padStart(3,'0'),r.created_by_name,r.created_at,'','Confirmar recibido',route('/cuadre-nevera.html',{request:r.id})));},
  investment:async()=>{const c=await rpc(client,'investment_proposal_caps');if(!c?.review)return[];const state=await rpc(client,'investment_proposal_list');return (state.proposals||[]).filter(r=>r.status==='review').map(r=>row('investment',r.id,r.equipment,r.created_by_name||r.proposer_name||'',r.proposed_on,money(Number(r.quantity)*Number(r.unit_price),r.currency),'Revisar propuesta',route('/propuestas-inversion.html',{proposal:r.id})));},
 };
 const result=await Promise.allSettled(Object.values(jobs).map(fn=>fn()));const errors=[],rows=[];Object.keys(jobs).forEach((key,i)=>{if(result[i].status==='fulfilled')rows.push(...result[i].value);else errors.push(types[key]);});
 const unique=[...new Map(rows.map(r=>[r.key,r])).values()].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||a.title.localeCompare(b.title,'es'));
 return {rows:unique,errors};
}
function dateLabel(date){if(!date)return '—';const d=new Date(String(date).length===10?date+'T12:00:00':date);return Number.isNaN(+d)?String(date):new Intl.DateTimeFormat('es-CU',{day:'2-digit',month:'short',year:'numeric',timeZone:'America/Havana'}).format(d);}
function card(r,open){const button=make('button',null,'request-center-card');button.type='button';const icon=make('span',icons[r.type]||'▤','request-center-icon'),copy=make('span',null,'request-center-copy'),meta=make('span',null,'request-center-meta');copy.append(make('small',types[r.type],'request-center-type'),make('strong',r.title),make('span',[r.person,dateLabel(r.date)].filter(Boolean).join(' · ')));if(r.amount)meta.append(make('strong',r.amount));meta.append(make('small',r.stage,'request-center-stage'),make('span','Revisar ›','request-center-review'));button.append(icon,copy,meta);button.onclick=()=>open(r);return button;}
function badge(target,count){if(!target)return;let b=target.querySelector(':scope > [data-request-count]');if(!count){b?.remove();return;}if(!b){b=make('span',null,'request-center-badge inventory-notice-badge');b.dataset.requestCount='true';target.append(b);}const value=count>99?'99+':String(count);if(b.textContent!==value)b.textContent=value;b.setAttribute('aria-label',count+' solicitudes pendientes');}
let dashboardCount=0;
function decorate(){const link=document.querySelector('.nav a[href="/solicitudes.html"]');if(link){link.dataset.navigationLabel='Solicitudes';badge(link,dashboardCount);const group=link.closest('.personal-nav-group')?.querySelector('.nav-parent');if(group){group.dataset.navigationLabel='Organización';badge(group,dashboardCount);}}document.querySelectorAll('[data-unified-request-notice]').forEach(t=>badge(t,dashboardCount));}
const changed=new Set(['purchase-budget-changed','inventory-orders-changed','equipment-incidents-changed','fridge-reconciliation-changed','investment-proposals-changed','unified-requests-changed']);
function mountDashboard({home,client,userId,navigation,open}){
 if(!home||home.querySelector('.request-center-home'))return;
 const panel=make('section',null,'request-center-home'),header=make('header'),title=make('h2','Solicitudes pendientes de revisión'),count=make('span','—','request-center-count'),list=make('div',null,'request-center-home-list'),all=make('button','Ver todas las solicitudes ›','request-center-all');all.type='button';all.onclick=()=>open('/solicitudes.html');header.append(title,count);panel.append(header,list,all);const target=home.querySelector('.tech-home')||home,anchor=target.querySelector('.operational-shortcuts,.modules,.module-grid');if(anchor)anchor.before(panel);else target.append(panel);
 let running=false,queued=false;
 async function refresh(){if(running){queued=true;return;}running=true;try{const {rows,errors}=await collect(client,userId,navigation);dashboardCount=rows.length;decorate();count.textContent=String(rows.length)+(errors.length?'+':'');list.replaceChildren();if(errors.length)list.append(make('p','Consulta parcial: '+errors.join(', ')+'.','request-center-warning'));if(!rows.length&&!errors.length)list.append(make('p','No tienes solicitudes pendientes.','request-center-empty'));for(const r of rows.slice(0,6))list.append(card(r,record=>open(route('/solicitudes.html',{review:record.key}))));if(rows.length>6)list.append(make('p','Y '+(rows.length-6)+' más.','request-center-empty'));}catch{list.replaceChildren(make('p','No se pudieron consultar las solicitudes.','request-center-warning'));count.textContent='—';}finally{running=false;if(queued){queued=false;void refresh();}}}
 list.append(make('p','Consultando solicitudes…','request-center-empty'));void refresh();
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===document.getElementById('frame')?.contentWindow&&changed.has(e.data?.type))void refresh();});
 window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});window.addEventListener('cartel-navigation-ready',decorate);document.querySelectorAll('[data-home]').forEach(t=>t.addEventListener('click',refresh));setInterval(()=>{if(!document.hidden)void refresh();},30000);
}
window.CartelRequestsCenter={collect,card,types,decorate,mountDashboard,changed};
})();
