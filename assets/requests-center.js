/* Unified, read-only approval queue. Decisions remain in their original, permission-checked modules. */
(()=>{'use strict';
const types={budget:'Presupuestos',economic:'Reposiciones económicas',supplies:'Solicitudes de insumos',fridge:'Cuadres de nevera',investment:'Propuestas de inversión',retirement:'Bajas de equipos'};
const iconPaths={warning:'<path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5m0 3v.1"/>',tool:'<path d="M14 6a5 5 0 0 0-6 6L3 17a2 2 0 0 0 3 3l5-5a5 5 0 0 0 6-6l-3 3-3-3z"/>',agreement:'<path d="m3 9 4-4h4l3 3 3-2 4 4-7 8-4 2-7-7zM8 11l4-4m1 7 4 3m-7 0 3 3"/>',gallery:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="2"/><path d="m3 17 5-5 4 4 4-5 5 6"/>',chevron:'<path d="m7 10 5 5 5-5"/>',all:'<path d="m3 7 9-5 9 5-9 5-9-5zm0 5 9 5 9-5M3 17l9 5 9-5"/>',budget:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M9 15h6M9 18h6m-3-7V5m3 2H11a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3H9"/>',economic:'<ellipse cx="8" cy="7" rx="5" ry="3"/><path d="M3 7v5c0 4 10 4 10 0V7M3 12v5c0 4 10 4 10 0v-5"/><ellipse cx="17" cy="5" rx="4" ry="2.5"/><path d="M21 5v9c0 2-3 3-5 2"/>',supplies:'<path d="m3 7 9-5 9 5v10l-9 5-9-5V7m0 0 9 5 9-5m-9 5v10M8 4l9 5"/>',fridge:'<path d="M12 3v18M5 21h14M3 7h18M6 7l-4 7h8L6 7Zm12 0-4 7h8l-4-7Z"/>',investment:'<path d="M3 20h18M5 17v-5m5 5V9m5 8V6m5 11V3M4 10l7-5 4 1 5-4"/>',retirement:'<path d="M3 6h18m-16 0 1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',search:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>',refresh:'<path d="M20 8a8 8 0 0 0-14-2L3 9m0-5v5h5m-4 7a8 8 0 0 0 14 2l3-3m0 5v-5h-5"/>',person:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4M17 3v4"/>',tag:'<path d="m3 12 9-9h8v8l-9 9-8-8z"/><circle cx="16.5" cy="6.5" r="1.2"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>'};
function icon(key){const span=document.createElement('span');span.className='request-center-svg';span.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(iconPaths[key]||iconPaths.all)+'</svg>';return span;}
const safePhoto=value=>typeof value==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value);
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const money=(amount,currency)=>Number.isFinite(Number(amount))&&currency?new Intl.NumberFormat('es-CU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(amount))+' '+currency:'';
const totals=r=>Object.entries(r.totals||{[r.currency]:r.amount}).filter(([c,v])=>c&&Number(v)>0).map(([c,v])=>money(v,c)).join(' · ');
const route=(path,params)=>path+'?'+new URLSearchParams(params).toString();
async function rpc(client,name,args){const r=await client.rpc(name,args||{});if(r.error)throw r.error;return r.data;}
async function pages(query){const out=[];for(let start=0;;start+=500){const r=await query().range(start,start+499);if(r.error)throw r.error;out.push(...(r.data||[]));if((r.data||[]).length<500)return out;}}
function row(type,id,title,person,date,amount,stage,url){return {type,id,title,person,date,amount,stage,url,key:type+':'+id};}
async function collect(client,userId,navigation,onProgress){
 const jobs={
  budget:async()=>{const c=await rpc(client,'purchase_budget_capabilities');if(!c?.audiovisual&&!c?.graphics&&!c?.manager)return [];
   const rows=await pages(()=>client.from('purchase_budget_requests').select('id,product,kind,requester_name,requester,area,status,chief_by,chief_at,direct_to_manager,created_at,amount,currency,totals').in('status',['chief_pending','manager_pending']).neq('requester',userId).order('created_at',{ascending:false}).order('id'));
   return rows.filter(r=>!c.manager&&r.status==='chief_pending'&&(r.area==='Audiovisual'?c.audiovisual:r.area==='Gráfica'&&c.graphics)||r.status==='manager_pending'&&c.manager&&r.chief_by!==userId&&(r.direct_to_manager===true||r.chief_at!=null)).map(r=>row('budget',r.id,r.product||r.kind||'Solicitud de presupuesto',r.requester_name,r.created_at,totals(r),r.status==='chief_pending'?'Aprobación del área':'Aprobación final',route('/inventario-presupuesto.html',{request:r.id})));},
  supplies:async()=>{const c=await rpc(client,'inventory_order_capabilities');if(!c?.approve)return[];
   const rows=await pages(()=>client.from('inventory_orders').select('id,number,created_by,created_by_name,created_at,area,status').eq('status','pending').neq('created_by',userId).order('created_at',{ascending:false}).order('id'));
   return rows.map(r=>row('supplies',r.id,'Solicitud de insumos #'+r.number,r.created_by_name,r.created_at,'',r.area||'Por aprobar',route('/inventario-aprobaciones.html',{request:r.id})));},
  economic:async()=>{const c=await rpc(client,'incident_v2_caps');const rows=[];
   if(c?.economic_approve||c?.approve){const queue=await rpc(client,'incident_economic_approval_queue');for(const r of queue||[])rows.push({...row('economic',r.obligation_id,r.name,r.payer,r.detected_on,money(r.amount,r.currency),'Aprobar reposición',route('/equipamiento.html',{view:'incidents',status:'economic',incident:r.incident_id,economic:r.obligation_id})),code:r.code,itemId:r.item_id});}
   if(c?.approve||c?.retirement_approve||c?.destination_manager||c?.destination_chief){
    const data=await rpc(client,'equipment_list_light'),items=new Map((data.items||[]).map(p=>[p.id,p]));
    for(const i of data.incidents||[]){
     if(i.archived_at)continue;
     for(const o of i.obligations||[]){
      const p=items.get(i.item_id);
      if(o.kind==='economic'&&o.status==='destination_pending'&&!o.destination&&Number(o.recovered)===Number(o.amount)&&Number(o.area_collected||0)<=Number(o.area_handover?.amount||0)){
       const plan=o.destination_plan,authorise=c.destination_chief&&plan?.stage==='proposed';
       const receive=c.destination_manager&&plan?.stage==='approved'&&plan.kind==='retire';
       if(authorise||receive)rows.push({...row('retirement',o.id,p?.name||'Equipo',plan.proposed_name||o.payer,(plan.authorised_at||plan.proposed_at||i.detected_on||'').slice(0,10),money(o.amount,o.currency),authorise?'Autorizar baja':'Confirmar recepción física',route('/equipamiento.html',{view:'retirements',incident:i.id,obligation:o.id,economic:o.id})),code:p?.code,itemId:i.item_id});
       else if(c.approve&&c.manage&&(!plan||plan.stage==='rejected'))rows.push({...row('economic',o.id,p?.name||'Equipo',o.payer,i.detected_on,money(o.amount,o.currency),'Definir destino',route('/equipamiento.html',{view:'incidents',status:'economic',incident:i.id,economic:o.id})),code:p?.code,itemId:i.item_id});
      }
   if(o.kind==='retirement'&&o.status==='pending'){const stage=o.retirement_stage||'requested',authorise=stage==='requested'&&(c?.retirement_approve||c?.approve),receive=stage==='handed_over'&&c?.destination_manager;if(authorise||receive)rows.push({...row('retirement',o.id,p?.name||'Equipo',i.responsible,i.detected_on,'',authorise?'Autorizar baja':'Confirmar recepción y firmar',route('/equipamiento.html',{view:'incidents',incident:i.id,obligation:o.id})),code:p?.code,itemId:i.item_id});}}}}
   return rows;},
  fridge:async()=>{const nav=navigation||await rpc(client,'system_my_navigation');if(!nav?.fridge_manager&&!nav?.is_owner)return[];const state=await rpc(client,'fridge_reconciliation_state');if(!state?.manager)return[];
   return (state.reports||[]).filter(r=>r.status==='pending').map(r=>row('fridge',r.id,'Cuadre #'+String(r.number||'').padStart(3,'0'),r.created_by_name,r.created_at,'','Confirmar recibido',route('/cuadre-nevera.html',{request:r.id})));},
  investment:async()=>{const c=await rpc(client,'investment_proposal_caps');if(!c?.review)return[];const state=await rpc(client,'investment_proposal_list');return (state.proposals||[]).filter(r=>r.status==='review').map(r=>({...row('investment',r.id,r.equipment,r.created_by_name||r.proposer_name||'',r.proposed_on,money(Number(r.quantity)*Number(r.unit_price),r.currency),'Revisar propuesta',route('/propuestas-inversion.html',{proposal:r.id})),photo:safePhoto(r.photo)?r.photo:null}));},
 };
 const errors=[],rows=[];
 const snapshot=()=>({
  rows:[...new Map(rows.map(r=>[r.key,r])).values()].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||a.title.localeCompare(b.title,'es')),
  errors:[...errors]
 });
 await Promise.all(Object.entries(jobs).map(async ([key,job])=>{
  try{rows.push(...await CartelLoad.deadline(job,10000));}
  catch{errors.push(types[key]);}
  onProgress?.(snapshot());
 }));
 return snapshot();
}
function dateLabel(date){if(!date)return '—';const d=new Date(String(date).length===10?date+'T12:00:00':date);return Number.isNaN(+d)?String(date):new Intl.DateTimeFormat('es-CU',{day:'2-digit',month:'short',year:'numeric',timeZone:'America/Havana'}).format(d);}
function card(r,open){const button=make('button',null,'request-center-card');button.type='button';button.dataset.type=r.type;button.dataset.requestKey=r.key;const picture=make('span',null,'request-center-icon'),copy=make('span',null,'request-center-copy'),meta=make('span',null,'request-center-meta'),details=make('span',null,'request-center-details');picture.append(icon(r.type));if(safePhoto(r.photo)){const img=make('img');img.src=r.photo;img.alt='';img.loading='lazy';picture.replaceChildren(img);}
 const type=make('small',({budget:'Presupuesto',economic:'Reposición económica',supplies:'Solicitud de insumos',fridge:'Cuadre de nevera',investment:'Propuesta de inversión',retirement:'Baja de equipo'}[r.type]||types[r.type]),'request-center-type');copy.append(type,make('strong',r.title));for(const [symbol,value] of [['tag',r.code],['person',r.person],['calendar',dateLabel(r.date)],['economic',r.amount]])if(value&&value!=='—'){const field=make('span',null,'request-center-detail');field.dataset.field=symbol;field.append(icon(symbol),make('span',value));details.append(field);}copy.append(details);
 const stage=make('small',null,'request-center-stage');stage.append(icon('clock'),make('span',r.stage));const action=make('span',null,'request-center-review');action.append(make('span','Revisar solicitud'),icon('arrow'));meta.append(action);if(document.body.classList.contains('request-center-page')){button.classList.add('request-center-direct');button.append(picture,copy);button.setAttribute('aria-label',r.title+' · '+r.stage);}else button.append(picture,copy,meta);button.onclick=()=>open(r);return button;}
const thumbnailCache=new Map();
async function loadThumbnails(client,rows){const ids=[...new Set(rows.map(r=>r.itemId).filter(Boolean))];for(let i=0;i<ids.length;i+=24){const batch=ids.slice(i,i+24).filter(id=>!thumbnailCache.has(id));if(!batch.length)continue;try{const images=await rpc(client,'equipment_thumbnails',{p_ids:batch});for(const image of images||[])if(safePhoto(image.photo))thumbnailCache.set(image.id,image.photo);for(const id of batch)if(!thumbnailCache.has(id))thumbnailCache.set(id,null);}catch{/* keep the category icon and retry on a later refresh */}}
 for(const r of rows)if(r.itemId&&safePhoto(thumbnailCache.get(r.itemId)))r.photo=thumbnailCache.get(r.itemId);
}
function badge(target,count){if(!target)return;let b=target.querySelector(':scope > [data-request-count]');if(!count){b?.remove();return;}if(!b){b=make('span',null,'request-center-badge inventory-notice-badge');b.dataset.requestCount='true';target.append(b);}const value=count>99?'99+':String(count);if(b.textContent!==value)b.textContent=value;b.setAttribute('aria-label',count+' solicitudes pendientes');}
let dashboardCount=0;
function decorate(){const link=document.querySelector('.nav a[href="/solicitudes.html"]');if(link){link.dataset.navigationLabel='Solicitudes';badge(link,dashboardCount);const group=link.closest('.personal-nav-group')?.querySelector('.nav-parent');if(group){group.dataset.navigationLabel='Organización';badge(group,dashboardCount);}}document.querySelectorAll('[data-unified-request-notice]').forEach(t=>badge(t,dashboardCount));}
const changed=new Set(['purchase-budget-changed','inventory-orders-changed','equipment-incidents-changed','fridge-reconciliation-changed','investment-proposals-changed','unified-requests-changed']);
function canAccess(navigation){return navigation?.is_owner===true||['jefe_audiovisuales','jefe_grafica','manager_general'].includes(navigation?.home_role);}
function mountDashboard({home,client,userId,navigation,open}){
 if(!canAccess(navigation))return;
 if(!home||home.querySelector('.request-center-home'))return;
 const panel=make('section',null,'request-center-home'),header=make('header'),title=make('h2','Solicitudes pendientes de revisión'),count=make('span','—','request-center-count'),list=make('div',null,'request-center-home-list'),all=make('button','Ver todas las solicitudes ›','request-center-all');all.type='button';all.onclick=()=>open('/solicitudes.html');header.append(title,count);panel.append(header,list,all);const target=home.querySelector('.tech-home')||home,anchor=target.querySelector('.operational-shortcuts,.modules,.module-grid');if(anchor)anchor.before(panel);else target.append(panel);
 let running=false,queued=false;
 async function refresh(){if(running){queued=true;return;}running=true;try{const {rows,errors}=await collect(client,userId,navigation);dashboardCount=rows.length;decorate();count.textContent=String(rows.length)+(errors.length?'+':'');list.replaceChildren();if(errors.length)list.append(make('p','Consulta parcial: '+errors.join(', ')+'.','request-center-warning'));if(!rows.length&&!errors.length)list.append(make('p','No tienes solicitudes pendientes.','request-center-empty'));for(const r of rows.slice(0,6))list.append(card(r,record=>open(route('/solicitudes.html',{review:record.key}))));if(rows.length>6)list.append(make('p','Y '+(rows.length-6)+' más.','request-center-empty'));}catch{list.replaceChildren(make('p','No se pudieron consultar las solicitudes.','request-center-warning'));count.textContent='—';}finally{running=false;if(queued){queued=false;void refresh();}}}
 list.append(make('p','Consultando solicitudes…','request-center-empty'));void refresh();
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===document.getElementById('frame')?.contentWindow&&changed.has(e.data?.type))void refresh();});
 let resumeTimer;
 function resume(){
  clearTimeout(resumeTimer);
  if(!document.hidden)resumeTimer=setTimeout(()=>{if(!document.hidden&&!running)void refresh();},100);
 }
 window.addEventListener('focus',resume);
 window.addEventListener('online',resume);
 document.addEventListener('visibilitychange',resume);
 window.addEventListener('cartel-navigation-ready',decorate);document.querySelectorAll('[data-home]').forEach(t=>t.addEventListener('click',refresh));setInterval(()=>{if(!document.hidden&&!running)void refresh();},30000);
}
window.CartelRequestsCenter={collect,card,icon,loadThumbnails,types,decorate,mountDashboard,changed,canAccess};
})();
