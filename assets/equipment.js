(()=>{'use strict';
const client=CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
const $=id=>document.getElementById(id),content=$('content'),dialog=$('editor'),form=$('form');
const tabs=[['summary','Dashboard','⌂'],['items','Equipos','▣'],['containers','Kits y maletas','▤'],['orders','Pedidos','▧'],['incidents','Incidencias','⚠'],['retirements','Bajas','▾'],['map','Mapa 3D','⌖'],['moves','Histórico de movimientos','⇄']];
const categories=['Medios','Cámara','Sonido','Luces','Fotografía','Arte','Activos fijos','Generación de contenido','Almacén'];
const categoryAssetIndexes=[0,1,2,3,4,5,7,8,6];
const categoryIcons=["<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M7 8h10M7 12h10M7 16h6\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"6\" width=\"18\" height=\"15\" rx=\"3\"/><path d=\"M8 6l2-3h4l2 3\"/><circle cx=\"12\" cy=\"13\" r=\"4\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"9\" y=\"2\" width=\"6\" height=\"14\" rx=\"3\"/><path d=\"M5 11v2a7 7 0 0 0 14 0v-2M12 20v2m-4 0h8\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 15a7 7 0 1 1 8 0l-1 4H9zM10 22h4\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><circle cx=\"12\" cy=\"13\" r=\"4\"/><path d=\"M7 5l2-3h6l2 3\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4 2 2 0 0 1 1-3h2a3 3 0 0 0 3-3 9 9 0 0 0-9-8z\"/><circle cx=\"7\" cy=\"11\" r=\"1\"/><circle cx=\"11\" cy=\"7\" r=\"1\"/><circle cx=\"17\" cy=\"9\" r=\"1\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"17\" rx=\"2\"/><path d=\"M3 10h18M3 16h18M8 7h2m4 0h2M8 13h2m4 0h2\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M12 17v4m-5 0h10\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"m10 8 6 4-6 4z\"/></svg>"];
const conditionNames={good:'Buen estado',issue:'Con incidencia',maintenance:'En mantenimiento'},orderNames={requested:'Solicitado',preparing:'En preparación',delivered:'Entregado',returned:'Devuelto',cancelled:'Cancelado'},moveNames={entry:'Entrada',out:'Salida',return:'Devolución',retire:'Baja',adjust_in:'Ajuste de cantidad (+)',adjust_out:'Ajuste de cantidad (−)'},incidentNames={detected:'Detectada',review:'En revisión',repair:'En reparación',resolved:'Resuelta'},containerNames={kit:'Kit',maleta:'Maleta',guacal:'Guacal',submaleta:'Submaleta',pack:'Pack'};
let data={caps:{},items:[],containers:[],orders:[],movements:[],incidents:[]},tab='summary',category='',search='',status='',selectedContainer=null,globalLinks=[],ready=false,busy=false,submitAction=null,scanStream=null,scanTick=null,dialogEpoch=0,activeEquipmentWizard=null,detailReturn=null;
const n=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const b=(text,cls,fn)=>{const el=n('button',text,cls);el.type='button';el.onclick=fn;return el;};
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const money=v=>new Intl.NumberFormat('es-CU',{style:'currency',currency:'USD',currencyDisplay:'code'}).format(v);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
let indexedData=null,itemsById=new Map(),containersById=new Map(),reservedById=new Map(),outstandingById=new Map();
function indexEquipment(){
  if(indexedData===data)return;
  indexedData=data;itemsById=new Map(data.items.map(p=>[p.id,p]));containersById=new Map(data.containers.map(c=>[c.id,c]));reservedById=new Map();outstandingById=new Map();
  for(const order of data.orders)for(const line of order.lines){
    if(order.status==='preparing')reservedById.set(line.item_id,(reservedById.get(line.item_id)||0)+line.requested-line.delivered);
    outstandingById.set(line.item_id,(outstandingById.get(line.item_id)||0)+Math.max(0,line.delivered-line.returned));
  }
}
const item=id=>{indexEquipment();return itemsById.get(id);},container=id=>{indexEquipment();return containersById.get(id);};
const manage=()=>data.caps.manage===true,canOrder=()=>data.caps.order===true;
const reserved=p=>{indexEquipment();return reservedById.get(p.id)||0;};
const available=p=>p.condition==='good'?Math.max(0,p.on_hand-reserved(p)):0;
const currentStatus=p=>p.retired===p.quantity?'retired':p.condition;
const safePhoto=s=>typeof s==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const photoLoader=window.CartelEquipmentPhotos?.create(client);
const hasPhoto=p=>safePhoto(p?.photo)||p?.has_photo===true;
let equipmentRefresh=null,equipmentOwner=null;
function expiredEquipmentToken(error){
 return /\bJWT (?:has )?expired\b/i.test(error?.message||'')||error?.code==='PGRST303'&&/expired/i.test(error.message||'');
}
const equipmentLoginError=()=>Error('No se pudo renovar la sesión. Inicia sesión con la misma cuenta y vuelve a intentarlo.');
function checkEquipmentSession(result){
 const session=result?.data?.session;
 if(result?.error||!session?.access_token||!session.user?.id)throw equipmentLoginError();
 if(equipmentOwner&&equipmentOwner!==session.user.id)throw Error('La cuenta cambió. Vuelve a abrir Equipamiento antes de continuar.');
 equipmentOwner=session.user.id;
 return session;
}
async function renewEquipmentSession(previous){
 if(!equipmentRefresh){
  equipmentRefresh=(async()=>{
   const current=checkEquipmentSession(await client.auth.getSession());
   if(current.access_token!==previous.access_token)return current;
   return checkEquipmentSession(await client.auth.refreshSession());
  })().finally(()=>{equipmentRefresh=null;});
 }
 return equipmentRefresh;
}
async function withEquipmentSession(run){
 let session=checkEquipmentSession(await client.auth.getSession());
 if(session.expires_at&&session.expires_at*1000<=Date.now()+30000)session=await renewEquipmentSession(session);
 try{return await run(session);}catch(error){
  if(!expiredEquipmentToken(error))throw error;
  const renewed=await renewEquipmentSession(session);
  if(renewed.user.id!==session.user.id||renewed.access_token===session.access_token)throw equipmentLoginError();
  try{return await run(renewed);}catch(next){
   if(expiredEquipmentToken(next))throw Error('La sesión sigue vencida. Revisa la fecha y hora del dispositivo y vuelve a iniciar sesión.');
   throw next;
  }
 }
}
async function rpc(name,args={}){
 return withEquipmentSession(async()=>{const {data,error}=await client.rpc(name,args);if(error)throw error;return data;});
}
const pendingOperations=new Map();
const isEquipmentTimeout=error=>error?.code==='57014'||/statement timeout/i.test(error?.message||'');
async function retryEquipmentSave(save){
 try{return await save();}catch(error){
  if(!isEquipmentTimeout(error))throw error;
  $('form-error').textContent='El servidor está tardando. Reintentando el guardado…';
  await new Promise(resolve=>setTimeout(resolve,450));
  try{return await save();}catch(next){
   if(!isEquipmentTimeout(next))throw next;
   throw Error('El servidor tardó demasiado. Los datos del formulario se conservan; vuelve a intentar Guardar.');
  }
 }
}
async function mutate(action,id,values){const key=JSON.stringify([action,id||null,values]);let req=pendingOperations.get(key);if(!req){req=crypto.randomUUID();pendingOperations.set(key,req);}const args={p_action:action,p_id:id||null,p_data:{...values,operation_id:req}},save=()=>rpc('equipment_action',args);const result=await (action==='item'?retryEquipmentSave(save):save());pendingOperations.delete(key);return result;}
function heading(title){return n('h2',title,'heading')}
function toolbar(...nodes){const el=n('div',null,'toolbar');el.append(...nodes);return el;}
function sectionEmpty(text){return n('p',text,'empty');}
function badge(text,cls=''){return n('span',text,'badge '+cls);}
function photo(p,small=false,lazy=false,full=false){if(hasPhoto(p)){const image=n('img',null,small?'device-photo':'');image.decoding='async';if(lazy)image.loading='lazy';image.alt=p.name||'';if(safePhoto(p.photo))image.src=p.photo;else photoLoader?.attach(image,p,full);return image;}const empty=n('span','▧');empty.title='Sin fotografía registrada';empty.setAttribute('aria-label','Sin fotografía registrada');return empty;}
function facts(rows){const root=n('div',null,'facts');for(const [label,value] of rows){const el=n('div');el.append(n('small',label),n('strong',String(value??'—')));root.append(el);}return root;}
function table(headers,rows){const wrap=n('div',null,'table-wrap'),t=n('table'),head=n('thead'),tr=n('tr');for(const h of headers)tr.append(n('th',h));head.append(tr);const body=n('tbody');for(const row of rows){const line=n('tr');for(const val of row){const td=n('td');if(val instanceof Node)td.append(val);else td.textContent=String(val??'—');line.append(td);}body.append(line);}t.append(head,body);wrap.append(t);return wrap;}
function searchInput(placeholder,callback){const input=n('input');input.type='search';input.placeholder=placeholder;input.value=search;input.setAttribute('aria-label',placeholder);input.oninput=()=>{search=input.value;callback();};return input;}
function select(options,value,fn){const el=n('select');for(const [key,label] of options)el.append(new Option(label,key));el.value=value;el.onchange=()=>fn(el.value);return el;}
function setTab(name,keep=false){if(!tabs.some(x=>x[0]===name))name='summary';tab=name;if(!keep){search='';category='';status='';}if(name==='incidents'){if(!Object.hasOwn(incidentNames,status)&&status!=='economic')status='detected';incidentType='incidents';incidentFrom='';incidentTo='';}closeMore();drawDock();render();window.scrollTo(0,0);}
function drawDock(){const dock=$('dock');dock.replaceChildren();const more=b('','compact-more',openMore);more.append(n('i','☰'),n('span','Más'));dock.append(more);dock.hidden=!ready;}
function closeMore(){if($('more').open)$('more').close();}
function openMore(){const root=$('more-content');root.replaceChildren();const group=n('div',null,'menu-group');group.append(n('h3','Equipamiento'));for(const [key,label,icon] of tabs.filter(([key])=>['summary','items'].includes(key)))group.append(b(icon+'  '+label,'',()=>setTab(key)));root.append(group);const groups=new Map();for(const link of globalLinks){if(link.key==='/equipamiento.html')continue;if(!groups.has(link.group))groups.set(link.group,[]);groups.get(link.group).push(link);}for(const [name,links] of groups){const section=n('div',null,'menu-group');section.append(n('h3',name));for(const link of links){const el=b(link.label,'',()=>{closeMore();window.parent.postMessage({type:'fridge-navigation-go',key:link.key},location.origin);});el.disabled=!!link.disabled;section.append(el);}root.append(section);}if(window.parent===window){const a=n('a','Volver a Inicio','action');a.href='/dashboard.html';root.append(a);}$('more').showModal();}
function requestNav(){if(window.parent!==window)window.parent.postMessage({type:'fridge-navigation-request',ready:ready&&matchMedia('(max-width:900px)').matches},location.origin);else document.body.classList.toggle('compact',matchMedia('(max-width:900px)').matches);}
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==window.parent)return;if(event.data?.type==='fridge-navigation-items'){globalLinks=Array.isArray(event.data.items)?event.data.items:[];document.body.classList.toggle('compact',event.data.unified===true);}if(event.data?.type==='fridge-navigation-refresh')requestNav();});
window.addEventListener('resize',requestNav);$('close-more').onclick=closeMore;
function drawHeroActions(){
  const actions=$('hero-actions');
  actions.replaceChildren();
  const primary=n('div',null,'dashboard-actions-primary'),secondary=n('div',null,'dashboard-actions-secondary');
  const add=(label,color,path,handler,description='')=>{
    const button=b('','hero-action '+color,handler);
    const icon=n('span',null,'hero-action-icon');
    icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
    const copy=n('span',null,'dashboard-action-copy');copy.append(n('strong',label));if(description)copy.append(n('small',description));
    button.append(icon,copy,n('span','›','dashboard-action-arrow'));
    (description?primary:secondary).append(button);
  };
  if(manage()){
    add('Nueva salida','hero-new ops-hero-main','<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',()=>editOrder(null,true),'Entregar equipamiento');
    add('Registrar devolución','hero-return ops-hero-main','<path d="M4 11a8 8 0 1 1 2 6M4 11V4m0 7h7"/>',returnPicker,'Recibir y cerrar salida');
    add('Registrar incidencia','hero-issue','<path d="M12 3 2 21h20zM12 9v5m0 3h.01"/>',incidentPicker,'Reportar avería o daño');
  }
  if(canOrder())add('Pedido de tecnología','hero-order','<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6"/>',editOrder);
  if(manage())add('Escanear código','hero-scan','<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M3 12h18M7 7v2m5-2v2m5-2v2M7 15v2m5-2v2m5-2v2"/>',()=>scanDialog(null,true));
  add('Reportes','hero-report','<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h6"/>',reportsDialog);
  actions.append(n('h3','Acciones rápidas'));
  if(primary.children.length)actions.append(primary);
  if(secondary.children.length)actions.append(secondary);
  actions.hidden=false;
}
let equipmentLoadEpoch=0;
// Refresh unchanged item photos by reference rather than downloading them again.
async function equipmentDeltaRead(client,previous){
 if(window.CartelEquipmentPhotos)return window.CartelEquipmentPhotos.snapshot(client,previous);
 const result=await client.rpc('equipment_list_light');if(result.error)throw result.error;return result.data;
}
async function readEquipment(force=false){
 let shared=null;
 if(window.parent!==window){try{shared=window.parent.CartelEquipmentShared}catch{}}
 return withEquipmentSession(session=>shared&&typeof shared.read==='function'
  ?shared.read(session.user.id,force)
  :equipmentDeltaRead(client,ready?data:null));
}
// Reports assigned to the wrong item stay in the audit trail only.
function equipmentVisibleData(snapshot){
 return {...snapshot,incidents:(snapshot.incidents||[]).filter(i=>
  !(i.archived_at&&i.status==='resolved'&&i.history?.at(-1)?.reason==='wrong_item'))};
}
async function load(force=false){const token=++equipmentLoadEpoch;const next=await readEquipment(force);if(token!==equipmentLoadEpoch)throw Error('La consulta cambió.');data=equipmentVisibleData(next);ready=true;if(new URLSearchParams(location.search).get('requestCenter')==='1'){$('message').textContent='';return;}for(const node of [content,$('equipment-sections'),$('hero-actions'),$('dock')])node.inert=false;drawHeroActions();$('message').textContent='';content.hidden=false;drawDock();render();requestNav();}
function categoryGallery(){
 const sections=$('equipment-sections');
 let grid=sections.querySelector('.equipment-section-strip');
 if(!grid)grid=n('div',null,'categories equipment-category-strip equipment-section-strip');
 const entries=[
  ['summary','','Dashboard','Resumen y acciones','detail'],
  ['orders','','Pedidos','Solicitudes y entregas','detail'],
  ['items','__kits','Kits',(data.kits||[]).length+' kits','stock'],
  ['items','__maletas','Maletas',data.containers.filter(c=>['maleta','guacal'].includes(c.kind)).length+' maletas / guacales','container'],
  ['items','','Inventario',data.items.filter(p=>p.retired<p.quantity).length+' referencias','detail'],
  ['incidents','','Incidencias','Estado del equipo','warning'],
  ['retirements','','Bajas','Autorizaciones, recepciones y bajas definitivas','retire'],
  ['map','','Mapa 3D','Almacén tecnológico','warehouse'],
  ['moves','','Histórico de movimientos','Todos los movimientos','transfer']
 ];
 for(const [index,[target,key,label,description,iconName]] of entries.entries()){
  const active=target==='items'?(tab==='items'&&(key?category===key:!['__kits','__maletas'].includes(category)))||(tab==='containers'&&key==='__maletas'):tab===target;
  let el=grid.querySelector('[data-section-index="'+index+'"]');
  if(!el){el=b('','category',()=>{});el.dataset.sectionIndex=index;const img=n('span',null,'category-photo equipment-menu-thumb');img.setAttribute('aria-hidden','true');img.style.setProperty('--menu-pos',([0,4,1,2,3,6,6,7,5][index]/7*100)+'%');const caption=n('span',null,'category-caption'),icon=n('span',null,'category-icon'),copy=n('span',null,'category-copy');icon.append(recordIcon(iconName));copy.append(n('strong',label));caption.append(icon,copy);el.append(img,caption);grid.append(el);}
  el.disabled=!ready;el.onclick=()=>{if(!ready)return;category=key;search='';status='';selectedKit=null;selectedContainer=null;setTab(target,true);};
  el.setAttribute('aria-pressed',String(active));el.title=description;
 }
 sections.setAttribute('aria-busy',String(!ready));return grid;
}
function dashboardPanel(title,link,handler){
  const panel=n('section',null,'dashboard-panel'),head=n('div',null,'dashboard-panel-head');
  head.append(n('h2',title));if(link)head.append(b(link+' →','dashboard-link',handler));panel.append(head);return panel;
}
function dashboardRow(title,detail,value,handler,tone=''){
  const row=b('','dashboard-row',handler),copy=n('span',null,'dashboard-row-copy');
  copy.append(n('strong',title),n('small',detail));row.append(copy,n('span',value,'dashboard-row-value '+tone));return row;
}
function dashboardItems(filter){status=filter;category='';search='';setTab('items',true);}
function dashboardOrders(filter){status=filter;setTab('orders',true);}
const pendingReturn=o=>o.lines.reduce((sum,l)=>sum+Math.max(0,l.delivered-l.returned),0);
const pendingOrders=o=>['requested','preparing'].includes(o.status)&&o.lines.some(l=>l.requested>l.delivered);
const localDay=date=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(date));
function orderTotals(o){return o.lines.reduce((t,l)=>({requested:t.requested+Number(l.requested),delivered:t.delivered+Number(l.delivered),returned:t.returned+Number(l.returned)}),{requested:0,delivered:0,returned:0});}
function orderCode(o){return 'Salida '+String(o.id).slice(0,8).toUpperCase();}
function outgoingDate(o){const dates=data.movements.filter(m=>m.order_id===o.id&&m.kind==='out').map(m=>m.occurred_at).sort();return dates.length?localDay(dates[0]):o.requested_on;}
function outgoingCard(o){
  const t=orderTotals(o),late=o.due_on&&o.due_on<today()&&pendingReturn(o)>0,card=b('','ops-outgoing-card',()=>openOutgoing(o));
  const head=n('span',null,'ops-outgoing-head');head.append(n('small',orderCode(o)),badge(late?'Vencida':t.returned?'Devolución parcial':'Pendiente',late?'issue':'maintenance'));
  const info=n('span',null,'ops-card-copy');info.append(n('strong',o.project),n('small',o.responsible+' · Salida '+outgoingDate(o)),n('small','Devolución: '+(o.due_on||'Sin fecha prevista')));
  const counts=n('span',null,'ops-counts');for(const [label,value] of [['Entregados',t.delivered],['Devueltos',t.returned],['Pendientes',pendingReturn(o)]]){const cell=n('span');cell.append(n('strong',String(value)),n('small',label));counts.append(cell);}
  const progress=n('progress');progress.max=Math.max(1,t.delivered);progress.value=t.returned;progress.setAttribute('aria-label','Progreso de devolución');
  card.append(head,info,counts,progress,n('span',manage()?'Gestionar devolución →':'Consultar salida →','ops-card-link'));return card;
}
function returnPicker(){
  const root=showDialog('Registrar devolución',null);dialog.classList.add('equipment-move-dialog');$('dialog-title').prepend(recordIcon('return'));
  const list=n('div',null,'wide ops-return-grid');for(const o of data.orders.filter(o=>pendingReturn(o)>0).sort((a,b)=>(a.due_on||'9999').localeCompare(b.due_on||'9999')))list.append(outgoingCard(o));
  if(!list.children.length)list.append(sectionEmpty('No hay salidas agrupadas pendientes.'));
  root.append(list);
}
function orderRows(o){
  const groups=new Map();
  for(const l of o.lines){
    const moves=data.movements.filter(m=>m.order_id===o.id&&m.item_id===l.item_id&&m.kind==='out'),names=[...new Set(moves.map(m=>m.received_by||o.responsible).filter(Boolean))];
    const key=names.join(' / ')||o.responsible||'Sin responsable';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(l);
  }
  return groups;
}
function outgoingReport(o){
  const t=orderTotals(o),lines=[orderCode(o)+' · '+o.project,'Responsable: '+o.responsible,'Salida: '+outgoingDate(o),'Devolución prevista: '+(o.due_on||'Sin fecha'),'Entregadas: '+t.delivered+' · Devueltas: '+t.returned+' · Pendientes: '+pendingReturn(o)];
  for(const [person,entries] of orderRows(o)){lines.push('',person);for(const l of entries){lines.push((item(l.item_id)?.name||'Equipo')+' · entregadas '+l.delivered+' · devueltas '+l.returned+' · pendientes '+Math.max(0,l.delivered-l.returned));}}
  for(const m of data.movements.filter(m=>m.order_id===o.id&&m.notes))lines.push('Observación: '+m.notes);
  return lines.join('\n');
}
function printOutgoing(o){
  const sheet=$('print-sheet');sheet.replaceChildren(n('h1','Acta de entrega y devolución de equipamiento'),n('p',orderCode(o)+' · '+o.project),n('p','Responsable general: '+o.responsible+' · Salida: '+outgoingDate(o)+' · Devolución prevista: '+(o.due_on||'—')));
  for(const [person,entries] of orderRows(o)){sheet.append(n('h2',person),table(['Equipo / código','Solicitado','Entregado','Devuelto','Pendiente','Estado / observación'],entries.map(l=>[ [item(l.item_id)?.code,item(l.item_id)?.name].filter(Boolean).join(' · '),l.requested,l.delivered,l.returned,Math.max(0,l.delivered-l.returned),'________________'])),n('p','Firma de entrega: ____________________    Firma de recepción / devolución: ____________________'));}
  sheet.append(n('p','Observaciones: '+data.movements.filter(m=>m.order_id===o.id&&m.notes).map(m=>m.notes).join(' · ')));void printReady(sheet);
}
function openOutgoing(o){
  const root=showDialog(orderCode(o)+' · '+o.project,null);dialog.classList.add('equipment-move-dialog');$('dialog-title').prepend(recordIcon('transfer'));
  const top=n('section',null,'wide equipment-move-preview'),copy=n('div',null,'ops-card-copy'),t=orderTotals(o);copy.append(n('strong',o.project),n('small',o.responsible+' · '+outgoingDate(o)),n('small','Devolución prevista: '+(o.due_on||'Sin fecha')),n('p','Entregados '+t.delivered+' · Devueltos '+t.returned+' · Pendientes '+pendingReturn(o)));top.append(copy);root.append(top);
  for(const [person,entries] of orderRows(o)){const block=n('section',null,'wide ops-detail-group');block.append(n('h3',person));for(const l of entries){const p=item(l.item_id),row=n('div',null,'ops-detail-line');row.append(photo(p,true));const info=n('div',null,'ops-card-copy');info.append(n('strong',p?.name||'Equipo'),n('small',(p?.code||'')+' · Entregados '+l.delivered+' · Devueltos '+l.returned+' · Pendientes '+Math.max(0,l.delivered-l.returned)));row.append(info);if(p)row.append(b('Ficha','',()=>detailItem(p)));block.append(row);}root.append(block);}
  const actions=n('div',null,'wide actions');
  if(manage()&&o.status==='requested')actions.append(b('Preparar y reservar','primary',()=>{dialog.close();void simpleAction('prepare',o.id);}));
  if(manage()&&o.status==='preparing')actions.append(b('Registrar entrega','primary',()=>moveDialog(null,o)),b('Escanear salida','',()=>scanDialog(o)));
  if(manage()&&pendingReturn(o)>0)actions.append(b('Gestionar devolución','primary',()=>groupReturnDialog(o)));
  actions.append(b('Imprimir acta','',()=>printOutgoing(o)),b('Reporte para WhatsApp','',()=>{const url='https://wa.me/?text='+encodeURIComponent(outgoingReport(o));window.open(url,'_blank','noopener,noreferrer');}));root.append(actions);
}
function groupReturnDialog(o){
  const root=showDialog('Devolución · '+o.project,async()=>{
    if(rows.some(x=>Number(x.qty.value)===0&&(x.problem.value.trim()||x.solution.value.trim())))throw Error('Indica la cantidad recibida de los equipos con daños registrados.');
    const lines=rows.map(({l,qty,problem,solution})=>({item_id:l.item_id,quantity:Number(qty.value),problem:problem.value.trim(),solution:solution.value.trim()})).filter(x=>x.quantity>0);
    if(!lines.length)throw Error('Selecciona al menos un equipo recibido.');
    if(!verified.checked)throw Error('Confirma la verificación de los medios recibidos.');
    await mutate('group_return',o.id,{lines,verified:true,received_by:receiver.value});
  });
  dialog.classList.add('equipment-move-dialog');$('dialog-title').prepend(recordIcon('return'));
  const rows=[],list=n('div',null,'wide ops-return-lines');
  root.append(n('p',orderCode(o)+' · '+o.responsible,'wide muted'));
  for(const [person,entries] of orderRows(o)){const block=n('section',null,'ops-detail-group');block.append(n('h3',person));for(const l of entries.filter(l=>l.delivered>l.returned)){const p=item(l.item_id),row=n('div',null,'ops-return-line'),top=n('div',null,'ops-detail-line'),qty=n('input'),problem=n('textarea'),solution=n('textarea'),damage=n('details'),summary=n('summary','Registrar daño o anomalía');qty.type='number';qty.min=0;qty.max=l.delivered-l.returned;qty.step=1;qty.required=true;qty.value=0;qty.setAttribute('aria-label','Cantidad devuelta de '+(p?.name||'equipo'));const copy=n('div',null,'ops-card-copy');copy.append(n('strong',p?.name||'Equipo'),n('small',(p?.code||'')+' · Pendientes: '+qty.max));top.append(photo(p,true),copy,qty);problem.placeholder='Describe el daño, falta o desperfecto';solution.placeholder='Medida adoptada o pendiente de evaluación';problem.rows=2;solution.rows=2;damage.append(summary,problem,solution);row.append(top);const note=equipmentConditionNote(p);if(note)row.append(note);row.append(damage);block.append(row);rows.push({l,qty,problem,solution});qty.oninput=()=>{verified.checked=false;};problem.oninput=solution.oninput=()=>{verified.checked=false;};}if(block.children.length>1)list.append(block);}
  const toggle=b('Marcar todas las cantidades pendientes','',()=>{for(const x of rows)x.qty.value=x.qty.max;verified.checked=false;});toggle.classList.add('wide');root.append(toggle,list);
  const receiver=field(root,'Recibe / Gestor Técnico','received_by','','text',{wide:true});
  const verified=n('input');verified.type='checkbox';verified.required=true;const check=n('label',null,'wide ops-check');check.append(verified,n('span','Confirmo que cotejé cantidades, accesorios y estado físico y funcional. Registré los daños detectados.'));root.append(check);$('save').textContent='Confirmar devolución';
}
function incidentPicker(){
  const root=showDialog('Seleccionar equipo para incidencia',null);dialog.classList.add('equipment-move-dialog');const list=n('div',null,'wide ops-return-grid'),input=n('input');input.type='search';input.placeholder='Buscar por nombre o código';input.classList.add('wide');root.append(input,list);
  function draw(){list.replaceChildren();for(const p of data.items.filter(p=>p.quantity>p.retired&&normalize(p.name+' '+p.code).includes(normalize(input.value)))){const row=b('','ops-incident-row',()=>incidentDialog(p));row.append(photo(p,true),n('strong',p.name),n('small',p.code));list.append(row);}if(!list.children.length)list.append(sectionEmpty('No hay equipos en esta búsqueda.'));}
  input.oninput=draw;draw();
}
function reportsDialog(){
  const root=showDialog('Reportes de equipamiento',null);dialog.classList.add('equipment-move-dialog');
  const from=field(root,'Desde','report_from',today().slice(0,8)+'01','date',{required:true}),to=field(root,'Hasta','report_to',today(),'date',{required:true});
  function report(kind){if(!from.value||!to.value||from.value>to.value){$('form-error').textContent='Selecciona un período válido.';return;}const inRange=date=>date>=from.value&&date<=to.value,sheet=$('print-sheet');sheet.replaceChildren(n('h1',kind==='moves'?'Reporte de movimientos':kind==='incidents'?'Reporte de incidencias y mantenimiento':'Inventario para auditoría'),n('p',kind==='audit'?'Inventario actual · '+today():from.value+' — '+to.value));
    if(kind==='moves')sheet.append(movementTable(data.movements.filter(m=>inRange(localDay(m.occurred_at)))));
    else if(kind==='incidents')sheet.append(table(['Equipo','Fecha','Estado','Problema','Solución'],data.incidents.filter(i=>inRange(i.detected_on)).map(i=>[item(i.item_id)?.name,i.detected_on,incidentNames[i.status],i.problem,i.solution])));
    else sheet.append(table(['Código','Equipo','Cantidad activa','En almacén','Ubicación','Estado','Verificado'],data.items.filter(p=>p.quantity>p.retired).map(p=>[p.code,p.name,p.quantity-p.retired,p.on_hand,kitLocation(p),conditionNames[p.condition],'□'])),n('p','Firma Manager General: __________________    Firma Gestor Técnico: __________________'));
    void printReady(sheet);
  }
  const actions=n('div',null,'wide actions');for(const [label,kind] of [['Movimientos','moves'],['Incidencias y mantenimiento','incidents'],['Inventario para auditoría','audit']])actions.append(b(label,'',()=>report(kind)));root.append(actions);
}
function animateDashboardCounters(counters){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  let start=null;
  function frame(now){
    if(!counters[0]?.element.isConnected)return;
    if(start===null)start=now;
    const elapsed=Math.min(1,(now-start)/600),progress=1-Math.pow(1-elapsed,3);
    for(const {element,value} of counters)element.textContent=String(Math.round(value*progress));
    if(elapsed<1)requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function summary(){
  const active=data.items.filter(p=>p.quantity>p.retired),todayKey=today();
  const total=active.reduce((sum,p)=>sum+p.quantity-p.retired,0);
  const totals={available:active.reduce((sum,p)=>sum+available(p),0),issue:active.filter(p=>p.condition==='issue').reduce((sum,p)=>sum+p.on_hand,0),maintenance:active.filter(p=>p.condition==='maintenance').reduce((sum,p)=>sum+p.on_hand,0)};
  const requests=data.orders.filter(pendingOrders),returns=data.orders.filter(o=>pendingReturn(o)>0).sort((a,b)=>(a.due_on||'9999').localeCompare(b.due_on||'9999'));
  indexEquipment();
  const legacy=active.map(p=>({p,quantity:Math.max(0,p.quantity-p.retired-p.on_hand-(outstandingById.get(p.id)||0))})).filter(x=>x.quantity>0);
  const openIncidents=data.incidents.filter(i=>i.status!=='resolved');
  const metrics=n('div',null,'equipment-dashboard-metrics'),counters=[];
  for(const [label,count,icon,tone,filter] of [['Unidades activas',total,'stock','yellow',''],['Disponibles',totals.available,'check','green','available'],['Incidencias',totals.issue,'warning','red','issue'],['En reparación',totals.maintenance,'tool','orange','maintenance']]){
    const tile=b('','equipment-dashboard-metric '+tone,()=>dashboardItems(filter)),value=n('strong',String(count)),copy=n('span',null,'equipment-dashboard-metric-copy');
    copy.append(n('small',label),value);tile.append(recordIcon(icon),copy);metrics.append(tile);counters.push({element:value,value:count});
  }
  const work=n('div',null,'equipment-dashboard-widgets');
  function panel(title,icon,count,handler,cls){
    const section=n('section',null,'equipment-widget '+cls),header=b('','equipment-widget-heading',handler),label=n('span',title);
    header.append(recordIcon(icon),label,n('span',String(count),'equipment-widget-count'),n('span','›','equipment-widget-chevron'));section.append(header);work.append(section);return section;
  }
  function thumb(p,icon='container'){const el=n('span',null,'equipment-widget-thumb');el.append(hasPhoto(p)?photo(p,true,true):recordIcon(icon));return el;}
  function copy(title,subtitle){const el=n('span',null,'equipment-widget-copy');el.append(n('strong',title),n('small',subtitle));return el;}
  function empty(panel,text){panel.append(n('p',text,'equipment-widget-empty'));}
  function progress(done,total){const el=n('progress',null,'equipment-widget-progress');el.max=Math.max(1,total);el.value=Math.max(0,Math.min(done,total));el.setAttribute('aria-label',done+' de '+total);return el;}
  const returnPanel=panel('Salidas pendientes de devolución','return',returns.length+legacy.length,()=>{if(!legacy.length){dashboardOrders('returns');return;}const root=showDialog('Salidas pendientes de devolución',null);for(const o of returns)root.append(outgoingCard(o));for(const {p,quantity} of legacy)root.append(dashboardRow(p.name,p.code,quantity+' pendientes',()=>manage()?moveDialog(p):detailItem(p),'warning'));},'widget-returns');
  const agenda=n('div',null,'equipment-widget-list');
  for(const o of returns.slice(0,4)){
    const tone=!o.due_on?'neutral':o.due_on<todayKey?'late':o.due_on===todayKey?'due':'upcoming',label={late:'Vencida',due:'Hoy',upcoming:'Próxima',neutral:'Sin fecha'}[tone];
    const row=b('','equipment-widget-row equipment-agenda-row '+tone,()=>openOutgoing(o)),date=n('span',null,'equipment-agenda-date');
    date.append(n('strong',label),n('small',o.due_on||'—'));row.append(date,copy(o.project,pendingReturn(o)+' unidades pendientes · '+(o.responsible||'Sin responsable')),thumb(item(o.lines.find(l=>l.delivered>l.returned)?.item_id),'return'));agenda.append(row);
  }
  for(const {p,quantity} of legacy.slice(0,Math.max(0,4-returns.length))){const row=b('','equipment-widget-row equipment-agenda-row neutral',()=>manage()?moveDialog(p):detailItem(p));row.append(n('span','Sin grupo','equipment-agenda-date'),copy(p.name,quantity+' pendientes'),thumb(p));agenda.append(row);}
  returnPanel.append(agenda);if(!agenda.children.length)empty(returnPanel,'No hay devoluciones pendientes.');
  const orderPanel=panel('Pedidos por preparar','detail',requests.length,()=>dashboardOrders('pending'),'widget-orders'),filters=n('div',null,'equipment-widget-filters'),orderList=n('div',null,'equipment-widget-list');
  function drawOrders(filter){
    orderList.replaceChildren();for(const button of filters.children)button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
    const list=requests.filter(o=>!filter||o.status===filter);
    for(const o of list.slice(0,4)){const t=orderTotals(o),row=b('','equipment-widget-row equipment-order-row',()=>openOutgoing(o)),state=n('span',null,'equipment-order-state '+(o.status==='preparing'?'preparing':'')),info=copy(o.project,orderNames[o.status]+' · '+o.requested_on),meter=n('span',null,'equipment-order-meter');meter.append(n('small',t.delivered+'/'+t.requested+' entregados'),progress(t.delivered,t.requested));row.append(state,info,meter,n('span','›'));orderList.append(row);}
    if(!list.length)empty(orderList,'No hay pedidos en esta selección.');
  }
  for(const [filter,label] of [['','Todos'],['requested','Pendientes'],['preparing','En preparación']]){const button=b(label+' ('+requests.filter(o=>!filter||o.status===filter).length+')','',()=>drawOrders(filter));button.dataset.filter=filter;filters.append(button);}
  orderPanel.append(filters,orderList);drawOrders('');
  const incidentPanel=panel('Incidencias y reparaciones','warning',openIncidents.length,()=>setTab('incidents'),'widget-incidents'),incidentList=n('div',null,'equipment-widget-list');
  for(const i of openIncidents.slice(0,4)){const p=item(i.item_id),row=b('','equipment-widget-row equipment-incident-row',()=>incidentDetail(i));row.append(thumb(p,'warning'),copy(p?.name||'Equipo',i.problem||'Sin descripción'),n('span',incidentNames[i.status]||i.status,'equipment-widget-status '+i.status),n('span','›'));incidentList.append(row);}
  incidentPanel.append(incidentList);if(!openIncidents.length)empty(incidentPanel,'No hay incidencias abiertas.');
  $('dashboard-charts').append(metrics,work);animateDashboardCounters(counters);
}
function itemMatches(p){return (!category||p.category===category)&&(!search.trim()||[p.name,p.code,p.serial,p.equipment_letter,p.brand_model].some(value=>normalize(value).includes(normalize(search.trim()))))&&(!status||(status==='available'?available(p)>0:status==='stock'?p.on_hand>0:status==='out'?p.quantity-p.on_hand-p.retired>0:status==='reserved'?reserved(p)>0:status==='retired'?p.retired>0:p.condition===status&&p.retired<p.quantity));}
let itemSort='created',itemView='list';
const inventoryCollator=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
function compareItems(a,b){
 const byName=()=>inventoryCollator.compare(a.name,b.name);
 const byCode=()=>inventoryCollator.compare(a.code,b.code);
 switch(itemSort){
  case 'created':return (Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0)||-byCode()||byName();
  case 'modified':return (Date.parse(b.updated_at||b.created_at)||0)-(Date.parse(a.updated_at||a.created_at)||0)||byName()||byCode();
  case 'name-desc':return -byName()||byCode();
  case 'code-asc':return byCode()||byName();
  case 'code-desc':return -byCode()||byName();
  case 'value-desc':return Number(b.unit_value)-Number(a.unit_value)||byName();
  case 'value-asc':return Number(a.unit_value)-Number(b.unit_value)||byName();
  case 'available-desc':return available(b)-available(a)||byName();
  case 'available-asc':return available(a)-available(b)||byName();
  case 'location':return inventoryCollator.compare([a.location,a.shelf||container(a.container_id)?.shelf||''].join(' '),[b.location,b.shelf||container(b.container_id)?.shelf||''].join(' '))||byName();
  default:return byName()||byCode();
 }
}
function drawItems(){
 const grid=$('item-results');grid.replaceChildren();grid.classList.toggle('equipment-catalog-list',itemView==='list');const list=data.items.filter(itemMatches).sort(compareItems);
 if(!list.length){grid.append(sectionEmpty('No hay equipos en esta selección. Registra el inventario real para comenzar.'));return;}
 for(const p of list){
  const card=b('','equipment-catalog-card equipment-compact-card',()=>detailItem(p));
  card.setAttribute('aria-label','Ver ficha de '+p.name);
  const picture=n('span',null,'equipment-compact-picture');picture.append(photo(p,false,true));
  const copy=n('span',null,'equipment-compact-copy'),title=n('strong',p.name,'equipment-compact-title'),code=n('small',p.code,'equipment-compact-code');
  const count=available(p),state=currentStatus(p),status=n('span',null,'equipment-compact-status '+(state==='good'&&count>0?'good':state==='good'?'unavailable':state));
  status.append(n('i'),n('span',state==='good'?(count>0?'Disponible: '+count:'Sin disponibilidad'):state==='retired'?'Baja':conditionNames[p.condition]||'Sin disponibilidad'));
  const stats=n('span',null,'equipment-compact-stats'),price=n('span',null,'equipment-compact-stat'),place=n('span',null,'equipment-compact-stat');
  const tagIcon=n('i'),pinIcon=n('i');tagIcon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 12 12 3h8v8l-9 9z"/><circle cx="16" cy="7" r="1"/></svg>';pinIcon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';price.append(tagIcon,n('strong',money(p.unit_value)));
  place.append(pinIcon,n('strong',p.shelf||container(p.container_id)?.shelf||'—'));
  stats.append(price,place);
  card.title=[p.category,p.location,p.shelf].filter(Boolean).join(' · ');
  copy.append(title,code,status,stats);
  const arrow=n('span','→','equipment-compact-arrow');arrow.setAttribute('aria-hidden','true');
  card.append(picture,copy,arrow);grid.append(card);
 }
}

function itemsView(){
 if(category==='__kits'){operationalKits();return;}
 if(category==='__maletas'){containersView(false);return;}
 const categoryFilter=select([['','Todas las categorías'],...categories.map(label=>[label,label])],category,v=>{category=v;drawItems();});
 categoryFilter.setAttribute('aria-label','Categoría');
 const stateFilter=select([['','Todos los estados'],['available','Disponibles'],['stock','En almacén'],['reserved','Reservados'],['out','En proyectos'],['issue','Con incidencias'],['maintenance','En mantenimiento'],['retired','Bajas']],status,v=>{status=v;drawItems();});
 stateFilter.setAttribute('aria-label','Estado');
 const sortFilter=select([['created','Por creación'],['name-asc','Nombre A–Z'],['name-desc','Nombre Z–A'],['code-asc','Código ascendente'],['code-desc','Código descendente'],['value-desc','Mayor valor'],['value-asc','Menor valor'],['available-desc','Mayor disponibilidad'],['available-asc','Menor disponibilidad'],['location','Ubicación'],['modified','Por modificación']],itemSort,v=>{itemSort=v;drawItems();});
 sortFilter.setAttribute('aria-label','Orden de equipos');
 const viewFilter=select([['cards','▦ Tarjetas'],['list','☰ Lista']],itemView,v=>{itemView=v;drawItems();});
 viewFilter.setAttribute('aria-label','Tipo de vista');
 const controls=toolbar(searchInput('Buscar equipo, código o referencia…',drawItems),categoryFilter,stateFilter,sortFilter,viewFilter);
 controls.classList.add('equipment-catalog-toolbar');
 if(manage())controls.append(b('＋ Nuevo equipo','primary equipment-flat-create',()=>editItem()),b('▦ Escanear','',()=>scanDialog()));
 content.append(controls);
 const grid=n('div',null,'grid equipment-catalog-grid');grid.id='item-results';content.append(grid);drawItems();
}
let kitPreviewReturn=null;
function showDialog(title,action){kitPreviewReturn=null;dialog.classList.remove('incident-workflow-dialog','incident-registration-dialog','incident-economic-dialog','incident-control-dialog','incident-retirement-receipt-dialog','equipment-retirement-detail-dialog');dialog.classList.remove('kit-product-preview-mode');$('form-error').hidden=false;form.querySelector('.equipment-container-footer-actions')?.remove();form.querySelector('.incident-workflow-actions')?.remove();$('cancel').textContent='Cancelar';$('cancel').hidden=false;detailReturn=null;$('close').setAttribute('aria-label','Cerrar');activeEquipmentWizard?.destroy();activeEquipmentWizard=null;form.noValidate=false;dialog.classList.remove('equipment-detail-dialog','equipment-move-dialog','equipment-incident-dialog','equipment-container-dialog','equipment-kit-editor-dialog','equipment-group-members-dialog','equipment-container-concept-c','equipment-group-editor-a','equipment-container-verifying','equipment-ungrouped-dialog');$('save').textContent='Guardar';dialog.classList.remove('equipment-wizard');dialog.classList.remove('equipment-editor');$('fields').classList.remove('equipment-editor-fields');stopScan();dialogEpoch++;submitAction=action;$('dialog-title').textContent=title;$('fields').replaceChildren();$('form-error').textContent='';$('save').hidden=!action;$('save').disabled=false;if(!dialog.open)dialog.showModal();return $('fields');}
function field(root,label,name,value='',type='text',opts={}){const wrap=n('label',label,opts.wide?'wide':'');let input;if(opts.options){input=n('select');for(const [v,t] of opts.options)input.append(new Option(t,v));}else if(type==='textarea'){input=n('textarea');input.rows=3;}else{input=n('input');input.type=type;}input.name=name;input.value=String(value??'');if(opts.required)input.required=true;if(opts.min!=null)input.min=opts.min;if(opts.step!=null)input.step=opts.step;if(opts.max!=null)input.max=opts.max;if(opts.readonly)input.readOnly=true;wrap.append(input);root.append(wrap);return input;}
function values(){return Object.fromEntries(new FormData(form).entries());}
const inventoryPhotoAiEndpoint='https://jhumvctocphyiwhszeaz.supabase.co/functions/v1/inventory-photo-clean';
const inventoryPhotoJobs=new WeakMap();
async function inventoryPhotoAiInput(file){
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('No se pudo leer la imagen.'));img.src=url});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('La imagen no tiene dimensiones válidas.');
  const scale=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar la foto.');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  for(const quality of [.86,.72,.58]){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=1536*1024)return blob;}
  throw Error('La foto no pudo prepararse para limpiar el fondo.');
 }finally{URL.revokeObjectURL(url)}
}
async function inventoryPhotoAuthHeaders(){
 
 const {data,error}=await client.auth.getSession();if(error||!data?.session?.access_token)throw Error('Sesión caducada');
 return {Authorization:'Bearer '+data.session.access_token};
}
async function inventoryPhotoUpload(input,requestId,onStage,isCurrent){
 const headers=await inventoryPhotoAuthHeaders();
 return new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest();xhr.open('POST',inventoryPhotoAiEndpoint+'?scope=equipment');xhr.timeout=40000;
  Object.entries({...headers,'Content-Type':'image/jpeg','x-photo-request-id':requestId}).forEach(([k,v])=>xhr.setRequestHeader(k,v));
  xhr.upload.onprogress=e=>{if(!isCurrent()){xhr.abort();return}onStage(e.lengthComputable?'Subiendo foto… '+Math.round(e.loaded/e.total*100)+'%':'Subiendo foto…',e.lengthComputable?e.loaded/e.total:null)};
  xhr.onload=()=>{if(xhr.status<200||xhr.status>=300){let detail={};try{detail=JSON.parse(xhr.responseText)}catch{}const error=Error(detail.error||'No se pudo enviar la foto');error.status=xhr.status;if(xhr.status===429)error.retryAfterMs=Math.min(30000,Math.max(1000,Number(detail.retry_after_seconds||15)*1000));reject(error);return}try{resolve(JSON.parse(xhr.responseText))}catch{reject(Error('Respuesta no válida'))}};
  xhr.onerror=xhr.ontimeout=()=>reject(Error('No se pudo confirmar la carga'));xhr.onabort=()=>reject(new DOMException('Selección sustituida','AbortError'));xhr.send(input);
 });
}
async function prepareInventoryCatalogPhoto(file,onStage,isCurrent=()=>true){
 let source=file,cleaned=false,notice='',attempt=inventoryPhotoJobs.get(file);
 const stop=()=>{if(!isCurrent())throw new DOMException('Selección sustituida','AbortError');};
 const wait=async ms=>{await new Promise(resolve=>setTimeout(resolve,ms));stop();};
 try{
  const deadline=Date.now()+180000;
  let retriedFailure=false;
  while(Date.now()<deadline){
   stop();
   if(!attempt){
    onStage('Preparando foto para limpiar el fondo…');
    const input=await inventoryPhotoAiInput(file);stop();
    attempt={id:crypto.randomUUID(),input,accepted:false};inventoryPhotoJobs.set(file,attempt);
   }
   try{
    if(!attempt.accepted){
     onStage('Enviando fotografía…');
     const job=await inventoryPhotoUpload(attempt.input,attempt.id,onStage,isCurrent);
     if(job.job_id!==attempt.id)throw Error('Solicitud no válida');
     attempt.accepted=true;
    }
   }catch(error){
    stop();
    if(error.status===401||error.status===403||error.status===413||error.status===415)throw error;
    // A lost upload response may still mean the request was accepted. Query the same ID.
    const check=await fetch(inventoryPhotoAiEndpoint+'?scope=equipment&job_id='+encodeURIComponent(attempt.id),{headers:await inventoryPhotoAuthHeaders(),cache:'no-store',signal:AbortSignal.timeout(15000)}).catch(()=>null);
    if(check?.ok)attempt.accepted=true;
    else{onStage('Reconectando con el servicio de fotografías…');await wait(error.retryAfterMs||5000);continue;}
   }
   stop();
   const headers=await inventoryPhotoAuthHeaders();
   let response;try{response=await fetch(inventoryPhotoAiEndpoint+'?scope=equipment&job_id='+encodeURIComponent(attempt.id),{headers,cache:'no-store',signal:AbortSignal.timeout(20000)});}catch{await wait(3000);continue;}
   if(!response.ok){
    if(response.status===404){attempt.accepted=false;await wait(3000);continue;}
    if(response.status===429||response.status>=500){await wait(3000);continue;}
    throw Error('No se pudo consultar la foto');
   }
   const state=await response.json();stop();
   if(state.state==='failed'){
    inventoryPhotoJobs.delete(file);attempt=null;
    if(retriedFailure)throw Error('La limpieza falló después de un segundo intento');
    retriedFailure=true;onStage('La edición falló. Reintentando automáticamente…');await wait(15000);continue;
   }
   if(state.state==='complete'){
    onStage('Descargando fotografía con el fondo limpio…');
    try{const result=await fetch(inventoryPhotoAiEndpoint+'?scope=equipment&job_id='+encodeURIComponent(attempt.id)+'&result=1',{headers,cache:'no-store',signal:AbortSignal.timeout(25000)});
     if(!result.ok||!result.headers.get('content-type')?.startsWith('image/jpeg'))throw Error('Resultado temporalmente no disponible');
     const received=await result.blob();if(!received.size||received.size>200*1024)throw Error('Imagen no válida');
     source=received;cleaned=true;break;
    }catch{await wait(3000);continue;}
   }
   onStage(state.state==='processing'?'Limpiando fondo con ChatGPT… Puedes completar los demás campos.':'Foto enviada · esperando a ChatGPT… Puedes completar los demás campos.');
   await wait(3000);
  }
  if(!cleaned)throw Error('La limpieza sigue pendiente');
 }catch(error){stop();notice=inventoryPhotoJobs.has(file)?'Limpieza pendiente. Reintentar consulta la misma foto; puedes guardar la original optimizada.':'No se pudo limpiar el fondo. Se conserva la foto original optimizada.';source=file;cleaned=false;}
 stop();const blob=await shrinkPhoto(source,onStage);return {blob,cleaned,notice};
}
async function shrinkPhoto(file,onStage=()=>{}){
 const url=URL.createObjectURL(file),img=new Image();
 try{
  onStage('Leyendo imagen…',.15);
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('El dispositivo no puede leer esta imagen. Usa JPEG, PNG o WebP.'));img.src=url;});
  onStage('Encuadrando fotografía con margen blanco…',.45);
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const width=img.naturalWidth,height=img.naturalHeight;
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)throw Error('La imagen no tiene dimensiones válidas.');
  const contentFraction=.84;
  let side=Math.min(800,Math.ceil(Math.max(width,height)/contentFraction));
  const canvas=document.createElement('canvas');
  while(side>=1){
   canvas.width=side;canvas.height=side;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar la fotografía.');
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   ctx.fillStyle='#fff';ctx.fillRect(0,0,side,side);
   const scale=side*contentFraction/Math.max(width,height);
   const drawWidth=width*scale,drawHeight=height*scale;
   ctx.drawImage(img,(side-drawWidth)/2,(side-drawHeight)/2,drawWidth,drawHeight);
   onStage('Comprimiendo fotografía…',.8);
   for(const quality of [.82,.72,.62,.52,.42]){
    const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(!result)throw Error('No se pudo reducir la foto.');
    if(result.size<=200*1024)return result;
   }
   if(side<=256)break;
   side=Math.max(256,Math.floor(side*.8));
  }
  throw Error('No se pudo optimizar la foto a menos de 200 KB. Selecciona otra imagen.');
 }finally{URL.revokeObjectURL(url);}
}

// The upload stays at its existing resolution; only its secondary catalog copy is reduced.
async function prepareEquipmentThumbnail(source){
 if(!safePhoto(source))return '';
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=source;});
  const scale=Math.min(1,192/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)return '';ctx.imageSmoothingQuality='high';ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  for(const quality of [.72,.62,.52,.42]){const result=canvas.toDataURL('image/jpeg',quality);if(safePhoto(result)&&result.length<=16000)return result;}
 }catch{}return '';
}
const equipmentLocations=['Almacén tecnológico','Clóset de arte','Set de maquillaje','Set fotográfico','Pantry','Cubículo de edición','Baño del cubículo de edición','Baño del set fotográfico','Área de fumadores','Balcón','Entrada','Estudio'];
const equipmentShelfLevels=5;
const equipmentPositions=[
  ['Estantes',Array.from({length:equipmentShelfLevels},(_,level)=>Array.from('ABCDEFGH',letter=>letter+(level+1))).flat()],
  ['Gavetas',Array.from({length:6},(_,i)=>'Gaveta '+(i+1)+' del clóset')],
  ['Divisiones',Array.from('ABCD',letter=>'División '+letter+' del clóset')],
  ['Otros',['Colgado en la pared','Suelto en el almacén','']]
];
// Warehouse closet: a single wall-hook zone, top compartment, four stacked left compartments, right compartment and six drawers.
const warehouseClosetSlots=[
 {value:'Ganchos del clóset',col:'1',row:'1 / 26',kind:'hooks'},
 {value:'División F del clóset',col:'2 / 4',row:'1',kind:'division'},
 ...Array.from('ABCD',(letter,i)=>({value:'División '+letter+' del clóset',col:'2',row:(2+i*6)+' / span 6',kind:'division'})),
 {value:'División E del clóset',col:'3',row:'2 / span 6',kind:'division'},
 ...Array.from({length:6},(_,i)=>({value:'Gaveta '+(i+1)+' del clóset',col:'3',row:(8+i*3)+' / span 3',kind:'drawer'}))
];
const artClosetSlots=[
 {value:'Ganchos del clóset de arte',col:'1',row:'1 / 5',kind:'hooks'},
 ...equipmentPositions[2][1].map((value,index)=>({value,col:'2',row:String(index+1),kind:'division'}))
];
const warehouseWallSlots=[
 {value:'Colgado en pared del fondo del almacén',label:'Pared del fondo',kind:'wall-hook',zone:'back'},
 {value:'Colgado en pared izquierda del almacén',label:'Pared izquierda',kind:'wall-hook',zone:'left'},
 {value:'Suelto en el almacén',label:'Suelto en el almacén',kind:'floor-storage',zone:'floor'},
 {value:'Colgado en pared derecha del almacén',label:'Pared derecha',kind:'wall-hook',zone:'right'},
 {value:'Colgado en pared de entrada del almacén',label:'Pared de entrada',kind:'wall-hook',zone:'front'},
 {value:'Colgado en la pared',label:'Pared sin especificar',kind:'wall-hook',zone:'legacy'}
];
const warehouseWallTab='Colgado pared almacén';
const warehousePositionGroups=[['Estantes almacén',equipmentPositions[0][1]],['Clóset del almacén',warehouseClosetSlots.map(slot=>slot.value)],[warehouseWallTab,warehouseWallSlots.map(slot=>slot.value)],['Clóset de arte',artClosetSlots.map(slot=>slot.value)],['Sin posición asignada',['']]];
function nextEquipmentCode(snapshot=data){
  const used=[...snapshot.items,...snapshot.containers].map(x=>String(x.code).trim());
  const highest=used.reduce((max,code)=>Math.max(max,Number(code.match(/^EQ-(\d{1,12})$/i)?.[1]||0)),0);
  return 'EQ-'+String(highest+1).padStart(4,'0');
}
function equipmentSection(root,title,cls=''){
  const section=n('section',null,'equipment-section '+cls);
  section.append(n('h3',title));root.append(section);return section;
}
function equipmentChoice(root,label,name,initial,options,onChange,appearance={}){
  const wrap=n('div',null,'equipment-choice wide'),input=n('input');
  input.type='hidden';input.name=name;input.value=initial;
  const details=n('details',null,'equipment-select'+(appearance.search?' equipment-searchable-select':'')),summary=n('summary',initial||'Seleccionar…'),list=n('div',null,'equipment-options');
  const choices=options.some(([key])=>key===initial)||!initial?options:[[initial,initial],...options];
  const accessoryPicker=name==='accessory_parent_id',physicalParentPicker=name==='physical_parent_choice';if(accessoryPicker||appearance.connected)details.classList.add('equipment-parent-picker');
  function choose(key,text){input.value=key;summary.textContent=name.startsWith('path_level_')&&key&&key!=='__new__'?(container(key)?.name||text):text;summary.title=text;if(appearance.photos&&key){const selected=item(key);if(selected){const thumb=n('span',null,'equipment-choice-thumbnail'),copy=n('span',null,'equipment-option-copy');thumb.append(photo(selected,true));copy.append(n('strong',selected.name),n('small',selected.code));summary.replaceChildren(thumb,copy);}}details.open=false;for(const option of list.children)option.setAttribute('aria-pressed',String(option.dataset.value===key));}
  for(const [key,text] of choices){if((accessoryPicker||physicalParentPicker)&&!key)continue;const option=b('','equipment-option',()=>{choose(key,text);onChange?.(key);if(accessoryPicker)summary.focus();});option.dataset.value=key;
    const copy=n('span',null,'equipment-option-copy'),parts=String(text).split(' · ');
    if(appearance.photos&&key){const thumb=n('span',null,'equipment-choice-thumbnail');thumb.append(photo(item(key),true));option.append(thumb);copy.append(n('strong',item(key)?.name||text),n('small',item(key)?.code||''));}
    else if((physicalParentPicker||name.startsWith('path_level_'))&&parts.length>=2&&key&&key!=='__new__'){
      const entry=container(key),linked=entry&&item(entry.equipment_item_id);
      const thumb=n('span',null,'equipment-resguardo-option-thumbnail');
      if(hasPhoto(linked))thumb.append(photo(linked,true));
      else{
        const illustration=n('img');illustration.alt='';
        illustration.src='/assets/equipment-location-'+(entry?.kind==='pack'?'pack':entry?.kind==='submaleta'?'submaleta':'maleta')+'.webp?v=71';
        thumb.append(illustration);
      }
      option.classList.add('equipment-resguardo-option');option.append(thumb);
      const identityLength=/^(Letra|Número) /.test(parts[0])?2:1,hasLocation=name==='path_level_0'&&parts.length>identityLength+1;
      const title=parts.slice(identityLength,hasLocation?-1:undefined).join(' · ')||text;
      copy.append(n('strong',title),n('small',parts.slice(0,identityLength).concat(hasLocation?[parts.at(-1)]:[]).join(' · ')));
    }else copy.append(n('strong',text));
    const mark=n('span','✓','equipment-option-check');mark.setAttribute('aria-hidden','true');option.append(copy,mark);if(key==='__new__')option.classList.add('equipment-option-create');list.append(option);
  }
  details.addEventListener('toggle',()=>{if(details.open){for(const other of root.closest('#fields')?.querySelectorAll('.equipment-select[open]')||[])if(other!==details)other.open=false;}});
  details.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&details.open){event.preventDefault();event.stopPropagation();details.open=false;summary.focus();}
    if(!['ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault();details.open=true;const rows=[...list.querySelectorAll('button:not([hidden])')],index=rows.indexOf(document.activeElement);const next=event.key==='ArrowDown'?Math.min(rows.length-1,index+1):index<0?rows.length-1:Math.max(0,index-1);rows[next]?.focus();
  });
  choose(initial,choices.find(([key])=>key===initial)?.[1]||'Seleccionar…');
  input.selectEquipmentChoice=key=>{const match=choices.find(([value])=>value===key);if(match)choose(match[0],match[1]);};
  details.append(summary);if(appearance.search){const search=n('input');search.type='search';search.placeholder=appearance.placeholder||'Buscar por nombre o código…';search.setAttribute('aria-label',appearance.searchLabel||'Buscar equipo principal');search.className='equipment-choice-search';const empty=n('p',appearance.empty||'No se encontraron equipos.','muted');empty.hidden=true;search.oninput=()=>{const query=normalize(search.value);let count=0;for(const option of list.querySelectorAll('button')){option.hidden=!!query&&!normalize(choices.find(([key])=>key===option.dataset.value)?.[1]).includes(query);if(!option.hidden)count++;}empty.hidden=count>0;};details.addEventListener('toggle',()=>{if(details.open){search.value='';search.oninput();}});const panel=n('div',null,'equipment-search-panel'),searchBar=n('div',null,'equipment-search-bar');const searchIcon=recordIcon('search');searchIcon.classList.add('equipment-search-icon');searchBar.append(searchIcon,search);panel.append(searchBar,list,empty);if(accessoryPicker){list.setAttribute('aria-label','Equipos principales disponibles');}details.append(panel);search.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();const first=list.querySelector('button:not([hidden]):not([data-value=""])');first?.click();summary.focus();}});}else details.append(list);wrap.append(n('span',label,'equipment-label'),input,details);root.append(wrap);return input;
}
function positionEquipmentMenu(details){
  const fields=$('fields'),anchor=details.querySelector('summary').getBoundingClientRect(),bounds=fields.getBoundingClientRect();
  const above=Math.max(0,anchor.top-bounds.top-8),below=Math.max(0,bounds.bottom-anchor.bottom-8);
  if(anchor.bottom<=bounds.top||anchor.top>=bounds.bottom){details.open=false;return;}
  const downOnly=details.closest('.equipment-state-fields')!==null;
  const upwards=!downOnly&&below<250&&above>below;
  details.classList.toggle('equipment-menu-up',upwards);
  details.style.setProperty('--equipment-menu-space',(downOnly?230:Math.min(300,upwards?above:below))+'px');
}
const equipmentOpenMenus=()=>Array.from($('fields').querySelectorAll(':is(.equipment-location-map,.equipment-first-step) .equipment-select[open]'));
$('fields').addEventListener('toggle',event=>{
  const details=event.target;
  if(details.matches?.(':is(.equipment-location-map,.equipment-first-step) .equipment-select[open]')){
    positionEquipmentMenu(details);
    if(details.closest('.equipment-state-fields')&&details.open){
      requestAnimationFrame(()=>{
        if(!details.open)return;
        const fields=$('fields'),menu=details.querySelector('.equipment-options');
        const overflow=menu.getBoundingClientRect().bottom-fields.getBoundingClientRect().bottom+8;
        if(overflow>0)fields.scrollTop+=overflow;
      });
    }
  }
},true);
$('fields').addEventListener('scroll',()=>equipmentOpenMenus().forEach(positionEquipmentMenu),{passive:true});
window.addEventListener('resize',()=>equipmentOpenMenus().forEach(positionEquipmentMenu));
document.addEventListener('pointerdown',event=>{
  for(const details of equipmentOpenMenus())if(!details.contains(event.target))details.open=false;
});
function equipmentCategory(root,initial){
  const input=n('input');input.type='hidden';input.name='category';input.value=initial;
  const grid=n('div',null,'equipment-category-grid');
  const choose=value=>{input.value=value;for(const button of grid.children)button.setAttribute('aria-pressed',String(button.dataset.value===value));};
  categories.forEach((label,i)=>{const button=b('','equipment-category-button',()=>choose(label));button.dataset.value=label;const icon=n('span',null,'equipment-category-icon');icon.innerHTML=categoryIcons[categoryAssetIndexes[i]];button.append(icon,n('span',label));grid.append(button);});
  if(initial&&!categories.includes(initial)){const legacy=b(initial,'equipment-category-button',()=>choose(initial));legacy.dataset.value=initial;grid.append(legacy);}
  const inheritedNote=n('p',null,'equipment-inherited-category-note muted');inheritedNote.hidden=true;
  let previous=initial,locked=false;
  input.setInheritedCategory=value=>{
    if(value){if(!locked)previous=input.value;locked=true;
      if(![...grid.children].some(button=>button.dataset.value===value)){const legacy=b(value,'equipment-category-button',()=>choose(value));legacy.dataset.value=value;grid.append(legacy);}
      choose(value);inheritedNote.textContent='Categoría heredada del equipo principal: '+value;inheritedNote.hidden=false;
    }else if(locked){locked=false;choose(previous);inheritedNote.hidden=true;}
    for(const button of grid.children)button.disabled=locked;
  };
  choose(initial);root.append(input,inheritedNote,grid);return input;
}
function equipmentShelf(root,initial,onChange,initialLocation,onLocationChange){
  const input=n('input');input.type='hidden';input.name='shelf';
  const section=n('div',null,'wide equipment-location-positions');
  const tabs=n('div',null,'equipment-position-tabs'),panel=n('div',null,'equipment-position-panel'),panelTitle=n('h4',null,'equipment-position-panel-title'),grid=n('div',null,'equipment-position-grid'),current=n('p',null,'equipment-position-current'),heading=n('span','Estante y nivel','equipment-label');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Tipo de ubicación');panel.append(panelTitle,grid);
  let groups=[],activeLocation='';
  function choose(value){
    const changed=input.value!==value;input.value=value;
    current.textContent='Posición seleccionada: '+(value||'Sin posición asignada');
    for(const button of grid.children)button.setAttribute('aria-pressed',String(button.dataset.value===value));
    if(changed)onChange?.();
  }
  function show(index){
    for(const [i,button] of Array.from(tabs.children).entries())button.setAttribute('aria-pressed',String(i===index));
    const [name,options]=groups[index],targetLocation=name==='Sin posición asignada'?activeLocation:name==='Clóset de arte'?'Clóset de arte':'Almacén tecnológico';
    panel.hidden=name==='Sin posición asignada';if(panel.hidden){grid.replaceChildren();choose('');return;}
    if(activeLocation!==targetLocation){activeLocation=targetLocation;input.value='';current.textContent='Posición seleccionada: Sin posición asignada';onLocationChange?.(targetLocation);}
    panelTitle.textContent=name===warehouseWallTab?'Posición en el almacén':name.startsWith('Clóset')?name:name+' disponibles';
    grid.replaceChildren();grid.className='equipment-position-grid '+({'Estantes almacén':'shelves','Clóset del almacén':'warehouse-closet','Clóset de arte':'warehouse-closet art-closet',[warehouseWallTab]:'warehouse-wall-map'}[name]);
    for(const value of options){
      const wallSlot=name===warehouseWallTab?warehouseWallSlots.find(slot=>slot.value===value):null;
      const label=wallSlot?.label||(value==='Ganchos del clóset de arte'?'Ganchos':value.replace(' del clóset','')||'Sin posición asignada');
      const button=b('','equipment-position-button',()=>choose(value));if(wallSlot){button.dataset.wallZone=wallSlot.zone;button.append(recordIcon(wallSlot.kind));button.setAttribute('aria-label',wallSlot.label);}button.append(n('span',label,'equipment-position-label'));button.dataset.value=value;button.setAttribute('aria-pressed',String(input.value===value));
      if(name==='Clóset del almacén'||name==='Clóset de arte'){
        const slot=(name==='Clóset de arte'?artClosetSlots:warehouseClosetSlots).find(entry=>entry.value===value);
        button.dataset.closetKind=slot.kind;button.style.gridColumn=slot.col;button.style.gridRow=slot.row;button.setAttribute('aria-label',label+' del '+name.toLocaleLowerCase('es'));
        if(slot.kind==='hooks'){const hooks=n('span',null,'warehouse-wall-hooks');hooks.setAttribute('aria-hidden','true');for(let i=0;i<6;i++){const hook=n('span',null,'warehouse-wall-hook');hook.append(recordIcon('wall-hook'));hooks.append(hook);}button.prepend(hooks);button.setAttribute('aria-label','Ganchos en la pared del '+name.toLocaleLowerCase('es'));}
      }
      grid.append(button);
    }
  }
  const icons={'Estantes almacén':'shelf','Clóset del almacén':'closet',[warehouseWallTab]:'wall-hook','Clóset de arte':'closet','Sin posición asignada':'no-position'};
  function setLocation(location,starting=false){
    if(!starting&&activeLocation===location)return;
    activeLocation=location;
    groups=['Almacén tecnológico','Clóset de arte'].includes(location)?warehousePositionGroups:[];
    const matchingGroups=warehousePositionGroups.filter(([name])=>location==='Clóset de arte'?name==='Clóset de arte':name!=='Clóset de arte');
    input.value=starting&&groups.length&&matchingGroups.some(([,options])=>options.includes(initial))?initial:'';
    current.textContent='Posición seleccionada: '+(input.value||'Sin posición asignada');
    section.hidden=!groups.length;tabs.hidden=groups.length<2;tabs.style.gridTemplateColumns='repeat('+Math.max(1,groups.length)+',minmax(0,1fr))';tabs.replaceChildren();grid.replaceChildren();
    heading.textContent='Estante, clóset y nivel';
    for(const [index,[name]] of groups.entries()){
      const button=b('','equipment-position-tab',()=>show(index));const icon=recordIcon(icons[name]);icon.classList.add('equipment-position-tab-icon');icon.setAttribute('aria-hidden','true');button.append(icon,n('span',name));tabs.append(button);
    }
    if(groups.length)show(location==='Clóset de arte'?groups.findIndex(([name])=>name==='Clóset de arte'):input.value?Math.max(0,groups.findIndex(([name,options])=>name!=='Clóset de arte'&&options.includes(input.value))):0);
  }
  section.append(heading,tabs,panel,current);root.append(input,section);setLocation(initialLocation,true);
  return {input,setLocation};
}
function containerDisplay(c){
  const linked=c.equipment_item_id&&item(c.equipment_item_id);
  return [linked?.equipment_letter?(/^[0-9]+$/.test(linked.equipment_letter)?'Número ':'Letra ')+linked.equipment_letter:null,linked?.code||c.code,c.name].filter(Boolean).join(' · ');
}
function containerBreadcrumb(id){
  const path=[],seen=new Set();
  while(id&&!seen.has(id)){seen.add(id);const current=container(id);if(!current)break;path.unshift(current);id=current.parent_id;}
  return path;
}
function inheritedContainerIdentifier(id){
  return containerBreadcrumb(id).reverse().map(entry=>item(entry.equipment_item_id)?.equipment_letter||(/^[A-Z]$|^\d+$/i.test(entry.code||'')?entry.code:'')).find(Boolean)||'';
}
// A shared identifier belongs to the principal, never to a second unique database row.
function accessoryInheritance(parent){
  // A physical principal is the accessory's actual storage, not the principal's outer storage.
  const ownContainer=data.containers.find(c=>c.equipment_item_id===parent.id);
  const storageId=ownContainer?.id||parent.container_id||'';
  const path=containerBreadcrumb(storageId),top=path[0];
  return {container_id:storageId,location:(top?.location||parent.location||'Almacén tecnológico').replace(/^Almacén$/,'Almacén tecnológico'),shelf:top?.shelf||parent.shelf||'',letter:parent.equipment_letter||inheritedContainerIdentifier(storageId),path,kits:(data.kits||[]).filter(k=>kitContents(k).some(entry=>entry.p.id===parent.id))};
}
function equipmentInheritedLetter(p){const parent=p.accessory_parent_id&&item(p.accessory_parent_id);return parent?accessoryInheritance(parent).letter:inheritedContainerIdentifier(p.container_id);}
function equipmentContainerPath(root,initial,location,shelf,excludedContainer,onRootChange,onCreatePhysical){
  const original=containerBreadcrumb(initial);
  const chosen=['','',''],area=n('div',null,'equipment-container-path wide');
  if(original.length){chosen[0]=original[0].id;for(const entry of original.slice(1)){if(entry.kind==='pack')chosen[2]=entry.id;else chosen[1]=entry.id;}}
  root.append(area);
  const normalizedLocation=value=>value==='Almacén'?'Almacén tecnológico':value;
  const labels=['Maleta / guacal','Submaleta','Pack'];
  function draw(){
    const selectedRoot=container(chosen[0]);onRootChange?.(selectedRoot,chosen.slice().reverse().find(id=>container(id))||'');
    area.replaceChildren(n('h3','⌖ Resguardo'));const cards=n('div',null,'equipment-path-cards');area.append(cards);
    for(let index=0;index<3;index++){
      const parent=index===0?'':index===1?chosen[0]:chosen[1]||chosen[0];
      const label=labels[index],card=n('div',null,'equipment-path-card');card.classList.toggle('selected',!!chosen[index]);cards.append(card);const title=n('div',null,'equipment-path-card-heading');title.append(recordIcon(index===2?'stock':'container'),n('strong',label));card.append(title);
      const visual=n('div',null,'equipment-path-card-visual');
      const current=container(chosen[index]),asset=current&&item(current.equipment_item_id);
      if(hasPhoto(asset))visual.append(photo(asset,true));
      else {const illustration=n('img');illustration.src='/assets/equipment-location-'+['maleta','submaleta','pack'][index]+'.webp?v=71';illustration.alt='';visual.append(illustration);}
      if(asset?.equipment_letter)visual.append(n('strong',asset.equipment_letter,'equipment-path-letter'));
      card.append(visual);
      if(index&&!chosen[0]){
        const unavailable=n('div',null,'equipment-path-unavailable');unavailable.append(n('p','Selecciona una maleta primero','muted'));card.append(unavailable);continue;
      }
      const kindMatches=x=>index===0?['maleta','guacal'].includes(x.kind):index===1?x.kind==='submaleta':x.kind==='pack';
      const children=data.containers.filter(x=>x.id!==excludedContainer&&(!excludedContainer||!containerBreadcrumb(x.id).some(parent=>parent.id===excludedContainer))&&(x.parent_id||'')===parent&&kindMatches(x));
      if(current&&!children.some(x=>x.id===current.id))children.push(current);
      equipmentChoice(card,label,'path_level_'+index,chosen[index],[['',index===0?'Sin maleta o guacal':index===1?'Sin submaleta':'Sin pack'],...children.map(x=>[x.id,containerDisplay(x)+(index===0?' · '+[normalizedLocation(x.location),x.shelf].filter(Boolean).join(' / '):'')]),['__new__','＋ Crear '+labels[index].toLowerCase()]],value=>{
        if(chosen[index]===value)return;
        if(value==='__new__'){
          for(let next=index;next<3;next++)chosen[next]='';
          draw();onCreatePhysical?.(['maleta','submaleta','pack'][index],parent);return;
        }
        chosen[index]=value;for(let next=index+1;next<3;next++)chosen[next]='';draw();
      },{search:index===0,placeholder:'Buscar maleta…',searchLabel:'Buscar maleta o guacal por nombre, código o ubicación',empty:'No se encontraron maletas ni guacales.'});
    }
    const names=[selectedRoot?.shelf||(!selectedRoot?shelf.value:'')||((selectedRoot?.location||location.value)==='Almacén tecnológico'?'Sin estante':(selectedRoot?.location||location.value)==='Clóset de arte'?'Sin división':selectedRoot?.location||location.value),...chosen.filter(Boolean).map(id=>container(id)?.name||'Agrupación')];
    if(!selectedRoot)area.append(n('p',names.join(' › '),'equipment-path-preview'));
  }
  // A physical container is the current equipment record, not a second selectable grouping.
  function showPhysical(draft,parentId){
   const ancestors=containerBreadcrumb(parentId),slots=[null,null,null],slotFor=kind=>kind==='pack'?2:kind==='submaleta'?1:0;
   for(const entry of ancestors)slots[slotFor(entry.kind)]={group:entry,asset:item(entry.equipment_item_id)};
   slots[slotFor(draft.kind)]={draft,asset:draft};
   area.replaceChildren(n('h3','⌖ Resguardo'));const cards=n('div',null,'equipment-path-cards');area.append(cards);
   for(let index=0;index<3;index++){
    const entry=slots[index],asset=entry?.asset,current=!!entry?.draft,card=n('div',null,'equipment-path-card'+(entry?' selected':'')+(current?' equipment-path-current':''));
    const title=n('div',null,'equipment-path-card-heading');title.append(recordIcon(index===2?'stock':'container'),n('strong',labels[index]));
    const visual=n('div',null,'equipment-path-card-visual');if(hasPhoto(asset))visual.append(photo(asset,true));else{const img=n('img');img.src='/assets/equipment-location-'+['maleta','submaleta','pack'][index]+'.webp?v=71';img.alt='';visual.append(img);}
    if(asset?.equipment_letter)visual.append(n('strong',asset.equipment_letter,'equipment-path-letter'));
    const copy=n('div',null,'equipment-path-readonly');copy.append(n('strong',current?(draft.name||'Equipo actual'):entry?.group?.name||['Sin maleta o guacal','Sin submaleta','Sin pack'][index]));
    if(current){if(draft.code)copy.append(n('small',draft.code));copy.append(n('span','Este equipo','equipment-path-current-badge'));}else if(asset?.code||entry?.group?.code)copy.append(n('small',asset?.code||entry.group.code));
    card.append(title,visual,copy);cards.append(card);
   }
  }
  draw();
  return {
    showPhysical,
    setDisabled(disabled){area.inert=disabled;area.classList.toggle('equipment-path-disabled',disabled);area.setAttribute('aria-disabled',String(disabled));if(disabled)for(const el of area.querySelectorAll('details[open]'))el.open=false;},
    refresh(){draw();},
    apply(payload){
      for(const key of Object.keys(payload))if(key.startsWith('path_'))delete payload[key];
      const selectedRoot=container(chosen[0]);if(selectedRoot){payload.location=normalizedLocation(selectedRoot.location);payload.shelf=selectedRoot.shelf||'';}
      payload.container_id=chosen.slice().reverse().find(id=>container(id))||'';
    }
  };
}
function equipmentValidationError(message,target){return Object.assign(new Error(message),{target});}
function equipmentValidationLabel(input){
  return input.closest('label')?.querySelector('.equipment-validation-label')?.textContent||input.name||'Campo';
}
function equipmentFieldValidationMessage(input){
  const label=equipmentValidationLabel(input).toLocaleLowerCase('es'),v=input.validity;
  if(input.required&&!input.value.trim())return 'Completa '+label+'.';
  if(v.badInput)return 'Introduce un número válido en '+label+'.';
  if(v.rangeUnderflow)return 'El valor mínimo de '+label+' es '+input.min+'.';
  if(v.rangeOverflow)return 'El valor máximo de '+label+' es '+input.max+'.';
  if(v.stepMismatch)return 'Introduce un valor válido en '+label+' (incrementos de '+(input.step||'1')+').';
  return 'Revisa el valor de '+label+'.';
}
function clearEquipmentValidation(target){
  target.removeAttribute('aria-invalid');
  const messageId=target.dataset.validationMessage;
  if(messageId){document.getElementById(messageId)?.remove();const ids=(target.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==messageId);if(ids.length)target.setAttribute('aria-describedby',ids.join(' '));else target.removeAttribute('aria-describedby');delete target.dataset.validationMessage;}
}
let equipmentValidationSequence=0;
function markEquipmentValidation(target,message){
  if(!target)return;
  clearEquipmentValidation(target);
  target.setAttribute('aria-invalid','true');
  const feedback=n('small',message,'equipment-field-error');feedback.id='equipment-validation-'+(++equipmentValidationSequence);
  target.dataset.validationMessage=feedback.id;
  target.setAttribute('aria-describedby',[target.getAttribute('aria-describedby'),feedback.id].filter(Boolean).join(' '));
  target.after(feedback);
}
function startEquipmentWizard(root,sections,validateExtra,config={}){
  const labels=config.labels||['Categoría e identificación','Ubicación y kit'];
  const descriptions=config.descriptions||['Selecciona la categoría y completa la información del equipo.','Indica letra o número, agrupación física, kit y ubicación.'];
  const progress=n('div',null,'equipment-wizard-progress'),caption=n('p',null,'equipment-wizard-description'),footer=form.querySelector('footer');
  const back=b('‹ Anterior','equipment-wizard-back',()=>show(step-1)),next=b('Continuar ›','primary equipment-wizard-next',()=>advance());
  const indicators=labels.map((label,index)=>{const chip=b('','equipment-wizard-step',()=>{if(index<step)show(index);else if(index>step)advance();});chip.append(n('span',String(index+1)),n('small',label));progress.append(chip);return chip;});
  form.insertBefore(progress,root);form.insertBefore(caption,root);footer.insertBefore(back,$('save'));footer.insertBefore(next,$('save'));
  dialog.classList.add('equipment-wizard');form.noValidate=true;
  const clearOnEdit=event=>{const target=event.target;if(target.matches?.('input,select,textarea')&&target.getAttribute('aria-invalid')==='true'&&target.checkValidity()){clearEquipmentValidation(target);$('form-error').textContent='';}};
  root.addEventListener('input',clearOnEdit);root.addEventListener('change',clearOnEdit);

  let step=0;
  function show(index){
    step=Math.max(0,Math.min(index,sections.length-1));
    sections.forEach((section,i)=>{section.hidden=i!==step;});
    indicators.forEach((chip,i)=>{chip.classList.toggle('active',i===step);chip.classList.toggle('done',i<step);chip.setAttribute('aria-current',i===step?'step':'false');chip.firstChild.textContent=i<step?'✓':String(i+1);});
    caption.textContent='Paso '+(step+1)+' de '+sections.length+' · '+descriptions[step];
    back.hidden=step===0;next.hidden=step===sections.length-1;$('save').hidden=step!==sections.length-1;
    $('form-error').textContent='';root.scrollTop=0;
  }
  function validate(index){
    const section=sections[index];
    for(const target of section.querySelectorAll('[aria-invalid="true"]'))clearEquipmentValidation(target);
    // A wizard step may itself be hidden when validating all steps; its own visibility is not a field restriction.
    const candidates=[...section.querySelectorAll('input,select,textarea')].filter(input=>input.willValidate&&(!input.closest('[hidden]')||input.closest('[hidden]')===section)&&!input.closest('[inert]')&&(!input.checkValidity()||(input.required&&typeof input.value==='string'&&!input.value.trim())));
    let customError;try{validateExtra(index);}catch(error){customError=error;}
    const missing=candidates;
    if(missing.length||customError){
      const errorStep=customError?.target?sections.findIndex(page=>page.contains(customError.target)):-1;
      show(errorStep>=0?errorStep:index);
      for(const input of missing)markEquipmentValidation(input,equipmentFieldValidationMessage(input));
      if(customError?.target)markEquipmentValidation(customError.target,customError.message);
      $('form-error').textContent=customError?.message||(missing.length===1?'Revisa el campo señalado antes de continuar.':'Completa o corrige los '+missing.length+' campos señalados.');
      const first=customError?.target||missing[0];if(first){const focusTarget=first.matches('input,select,textarea,button,summary')?first:first.querySelector('button,summary,input:not([type=hidden])');focusTarget?.focus({preventScroll:true});first.scrollIntoView?.({block:'nearest'});}
      return false;
    }
    return true;
  }
  function advance(){if(step<sections.length-1&&validate(step))show(step+1);}
  show(0);
  return {advance,show,atEnd:()=>step===sections.length-1,validateAll:()=>sections.every((_,index)=>validate(index)),destroy(){root.removeEventListener('input',clearOnEdit);root.removeEventListener('change',clearOnEdit);progress.remove();caption.remove();back.remove();next.remove();form.noValidate=false;}};
}
async function editItem(p){
  if(p?.has_photo&&!safePhoto(p.photo)){const epoch=dialogEpoch;try{await photoLoader.get(p);}catch(error){alert(error.message||'No se pudo cargar la fotografía. Actualiza el inventario.');return false;}if(epoch!==dialogEpoch||!manage())return false;}
  let image=p?.photo||'',processing=false,initialIncident=null;const itemOperation=crypto.randomUUID();
  const root=showDialog(p?'Editar equipo':'Nuevo equipo',async()=>{
    if(processing)throw Error('Espera la compresión de la foto');
    const payload={...values()};if(p&&!Object.hasOwn(payload,'notes'))payload.notes=p.notes||'';if(!p||image!==(p.photo||'')){payload.photo=image;payload.photo_thumbnail=await prepareEquipmentThumbnail(image);}
    if(p){if(Number(payload.quantity)===Number(p.quantity))delete payload.quantity;else payload.expected_quantity=p.quantity;}
    applyStorage(payload);
    payload.accessory_parent_id=isAccessory.checked?accessoryParent.value:'';
    if(isAccessory.checked&&!parentChoices.some(([id])=>id===payload.accessory_parent_id))throw Error('Selecciona un equipo principal que no sea accesorio.');
    if(isContainer.checked&&!activeAccessory())payload.physical_container_kind=containerKind.value;
    delete payload.physical_container_type;delete payload.physical_parent_choice;
    const inheritedAccessory=activeAccessory();
    const kitName=inheritedAccessory?'':newKitName.value.trim();
    const existingKit=(data.kits||[]).find(k=>k.name.trim().toLocaleLowerCase('es')===kitName.toLocaleLowerCase('es'));
    const requestedKits=new Set(inheritedAccessory?accessoryInheritance(inheritedAccessory).kits.map(k=>k.id):[...selectedKits,...inheritedKits.map(k=>k.id)]);if(kitName&&existingKit)requestedKits.add(existingKit.id);
    payload.direct_kit_ids=[...requestedKits];
    payload.removed_kit_ids=[...initialKits].filter(id=>!requestedKits.has(id));
    if(kitName&&!existingKit){payload.new_kit_name=kitName;payload.new_kit_icon=draftKitIcon.value;}
    delete payload.kit_name_draft;delete payload.kit_icon_draft;
    if(!p&&payload.initial_condition!=='good'&&!payload.initial_problem?.trim())throw Error('Describe el problema del equipo.');
    if(payload.initial_condition==='good')delete payload.initial_problem;
    try{if(initialIncident){if(initialIncident.value_mode==='total'&&initialIncident.economic&&!initialIncident.detection_only){const total=Number(payload.unit_value);if(!(total>0))throw Error('El valor del equipo debe ser mayor que cero para la reposición total.');initialIncident.amount=total.toFixed(2);for(const o of initialIncident.obligations||[])if(o.kind==='economic'){o.amount=total;o.currency='USD';}}const args={p_item:{...payload,operation_id:itemOperation},p_incident:initialIncident};if(p)await retryEquipmentSave(()=>rpc('equipment_edit_with_incident',{...args,p_id:p.id}));else await retryEquipmentSave(()=>rpc('equipment_item_with_incident',{...args,p_item:{...args.p_item,initial_condition:'good'}}));}else await mutate('item',p?.id,payload);}
    catch(error){
      if(/equipment_items_unique_assigned_letter/i.test(error.message||'')){activeEquipmentWizard?.show(1);throw Error('Esta letra o número ya está asignado a otro equipo. Selecciona otro identificador.');}
      if(!p&&/código ya existe|duplicate key/i.test(error.message||'')){
        const latest=await rpc('equipment_list_light');const code=root.querySelector('[name="code"]');if(![...latest.items,...latest.containers].some(x=>String(x.code).toLowerCase()===code.value.trim().toLowerCase()))throw error;code.value=nextEquipmentCode(latest);activeEquipmentWizard?.show(0);throw Error('El código ya fue utilizado. Se ha sugerido el siguiente consecutivo; revisa y guarda nuevamente.');
      }
      throw error;
    }
  });
  dialog.classList.add('equipment-editor');
  $('dialog-title').prepend(recordIcon('stock'));
  root.classList.add('equipment-editor-fields');
  const firstStep=n('div',null,'wide equipment-first-step');root.append(firstStep);
  const classification=equipmentSection(firstStep,'Categoría del equipo','equipment-classification');
  const categoryInput=equipmentCategory(classification,p?.category||'');
  const identity=equipmentSection(firstStep,'Identificación del equipo','equipment-identity');
  const identificationRow=n('div',null,'wide equipment-identification-row'),identificationFields=n('div',null,'equipment-identification-fields');identity.append(identificationRow);identificationRow.append(identificationFields);
  const nameField=field(identificationFields,'Nombre del equipo','name',p?.name||'','text',{required:true});nameField.placeholder='Ingresa el nombre del equipo';
  const codeField=field(identificationFields,'Código de inventario','code',p?.code||nextEquipmentCode(),'text',{required:true});
  const brand=field(identificationFields,'Marca / modelo (opcional)','brand_model',p?.brand_model||'');
  brand.placeholder='Sin marca o modelo';
  const serial=field(identificationFields,'Número de serie (opcional)','serial',p?.serial||'');
  serial.placeholder='Sin número de serie';
  serial.parentElement.append(n('small','Escribe la serie del fabricante si el equipo la tiene.','muted'));
  const valueRow=n('div',null,'wide equipment-value-row');identity.append(valueRow);
  const quantityField=field(valueRow,p?'Cantidad total':'Cantidad inicial','quantity',p?.quantity||1,'number',{required:true,min:1,step:1,max:99999});
  const quantityControl=n('div',null,'equipment-quantity-control');
  const changeQuantity=delta=>{const value=quantityField.valueAsNumber;quantityField.value=String(Math.max(1,Math.min(99999,(Number.isFinite(value)?Math.round(value):1)+delta)));quantityField.dispatchEvent(new Event('input',{bubbles:true}));};
  const minus=b('−','equipment-quantity-button',()=>changeQuantity(-1)),plus=b('+','equipment-quantity-button',()=>changeQuantity(1));minus.setAttribute('aria-label','Reducir cantidad');plus.setAttribute('aria-label','Aumentar cantidad');
  quantityField.before(quantityControl);quantityControl.append(minus,quantityField,plus);
  if(p)quantityControl.parentElement.append(n('small','La diferencia se registra como ajuste de inventario.','muted'));
  field(valueRow,'Valor unitario USD','unit_value',p?.unit_value||0,'number',{required:true,min:0,step:0.01});
  const accessoryLabel=n('label',null,'equipment-accessory-switch wide'),isAccessory=n('input');isAccessory.type='checkbox';isAccessory.checked=!!p?.accessory_parent_id;accessoryLabel.append(isAccessory,n('span','Este producto es un accesorio de otro equipo'));identity.append(accessoryLabel);
  const accessoryRow=n('div',null,'wide equipment-accessory-row'),accessoryPanel=n('div',null,'wide equipment-accessory-panel');
  const parentChoices=data.items.filter(x=>x.id!==p?.id&&!x.accessory_parent_id&&(x.retired<x.quantity||x.id===p?.accessory_parent_id)).sort((a,b)=>a.name.localeCompare(b.name,'es')).map(x=>[x.id,x.code+' · '+x.name]);
  const accessoryParent=equipmentChoice(accessoryPanel,'Equipo principal','accessory_parent_id',parentChoices.some(([id])=>id===p?.accessory_parent_id)?p.accessory_parent_id:'',[['','Seleccionar equipo principal'],...parentChoices],()=>refreshAccessoryInheritance(),{search:true,photos:true});
  accessoryRow.append(accessoryLabel,accessoryPanel);identity.insertBefore(accessoryRow,identificationRow);
  const accessoryDetails=accessoryPanel.querySelector('details');
  function updateAccessorySelector(open=false){
    accessoryPanel.inert=!isAccessory.checked;
    accessoryPanel.setAttribute('aria-disabled',String(!isAccessory.checked));
    if(!isAccessory.checked)accessoryDetails.open=false;
    else if(open){accessoryDetails.open=true;positionEquipmentMenu(accessoryDetails);accessoryPanel.querySelector('input[type=search]').focus({preventScroll:true});}
  }
  isAccessory.onchange=()=>{updateAccessorySelector(true);refreshAccessoryInheritance();};updateAccessorySelector();
  function activeAccessory(){return !p&&isAccessory.checked?item(accessoryParent.value):null;}

  const storage=equipmentSection(root,'Ubicación y resguardo','equipment-storage equipment-location-map');
  const physicalRow=n('div',null,'wide equipment-storage-top');storage.firstElementChild.hidden=true;storage.append(physicalRow);
  const assignedIdentifiers=[...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ'),...Array.from({length:100},(_,i)=>String(i))];
  const ownIdentifier=equipmentChoice(physicalRow,'Letra o número asignado','equipment_letter',p?.equipment_letter||'',[['','Sin asignar'],...assignedIdentifiers.filter(identifier=>!data.items.some(item=>item.id!==p?.id&&item.equipment_letter===identifier)).map(x=>[x,x])]);
  const identifierChoice=ownIdentifier.parentElement, inheritedIdentifier=n('div',null,'wide equipment-inherited-location equipment-inherited-identifier');
  inheritedIdentifier.hidden=true;physicalRow.append(inheritedIdentifier);
  const linkedContainer=data.containers.find(c=>c.equipment_item_id===p?.id&&p?.id);
  const physical=n('div',null,'wide equipment-physical-asset'),toggleLabel=n('label',null,'equipment-storage-switch'),isContainer=n('input');isContainer.type='checkbox';isContainer.checked=!!linkedContainer;isContainer.disabled=!!linkedContainer;toggleLabel.append(isContainer,n('span','Es contenedor físico'));toggleLabel.title='Este equipo es una agrupación física que contiene otros equipos';
  const kindPanel=n('div',null,'wide');kindPanel.hidden=!isContainer.checked;
  const containerKind=n('input');containerKind.type='hidden';containerKind.name='physical_container_type';containerKind.value=linkedContainer?.kind||'maleta';
  const kindCards=n('div',null,'equipment-container-kind-cards');kindCards.setAttribute('role','group');kindCards.setAttribute('aria-label','Tipo de contenedor físico');
  for(const [kind,label,icon] of [['maleta','Maleta','container'],['guacal','Guacal','warehouse'],['submaleta','Submaleta','container'],['pack','Pack','stock']]){
    const option=b('','equipment-container-kind-card',()=>{containerKind.value=kind;updatePhysical();});option.dataset.kind=kind;option.append(recordIcon(icon),n('span',label));kindCards.append(option);
  }
  const parentPanel=n('div',null,'equipment-container-parent-panel');
  kindPanel.append(containerKind,kindCards,parentPanel);
  const containerHint=n('p','Al guardarlo podrás seleccionarlo como contenedor de otros equipos.','muted');containerHint.hidden=!isContainer.checked;
  physical.append(toggleLabel,kindPanel,containerHint);storage.append(physical);
  const manual=n('div',null,'wide equipment-manual-location'),inheritedLocation=n('div',null,'wide equipment-inherited-location');
  const inheritedSummary=n('div',null,'wide equipment-inherited-summary'),inheritedKit=n('div',null,'wide equipment-inherited-location equipment-inherited-kit');
  inheritedSummary.hidden=true;
  inheritedSummary.append(inheritedLocation,inheritedIdentifier,inheritedKit);
  let inheritedKits=[],refreshInheritedKits=()=>{};
  function inheritedCard(card,icon,label,value,detail){
    const copy=n('div',null,'equipment-inherited-copy');
    copy.append(n('small',label),n('strong',value));
    if(detail)copy.append(n('small',detail));
    card.replaceChildren(recordIcon(icon),copy,n('span','✓ Heredado','equipment-inherited-badge'));
  }
  let refreshPath=()=>{};
  const currentLocation=p?.location==='Almacén'?'Almacén tecnológico':p?.location||'Almacén tecnológico';
  const loc=equipmentChoice(manual,'Ubicación','location',currentLocation,equipmentLocations.map(x=>[x,x]),value=>{shelfSelector.setLocation(value);refreshPath();},{search:true,connected:true,placeholder:'Buscar ubicación…',searchLabel:'Buscar ubicación',empty:'No se encontraron ubicaciones.'});
  const shelfSelector=equipmentShelf(manual,p?.shelf||containerBreadcrumb(p?.container_id)[0]?.shelf||'',()=>refreshPath(),currentLocation,value=>{loc.selectEquipmentChoice(value);refreshPath();});
  const shelf=shelfSelector.input;
  function showInheritedLocation(selected,selectedId=selected?.id){
    const inherited=inheritedContainerIdentifier(selectedId);
    const path=containerBreadcrumb(selectedId);
    inheritedKits=selected?(data.kits||[]).filter(kit=>kit.members?.some(member=>path.some(entry=>
      member.kind==='container'&&member.id===entry.id||member.kind==='item'&&member.id===entry.equipment_item_id))):[];
    identifierChoice.hidden=!!inherited;
    physicalRow.hidden=!!inherited;
    inheritedSummary.hidden=!selected;
    inheritedIdentifier.hidden=!selected;
    inheritedKit.hidden=!selected;
    manual.hidden=!!selected;inheritedLocation.hidden=!selected;
    if(selected){
      const position=recordPosition(selected.shelf);
      inheritedCard(inheritedLocation,'warehouse','Ubicación heredada',[selected.location==='Almacén'?'Almacén tecnológico':selected.location,selected.shelf?(position.label==='Ubicación'?position.value:position.label+' '+position.value):'Sin posición asignada'].filter(Boolean).join(' · '));
      inheritedCard(inheritedIdentifier,'detail','Letra o número heredado',inherited||'Sin asignar',p?.equipment_letter?'Identificador propio: '+p.equipment_letter:'');
      inheritedCard(inheritedKit,'container','Kit operativo heredado',inheritedKits.map(k=>k.name).join(' · ')||'Sin kit asignado');
      inheritedIdentifier.classList.toggle('equipment-inheritance-empty',!inherited);
      inheritedKit.classList.toggle('equipment-inheritance-empty',!inheritedKits.length);
    }
    refreshInheritedKits();
  }
  const containerPath=equipmentContainerPath(storage,p?.container_id,loc,shelf,linkedContainer?.id,showInheritedLocation,(kind,parent)=>{
    isContainer.checked=true;containerKind.value=kind;physicalParent=parent||'';physicalFromPath=true;updatePhysical();
    physical.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  });
  let physicalParent=p?.container_id||'',physicalFromPath=false;
  function refreshPhysicalPreview(){
   if(!isContainer.checked)return;
   containerPath.showPhysical({kind:containerKind.value,name:nameField.value.trim(),code:codeField.value.trim(),photo:image,equipment_letter:inheritedContainerIdentifier(physicalParent)||ownIdentifier.value},['submaleta','pack'].includes(containerKind.value)?physicalParent:'');
  }
  nameField.addEventListener('input',refreshPhysicalPreview);codeField.addEventListener('input',refreshPhysicalPreview);
  function updatePhysical(){
    const enabled=isContainer.checked,nested=['submaleta','pack'].includes(containerKind.value);
    kindPanel.hidden=!enabled||physicalFromPath;containerHint.hidden=!enabled;
    containerHint.textContent=enabled?'Este equipo será '+(containerKind.value==='pack'?'el pack':containerKind.value==='submaleta'?'la submaleta':containerKind.value==='guacal'?'el guacal':'la maleta')+'. Se utilizarán su nombre y código de inventario; podrás añadir otros equipos después de guardarlo.':'';
    for(const option of kindCards.children)option.setAttribute('aria-pressed',String(option.dataset.kind===containerKind.value));
    containerPath.setDisabled(enabled);
    parentPanel.replaceChildren();
    if(enabled&&nested){
      const candidates=data.containers.filter(c=>c.id!==linkedContainer?.id&&!containerBreadcrumb(c.id).some(x=>x.id===linkedContainer?.id)&&(['maleta','guacal'].includes(c.kind)||(containerKind.value==='pack'&&c.kind==='submaleta')));
      if(!candidates.some(c=>c.id===physicalParent))physicalParent='';
      if(!physicalFromPath||!physicalParent){kindPanel.hidden=false;equipmentChoice(parentPanel,'Contenedor superior','physical_parent_choice',physicalParent,[['','Seleccionar agrupación superior'],...candidates.map(c=>[c.id,containerDisplay(c)])],value=>{physicalParent=value;showInheritedLocation(containerBreadcrumb(value)[0],value);refreshPhysicalPreview();});}
    }
    if(enabled){showInheritedLocation(nested?containerBreadcrumb(physicalParent)[0]:null,nested?physicalParent:'');refreshPhysicalPreview();}else{physicalFromPath=false;containerPath.refresh();}
  }
  function applyStorage(payload){
    const principal=activeAccessory();
    if(principal){const inherited=accessoryInheritance(principal);for(const key of Object.keys(payload))if(key.startsWith('path_'))delete payload[key];Object.assign(payload,{category:principal.category,container_id:inherited.container_id,location:inherited.location,shelf:inherited.shelf,equipment_letter:''});return;}
    if(!isContainer.checked){containerPath.apply(payload);if(inheritedContainerIdentifier(payload.container_id))payload.equipment_letter=p?.equipment_letter||'';return;}
    for(const key of Object.keys(payload))if(key.startsWith('path_'))delete payload[key];
    delete payload.physical_parent_choice;
    const parent=['submaleta','pack'].includes(containerKind.value)?container(physicalParent):null;
    payload.container_id=parent?.id||'';
    if(parent){const root=containerBreadcrumb(parent.id)[0]||parent;payload.location=root.location==='Almacén'?'Almacén tecnológico':root.location;payload.shelf=root.shelf||'';if(inheritedContainerIdentifier(parent.id))payload.equipment_letter=p?.equipment_letter||'';}
  }
  isContainer.onchange=updatePhysical;
  refreshPath=()=>{if(!isContainer.checked)containerPath.refresh();};
  storage.append(inheritedSummary,physicalRow,manual);updatePhysical();
  const selectedKits=new Set((data.kits||[]).filter(k=>k.members?.some(m=>m.kind==='item'&&m.id===p?.id||m.kind==='container'&&m.id===linkedContainer?.id)).map(k=>k.id));
  const initialKits=new Set(selectedKits);
  const kitPanel=n('div',null,'wide equipment-kit-picker'),kitDetails=n('details',null,'equipment-select equipment-parent-picker equipment-kit-details'),kitSummary=n('summary'),newKitName=n('input'),searchKit=n('input'),menu=n('div',null,'equipment-options'),searchPanel=n('div',null,'equipment-search-panel'),searchBar=n('div',null,'equipment-search-bar');
  kitPanel.append(n('h3','▤ Kit operativo'));
  newKitName.type='hidden';newKitName.name='kit_name_draft';
  searchKit.type='search';searchKit.placeholder='Buscar o crear kit…';searchKit.setAttribute('aria-label','Buscar kit operativo');searchKit.className='equipment-choice-search';searchKit.autocomplete='off';
  const searchIcon=recordIcon('search');searchIcon.classList.add('equipment-search-icon');
  searchBar.append(searchIcon,searchKit);searchPanel.append(searchBar,menu);
  kitDetails.append(kitSummary,searchPanel);kitPanel.append(newKitName,kitDetails);
  const draftKitIconPanel=n('div',null,'wide equipment-kit-draft-icon');draftKitIconPanel.hidden=true;
  const draftKitIcon=kitIconPicker(draftKitIconPanel,'general','kit_icon_draft',()=>updateKitSummary());
  kitPanel.append(draftKitIconPanel);
  function updateKitSummary(){
    const names=(data.kits||[]).filter(k=>selectedKits.has(k.id)||inheritedKits.some(i=>i.id===k.id)).map(k=>k.name);
    if(newKitName.value)names.push(newKitName.value+' (nuevo)');
    draftKitIconPanel.hidden=!newKitName.value;
    kitSummary.textContent=names.join(', ')||'Seleccionar kit operativo';
  }
  function kitOption(text,selected,action,create=false,iconKey='general'){
    const option=b('','equipment-option'+(create?' equipment-option-create':''),action);
    const icon=kitIcon(iconKey),copy=n('span',null,'equipment-option-copy'),mark=n('span','✓','equipment-option-check');
    icon.classList.add('equipment-kit-option-icon');copy.append(n('strong',text));mark.setAttribute('aria-hidden','true');
    option.append(icon,copy,mark);option.setAttribute('aria-pressed',String(selected));return option;
  }
  function finishKitSelection(){updateKitSummary();drawKitOptions();kitDetails.open=false;kitSummary.focus({preventScroll:true});}
  function drawKitOptions(){
    const query=normalize(searchKit.value.trim());menu.replaceChildren();
    const matches=(data.kits||[]).filter(k=>!query||normalize(k.name).includes(query));
    if(!query)menu.append(kitOption('Sin kit',!selectedKits.size&&!inheritedKits.length&&!newKitName.value,()=>{selectedKits.clear();newKitName.value='';finishKitSelection();}));
    for(const kit of matches){
      const inherited=inheritedKits.some(k=>k.id===kit.id);
      const option=kitOption(kit.name+(inherited?' · Heredado':''),inherited||selectedKits.has(kit.id),()=>{if(selectedKits.has(kit.id))selectedKits.delete(kit.id);else selectedKits.add(kit.id);finishKitSelection();},false,kit.icon);
      option.disabled=inherited;menu.append(option);
    }
    if(newKitName.value&&!query)menu.append(kitOption(newKitName.value+' (nuevo)',true,()=>{newKitName.value='';finishKitSelection();},false,draftKitIcon.value));
    if(query&&!(data.kits||[]).some(k=>normalize(k.name.trim())===query))menu.append(kitOption('＋ Crear «'+searchKit.value.trim()+'»',false,()=>{newKitName.value=searchKit.value.trim();updateKitSummary();kitDetails.open=false;kitSummary.focus();},true));
    else if(!matches.length&&query)menu.append(n('p','No se encontraron kits.','muted'));
  }
  kitDetails.addEventListener('toggle',()=>{if(kitDetails.open){for(const other of root.querySelectorAll('.equipment-select[open]'))if(other!==kitDetails)other.open=false;searchKit.value='';drawKitOptions();}});
  searchKit.oninput=drawKitOptions;
  kitDetails.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&kitDetails.open){event.preventDefault();event.stopPropagation();kitDetails.open=false;kitSummary.focus();}
    if(event.key==='Enter'&&event.target===searchKit){event.preventDefault();menu.querySelector('button')?.click();}
    if(!['ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault();kitDetails.open=true;
    const rows=[...menu.querySelectorAll('button')],index=rows.indexOf(document.activeElement);
    rows[event.key==='ArrowDown'?Math.min(rows.length-1,index+1):index<0?rows.length-1:Math.max(0,index-1)]?.focus();
  });
  refreshInheritedKits=()=>{kitPanel.hidden=!!inheritedKits.length&&!newKitName.value&&![...selectedKits].some(id=>!inheritedKits.some(k=>k.id===id));kitDetails.open=false;updateKitSummary();drawKitOptions();};
  refreshInheritedKits();storage.insertBefore(kitPanel,physicalRow);
  const accessorySummary=n('div',null,'wide equipment-inherited-summary'),accessoryCards=Array.from({length:4},()=>n('div',null,'equipment-inherited-location'));
  accessorySummary.append(n('h3','Datos heredados del equipo principal'),...accessoryCards);accessorySummary.hidden=true;storage.append(accessorySummary);
  const pathArea=storage.querySelector('.equipment-container-path');
  function refreshAccessoryInheritance(){
    const parent=activeAccessory();
    if(!p)categoryInput.setInheritedCategory(parent?.category||'');
    accessorySummary.hidden=!parent;
    pathArea.hidden=!!parent;physical.hidden=!!parent;
    if(!parent){updatePhysical();return;}
    const inherited=accessoryInheritance(parent),position=recordPosition(inherited.shelf);
    inheritedSummary.hidden=physicalRow.hidden=manual.hidden=kitPanel.hidden=true;
    inheritedCard(accessoryCards[0],'detail','Letra o número heredado',inherited.letter||'Sin asignar');
    inheritedCard(accessoryCards[1],'warehouse','Ubicación y estante / nivel',[inherited.location,position.value].filter(Boolean).join(' · '));
    inheritedCard(accessoryCards[2],'container','Resguardo heredado',inherited.path.map(c=>c.name).join(' › ')||'Sin resguardo');
    inheritedCard(accessoryCards[3],'container','Kit operativo heredado',inherited.kits.map(k=>k.name).join(' · ')||'Sin kit asignado');
  }
  refreshAccessoryInheritance();
  const stateFields=n('div',null,'wide equipment-state-fields');identity.insertBefore(stateFields,valueRow);
  let initialStatus;
  if(!p){const state=n('input');state.type='hidden';state.name='initial_condition';state.value='good';initialStatus=n('p','🟢 Buen estado','wide equipment-initial-state');stateFields.append(state,n('span','Estado del equipo','equipment-label'),initialStatus);}
  else stateFields.append(n('p','Estado del equipo: '+(conditionNames[p.condition]||'Buen estado'),'wide muted'));
  const photoField=n('div',null,'equipment-photo-field equipment-identity-photo'),card=n('div',null,'equipment-photo-card'),thumbnail=n('div',null,'equipment-photo-thumbnail'),preview=n('img',null,'equipment-photo-preview'),placeholder=n('span',null,'equipment-photo-placeholder');
  placeholder.innerHTML=categoryIcons[1];placeholder.append(n('span','Añadir fotografía','equipment-photo-placeholder-label'));placeholder.setAttribute('aria-hidden','true');preview.alt='Vista previa del equipo';thumbnail.append(placeholder,preview);
  const photoStatus=n('p',null,'equipment-photo-status'),progress=n('progress',null,'equipment-photo-progress'),photoActions=n('div',null,'equipment-photo-actions'),input=n('input'),camera=n('input');
  for(const picker of [input,camera]){picker.type='file';picker.accept='image/*';picker.hidden=true;}
  camera.setAttribute('capture','environment');photoStatus.setAttribute('role','status');photoStatus.setAttribute('aria-live','polite');progress.max=1;progress.hidden=true;progress.setAttribute('aria-label','Progreso de la fotografía');
  const selectPhoto=b('Galería','equipment-photo-select',()=>input.click()),takePhoto=b('Tomar foto','equipment-photo-select',()=>void openEquipmentCamera());
  selectPhoto.prepend(recordIcon('gallery'));takePhoto.prepend(recordIcon('camera'));
  const cameraPanel=n('div',null,'equipment-camera-panel'),cameraVideo=n('video');cameraPanel.hidden=true;cameraVideo.muted=true;cameraVideo.setAttribute('playsinline','');cameraVideo.autoplay=true;
  const captureButton=b('Capturar','primary',()=>captureEquipmentPhoto()),cancelCamera=b('Cancelar','',()=>closeEquipmentCamera());cameraPanel.append(cameraVideo,captureButton,cancelCamera);
  let cameraOpening=false;
  function closeEquipmentCamera(){stopScan();cameraVideo.srcObject=null;cameraPanel.hidden=true;cameraOpening=false;}
  async function openEquipmentCamera(){if(processing||cameraOpening)return;if(matchMedia('(pointer:coarse)').matches||!navigator.mediaDevices?.getUserMedia){camera.click();return;}cameraOpening=true;try{const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(!current()){stream.getTracks().forEach(t=>t.stop());return;}stopScan();scanStream=stream;cameraVideo.srcObject=stream;cameraPanel.hidden=false;await cameraVideo.play();}catch{if(current()){closeEquipmentCamera();camera.click();}}finally{cameraOpening=false;}}
  function captureEquipmentPhoto(){if(!cameraVideo.videoWidth)return;const canvas=n('canvas');canvas.width=cameraVideo.videoWidth;canvas.height=cameraVideo.videoHeight;canvas.getContext('2d').drawImage(cameraVideo,0,0);closeEquipmentCamera();cameraOpening=true;canvas.toBlob(blob=>{cameraOpening=false;if(blob&&current())void prepareEquipmentPhoto(new File([blob],'equipo.jpg',{type:'image/jpeg'}),true);},'image/jpeg',.9);}
  let retrySource=null,retryCleanup=false;const retryPhoto=b('↻ Reintentar limpieza','equipment-photo-remove',()=>{if(retrySource&&!processing)void prepareEquipmentPhoto(retrySource,retryCleanup);});retryPhoto.hidden=true;
  const removePhoto=b('Quitar','equipment-photo-remove',()=>{if(processing)return;image='';retrySource=null;input.value=camera.value='';renderPhoto();});removePhoto.prepend(recordIcon('retire'));
  const epoch=dialogEpoch;
  const current=()=>epoch===dialogEpoch&&dialog.open;
  function renderPhoto(){
    preview.hidden=!image;placeholder.hidden=!!image;if(image)preview.src=image;else preview.removeAttribute('src');
    photoStatus.textContent=image?'Imagen preparada · '+Math.round(image.length*0.75/1000)+' KB':'';feedback.hidden=!image;
    photoStatus.classList.toggle('ready',!!image);photoStatus.classList.remove('error','warning');removePhoto.hidden=!image;retryPhoto.hidden=true;progress.hidden=true;refreshPhysicalPreview();
  }
  function photoStage(message,fraction){if(!current())return;feedback.hidden=false;photoStatus.textContent=message;progress.hidden=false;if(Number.isFinite(fraction))progress.value=Math.max(0,Math.min(1,fraction));else progress.removeAttribute('value');}
  async function prepareEquipmentPhoto(file,cleanup=false){
    if(!file||processing)return;
    closeEquipmentCamera();processing=true;retrySource=file;retryCleanup=cleanup;retryPhoto.textContent=cleanup?'↻ Reintentar limpieza':'↻ Reintentar carga';retryPhoto.hidden=true;$('save').disabled=true;selectPhoto.disabled=takePhoto.disabled=removePhoto.disabled=true;
    photoStatus.classList.remove('ready','error','warning');photoStage('Preparando imagen…');
    let originalUrl;
    try{
      if(!file.type.startsWith('image/')||file.size>30*1024*1024)throw Error('Selecciona una imagen válida de hasta 30 MB.');
      originalUrl=URL.createObjectURL(file);preview.src=originalUrl;preview.hidden=false;placeholder.hidden=true;
      const result=cleanup?await prepareInventoryCatalogPhoto(file,photoStage,current):{blob:await shrinkPhoto(file,photoStage),cleaned:false,notice:''};
      if(!current())return;
      const reader=new FileReader();const encoded=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('No se pudo preparar la fotografía'));reader.readAsDataURL(result.blob);});
      if(!current())return;if(!safePhoto(encoded))throw Error('Imagen no válida');
      image=encoded;renderPhoto();const successful=!cleanup||result.cleaned;
      const size=Math.ceil(result.blob.size/1024)+' KB';
      photoStatus.textContent=successful?(result.cleaned?'✓ Foto cargada · Fondo limpio · ':'✓ Foto cargada · ')+size:result.notice+' · '+size;
      photoStatus.classList.toggle('warning',!successful);photoStatus.classList.toggle('ready',successful);retryPhoto.hidden=successful;progress.hidden=false;progress.value=1;
    }catch(e){if(current()){renderPhoto();feedback.hidden=false;photoStatus.textContent=e.message||'No se pudo cargar la foto.';photoStatus.classList.add('error');retryPhoto.hidden=false;}}
    finally{if(originalUrl)URL.revokeObjectURL(originalUrl);if(current()){processing=false;$('save').disabled=false;selectPhoto.disabled=takePhoto.disabled=removePhoto.disabled=false;}}
  }
  for(const picker of [input,camera])picker.onchange=()=>{const file=picker.files[0];picker.value='';void prepareEquipmentPhoto(file,picker===camera);};
  photoActions.append(selectPhoto,takePhoto,removePhoto);
  const feedback=n('div',null,'equipment-photo-feedback');feedback.append(photoStatus,progress,retryPhoto);
  card.append(thumbnail,feedback,cameraPanel,photoActions);card.classList.add('equipment-integrated-photo');
  photoField.append(n('span','Foto del equipo','equipment-label'),card,input,camera);identificationRow.append(photoField);renderPhoto();
  if(p?.notes?.trim())field(identity,'Observaciones','notes',p.notes,'textarea',{wide:true}).placeholder='Añade detalles relevantes sobre el equipo o su condición…';
  else{
    const section=n('section',null,'wide equipment-initial-incident equipment-incident-status-card'),glyph=n('span',null,'equipment-incident-status-icon'),copy=n('div',null,'equipment-incident-status-copy'),title=n('strong'),summary=n('small'),actions=n('div',null,'equipment-incident-status-actions'),edit=b('Declarar incidencia','equipment-incident-status-action',()=>{if(initialIncident)openInitialIncident();else if(active.length)showExisting();else openInitialIncident();}),discard=b('Quitar borrador','equipment-incident-draft-discard',()=>{initialIncident=null;refreshIncident();});
    const active=equipmentIncidentRecords(p).filter(i=>i.status!=='resolved');
    copy.append(title,summary);actions.append(edit,discard);section.append(glyph,copy,actions);identity.append(section);
    function refreshIncident(){const pending=!!initialIncident||active.length>0;section.dataset.incidentState=pending?'pending':'clear';glyph.replaceChildren(recordIcon(pending?'warning':'shield-check'));title.textContent=pending?'Incidencia registrada':'Estado del equipo';summary.textContent=initialIncident?'Borrador · '+initialIncident.problem:active.length?(active.length===1?'Seguimiento pendiente':'Seguimientos pendientes ('+active.length+')'):'Sin incidencias pendientes';if(pending)edit.replaceChildren(n('span','Ver incidencia'),recordIcon('chevron-right'));else edit.replaceChildren(recordIcon('warning'),n('span','Declarar incidencia'));edit.classList.toggle('primary',pending);discard.hidden=!initialIncident;if(initialStatus)initialStatus.textContent=initialIncident?(initialIncident.detection_only?'🟠 Detectada':initialIncident.operational_state==='active'?'🟢 Activo · Con antecedentes':'🔴 Inactivo'):'🟢 Buen estado';}
    function openInitialIncident(){const equipment={name:nameField.value.trim()||'Nuevo equipo',code:codeField.value,unit_value:Number(root.querySelector('[name="unit_value"]').value||0),photo:image};incidentDialog(equipment,null,{draft:initialIncident,onComplete:value=>{initialIncident=value;refreshIncident();},onCancel:refreshIncident});}
    function showExisting(){
      const popup=n('dialog',null,'equipment-incident-dialog incident-workflow-dialog incident-draft-dialog'),head=n('header',null,'dialog-head'),body=n('div',null,'incident-draft-fields'),foot=n('footer');head.append(n('h2','Incidencias del equipo'),b('×','',()=>popup.close()));for(const i of active){const panel=n('section',null,'incident-economic-panel');panel.append(incidentHero(i),facts([['Fecha',i.detected_on],['Responsable',i.responsible||'—'],['Proyecto',i.project||'—'],['Problema',i.problem||'—'],['Medida',i.solution||'—'],['Estado',i.workflow_version===2?(i.operational_state==='active'?'Activo':'Inactivo'):(incidentNames[i.status]||i.status)]]));for(const o of i.obligations||[])panel.append(o.kind==='economic'?economicPanel(o):facts([['Seguimiento',o.description],['Planificación','Consultar Plan de Trabajo'],['Estado',isObOpen(o)?'Pendiente':'Resuelto']]));body.append(panel);}
      foot.append(b('Volver','',()=>popup.close()),b('Declarar otra incidencia','primary',()=>{popup.close();openInitialIncident();}));popup.append(head,body,foot);document.body.append(popup);popup.addEventListener('close',()=>popup.remove());popup.showModal();
    }
    refreshIncident();
  }

  for(const label of root.querySelectorAll('label')){const input=label.querySelector('input:not([type=checkbox]),textarea,select');if(input&&label.firstChild?.nodeType===Node.TEXT_NODE){const title=n('span',label.firstChild.textContent,'equipment-validation-label');label.firstChild.replaceWith(title);}}
  const categoryGrid=classification.querySelector('.equipment-category-grid');
  classification.firstElementChild.classList.add('equipment-required-heading');
  const parentChoice=accessoryParent.parentElement;
  function updateAccessoryRequired(){parentChoice.classList.toggle('equipment-required-choice',isAccessory.checked);if(!isAccessory.checked||accessoryParent.value){clearEquipmentValidation(parentChoice);}}
  isAccessory.addEventListener('change',updateAccessoryRequired);updateAccessoryRequired();
  categoryGrid.addEventListener('click',()=>{if(categoryInput.value){clearEquipmentValidation(categoryGrid);$('form-error').textContent='';}});
  parentChoice.addEventListener('click',()=>{if(accessoryParent.value){clearEquipmentValidation(parentChoice);$('form-error').textContent='';}});
  activeEquipmentWizard=startEquipmentWizard(root,[firstStep,storage],index=>{
    if(index===0&&!categoryInput.value)throw equipmentValidationError('Selecciona una categoría para el equipo.',categoryGrid);
    if(index===0&&(processing||cameraOpening||!cameraPanel.hidden))throw Error('Termina o cancela la fotografía antes de continuar.');
    if(index===0&&isAccessory.checked&&!accessoryParent.value)throw equipmentValidationError('Selecciona el equipo principal del accesorio.',parentChoice);
    if(index===0){refreshAccessoryInheritance();if(!activeAccessory())refreshPhysicalPreview();}
    if(index===1){
      const draft=values();applyStorage(draft);
      if(isContainer.checked&&!activeAccessory()){
        const inside=!!draft.container_id||!!draft.new_containers?.length;
        if(['submaleta','pack'].includes(containerKind.value)&&!inside)throw equipmentValidationError('Selecciona la maleta o agrupación superior.',parentPanel);
        if(['maleta','guacal'].includes(containerKind.value)&&inside)throw equipmentValidationError('Para un contenedor interior selecciona Submaleta o Pack.',kindCards);
      }
    }
    if(index===1&&isContainer.checked&&!activeAccessory()&&(!p||Number(values().quantity)!==Number(p.quantity))&&Number(values().quantity)-(p?.retired||0)!==1)throw equipmentValidationError('Registra una única unidad para cada contenedor físico.',quantityField);
  });
}

// Encode the selected physical dimensions in the PNG pHYs chunk.
async function qrPngPhysicalSize(blob,pixels,cm){
 const bytes=new Uint8Array(await blob.arrayBuffer()),chunk=new Uint8Array(21),view=new DataView(chunk.buffer);
 view.setUint32(0,9);chunk.set([112,72,89,115],4);
 const ppm=Math.round(pixels*100/cm);view.setUint32(8,ppm);view.setUint32(12,ppm);chunk[16]=1;
 let crc=0xffffffff;for(let i=4;i<17;i++){crc^=chunk[i];for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}view.setUint32(17,(crc^0xffffffff)>>>0);
 const parts=[bytes.subarray(0,8)];let offset=8,inserted=false;
 while(offset+12<=bytes.length){const len=new DataView(bytes.buffer,bytes.byteOffset+offset,4).getUint32(0),end=offset+12+len;if(end>bytes.length)throw Error('PNG inválido');
  const type=String.fromCharCode(...bytes.subarray(offset+4,offset+8));
  if(type!=='pHYs')parts.push(bytes.subarray(offset,end));
  if(type==='IHDR'){parts.push(chunk);inserted=true;}offset=end;
 }
 if(!inserted||offset!==bytes.length)throw Error('PNG inválido');return new Blob(parts,{type:'image/png'});
}
function qrImage(code){const img=n('img',null,'qr');try{const q=qrcode(0,'M');q.addData(code);q.make();img.src=q.createDataURL(4,4);img.alt='Código QR '+code;}catch{img.alt='Código no disponible';}return img;}
function recordIcon(kind){
  const paths={
    'chevron-right':'<path d="m9 5 7 7-7 7"/>',
    'clipboard':'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="2" width="6" height="5" rx="1"/><path d="M8 11h8M8 15h6"/>',
    'ruler':'<path d="m3 16 13-13 5 5L8 21zM7 12l3 3M11 8l3 3M15 4l3 3"/>',
    'pulse':'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
    'refresh':'<path d="M20 9a8 8 0 0 0-14-4L3 8m0-5v5h5m-4 7a8 8 0 0 0 14 4l3-3m0 5v-5h-5"/>',
    'calendar':'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4M17 3v4"/>',
    'folder':'<path d="M3 6h7l2 3h9v11H3z"/>',
    'person':'<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3z"/>',
    'pause':'<circle cx="12" cy="12" r="9"/><path d="M10 8v8M14 8v8"/>',
    'info':'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    'arrow-left':'<path d="M20 12H4m6-6-6 6 6 6"/>',
    'arrow-right':'<path d="M4 12h16m-6-6 6 6-6 6"/>',
    'shield-check':'<path d="M12 3 20 6v6c0 4-3 7-8 10-5-3-8-6-8-10V6zM8 12l3 3 5-6"/>',
    check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    pencil:'<path d="m15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15z"/>',
    tool:'<path d="M14 6a5 5 0 0 0-6 6L3 17a2 2 0 0 0 3 3l5-5a5 5 0 0 0 6-6l-3 3-3-3z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    gallery:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 6"/>',
    camera:'<path d="M8 5l2-2h4l2 2h3a2 2 0 0 1 2 2v12H3V7a2 2 0 0 1 2-2z"/><circle cx="12" cy="12" r="4"/>',
    warning:'<path d="M10.3 4.2a2 2 0 0 1 3.4 0l8 14A2 2 0 0 1 20 21H4a2 2 0 0 1-1.7-2.8zM12 9v4m0 4h.01"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
    out:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
    return:'<path d="M4 11a8 8 0 1 1 2 6M4 11V4m0 7h7"/>',
    retire:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
    transfer:'<path d="M3 8h17m-5-5 5 5-5 5M21 16H4m5-5-5 5 5 5"/>',
    detail:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    stock:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    value:'<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    warehouse:'<path d="m3 10 9-7 9 7v11H3zM7 21v-9h10v9M7 15h10M7 18h10"/>',
    shelf:'<path d="M3 3h18v18H3zM3 9h18M3 15h18M7 6h2M15 12h2M7 18h2"/>',
    closet:'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 7h18M11 7v14M3 12h8M3 17h8M11 14h10M11 17.5h10"/>',
    'wall-hook':'<path d="M4 3v18M4 8h10a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0v-1M2 6h4M2 18h4"/>',
    'floor-storage':'<path d="M2 21h20M5 21V9l7-4 7 4v12M5 9l7 4 7-4M12 13v8"/>',
    'no-position':'<path d="M8 19h8M3 21h18M12 3a7 7 0 0 1 7 7c0 3-3 5-7 9-4-4-7-6-7-9a7 7 0 0 1 7-7zM9 10h6"/>',
    container:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18M9 12v3m6-3v3"/>'
  };
  const icon=n('span',null,'equipment-record-svg');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[kind]+'</svg>';return icon;
}
function recordPosition(shelf){
  if(!shelf)return {label:'Ubicación',value:'Sin posición asignada'};
  if(shelf.startsWith('Colgado en pared ')&&shelf.endsWith(' del almacén'))return {label:'Pared del almacén',value:shelf.slice('Colgado en pared '.length,-' del almacén'.length)};
  if(shelf==='Ganchos del clóset')return {label:'Clóset del almacén',value:'Ganchos'};
  if(shelf==='Ganchos del clóset de arte')return {label:'Clóset de arte',value:'Ganchos'};
  if(equipmentPositions[0][1].includes(shelf))return {label:'Estante',value:shelf};
  if(equipmentPositions[1][1].includes(shelf)||/^gaveta\b/i.test(shelf))return {label:'Gaveta',value:shelf.replace(/^gaveta\s*/i,'').replace(/ del clóset$/i,'')};
  if(equipmentPositions[2][1].includes(shelf)||/^divisi[oó]n\b/i.test(shelf))return {label:'División',value:shelf.replace(/^divisi[oó]n\s*/i,'').replace(/ del clóset$/i,'')};
  return {label:'Ubicación',value:shelf};
}
function detailItem(p,initialTab=0,origin=null){
  const root=showDialog('Detalle de equipo',null);dialog.classList.add('equipment-detail-dialog');
  const title=$('dialog-title');title.prepend(recordIcon('detail'));
  const ownContainer=data.containers.find(c=>c.equipment_item_id===p.id);
  const locationPath=containerBreadcrumb(p.container_id),inheritedLetter=equipmentInheritedLetter(p),rootContainer=locationPath[0],shelf=p.shelf||rootContainer?.shelf||container(p.container_id)?.shelf||'',position=recordPosition(shelf);
  const kits=(data.kits||[]).filter(k=>kitContents(k).some(x=>x.p.id===p.id)).map(k=>k.name);
  const box=n('div',null,'wide equipment-record');
  const hero=n('section',null,'equipment-record-hero'),picture=n('div',null,'equipment-record-picture'),copy=n('div',null,'equipment-record-hero-copy');
  picture.append(photo(p,false,false,true));
  appendEquipmentZoomTrigger(picture,p);
  const identity=n('div',null,'equipment-record-chips');
  identity.append(n('span',p.code,'equipment-record-code'));
  if(p.equipment_letter||inheritedLetter)identity.append(n('span',p.equipment_letter||inheritedLetter,'equipment-record-letter'));
  identity.append(badge(p.retired===p.quantity?'Baja':conditionNames[p.condition],currentStatus(p)));
  const metrics=n('div',null,'equipment-record-metrics');
  for(const [icon,label,value] of [['stock','Disponible',available(p)],['value','Valor unitario',money(p.unit_value)],['pin',position.label,position.value]]){
    const metric=n('div',null,'equipment-record-metric'),metricCopy=n('div',null,'equipment-record-metric-copy');
    const glyph=recordIcon(icon);glyph.classList.add('equipment-record-metric-icon');
    metricCopy.append(n('small',label),n('strong',String(value)));metric.append(glyph,metricCopy);metrics.append(metric);
  }
  copy.append(n('h3',p.name),identity);
  const activeIncidents=equipmentIncidentRecords(p).filter(i=>i.status!=='resolved');
  if(activeIncidents.length||['issue','maintenance'].includes(p.condition)){
    const incidentSummary=n('section',null,'equipment-record-active-incidents'),incidentHeading=n('div',null,'equipment-record-active-incident-heading');
    incidentHeading.append(recordIcon('warning'),n('strong',activeIncidents.length>1?'Incidencias activas ('+activeIncidents.length+')':p.condition==='maintenance'||activeIncidents.some(i=>i.status==='repair'&&i.workflow_version!==2)?'Incidencia en reparación':'Incidencia activa'));
    incidentSummary.append(incidentHeading);
    for(const i of activeIncidents){const row=n('div',null,'equipment-record-active-incident-row');row.append(n('p',i.problem||'Sin descripción registrada.'),n('small',[incidentNames[i.status]||'Pendiente',i.detected_on].filter(Boolean).join(' · ')));incidentSummary.append(row);}
    if(!activeIncidents.length)incidentSummary.append(n('p','Sin descripción de incidencia registrada.'));
    copy.append(incidentSummary);
  }
  copy.append(metrics);hero.append(picture,copy);box.append(hero);
  const tabBar=n('div',null,'equipment-record-tabs'),panels=n('div',null,'equipment-record-pages');
  tabBar.setAttribute('role','tablist');tabBar.setAttribute('aria-label','Información del equipo');box.append(tabBar,panels);
  const pages=[];let selectedPage=initialTab;
  function addPage(label,icon){const page=n('section',null,'equipment-record-page');const button=b(icon+'  '+label,'equipment-record-tab',()=>activate(pages.indexOf(entry)));const entry={button,page};pages.push(entry);button.id='equipment-tab-'+pages.length;page.id='equipment-page-'+pages.length;button.setAttribute('role','tab');button.setAttribute('aria-controls',page.id);page.setAttribute('role','tabpanel');page.setAttribute('aria-labelledby',button.id);tabBar.append(button);panels.append(page);return page;}
  function activate(index){selectedPage=index;pages.forEach(({button,page},i)=>{button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;page.hidden=i!==index;});}
  tabBar.addEventListener('keydown',e=>{const index=pages.findIndex(x=>x.button===document.activeElement);if(index<0)return;let next;if(e.key==='ArrowRight')next=(index+1)%pages.length;else if(e.key==='ArrowLeft')next=(index+pages.length-1)%pages.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=pages.length-1;else return;e.preventDefault();activate(next);pages[next].button.focus();});
  const general=addPage('General','▤'),location=addPage('Ubicación','⌖'),accessoryPage=addPage('Accesorios','◇'),historyPage=addPage('Historial','◷');
  function panel(title,icon){const section=n('section',null,'equipment-record-panel');const header=n('h3');header.append(n('span',icon,'equipment-record-panel-icon'),n('span',title));section.append(header);return section;}
  const idPanel=panel('Información general','▤'),idBody=n('div',null,'equipment-record-id-body'),idFacts=n('div',null,'equipment-record-facts');
  for(const [label,value] of [['Código',p.code],['Nombre',p.name],['Marca / modelo',p.brand_model?.trim()||'Sin marca o modelo'],['Categoría',p.category],['Número de serie',p.serial||'Sin número de serie'],['Letra o número asignado',p.equipment_letter||(inheritedLetter?inheritedLetter+' (heredado)':'Sin asignar')],['Kit operativo',kits.join(' · ')||'Sin kit operativo']]){
    const row=n('div');row.append(n('small',label),n('strong',String(value)));idFacts.append(row);
  }
  const qrBlock=n('div',null,'equipment-record-qr'),qrMenu=equipmentQrMenu(p);qrBlock.append(qrMenu.element,n('small','Código de inventario'));
  box.addEventListener('click',e=>{if(!qrBlock.contains(e.target)&&!e.target.closest('.equipment-record-print'))qrMenu.close();});
  idBody.append(idFacts,qrBlock);idPanel.append(idBody);
  const place=panel('Ubicación y resguardo','⌖');
  const route=n('div',null,'equipment-record-route');
  function routeStep(icon,label,value,letter){
    const step=n('div',null,'equipment-record-route-step'),copy=n('div',null,'equipment-record-route-copy'),name=n('strong',value);
    if(letter)name.append(n('span',(/^[0-9]+$/.test(letter)?'Número ':'Letra ')+letter,'equipment-record-route-letter'));
    copy.append(n('small',label),name);step.append(recordIcon(icon),copy);route.append(step);
  }
  const warehouse=p.location||rootContainer?.location||'Sin ubicación habitual';
  routeStep('warehouse','Ubicación habitual',warehouse==='Almacén'?'Almacén tecnológico':warehouse);
  routeStep('pin',position.label,position.value);
  for(const entry of locationPath){
    const linked=entry.equipment_item_id&&item(entry.equipment_item_id);
    const letter=linked?.equipment_letter||(!linked&&/^[A-Z]$/i.test(entry.code||'')?entry.code:'');
    routeStep('container',containerNames[entry.kind]||'Agrupación',entry.name,letter);
  }
  place.append(route);
  const kitRow=n('p',kits.length?'Kit operativo: '+kits.join(' · '):'Sin kit operativo','equipment-record-kit');place.append(kitRow);
  if(ownContainer)place.append(n('span','Agrupación física · '+containerNames[ownContainer.kind],'equipment-record-container-badge'));
  const stock=facts([['Cantidad total',p.quantity],['En almacén',p.on_hand],['Bajas',p.retired]]);stock.classList.add('equipment-record-stock');place.append(stock);
  general.append(idPanel);location.append(place);
  if(ownContainer){
    const contentsPanel=panel('Contenido '+(['guacal','pack'].includes(ownContainer.kind)?'del ':'de la ')+(containerNames[ownContainer.kind]||'agrupación').toLowerCase(),'▣'),line=n('div',null,'equipment-record-content-line');
    line.append(n('p',contents(ownContainer).length+' referencias registradas','muted'),b('Ver contenido ›','equipment-record-content-action',()=>{dialog.close();selectedContainer=ownContainer.id;setTab('containers');}));contentsPanel.append(line);location.append(contentsPanel);
  }
  const parent=p.accessory_parent_id&&item(p.accessory_parent_id),accessories=data.items.filter(x=>x.accessory_parent_id===p.id);
  if(parent){const relationship=panel('Accesorio de','▣');relationship.append(b(parent.code+' · '+parent.name+' ›','equipment-record-content-action',()=>detailItem(parent)));accessoryPage.append(relationship);}
  if(accessories.length){const relationship=panel('Accesorios vinculados','▣');for(const accessory of accessories){const row=n('div',null,'equipment-record-content-line');row.append(photo(accessory,true),n('p',accessory.name+' · '+accessory.code+' · '+money(accessory.unit_value),'muted'),b('Ver ficha ›','equipment-record-content-action',()=>detailItem(accessory)));relationship.append(row);}accessoryPage.append(relationship);}
  const observations=panel('Observaciones','◯');observations.append(n('p',p.notes||'Sin observaciones','equipment-record-notes'));general.append(observations);
  const history=data.movements.filter(m=>m.item_id===p.id);
  const historyPanel=panel('Historial de movimientos ('+history.length+')','◷');historyPanel.append(history.length?movementTable(history):n('p','Sin movimientos registrados','muted'));historyPage.append(historyPanel);
  if(!parent&&!accessories.length){const empty=panel('Accesorios vinculados','◇');empty.append(n('p','Sin accesorios vinculados','muted'));accessoryPage.append(empty);}
  activate(initialTab>=0&&initialTab<pages.length?initialTab:0);
  async function openAction(action){if(await action()===false)return;detailReturn={id:p.id,tab:selectedPage,origin};$('close').setAttribute('aria-label','Volver a la ficha');}
  const actions=n('div',null,'equipment-record-actions');
  if(manage())actions.append(b('✎ Editar ficha','primary',()=>openAction(()=>editItem(p))),b('⇄ Registrar movimiento','equipment-record-move',()=>openAction(()=>moveDialog(p))),b('⚠ Reportar incidencia','equipment-record-incident',()=>openAction(()=>incidentDialog(p))));
  actions.append(b('▦ Etiqueta QR','equipment-record-print',()=>{activate(0);qrMenu.open();qrMenu.trigger.scrollIntoView?.({block:'nearest',behavior:'smooth'});qrMenu.trigger.focus({preventScroll:true});}));
  for(const button of actions.children){const [icon,...words]=button.textContent.split(' ');const glyph=n('span',icon,'equipment-record-action-icon');glyph.setAttribute('aria-hidden','true');button.replaceChildren(glyph,n('span',words.join(' ')));}
  box.append(actions);root.append(box);
  if(origin?.containerId||origin?.ungrouped){detailReturn=origin;const back=origin.ungrouped?'Volver a equipos sin maletas':'Volver a la agrupación';$('close').setAttribute('aria-label',back);$('cancel').textContent=back;}
}

function editContainer(c){const root=showDialog(c?'Editar agrupación':'Nueva agrupación',()=>mutate('container',c?.id,values()));field(root,'Código / letra','code',c?.code||'','text',{required:true});field(root,'Nombre','name',c?.name||'','text',{required:true});field(root,'Tipo','kind',c?.kind||'maleta','text',{options:Object.entries(containerNames).filter(([key])=>key!=='kit'||c?.kind==='kit')});field(root,'Contenedor superior','parent_id',c?.parent_id||'','text',{options:[['','Sin contenedor superior'],...data.containers.filter(x=>x.id!==c?.id).map(x=>[x.id,x.code+' · '+x.name])]});field(root,'Estante','shelf',c?.shelf||'');field(root,'Ubicación','location',c?.location||'Almacén');field(root,'Observaciones','notes',c?.notes||'','textarea',{wide:true});}
function descendants(id){const ids=new Set([id]);let changed=true;while(changed){changed=false;for(const c of data.containers)if(ids.has(c.parent_id)&&!ids.has(c.id)){ids.add(c.id);changed=true;}}return ids;}
function contents(c){const ids=descendants(c.id);return data.items.filter(p=>ids.has(p.container_id)&&p.retired<p.quantity);}
async function printReady(sheet){try{await Promise.all([...sheet.querySelectorAll('img')].map(async img=>{img.loading='eager';if(img._equipmentLoad)await img._equipmentLoad();await img.decode?.().catch(()=>{});}));window.print();}catch(error){alert('No se pudieron cargar todas las fotografías. Intenta imprimir de nuevo.');}}
function printSheet(c){
 const sheet=$('print-sheet'),doc=n('div',null,'kit-print-document container-print-document'),asset=item(c.equipment_item_id),items=contents(c);
 const masthead=n('header',null,'kit-print-masthead'),brand=n('div','EL CARTEL STUDIO','kit-print-brand'),date=n('div',null,'kit-print-date');
 const [year,month,day]=today().split('-');date.append(n('strong','Inventario'),n('span',day+'/'+month+'/'+year));masthead.append(brand,date,qrImage(c.code));
 const identifier=asset?.equipment_letter||asset?.code||c.code;
 doc.append(masthead,n('h1','Inventario · '+(containerNames[c.kind]||'Agrupación')+' '+identifier));
 const header=n('div',null,'kit-print-group-header'),picture=n('div',null,'kit-print-container-photo'),info=n('div',null,'kit-print-group-info');
 if(hasPhoto(asset))picture.append(photo(asset));else picture.append(recordIcon('container'));
 info.append(n('h3','Identificación del contenedor'),n('p','Descripción: '+c.name),n('p','Código: '+(asset?.code||c.code)),n('p','Ubicación: '+[c.location,c.shelf||asset?.shelf].filter(Boolean).join(' · ')),n('p','Referencias: '+items.length+' · Unidades: '+items.reduce((sum,p)=>sum+p.quantity-p.retired,0)));
 header.append(picture,info);doc.append(header);
 const list=table(['Foto','Equipo','Código','Cant.','USD/u','Verif.'],items.map(p=>{
  const path=containerBreadcrumb(p.container_id).filter(group=>group.id!==c.id).map(group=>group.name);
  const description=n('div');description.append(n('div',p.name));if(path.length)description.append(n('small',path.join(' / '),'container-print-nested'));
  return [photo(p,true),description,p.code,p.quantity-p.retired,money(p.unit_value),n('span',null,'kit-print-checkbox')];
 }));
 list.classList.add('kit-print-table');doc.append(list);
 const total=n('div',null,'kit-print-total');total.append(n('strong','Valor total del contenido'),n('strong',money(items.reduce((sum,p)=>sum+(p.quantity-p.retired)*Number(p.unit_value||0),0))));doc.append(total);
 const signatures=n('div',null,'kit-print-signatures');for(const label of ['Responsable','Firma']){const field=n('div');field.append(n('strong',label),n('span','', 'kit-print-signature-line'));signatures.append(field);}
 doc.append(signatures,n('p','Fecha de verificación: ____________________','container-print-verification-date'));sheet.replaceChildren(doc);void printReady(sheet);
}
function equipmentQrMenu(c,fileCode=c.code){
 const qr=qrImage(c.code),qrWrap=n('div',null,'container-qr-anchor'),qrButton=b('','container-qr-trigger',()=>{if(qrActions.hidden)openQr();else closeQr();});qrButton.append(qr);qrButton.setAttribute('aria-label','Opciones del código QR');qrButton.setAttribute('aria-expanded','false');
 const qrActions=n('section',null,'container-qr-actions container-qr-dropdown'),qrStatus=n('p','','muted');qrActions.hidden=true;qrActions.setAttribute('aria-label','Acciones del código QR');
 const closeQr=()=>{qrActions.hidden=true;qrButton.setAttribute('aria-expanded','false');};
 qrWrap.addEventListener('keydown',e=>{if(e.key==='Escape'&&!qrActions.hidden){e.preventDefault();e.stopPropagation();closeQr();qrButton.focus();}});
 const qrLabelRatio=1.16,roundQrMeasure=value=>Math.round(value*100)/100;
 const qrSizeFields=n('div',null,'container-qr-size-fields'),qrSizeLabel=n('p','Medidas del QR (cm)','container-qr-size-label');
 const sizeInputs=['Alto','Ancho'].map(label=>{
  const wrap=n('div',null,'container-qr-size-field'),stepper=n('div',null,'container-qr-stepper'),input=n('input');
  input.type='number';input.min=label==='Alto'?String(qrLabelRatio):'1';input.max=label==='Alto'?String(roundQrMeasure(18*qrLabelRatio)):'18';input.step='any';input.value=label==='Alto'?String(roundQrMeasure(5*qrLabelRatio)):'5';input.inputMode='decimal';input.setAttribute('aria-label',label+' del QR en centímetros');
  const adjust=delta=>{const current=input.valueAsNumber;input.value=String(Math.max(Number(input.min),Math.min(Number(input.max),roundQrMeasure((Number.isFinite(current)?current:Number(input.min))+delta))));input.dispatchEvent(new Event('input',{bubbles:true}));};
  const minus=b('−','container-qr-step-btn',()=>adjust(-.1)),plus=b('+','container-qr-step-btn',()=>adjust(.1));
  minus.setAttribute('aria-label','Reducir '+label.toLowerCase());plus.setAttribute('aria-label','Aumentar '+label.toLowerCase());
  stepper.append(minus,input,plus);wrap.append(n('span',label),stepper);qrSizeFields.append(wrap);return input;
 });
 let qrFile=null,qrPrintUrl='',qrSize=5,qrHeight=roundQrMeasure(5*qrLabelRatio),qrGeneration=0;
 const qrBase='QR-'+String(fileCode||c.code).replace(/[^a-z0-9_-]/gi,'-');
 const downloadQr=()=>{if(!qrFile)return;const url=URL.createObjectURL(qrFile),link=n('a');link.href=url;link.download=qrFile.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const shareQr=b('Enviar por WhatsApp','container-qr-action',async()=>{if(!qrFile)return;const files=[qrFile],width=String(qrSize).replace('.',','),height=String(qrHeight).replace('.',','),text='Imprimir este código QR en vinilo, a medida de '+width+' × '+height+' cm. '+c.name;if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files,text})){try{await navigator.share({files,text});return;}catch(err){if(err.name==='AbortError')return;}}downloadQr();window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener');qrStatus.textContent='Imagen descargada. Adjunta el PNG en el chat de WhatsApp.';});
 const saveQr=b('Guardar como imagen','container-qr-action',downloadQr),printQr=b('Imprimir directo','container-qr-action',()=>{if(!qrPrintUrl)return;const sheet=$('print-sheet'),img=n('img',null,'container-qr-print-image');img.src=qrPrintUrl;img.alt='Código QR '+c.code;img.style.width=qrSize+'cm';img.style.height=qrHeight+'cm';sheet.replaceChildren(img);void printReady(sheet);});
 for(const [button,icon] of [[shareQr,'transfer'],[saveQr,'gallery'],[printQr,'detail']])button.prepend(recordIcon(icon));
 function setQrEnabled(enabled){shareQr.disabled=saveQr.disabled=printQr.disabled=!enabled;}
 async function prepareQr(size,height=roundQrMeasure(size*qrLabelRatio)){
  const generation=++qrGeneration;setQrEnabled(false);qrFile=null;qrPrintUrl='';qrStatus.textContent='';
  if(!Number.isFinite(size)||!Number.isFinite(height)||size<1||size>18||height<qrLabelRatio||height>roundQrMeasure(18*qrLabelRatio)){qrStatus.textContent='Introduce una medida válida (ancho de 1 a 18 cm).';return;}
  try{
   const q=qrcode(0,'M');q.addData(c.code);q.make();
   const total=q.getModuleCount()+8,canvas=n('canvas');canvas.width=Math.round(size*300/2.54);canvas.height=Math.round(canvas.width*height/size);
   const ctx=canvas.getContext('2d'),pixels=canvas.width;ctx.fillStyle='#fff';ctx.fillRect(0,0,pixels,canvas.height);ctx.fillStyle='#000';
   for(let row=0;row<total-8;row++)for(let col=0;col<total-8;col++)if(q.isDark(row,col)){
    const x=Math.round((col+4)*pixels/total),y=Math.round((row+4)*pixels/total);
    ctx.fillRect(x,y,Math.round((col+5)*pixels/total)-x,Math.round((row+5)*pixels/total)-y);
   }
   const label=String(c.name||c.code).trim(),maxWidth=pixels*(total-8)/total,labelHeight=canvas.height-pixels;
   let fontSize=Math.max(1,Math.floor(pixels*.046)),lines=[];
   function wrapName(){const rows=[];let line='';for(const word of label.split(/\s+/)){if(ctx.measureText(word).width>maxWidth){if(line){rows.push(line);line='';}for(const char of word){if(line&&ctx.measureText(line+char).width>maxWidth){rows.push(line);line=char;}else line+=char;}}else if(line&&ctx.measureText(line+' '+word).width>maxWidth){rows.push(line);line=word;}else line+= (line?' ':'')+word;}if(line)rows.push(line);return rows;}
   do{ctx.font='600 '+fontSize+'px Arial, sans-serif';lines=wrapName();if(lines.length*fontSize*1.18<=labelHeight*.85||fontSize<=1)break;fontSize--;}while(true);
   ctx.textAlign='center';ctx.textBaseline='middle';const lineHeight=fontSize*1.18,top=pixels;lines.forEach((line,i)=>ctx.fillText(line,pixels/2,top+(i+.5)*lineHeight,maxWidth));
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('PNG');
   const png=await qrPngPhysicalSize(blob,pixels,size);
   if(generation!==qrGeneration)return;
   qrSize=size;qrHeight=height;qrPrintUrl=canvas.toDataURL('image/png');qrFile=new File([png],qrBase+'-'+size+'x'+height+'cm.png',{type:'image/png'});setQrEnabled(true);
  }catch{if(generation===qrGeneration)qrStatus.textContent='No se pudo preparar la imagen del QR.';}
 }
 for(const input of sizeInputs){
  input.addEventListener('input',()=>{const value=input.valueAsNumber,isHeight=input===sizeInputs[0],size=isHeight?roundQrMeasure(value/qrLabelRatio):value,height=isHeight?value:roundQrMeasure(value*qrLabelRatio);sizeInputs[isHeight?1:0].value=Number.isFinite(value)?String(isHeight?size:height):'';void prepareQr(size,height);});
  input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();input.blur();}});
 }
 qrActions.append(qrSizeLabel,qrSizeFields,shareQr,saveQr,printQr,qrStatus);
 let started=false;setQrEnabled(false);
 function openQr(){qrActions.hidden=false;qrButton.setAttribute('aria-expanded','true');if(!started){started=true;void prepareQr(5);}}
 qrWrap.append(qrButton,qrActions);return {element:qrWrap,open:openQr,close:closeQr,trigger:qrButton};
}

function kitContents(kit){
 const quantities=new Map();
 for(const member of kit.members||[]){
  if(member.kind==='item'){const p=item(member.id);if(p)quantities.set(p.id,Math.max(quantities.get(p.id)||0,Number(member.quantity)));continue;}
  const box=container(member.id);if(box){const linked=item(box.equipment_item_id);if(linked&&linked.quantity>linked.retired)quantities.set(linked.id,Math.max(quantities.get(linked.id)||0,linked.quantity-linked.retired));for(const p of contents(box))quantities.set(p.id,Math.max(quantities.get(p.id)||0,p.quantity-p.retired));}
 }
 return [...quantities].map(([id,quantity])=>({p:item(id),quantity})).sort((a,b)=>a.p.name.localeCompare(b.p.name,'es'));
}
function kitLocation(p){const box=container(p.container_id);return [box?.name,p.shelf||box?.shelf,p.location||box?.location].filter(Boolean).join(' · ')||'Sin ubicación';}
const kitIconOptions=[
 ['general','General','<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18M9 12v3m6-3v3"/>'],
 ['camera','Cámara','<rect x="3" y="6" width="18" height="15" rx="3"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13" r="4"/>'],
 ['makeup','Maquillaje','<path d="m5 20 7-12 3 2-7 12H5zM12 8c-2-3 1-6 5-6 1 4-1 7-2 8M18 12h3v10h-3z"/>'],
 ['audio','Sonido','<rect x="9" y="2" width="6" height="14" rx="3"/><path d="M5 11v2a7 7 0 0 0 14 0v-2M12 20v2m-4 0h8"/>'],
 ['lighting','Iluminación','<path d="M8 15a7 7 0 1 1 8 0l-1 4H9zM10 22h4"/>'],
 ['tools','Herramientas','<path d="m14 6 4-4 4 4-4 4-4-4L3 21l-1-3L13 7M4 3l17 17-2 2L2 5z"/>'],
 ['staff','Staff','<circle cx="9" cy="6" r="3"/><circle cx="18" cy="8" r="2.5"/><path d="M2 21v-4a7 7 0 0 1 14 0v4zM16 13a6 6 0 0 1 6 6v2h-4"/>'],
 ['wardrobe','Vestuario','<path d="m8 3 4 2 4-2 6 5-4 5-2-2v11H8V11l-2 2-4-5z"/>'],
 ['power','Energía','<rect x="3" y="6" width="17" height="12" rx="2"/><path d="M20 10h2v4h-2M11 8l-3 5h4l-1 3 5-6h-4z"/>'],
 ['computer','Informática','<rect x="4" y="3" width="16" height="13" rx="2"/><path d="m4 16-2 4h20l-2-4"/>'],
 ['storage','Almacén','<path d="m3 7 9-4 9 4v13l-9 2-9-2zM3 7l9 4 9-4M12 11v11M7 5l10 4"/>'],
 ['transport','Transporte','<path d="M2 6h13v12H2zM15 10h4l3 4v4h-7"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>'],
 ['video','Vídeo','<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-4v12l-5-4"/>'],
 ['clapper','Rodaje','<path d="M3 9h18v12H3zM3 9 1 4l18-3 2 5zM7 3l3 5m4-6 3 5"/>'],
 ['lens','Óptica','<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><path d="M12 2v4m10 6h-4M12 22v-4M2 12h4"/>'],
 ['tripod','Trípode','<rect x="7" y="2" width="10" height="6" rx="1"/><path d="M12 8v14M12 10l-9 12m9-12 9 12"/>'],
 ['headphones','Auriculares','<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 12h4v9H3zM17 12h4v9h-4z"/>'],
 ['speaker','Altavoz','<rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="15" r="4"/><circle cx="12" cy="7" r="1.5"/>'],
 ['cable','Cables','<path d="M5 3v5m4-5v5M3 8h8v3a4 4 0 0 1-8 0zM7 15v2a4 4 0 0 0 8 0v-4a4 4 0 0 1 8 0v5"/>'],
 ['plug','Electricidad','<path d="M8 2v6m8-6v6M5 8h14v3a7 7 0 0 1-14 0zM12 18v4"/>'],
 ['flash','Flash','<path d="m13 2-9 12h7l-1 8 10-13h-8z"/>'],
 ['monitor','Monitor','<rect x="2" y="3" width="20" height="15" rx="2"/><path d="M12 18v4m-5 0h10"/>'],
 ['memory','Memorias','<path d="M6 2h9l4 4v16H5V4zM8 3v6m3-6v6m3-6v6"/>'],
 ['drone','Dron','<circle cx="5" cy="5" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="m7 7 10 10M17 7 7 17"/><rect x="9" y="9" width="6" height="6" rx="1"/>'],
 ['medical','Botiquín','<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M9 6V3h6v3M12 10v7m-3-3.5h6"/>'],
 ['coffee','Café','<path d="M3 8h14v7a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M7 2v3m5-3v3"/>'],
 ['water','Hidratación','<path d="M12 2C9 7 4 12 4 16a8 8 0 0 0 16 0c0-4-5-9-8-14z"/>'],
 ['food','Alimentos','<path d="M3 3v7a3 3 0 0 0 6 0V3M6 3v19M17 3c-3 4-4 8-4 10h6V3zM19 13v9"/>'],
 ['cleaning','Limpieza','<path d="m15 2 2 2-7 10-2-1zM8 13l4 3 6 5H3l2-6zM7 17l-1 4m4-3v3"/>'],
 ['art','Arte','<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4 2 2 0 0 1 1-3h2a3 3 0 0 0 3-3 9 9 0 0 0-9-8z"/><circle cx="7" cy="11" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="17" cy="9" r="1"/>'],
 ['scissors','Tijeras','<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 13 13M8 16 21 3"/>'],
 ['mirror','Espejo','<ellipse cx="12" cy="8" rx="6" ry="7"/><path d="M10 15h4v7h-4zM9 8l4-4"/>'],
 ['bag','Bolso','<path d="M4 9h16l2 13H2zM8 9V6a4 4 0 0 1 8 0v3"/>'],
 ['backpack','Mochila','<rect x="5" y="5" width="14" height="17" rx="4"/><path d="M9 5V2h6v3M5 12h14M9 16h6"/>'],
 ['case','Maleta','<rect x="3" y="6" width="18" height="16" rx="2"/><path d="M8 6V3h8v3M7 6v16m10-16v16"/>'],
 ['safety','Seguridad','<path d="m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6zM8 12l3 3 5-6"/>'],
 ['documents','Documentos','<path d="M5 2h10l4 4v16H5zM15 2v5h4M8 11h8m-8 4h8m-8 4h5"/>'],
 ['calendar','Producción','<rect x="3" y="5" width="18" height="17" rx="2"/><path d="M7 2v6m10-6v6M3 10h18m-13 4h2m4 0h2m-8 4h2"/>'],
 ['phone','Comunicación','<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 5h4m-3 14h2"/>'],
 ['wifi','Redes','<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r="1"/>']
];
const kitIconColors=[['yellow','#FFDA03','Amarillo'],['white','#F4F6FA','Blanco'],['green','#4DD69B','Verde'],['blue','#55C9FF','Azul'],['purple','#B99AFF','Violeta'],['pink','#FF83B6','Rosa'],['orange','#FFAC57','Naranja'],['red','#FF7379','Rojo'],['teal','#37D4D1','Turquesa'],['gray','#AAB4C0','Gris']];
function kitIconStyle(value){
 const [key,color]=String(value||'general').split(':');
 return {icon:kitIconOptions.find(option=>option[0]===key)||kitIconOptions[0],color:kitIconColors.find(option=>option[0]===color)||kitIconColors[0]};
}
function kitIcon(value){
 const {icon,color}=kitIconStyle(value),glyph=n('span',null,'equipment-kit-glyph');
 glyph.style.color=color[1];glyph.setAttribute('aria-hidden','true');
 glyph.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icon[2]+'</svg>';
 return glyph;
}
function kitIconPicker(root,initial='general',name='icon',onChange,grouped=false){
 const current=kitIconStyle(initial),input=n('input');input.type='hidden';input.name=name;
 let key=current.icon[0],color=current.color[0];input.value=key+':'+color;
 const panel=n('div',null,'wide equipment-kit-icon-picker'),grid=n('div',null,'equipment-kit-icon-grid'),colors=n('div',null,'equipment-kit-color-grid');
 grid.setAttribute('role','group');grid.setAttribute('aria-label','Icono del kit');colors.setAttribute('role','group');colors.setAttribute('aria-label','Color del icono');
 function update(){
  input.value=key+':'+color;
  const shade=kitIconStyle(input.value).color[1];
  for(const button of grid.children){button.setAttribute('aria-pressed',String(button.dataset.icon===key));button.querySelector('.equipment-kit-glyph').style.color=shade;}
  for(const button of colors.children)button.setAttribute('aria-pressed',String(button.dataset.color===color));
  onChange?.(input.value);
 }
 for(const [id,label] of kitIconOptions){
  const option=b('','equipment-kit-icon-option',()=>{key=id;update();});option.dataset.icon=id;option.setAttribute('aria-pressed',String(key===id));option.setAttribute('aria-label',label);
  option.append(kitIcon(id+':'+color),n('small',label));grid.append(option);
 }
 for(const [id,shade,label] of kitIconColors){
  const option=b('','equipment-kit-color-option',()=>{color=id;update();});option.dataset.color=id;option.style.setProperty('--kit-color',shade);option.title=label;option.setAttribute('aria-label',label);option.setAttribute('aria-pressed',String(color===id));colors.append(option);
 }
 panel.append(n('span','Icono del kit','equipment-label'),input);
 if(grouped){
  const groups=[['','Todos',[]],['production','Producción',['camera','video','clapper','lens','tripod','drone','monitor','memory','calendar']],['artist','Artista y staff',['makeup','staff','wardrobe','medical','coffee','water','food','art','scissors','mirror']],['tech','Técnico',['audio','lighting','tools','power','computer','headphones','speaker','cable','plug','flash','phone','wifi']],['logistics','Logística',['general','storage','transport','cleaning','bag','backpack','case','safety','documents']]];
  const tabs=n('div',null,'equipment-kit-icon-tabs');
  function showGroup(group){for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.group===group[0]));for(const option of grid.children)option.hidden=!!group[0]&&!group[2].includes(option.dataset.icon);grid.scrollTop=0;}
  for(const group of groups){const button=b(group[1],'',()=>showGroup(group));button.dataset.group=group[0];tabs.append(button);}
  showGroup(groups[0]);panel.append(tabs);
 }
 panel.append(grid,n('span','Color del icono','equipment-label'),colors);root.append(panel);return input;
}
// Keep explicit quantities that exceed group coverage, but remove redundant memberships.
function canonicalKitMembers(members){
 const grouped=new Set(members.filter(m=>m.kind==='container'&&m.id).map(m=>m.id));
 const roots=new Set([...grouped].filter(id=>!containerBreadcrumb(id).slice(0,-1).some(c=>grouped.has(c.id))));
 const covered=new Map(kitContents({members:[...roots].map(id=>({kind:'container',id}))}).map(({p,quantity})=>[p.id,quantity]));
 const seen=new Set(),result=[];
 for(const m of members){
  if(m.kind==='container'&&m.id&&!roots.has(m.id))continue;
  if(m.kind!=='container'&&m.id&&covered.has(m.id)&&covered.get(m.id)>=Number(m.quantity))continue;
  const key=m.kind==='container'?'container:'+m.id:'item:'+m.id;
  if(m.id&&seen.has(key)){const prev=result.find(x=>(x.kind==='container'?'container:':'item:')+x.id===key);if(m.kind!=='container'&&Number(m.quantity)>Number(prev.quantity))prev.quantity=m.quantity;continue;}
  if(m.id)seen.add(key);result.push({...m});
 }
 return result.sort((a,b)=>Number(b.kind==='container')-Number(a.kind==='container'));
}
function kitEditorMembers(kit){
 const members=kit?.members||[],quantities=new Map(kitContents({members}).map(({p,quantity})=>[p.id,quantity]));
 const grouped=new Set(members.filter(m=>m.kind==='container').map(m=>m.id)),result=[];
 for(const m of members){
  const physical=m.kind==='item'&&data.containers.find(c=>c.equipment_item_id===m.id);
  if(!physical){result.push(m);continue;}
  const group={kind:'container',id:physical.id};
  const groupEntries=kitContents({members:[group]});
  const ownQuantity=groupEntries.find(({p})=>p.id===m.id)?.quantity;
  // Convert a legacy physical item only when the grouping has no additional inventory.
  if(ownQuantity===Number(m.quantity)&&groupEntries.every(({p,quantity})=>quantities.get(p.id)>=quantity)){
   if(!grouped.has(physical.id)){grouped.add(physical.id);result.push(group);}
  }else result.push({...m,kind:'physical-item'});
 }
 return canonicalKitMembers(result);
}
function editKit(kit){
 const root=showDialog(kit?'Editar kit operativo':'Nuevo kit operativo',async()=>{
  if(!nameField.checkValidity()){showPane('identity');nameField.reportValidity();throw Error('Completa el nombre del kit.');}
  const members=[...list.children].map(row=>{
   const choice=row.querySelector('select').value,picker=row.querySelectorAll('select')[1],id=picker.value,kind=choice==='physical-item'?'item':choice,qty=row.querySelector('input');
   if(!id){showPane('composition');picker.reportValidity();throw Error('Selecciona todos los componentes.');}
   if(kind==='item'&&!qty.checkValidity()){showPane('composition');qty.reportValidity();throw Error('Revisa la cantidad de los componentes.');}
   return {kind,id,...(kind==='item'?{quantity:Number(qty.value)}:{})};
  });
  if(!members.length)throw Error('Agrega al menos un componente.');
  await mutate('kit',kit?.id,{...values(),members:canonicalKitMembers(members)});
 });
 dialog.classList.add('equipment-kit-editor-dialog');form.noValidate=true;$('dialog-title').prepend(recordIcon('stock'));
 $('cancel').replaceChildren(recordIcon('return'),document.createTextNode(' Cancelar'));$('save').replaceChildren(recordIcon('check'),document.createTextNode(' Guardar kit'));
 const summary=n('section',null,'wide kit-editor-summary'),summaryIcon=n('span',null,'kit-editor-summary-icon'),summaryCopy=n('div',null,'kit-editor-summary-copy'),summaryName=n('strong',kit?.name||'Nuevo kit operativo');summaryIcon.append(kitIcon(kit?.icon));summaryCopy.append(summaryName,n('small','Kit operativo'));summary.append(summaryIcon,summaryCopy);
 const switches=n('div',null,'wide kit-editor-switches'),identityPane=n('div',null,'wide kit-editor-identity-pane'),compositionPane=n('div',null,'wide kit-editor-composition-pane');
 const compositionTab=b('','kit-editor-tab',()=>showPane('composition')),identityTab=b('','kit-editor-tab',()=>showPane('identity'));
 compositionTab.append(recordIcon('stock'),n('span','Composición'));identityTab.append(recordIcon('detail'),n('span','Identificación'));
 switches.setAttribute('role','group');switches.setAttribute('aria-label','Secciones del kit');switches.append(compositionTab,identityTab);root.append(summary,switches,identityPane,compositionPane);
 function showPane(which){const composing=which==='composition';compositionPane.hidden=!composing;identityPane.hidden=composing;compositionTab.setAttribute('aria-pressed',String(composing));identityTab.setAttribute('aria-pressed',String(!composing));}
 const identity=n('section',null,'wide equipment-kit-editor-section');const nameField=field(identity,'Nombre del kit','name',kit?.name||'','text',{required:true,wide:true});
 nameField.addEventListener('input',()=>{summaryName.textContent=nameField.value.trim()||'Nuevo kit operativo'});nameField.addEventListener('invalid',()=>showPane('identity'));
 kitIconPicker(identity,kit?.icon,'icon',value=>summaryIcon.replaceChildren(kitIcon(value)),true);identityPane.append(identity);
 const notes=n('section',null,'wide equipment-kit-editor-section');field(notes,'Observaciones (opcional)','notes',kit?.notes||'','textarea',{wide:true}).placeholder='Agrega observaciones sobre el kit…';identityPane.append(notes);
 const wrap=n('section',null,'wide equipment-kit-editor-section kit-components-v2'),list=n('div',null,'kit-member-list'),count=n('span','','kit-member-count'),empty=n('p','No hay componentes que coincidan.','kit-member-empty');
 const searchBox=n('input');searchBox.type='search';searchBox.placeholder='Buscar componente…';searchBox.setAttribute('aria-label','Buscar componentes del kit');
 let filter='all';const filters=n('div',null,'kit-member-filters');
 function applyFilter(){
  const term=searchBox.value.trim().toLocaleLowerCase('es');
  const rows=[...list.children],draft=rows.map(row=>({kind:row.dataset.kind,id:row.dataset.memberId,quantity:Number(row.querySelector('input')?.value||1)}));
  const canonical=canonicalKitMembers(draft),keys=new Map(canonical.map(m=>[m.kind+':'+m.id,m])),seen=new Set();
  let visible=0,total=0;for(const row of rows){const key=row.dataset.kind+':'+row.dataset.memberId,editing=row.dataset.editing==='true',unique=!row.dataset.memberId||(!seen.has(key)&&keys.has(key)&&(row.dataset.kind==='container'||Number(row.querySelector('input')?.value||1)===Number(keys.get(key).quantity)));if(unique&&row.dataset.memberId)seen.add(key);if(unique||editing)total++;row.hidden=!(editing||(unique&&(filter==='all'||row.dataset.kind===filter)&&(!term||row.dataset.search.includes(term))));if(!row.hidden)visible++;}
  empty.hidden=visible>0;count.textContent=total+' componentes';
  for(const button of filters.children)button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
 }
 for(const [key,label] of [['all','Todos'],['container','Agrupaciones'],['item','Equipos'],['physical-item','Solo unidad']]){const button=b(label,'kit-member-filter',()=>{filter=key;applyFilter()});button.dataset.filter=key;filters.append(button);}
 searchBox.addEventListener('input',applyFilter);
 function previewKitItem(p,trigger){
  if(!p||kitPreviewReturn||busy)return;
  const original=[...root.children].map(el=>[el,el.hidden]),title=$('dialog-title'),oldTitle=[...title.childNodes],cancel=$('cancel'),oldCancel=[...cancel.childNodes],save=$('save'),wasSaveHidden=save.hidden,close=$('close'),oldClose=close.getAttribute('aria-label'),error=$('form-error'),wasErrorHidden=error.hidden;
  const pane=groupingQuickPreview(p);
  for(const [el] of original)el.hidden=true;root.append(pane);setGroupingPreviewTitle(title,p);cancel.replaceChildren(recordIcon('return'),document.createTextNode(' Volver al kit'));save.hidden=true;error.hidden=true;close.setAttribute('aria-label','Volver al kit');dialog.classList.add('kit-product-preview-mode');
  kitPreviewReturn=()=>{kitPreviewReturn=null;pane.remove();for(const [el,wasHidden] of original)el.hidden=wasHidden;title.replaceChildren(...oldTitle);cancel.replaceChildren(...oldCancel);save.hidden=wasSaveHidden;error.hidden=wasErrorHidden;close.setAttribute('aria-label',oldClose||'Cerrar');dialog.classList.remove('kit-product-preview-mode');trigger?.focus({preventScroll:true});};
  cancel.focus();
 }
 function kitPreviewTarget(el,p){if(!p)return;el.classList.add('kit-product-open');el.setAttribute('role','button');el.tabIndex=0;el.setAttribute('aria-label','Consultar '+p.name);el.onclick=e=>{e.preventDefault();e.stopPropagation();previewKitItem(p,el);};el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();previewKitItem(p,el);}};}
 function kitEditorHealth(p,group){
  const equipment=group?kitContents({members:[{kind:'container',id:group.id}]}).map(e=>e.p):[p];
  const health=equipment.map(groupingEquipmentHealth);
  return health.includes('repair')?'repair':health.includes('issue')?'issue':'good';
 }
 function kitEditorHealthMark(target,health,group=false){
  target.dataset.health=health;
  if(health==='good')return null;
  const mark=n('span',null,'kit-member-health-mark'),label=health==='repair'?'En reparación':'Con incidencia';
  mark.append(recordIcon(health==='repair'?'tool':'warning'),n('span',group?'Contiene o presenta '+(health==='repair'?'reparación':'incidencia'):label));
  mark.setAttribute('aria-label',label);return mark;
 }
 function add(m={kind:'item',id:'',quantity:1},focus=false){
  const row=n('div',null,'kit-member-row'),kind=select([['item','Equipo individual'],['container','Maleta / guacal / agrupación'],['physical-item','Contenedor físico (solo unidad)']],m.kind,()=>{
   const previous=picker.value,linked=data.containers.find(c=>c.equipment_item_id===previous),previousGroup=container(previous);
   refresh(kind.value==='container'?linked?.id||'':kind.value==='physical-item'?previousGroup?.equipment_item_id||'':'');
  });
  const picker=n('select'),qty=n('input'),picture=n('span',null,'equipment-kit-member-picture'),description=n('span',null,'equipment-kit-member-description'),badge=n('span','','kit-member-type'),nested=n('div',null,'kit-member-nested'),controls=n('div',null,'equipment-kit-member-controls'),stepper=n('div',null,'kit-member-stepper');
  picker.required=true;qty.type='number';qty.min=1;qty.max=99999;qty.step=1;qty.value=m.quantity||1;
  nested.hidden=true;controls.hidden=true;
  const quantityBadge=groupingQuantityBadge(qty.value);quantityBadge.classList.add('kit-member-quantity-badge');
  function syncQuantityBadge(){quantityBadge.textContent=qty.value||'1';quantityBadge.setAttribute('aria-label','Cantidad: '+(qty.value||'1'));quantityBadge.title=(qty.value||'1')+' unidades';}
  qty.addEventListener('input',()=>{syncQuantityBadge();applyFilter();});
  const iconButton=(symbol,label,cls,fn)=>{const button=b(symbol,cls,fn);button.setAttribute('aria-label',label);button.title=label;return button;};
  const expand=iconButton('⌄','Ver contenido de la agrupación','kit-member-expand',()=>{nested.hidden=!nested.hidden;expand.setAttribute('aria-expanded',String(!nested.hidden));});
  expand.setAttribute('aria-expanded','false');
  
  const remove=iconButton('','Quitar componente','equipment-kit-member-remove',()=>{row.remove();applyFilter()});remove.append(recordIcon('retire'));
  const minus=iconButton('−','Reducir cantidad','kit-member-step',()=>{qty.value=Math.max(1,(Number(qty.value)||1)-1);syncQuantityBadge();applyFilter();});
  const plus=iconButton('+','Aumentar cantidad','kit-member-step',()=>{qty.value=Math.min(99999,(Number(qty.value)||1)+1);syncQuantityBadge();applyFilter();});
  stepper.append(minus,qty,plus);
  function setEditing(open){controls.hidden=!open;row.dataset.editing=String(open);applyFilter();}
  function refresh(value){
   const physicalIds=new Set(data.containers.map(c=>c.equipment_item_id).filter(Boolean));
   const options=kind.value==='container'?data.containers.map(x=>[x.id,containerDisplay(x)]):data.items
    .filter(x=>(x.retired<x.quantity||x.id===value)&&physicalIds.has(x.id)===(kind.value==='physical-item'))
    .map(p=>[p.id,p.name+' · '+p.code]);
   picker.replaceChildren(new Option('Seleccionar…',''),...options.map(([id,label])=>new Option(label,id)));picker.value=value;stepper.hidden=kind.value==='container';qty.hidden=stepper.hidden;qty.disabled=stepper.hidden;qty.required=!stepper.hidden;updatePicture();
  }
  function updatePicture(){
   const group=kind.value==='container'?container(picker.value):null,p=group?item(group.equipment_item_id):item(picker.value);
   picture.replaceChildren(hasPhoto(p)?photo(p,true):recordIcon('container'));for(const el of [picture,description]){el.onclick=null;el.onkeydown=null;el.removeAttribute('role');el.removeAttribute('tabindex');el.removeAttribute('aria-label');el.classList.remove('kit-product-open');kitPreviewTarget(el,p);}
   description.replaceChildren(n('strong',group?.name||p?.name||'Selecciona un componente'),n('small',group?containerDisplay(group):p?.code||''));const healthMark=kitEditorHealthMark(top,kitEditorHealth(p,group),!!group);if(healthMark)description.append(healthMark);
   row.dataset.kind=kind.value;row.dataset.memberId=picker.value;row.dataset.search=(description.textContent+' '+kind.options[kind.selectedIndex]?.text).toLocaleLowerCase('es');
   badge.textContent=group?(containerNames[group.kind]||'Agrupación'):kind.value==='physical-item'?'Solo unidad':p?'Equipo':'Pendiente';
   badge.dataset.kind=kind.value;expand.hidden=!group;quantityBadge.hidden=kind.value==='container';syncQuantityBadge();
   if(!group){nested.hidden=true;expand.setAttribute('aria-expanded','false');}
   nested.replaceChildren();if(group){
    const entries=kitContents({members:[{kind:'container',id:group.id}]}).filter(({p})=>p.id!==group.equipment_item_id);
    row.dataset.search+=' '+entries.map(({p})=>p.name+' '+p.code).join(' ').toLocaleLowerCase('es');
    nested.append(n('strong','Contenido de la agrupación ('+entries.length+')','kit-member-nested-heading'));
    const subtree=descendants(group.id),linked=new Set(data.containers.filter(c=>subtree.has(c.id)&&c.equipment_item_id).map(c=>c.equipment_item_id)),visited=new Set();
    function renderBranch(box,target){
     if(visited.has(box.id))return;visited.add(box.id);
     const children=data.containers.filter(c=>c.parent_id===box.id&&!visited.has(c.id)).sort((a,b)=>a.name.localeCompare(b.name,'es'));
     for(const child of children){
      const details=n('details',null,'kit-member-nested-group'),summary=n('summary',null,'kit-member-nested-group-summary'),pic=n('span',null,'kit-member-nested-photo'),asset=item(child.equipment_item_id),body=n('div',null,'kit-member-nested');
      pic.append(hasPhoto(asset)?photo(asset,true):recordIcon('container'));
      const copy=n('span',child.name,'kit-member-nested-copy'),mark=kitEditorHealthMark(summary,kitEditorHealth(asset,child),true);if(mark)copy.append(mark);summary.append(n('span','⌄','kit-member-branch-arrow'),pic,copy,n('small',containerNames[child.kind]||'Agrupación'));kitPreviewTarget(pic,asset);
      details.append(summary,body);target.append(details);renderBranch(child,body);if(!body.children.length)body.append(n('p','Sin equipos dentro.','muted'));
     }
     for(const {p,quantity} of entries.filter(e=>e.p.container_id===box.id&&!linked.has(e.p.id))){
      const line=n('div',null,'kit-member-nested-line'),pic=n('span',null,'kit-member-nested-photo');pic.append(hasPhoto(p)?photo(p,true):recordIcon('stock'));const copy=n('span',p.name,'kit-member-nested-copy'),mark=kitEditorHealthMark(line,groupingEquipmentHealth(p));if(mark)copy.append(mark);line.append(groupingQuantityBadge(quantity),pic,copy,n('small',p.code));kitPreviewTarget(line,p);target.append(line);
     }
     const rank=el=>({repair:0,issue:1,good:2}[el.dataset.health||el.querySelector('summary')?.dataset.health]??2);
     const rows=[...target.children].filter(el=>el.classList.contains('kit-member-nested-group')||el.classList.contains('kit-member-nested-line'));
     rows.sort((a,b)=>rank(a)-rank(b));for(const row of rows)target.append(row);
    }
    renderBranch(group,nested);if(nested.children.length===1)nested.append(n('p','No contiene otros equipos.','muted'));
   }
   applyFilter();
  }
  picker.onchange=()=>{updatePicture();if(picker.value)setEditing(false);};kind.setAttribute('aria-label','Tipo de componente');picker.setAttribute('aria-label','Seleccionar componente');qty.setAttribute('aria-label','Cantidad del componente');
  picker.addEventListener('invalid',()=>setEditing(true));qty.addEventListener('invalid',()=>{row.dataset.editing='true';applyFilter();});
  const top=n('div',null,'equipment-kit-member-top');top.append(expand,quantityBadge,picture,description,badge,stepper,remove);
  controls.append(kind,picker,b('Listo','kit-member-done',()=>{if(picker.reportValidity())setEditing(false);}));
  row.append(top,controls,nested);list.append(row);refresh(m.id);setEditing(!picker.value);if(focus)picker.focus();
 }
 const heading=n('div',null,'kit-member-heading'),headingCopy=n('div');headingCopy.append(n('h3','Componentes del kit'),count);heading.append(headingCopy,b('＋ Añadir componente','equipment-kit-add-component',()=>{filter='all';searchBox.value='';add(undefined,true);}));
 const toolbar=n('div',null,'kit-member-toolbar');toolbar.append(searchBox,filters);wrap.append(heading,toolbar,list,empty);compositionPane.append(wrap);list.addEventListener('invalid',()=>showPane('composition'),true);
 const memberRank=m=>({repair:0,issue:1,good:2}[kitEditorHealth(m.kind==='container'?item(container(m.id)?.equipment_item_id):item(m.id),m.kind==='container'?container(m.id):null)]??2);for(const m of kitEditorMembers(kit).sort((a,b)=>memberRank(a)-memberRank(b)))add(m);if(!list.children.length)add();applyFilter();showPane(kit?'composition':'identity');
}
function printKit(kit){
 const sheet=$('print-sheet'),document=n('div',null,'kit-print-document'),entries=kitContents(kit);
 const masthead=n('header',null,'kit-print-masthead'),brand=n('div','EL CARTEL STUDIO','kit-print-brand'),date=n('div',null,'kit-print-date');
 const [year,month,day]=today().split('-');
 date.append(n('strong','Inventario'),n('span','Fecha: '+day+'/'+month+'/'+year));masthead.append(brand,date);
 document.append(masthead,n('h1',kit.name),n('h2','Composición de inventario'));
 const groups=new Map(),physical=new Map(data.containers.filter(c=>c.equipment_item_id).map(c=>[c.equipment_item_id,c]));
 for(const entry of entries){
  const {p}=entry,box=container(p.container_id)||physical.get(p.id);
  const location=box?[box.location,box.shelf].filter(Boolean).join(' · '):[p.location,p.shelf].filter(Boolean).join(' · ');
  const key=box?'container:'+box.id:'location:'+location;
  if(!groups.has(key))groups.set(key,{box,location,entries:[]});
  groups.get(key).entries.push(entry);
 }
 const ordered=[...groups.values()].sort((a,b)=>Number(!a.box)-Number(!b.box)|| (a.box&&b.box?containerBreadcrumb(a.box.id).length-containerBreadcrumb(b.box.id).length:0));
 for(const group of ordered){
  const {box,location,entries:rows}=group,section=n('section',null,'kit-print-group'),header=n('div',null,'kit-print-group-header'),info=n('div',null,'kit-print-group-info');
  if(box){
   const asset=item(box.equipment_item_id),picture=n('div',null,'kit-print-container-photo');
   if(hasPhoto(asset))picture.append(photo(asset));else picture.append(recordIcon('container'));
   header.append(picture);
   info.append(n('h3',containerDisplay(box)),n('p','Tipo: '+(containerNames[box.kind]||'Agrupación')));
   const parent=container(box.parent_id);if(parent)info.append(n('p','Contenedor superior: '+parent.name));
  }else info.append(n('h3','Equipos sin agrupación'));
  info.append(n('p','Ubicación: '+(location||'Sin ubicación')),n('p','Referencias: '+rows.length));header.append(info);
  const list=table(['Foto','Equipo','Código','Cant.','Verificado'],rows.map(({p,quantity})=>[photo(p,true),p.name,p.code,quantity,n('span',null,'kit-print-checkbox')]));
  list.classList.add('kit-print-table');
  const subtotal=n('div',null,'kit-print-subtotal');subtotal.append(n('strong','Subtotal de la agrupación'),n('strong',rows.reduce((sum,row)=>sum+row.quantity,0)+' unidades'));
  section.append(header,list,subtotal);document.append(section);
 }
 if(!entries.length)document.append(n('p','Este kit no tiene equipos registrados.'));
 const total=n('div',null,'kit-print-total');total.append(n('strong','Total del kit'),n('strong',entries.length+' referencias · '+entries.reduce((sum,row)=>sum+row.quantity,0)+' unidades'));
 const signatures=n('div',null,'kit-print-signatures');
 for(const label of ['Entregado por','Verificado por']){
  const signature=n('div');signature.append(n('strong',label),n('span','Nombre y firma','kit-print-signature-line'));signatures.append(signature);
 }
 document.append(total,signatures);sheet.replaceChildren(document);void printReady(sheet);
}
let selectedKit=null;
// Grouping health uses active incident records as well as the equipment condition.
// A repaired/unavailable unit is not counted in the currently available stock.
function groupingEquipmentHealth(p){
 if(!p)return 'good';
 const incidents=(data.incidents||[]).filter(i=>i.item_id===p.id&&i.status!=='resolved'&&i.workflow_version!==2);
 if(p.condition==='maintenance'||incidents.some(i=>i.status==='repair'))return 'repair';
 if(p.condition==='issue'||incidents.some(i=>i.status==='detected'||i.status==='review'))return 'issue';
 return 'good';
}
function groupingAvailable(p){return groupingEquipmentHealth(p)==='repair'?0:Math.min(Math.max(0,Number(p.quantity)-Number(p.retired)),available(p));}
function equipmentIncidentRecords(p){
 return p?(data.incidents||[]).filter(i=>i.item_id===p.id).sort((a,b)=>Number(a.status==='resolved')-Number(b.status==='resolved')||String(b.detected_on||'').localeCompare(String(a.detected_on||''))):[];
}
function equipmentHistoryLabel(p){
 const records=equipmentIncidentRecords(p);
 if(!records.length)return '';
 if(records.some(i=>i.status==='repair'&&(i.workflow_version!==2||i.operational_state==='inactive')))return 'Reparación en curso';
 if(records.some(i=>i.status!=='resolved'))return 'Incidencia activa';
 return records.some(i=>incidentHistory(i.solution).some(h=>h.status==='repair'))?'Historial de reparaciones':'Antecedente de incidencia';
}
function equipmentConditionNote(p){
 const records=equipmentIncidentRecords(p);
 if(!records.length&&!p?.notes&&groupingEquipmentHealth(p)==='good')return null;
 const panel=n('section',null,'kit-product-preview-section equipment-condition-note');
 panel.append(n('h3','Estado y antecedentes · comprobar al entregar o recibir'));
 if(records.length)panel.append(n('p','Los antecedentes resueltos no son incidencias nuevas. Comprueba el estado físico y las reparaciones previas antes del movimiento.','muted'));
 for(const i of records){
  const card=n('div',null,'kit-product-preview-incident');
  card.dataset.health=i.status==='resolved'?'resolved':i.status==='repair'?'repair':'issue';
  card.append(n('strong',i.status==='resolved'?'Incidencia resuelta · antecedente':incidentNames[i.status]||'Incidencia'),n('small',i.detected_on||''),n('p',i.problem||'Sin descripción registrada.'));
  for(const h of incidentHistory(i.solution)){if(h.text)card.append(n('small',h.legacy?'Solución / seguimiento':(incidentNames[h.status]||'Seguimiento')+' · '+h.date.slice(0,10)),n('p',h.text));}
  panel.append(card);
 }
 if(!records.length&&groupingEquipmentHealth(p)!=='good')panel.append(n('p',conditionNames[p.condition]||'Estado por comprobar'));
 if(p?.notes)panel.append(n('strong','Observaciones registradas'),n('p',p.notes));
 return panel;
}
function groupingHealthRank(p){return groupingEquipmentHealth(p)==='repair'?0:groupingEquipmentHealth(p)==='issue'?1:equipmentHistoryLabel(p)?2:3;}
function groupingMeta(icon,label){const chip=n('span',null,'grouping-meta-chip');chip.append(recordIcon(icon),n('span',label));return chip;}
function groupingHistoryBadge(p){const label=equipmentHistoryLabel(p);if(!label)return null;const note=groupingMeta('detail',label);note.classList.add('grouping-history-note');return note;}
function groupingPreviewFacts(rows){
 const icons={'Código':'detail','Categoría':'stock','Marca / modelo':'detail','Número de serie':'lock','Ubicación':'pin','Letra / número':'detail','Cantidad activa':'stock','En almacén':'warehouse','Disponibles':'check','Estado':'check','Tipo':'container','Estante / posición':'pin','Unidades dentro':'container','Valor unitario':'value'};
 const list=n('dl',null,'grouping-preview-facts');
 for(const [label,value] of rows){
  if(value==null||String(value).trim()==='')continue;
  const entry=n('div',null,'grouping-preview-fact'),term=n('dt'),description=n('dd',String(value));
  if(label==='Ubicación')entry.classList.add('grouping-preview-location');
  if(label==='Estado'){const health=value==='Buen estado'?'good':value==='En mantenimiento'?'repair':'issue';entry.dataset.state=health;term.append(recordIcon(health==='good'?'check':health==='repair'?'tool':'warning'));}
  else term.append(recordIcon(icons[label]||'detail'));
  term.append(n('span',label));entry.append(term,description);list.append(entry);
 }
 return list;
}
function setGroupingPreviewTitle(title,p,group=null){
 const copy=n('span',null,'grouping-preview-title');
 copy.append(n('span',group?.name||p.name,'grouping-preview-title-name'));
 if(p?.code)copy.append(n('small',p.code,'grouping-preview-title-code'));
 title.replaceChildren(recordIcon(group?'container':'detail'),copy);
}
function groupingQuickPreview(p,group=null){
 const pane=n('section',null,'wide kit-product-preview'),hero=n('div',null,'kit-product-preview-hero'),picture=n('div',null,'kit-product-preview-photo');
 picture.append(hasPhoto(p)?photo(p,false,false,true):recordIcon(group?'container':'stock'));appendEquipmentZoomTrigger(picture,p);
 pane.append(hero);
 const note=equipmentConditionNote(p);if(note)pane.append(note);
 const section=n('section',null,'kit-product-preview-section');
 const rows=group?[['Tipo',containerNames[group.kind]||'Agrupación'],['Ubicación',group.location||p?.location],['Estante / posición',group.shelf||p?.shelf],['Letra / número',p?.equipment_letter||inheritedContainerIdentifier(group.id)||'Sin asignar'],['Unidades dentro',contents(group).filter(x=>x.id!==p?.id).reduce((a,x)=>a+Math.max(0,x.quantity-x.retired),0)]]:[['Categoría',p.category],['Marca / modelo',p.brand_model],['Número de serie',p.serial],['Ubicación',kitLocation(p)],['Letra / número',p.equipment_letter]];
 if(p?.unit_value!=null)rows.push(['Valor unitario',money(p.unit_value)]);
 if(p)rows.push(['Cantidad activa',Math.max(0,p.quantity-p.retired)],['En almacén',p.on_hand],['Disponibles',groupingAvailable(p)],['Estado',conditionNames[p.condition]]);
 section.classList.add('grouping-preview-information');section.append(n('h3',group?'Información de la agrupación':'Información del equipo'),groupingPreviewFacts(rows));hero.append(picture,section);
 if(group){
  if(group.notes&&group.notes!==p?.notes){const notes=n('section',null,'kit-product-preview-section');notes.append(n('h3','Observaciones de la agrupación'),n('p',group.notes));pane.append(notes);}
  const flagged=contents(group).filter(x=>x.id!==p?.id&&(equipmentHistoryLabel(x)||groupingEquipmentHealth(x)!=='good'||x.notes)).sort((a,b)=>groupingHealthRank(a)-groupingHealthRank(b));
  if(flagged.length){const history=n('section',null,'kit-product-preview-section');history.append(n('h3','Equipos dentro con antecedentes u observaciones'));for(const x of flagged){history.append(n('strong',x.name),equipmentConditionNote(x));}pane.append(history);}
 }
 return pane;
}
function kitCompositionTree(kit,entries,scope=null,options={}){
 const root={groups:new Map(),items:[]},nodes=new Map(),linked=new Map(data.containers.filter(c=>c.equipment_item_id).map(c=>[c.equipment_item_id,c]));
 function groupFor(c){
  if(!c||c.id===scope?.id)return root;
  if(nodes.has(c.id))return nodes.get(c.id);
  const group={c,groups:new Map(),items:[],entry:null};nodes.set(c.id,group);
  const ancestors=new Set([c.id]);let parent=container(c.parent_id);
  while(parent&&!ancestors.has(parent.id)){ancestors.add(parent.id);parent=container(parent.parent_id);}
  const owner=parent?root:groupFor(container(c.parent_id));
  owner.groups.set(c.id,group);return group;
 }
 for(const member of kit.members||[])if(member.kind==='container')groupFor(container(member.id));
 for(const entry of entries){
  const physical=linked.get(entry.p.id);
  if(physical)groupFor(physical).entry=entry;
  else groupFor(container(entry.p.container_id)).items.push(entry);
 }
 function count(group){return group.items.length+(group.entry?1:0)+[...group.groups.values()].reduce((total,child)=>total+count(child),0);}
 function groupUnits(group){return group.items.reduce((sum,e)=>sum+e.quantity,0)+[...group.groups.values()].reduce((sum,g)=>sum+(g.entry?.quantity||0)+groupUnits(g),0);}
 function row({p,quantity}){
  const line=options.onItem?b('','kit-inventory-row kit-inventory-open',event=>options.onItem(p,event.currentTarget)):n('div',null,'kit-inventory-row'),picture=n('span',null,'kit-inventory-photo'),description=n('div',null,'kit-inventory-copy');
  if(options.onItem)line.setAttribute('aria-label','Consultar información de '+p.name);
  const health=scope?groupingEquipmentHealth(p):'good',stock=scope?groupingAvailable(p):available(p);
  if(scope)line.dataset.health=health;
  picture.append(photo(p,true));description.append(n('span',p.name),n('small',p.code+' · '+kitLocation(p)),n('small','Disponibles: '+stock,stock<quantity?'kit-inventory-short':''));
  if(scope&&health!=='good')description.append(n('small',health==='repair'?'En reparación':'Con incidencia','kit-health-label'));
  if(options.onGroup){const history=groupingHistoryBadge(p);if(history)description.append(history);}
  if(scope){line.classList.add('grouping-quantity-row');line.append(groupingQuantityBadge(quantity));}line.append(picture,description);if(options.showStatus){const statusIcon=recordIcon(health==='repair'?'tool':health==='issue'?'warning':stock>0?'check':'clock');statusIcon.classList.add('container-concept-status');statusIcon.setAttribute('aria-label',health==='repair'?'En reparación':health==='issue'?'Con incidencia':stock>0?'Disponible':'No disponible');statusIcon.title=statusIcon.getAttribute('aria-label');statusIcon.dataset.status=health==='repair'?'repair':health==='issue'?'issue':stock>0?'available':'unavailable';line.append(statusIcon);}if(!scope)line.append(n('span',quantity+' uds.','kit-inventory-quantity'));if(options.onItem)line.append(n('span','›','kit-inventory-chevron'));return line;
 }
 function groupRank(group){return Math.min(group.entry?groupingHealthRank(group.entry.p):3,...group.items.map(e=>groupingHealthRank(e.p)),...[...group.groups.values()].map(groupRank));}
 function renderOrdered(target,group){
  const elements=[...group.groups.values()].map(g=>({group:g,rank:groupRank(g)})).concat(group.items.map(e=>({entry:e,rank:groupingHealthRank(e.p)})));
  elements.sort((a,b)=>a.rank-b.rank);for(const el of elements)target.append(el.group?renderGroup(el.group):row(el.entry));
 }
 function renderGroup(group){
  const {c}=group,details=n('details',null,'kit-container-group'),summary=n('summary',null,'kit-container-summary');
  const picture=n('span',null,'kit-inventory-photo'),asset=item(c.equipment_item_id);
  if(hasPhoto(asset))picture.append(photo(asset,true));else picture.append(recordIcon('container'));
  const copy=n('span',null,'kit-inventory-copy');
  if(options.onGroup){
   copy.append(n('span',(containerNames[c.kind]||'Agrupación')+': '+c.name));
   const meta=n('div',null,'grouping-meta'),letter=asset?.equipment_letter||inheritedContainerIdentifier(c.id),position=c.shelf||asset?.shelf;
   if(letter)meta.append(groupingMeta('detail',letter));if(position)meta.append(groupingMeta('pin',position));
   const total=contents(c).filter(x=>x.id!==asset?.id).reduce((a,x)=>a+Math.max(0,x.quantity-x.retired),0);
   meta.append(groupingMeta('stock',total+' '+(total===1?'unidad dentro':'unidades dentro')));copy.append(meta);
   if(asset){const own=n('div',null,'grouping-meta');own.append(groupingMeta('container',Math.max(0,asset.quantity-asset.retired)+' '+(asset.quantity-asset.retired===1?'unidad del contenedor':'unidades del contenedor')),groupingMeta('check','Disponibles: '+groupingAvailable(asset)));copy.append(own);}
   const note=groupingHistoryBadge(asset);if(note)copy.append(note);
   if(contents(c).some(x=>x.id!==asset?.id&&equipmentHistoryLabel(x)))copy.append(groupingMeta('detail','Contiene equipos con antecedentes'));
  }else{
   copy.append(n('span',c.name),n('small',[containerNames[c.kind],asset?.equipment_letter||c.code,c.shelf].filter(Boolean).join(' · ')),n('small',scope?groupUnits(group)+' unidades dentro':(count(group)-(group.entry?1:0))+' referencias dentro'));
   if(group.entry){const stock=scope?groupingAvailable(group.entry.p):available(group.entry.p);copy.append(n('small',group.entry.quantity+' uds. · Disponibles: '+stock,stock<group.entry.quantity?'kit-inventory-short':''));}
  }
  if(scope){const rank=groupRank(group);summary.dataset.health=rank===0?'repair':rank===1?'issue':'good';if(rank<2)copy.append(n('small',rank===0?'Contiene o presenta reparación':'Contiene o presenta incidencia','kit-health-label'));}
  if(scope){summary.classList.add('grouping-quantity-summary');summary.append(groupingQuantityBadge(group.entry?.quantity??groupUnits(group)));}
  if(options.onGroup){
   const toggle=b('⌄','grouping-expand-button kit-toggle-chevron',event=>{event.preventDefault();event.stopPropagation();details.open=!details.open;toggle.setAttribute('aria-expanded',String(details.open));});
   toggle.setAttribute('aria-label','Desplegar contenido de '+c.name);toggle.setAttribute('aria-expanded',String(!!options.expandGroups));details.addEventListener('toggle',()=>toggle.setAttribute('aria-expanded',String(details.open)));
   summary.setAttribute('aria-label','Consultar información de '+c.name);summary.onclick=event=>{if(event.target.closest('button'))return;event.preventDefault();options.onGroup(asset,c,summary);};
   summary.append(picture,copy,toggle);
  }else summary.append(picture,copy,n('span','⌄','kit-toggle-chevron'));
  details.append(summary);if(options.expandGroups)details.open=true;
  const body=n('div',null,'kit-container-body');
  if(scope)renderOrdered(body,group);else{for(const child of group.groups.values())body.append(renderGroup(child));for(const entry of group.items)body.append(row(entry));}
  if(!body.children.length)body.append(n('p',scope?'Sin equipos dentro.':'Sin equipos del kit dentro.','muted'));
  details.append(body);return details;
 }
 const inventory=n('div',null,'kit-card-inventory');
 if(scope)renderOrdered(inventory,root);else{
 for(const group of root.groups.values())inventory.append(renderGroup(group));
 if(root.items.length){
  if(root.groups.size)inventory.append(n('h4','Equipos sin agrupación','kit-loose-heading'));
  for(const entry of root.items)inventory.append(row(entry));
 }}
 if(!inventory.children.length)inventory.append(sectionEmpty(options.emptyMessage||(scope?'No hay equipos asignados.':'Este kit no tiene equipos registrados.')));
 return inventory;
}
const groupingFilters={kits:{query:'',category:'',view:'cards'},maletas:{query:'',category:'',view:'cards'}};
function groupingToolbar(kind,redraw,onCreate,createLabel){
 const state=groupingFilters[kind],searchBox=n('input');searchBox.type='search';searchBox.placeholder=kind==='kits'?'Buscar kit, equipo o código…':'Buscar maleta, guacal, código o equipo…';searchBox.value=state.query;searchBox.setAttribute('aria-label',searchBox.placeholder);
 searchBox.oninput=()=>{state.query=searchBox.value;redraw();};
 const categoryBox=select([['','Todas las categorías'],...categories.map(label=>[label,label])],state.category,value=>{state.category=value;redraw();});categoryBox.setAttribute('aria-label','Categoría');
 const viewBox=select([['cards','▦ Tarjetas'],['list','☰ Lista']],state.view,value=>{state.view=value;redraw();});viewBox.setAttribute('aria-label','Tipo de vista');
 const controls=toolbar(searchBox,categoryBox,viewBox);controls.classList.add('equipment-catalog-toolbar','grouping-toolbar');
 if(manage())controls.append(b(createLabel,'primary equipment-flat-create',onCreate));
 return controls;
}
function groupingMatches(state,labels,items){
 const pool=state.category?items.filter(p=>p.category===state.category):items;
 if(state.category&&!pool.length)return false;
 return !state.query.trim()||normalize([...labels,...pool.flatMap(p=>[p.name,p.code,p.brand_model,p.equipment_letter,p.category])].filter(Boolean).join(' ')).includes(normalize(state.query.trim()));
}
function operationalKits(){
 const top=n('section',null,'kit-panel'),results=n('div'),state=groupingFilters.kits;
 function draw(){
 const kits=(data.kits||[]).map(k=>({k,entries:kitContents(k)})).filter(({k,entries})=>groupingMatches(state,[k.name,k.notes],entries.map(e=>e.p)));
 const grid=n('div',null,'kit-cards-grid'+(state.view==='list'?' grouping-list':''));
 for(const {k,entries} of kits){
  const card=n('article',null,'card kit-card');
  const ready=entries.length>0&&entries.every(({p,quantity})=>groupingEquipmentHealth(p)!=='repair'&&Math.max(0,Number(p.on_hand)-reserved(p))>=quantity);
  const header=n('div',null,'kit-card-header'),icon=n('span',null,'kit-card-icon'),copy=n('div',null,'kit-card-copy');
  icon.append(kitIcon(k.icon));
  if(manage()){
   const edit=b('','kit-card-edit-hit',()=>editKit(k));edit.setAttribute('aria-label','Editar '+k.name);header.append(edit);
   card.classList.add('kit-card-editable');
   card.onclick=event=>{if(!event.target.closest('button,summary,.kit-composition'))editKit(k);};
  }
  icon.setAttribute('aria-hidden','true');
  copy.append(n('h3',k.name),n('span',ready?'Disponible':'Revisar disponibilidad','kit-card-status '+(ready?'is-ready':'is-review')),
   n('p',entries.length+' referencias · '+entries.reduce((sum,entry)=>sum+entry.quantity,0)+' unidades','kit-card-metrics'));
  header.append(icon,copy);
  const buttons=n('div',null,'kit-card-actions'),panel=n('section',null,'kit-composition');
  panel.id='kit-composition-'+k.id;
  const toggle=b('','kit-card-toggle',()=>{
   const opened=toggle.getAttribute('aria-expanded')==='true';
   for(const other of grid.querySelectorAll('.kit-card-toggle[aria-expanded="true"]')){
    other.setAttribute('aria-expanded','false');
    other.querySelector('.kit-toggle-label').textContent='Ver composición';
    document.getElementById(other.getAttribute('aria-controls')).hidden=true;
   }
   selectedKit=opened?null:k.id;
   if(!opened){toggle.setAttribute('aria-expanded','true');toggle.querySelector('.kit-toggle-label').textContent='Ocultar composición';panel.hidden=false;positionGroupingComposition(card,panel);}
  });
  toggle.setAttribute('aria-controls',panel.id);
  toggle.setAttribute('aria-expanded',String(selectedKit===k.id));
  toggle.append(n('span',selectedKit===k.id?'Ocultar composición':'Ver composición','kit-toggle-label'),n('span','⌄','kit-toggle-chevron'));
  const primaryActions=n('div',null,'kit-card-primary-actions');
  primaryActions.append(b('Imprimir composición','primary kit-print-flat',()=>printKit(k)));
  buttons.append(primaryActions,toggle);
  panel.hidden=selectedKit!==k.id;
  panel.append(n('h4','Composición del kit ('+entries.length+' referencias)'));
  if(k.notes)panel.append(n('p',k.notes,'muted'));
  panel.append(kitCompositionTree(k,entries));
  card.append(header,buttons,panel);grid.append(card);
 }
 results.replaceChildren(kits.length?grid:sectionEmpty('No hay kits que coincidan con la selección.'));
 }
 top.append(groupingToolbar('kits',draw,()=>editKit(),'＋ Nuevo kit'),results);content.append(top);draw();
}
function positionGroupingComposition(card,panel){
 const rect=card.getBoundingClientRect();
 const below=window.innerHeight-rect.bottom-12,above=rect.top-12;
 const opensAbove=below<200&&above>below;
 panel.classList.toggle('opens-above',opensAbove);
 panel.style.maxHeight=Math.min(480,Math.max(120,opensAbove?above:below))+'px';
}
function ungroupedEquipment(){
 const physical=new Set(data.containers.map(x=>x.equipment_item_id).filter(Boolean));
 return data.items.filter(p=>!p.container_id&&p.retired<p.quantity&&!physical.has(p.id)).sort((a,b)=>a.name.localeCompare(b.name,'es'));
}
function ungroupedContainerCard(){
 const items=ungroupedEquipment(),card=n('article',null,'card kit-card container-card equipment-ungrouped-card'),header=n('div',null,'container-card-header'),picture=n('div',null,'container-card-photo'),copy=n('div',null,'kit-card-copy');
 picture.append(recordIcon('warning'));copy.append(n('h3','Equipamiento sin maletas'),n('small','Sin contenedor físico asignado'),n('p',items.length+' equipos distintos · '+items.reduce((sum,p)=>sum+p.quantity-p.retired,0)+' unidades','kit-card-metrics'));
 header.append(picture,copy);const open=b('Ver equipamiento ›','equipment-ungrouped-open',openUngroupedDetail);card.append(header,open);card.onclick=e=>{if(!e.target.closest('button'))openUngroupedDetail()};return card;
}
function groupingQuantityBadge(quantity){const badge=n('span',String(quantity),'grouping-quantity-badge');badge.setAttribute('aria-label',quantity+' unidades');badge.title=quantity+' unidades';return badge;}
function groupingEditRow(p,caption,action){
 const row=n('div',null,'grouping-edit-row'),picture=n('span',null,'kit-inventory-photo'),copy=n('span',null,'kit-inventory-copy');
 picture.append(photo(p,true));copy.append(n('strong',p.name),n('small',p.code),n('small',caption,'grouping-edit-caption'));
 row.append(groupingQuantityBadge(p.quantity-p.retired),picture,copy,action);return row;
}
function openUngroupedDetail(){
 const root=showDialog('Equipamiento sin maletas',null);dialog.classList.add('equipment-container-dialog','equipment-ungrouped-dialog');
 const items=ungroupedEquipment(),summary=n('section',null,'wide grouping-edit-summary'),searchBox=n('input'),list=n('div',null,'grouping-edit-list');
 summary.append(recordIcon('warning'),n('div',items.reduce((sum,p)=>sum+p.quantity-p.retired,0)+' unidades sin contenedor físico'));
 searchBox.type='search';searchBox.placeholder='Buscar equipo por nombre o código…';searchBox.setAttribute('aria-label','Buscar equipamiento sin maletas');
 function draw(){list.replaceChildren();for(const p of items.filter(p=>normalize(p.name+' '+p.code).includes(normalize(searchBox.value)))){const open=b('Ver ficha ›','grouping-edit-open',()=>detailItem(p,0,{ungrouped:true}));list.append(groupingEditRow(p,'Sin maleta asignada · '+kitLocation(p),open));}if(!list.children.length)list.append(sectionEmpty('No hay equipos sin maletas que coincidan.'));}
 searchBox.oninput=draw;root.append(summary,searchBox,list);draw();
}
function editGroupingMembers(c,initialFilter='total',initialQuery=''){
 if(!manage())return;
 const original=contents(c),originalIds=new Set(original.map(p=>p.id)),changes=new Map(),inside=descendants(c.id);let transferOpen=null;
 const physical=new Map(data.containers.filter(x=>x.equipment_item_id).map(x=>[x.equipment_item_id,x]));
 const root=showDialog('Editar agrupación',async()=>{
  const name=nameInput.value.trim();
  if(!name||name.length>160){nameInput.setAttribute('aria-invalid','true');if(!editingName)beginNameEdit();nameInput.focus();throw Error('Introduce un nombre de agrupación de 1 a 160 caracteres.');}
  if(!changes.size&&name===c.name)throw Error('No hay cambios pendientes.');
  const payload={changes:[...changes.values()].map(({p,to_id})=>({item_id:p.id,from_id:p.container_id||null,to_id}))};
  if(name!==c.name){payload.name=name;payload.expected_name=c.name;}
  await mutate('group_members',c.id,payload);
 });
 dialog.classList.add('equipment-container-dialog','equipment-group-members-dialog','equipment-group-editor-a');$('dialog-title').prepend(recordIcon('container'));detailReturn={containerId:c.id,filter:initialFilter,query:initialQuery};$('close').setAttribute('aria-label','Volver al inventario');$('cancel').replaceChildren(recordIcon('return'),document.createTextNode(' Volver al inventario'));$('save').replaceChildren(recordIcon('check'),document.createTextNode(' Guardar cambios'));
 const summary=n('section',null,'wide grouping-edit-summary grouping-editor-a-banner'),summaryCopy=n('div'),picture=n('span',null,'equipment-container-picture'),asset=item(c.equipment_item_id),counts=n('div',null,'grouping-editor-a-counts');picture.append(hasPhoto(asset)?photo(asset):recordIcon('container'));counts.append(n('span',original.length+' equipos'),n('span',original.reduce((sum,p)=>sum+p.quantity-p.retired,0)+' unidades'));const nameLabel=n('div',null,'grouping-editor-name'),nameRow=n('div',null,'grouping-editor-name-row'),nameText=n('strong',c.name,'grouping-editor-name-text'),nameInput=n('textarea');nameInput.name='grouping_name';nameInput.required=true;nameInput.maxLength=160;nameInput.rows=1;nameInput.value=c.name;nameInput.hidden=true;nameInput.setAttribute('aria-label','Nombre de la agrupación');
 let editingName=false,nameBeforeEdit=c.name;
 const pencil=b('','grouping-editor-name-pencil',()=>editingName?finishNameEdit():beginNameEdit());
 function resizeNameInput(){if(nameInput.hidden)return;nameInput.style.height='auto';nameInput.style.height=Math.max(44,nameInput.scrollHeight+2)+'px';}
 function refreshNameView(){nameText.textContent=nameInput.value.trim()||c.name;nameText.hidden=editingName;nameInput.hidden=!editingName;pencil.replaceChildren(recordIcon(editingName?'check':'pencil'));pencil.setAttribute('aria-label',editingName?'Confirmar nombre':'Editar nombre de la agrupación');pencil.title=editingName?'Confirmar nombre':'Editar nombre';pencil.setAttribute('aria-expanded',String(editingName));resizeNameInput();}
 function beginNameEdit(){nameBeforeEdit=nameInput.value;editingName=true;refreshNameView();nameInput.focus();nameInput.setSelectionRange(nameInput.value.length,nameInput.value.length);}
 function finishNameEdit(){if(!nameInput.value.trim()||nameInput.value.trim().length>160){nameInput.focus();updatePending();return;}nameInput.value=nameInput.value.trim();editingName=false;refreshNameView();updatePending();pencil.focus();}
 nameInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();finishNameEdit();}else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();nameInput.value=nameBeforeEdit;editingName=false;refreshNameView();updatePending();pencil.focus();}});
 nameRow.append(nameText,nameInput,pencil);nameLabel.append(nameRow);refreshNameView();summaryCopy.append(nameLabel,n('small',[asset?.equipment_letter,asset?.code||c.code,c.location,c.shelf].filter(Boolean).join(' · ')),counts);summary.append(picture,summaryCopy);root.append(summary);
 const current=n('section',null,'wide equipment-container-section grouping-edit-current'),picker=n('section',null,'wide equipment-container-section grouping-edit-picker'),list=n('div',null,'grouping-edit-list'),choices=n('div',null,'grouping-edit-list'),notice=n('p','','grouping-edit-notice'),count=n('small','','grouping-edit-count');
 const currentSearch=n('input');currentSearch.type='search';currentSearch.placeholder='Buscar equipo en esta agrupación…';currentSearch.setAttribute('aria-label','Buscar en la agrupación');currentSearch.oninput=draw;
 const searchBox=n('input');searchBox.type='search';searchBox.placeholder='Buscar en todo el equipamiento…';searchBox.setAttribute('aria-label','Buscar equipo para insertar');
 const toggle=b('＋ Añadir equipo','primary grouping-edit-add equipment-flat-create',()=>{picker.hidden=!picker.hidden;choices.hidden=picker.hidden;compositionLabel.hidden=picker.hidden;toggle.setAttribute('aria-expanded',String(!picker.hidden));scrollArea.scrollTop=0;if(!picker.hidden)searchBox.focus({preventScroll:true})});toggle.setAttribute('aria-expanded','false');
 const title=n('div',null,'grouping-edit-heading');title.append(n('h3','Componentes de la agrupación'),toggle);current.append(currentSearch,title,count);
 picker.append(n('h3','Seleccionar equipamiento'),n('p','Si un equipo pertenece a otra agrupación, se indicará antes de trasladarlo.','muted'),searchBox);picker.hidden=true;choices.hidden=true;const compositionLabel=n('h3','Equipos de la composición','grouping-scroll-composition-label');compositionLabel.hidden=true;
 function origin(p){const old=container(p.container_id);return old?containerDisplay(old):'Sin maleta asignada';}
 function physicalNote(p,to){const own=physical.get(p.id);if(!own)return '';if(to&&['maleta','guacal'].includes(own.kind))return ' · Se convertirá en submaleta y conservará su contenido';if(!to&&['submaleta','pack'].includes(own.kind))return ' · Saldrá como maleta independiente con su contenido';return ' · Conserva su contenido';}
 function stage(p,to){transferOpen=null;if((p.container_id||null)===to){changes.delete(p.id);}else changes.set(p.id,{p,to_id:to});draw();}
 function undo(p){changes.delete(p.id);draw();}
 function draw(){
  list.replaceChildren();choices.replaceChildren();
  const currentRows=[...original,...[...changes.values()].filter(x=>x.to_id===c.id&&!originalIds.has(x.p.id)).map(x=>x.p)];
  const movingGroups=[...changes.values()].filter(x=>!inside.has(x.to_id)&&physical.has(x.p.id)).map(x=>descendants(physical.get(x.p.id).id));
  for(const p of currentRows.filter(p=>normalize(p.name+' '+p.code).includes(normalize(currentSearch.value)))){
   const change=changes.get(p.id),passiveMove=!change&&movingGroups.some(ids=>ids.has(p.container_id));
   const caption=change?(change.to_id===c.id&&!originalIds.has(p.id)?'Se añadirá desde '+origin(p):change.to_id?'Se trasladará a '+(container(change.to_id)?.name||'otra agrupación'):'Quedará sin maleta asignada')+physicalNote(p,change.to_id):passiveMove?'Saldrá con su contenedor superior':p.container_id===c.id?'En esta agrupación':origin(p);
   const action=n('div',null,'grouping-editor-row-actions');
   if(change)action.append(b('Deshacer','grouping-edit-undo',()=>undo(p)));
   else if(passiveMove)action.append(n('span','Incluido','muted'));
   else{const transfer=b('Trasladar','grouping-edit-transfer',()=>{transferOpen=transferOpen===p.id?null:p.id;draw()});transfer.prepend(recordIcon('transfer'));transfer.setAttribute('aria-expanded',String(transferOpen===p.id));transfer.setAttribute('aria-label','Trasladar '+p.name);const remove=b('×','grouping-edit-remove',()=>stage(p,null));remove.setAttribute('aria-label','Quitar '+p.name+' de la agrupación');action.append(transfer,remove);}
   const row=groupingEditRow(p,caption,action);if(change)row.dataset.pending=inside.has(change.to_id)?'add':'remove';else if(passiveMove)row.dataset.pending='remove';
   if(transferOpen===p.id&&!change&&!passiveMove){
    const panel=n('div',null,'grouping-transfer-panel grouping-transfer-visual'),own=physical.get(p.id),blocked=own?descendants(own.id):new Set(),menu=n('div',null,'grouping-transfer-menu'),hint=n('small','','muted');let destination;
    menu.setAttribute('role','group');menu.setAttribute('aria-label','Destino para '+p.name);
    const apply=b('Trasladar','primary',()=>{if(destination!==undefined)stage(p,destination)});apply.disabled=true;
    function option(group){
     const id=group?.id||null,asset=group?item(group.equipment_item_id):null,btn=b('','grouping-transfer-option',()=>{
      destination=id;for(const other of menu.querySelectorAll('.grouping-transfer-option'))other.setAttribute('aria-pressed',String(other===btn));apply.disabled=false;hint.textContent=physicalNote(p,id).replace(/^ · /,'');
     }),pic=n('span',null,'grouping-transfer-photo');
     pic.append(group&&hasPhoto(asset)?photo(asset,true):recordIcon(group?'container':'warning'));
     btn.append(pic,n('span',group?group.name:'Sin maleta asignada'),recordIcon('check'));btn.setAttribute('aria-pressed','false');return btn;
    }
    menu.append(option(null));
    const eligible=data.containers.filter(g=>g.id!==p.container_id&&!blocked.has(g.id));
    for(const [label,kinds] of [['Maletas / guacales',['maleta','guacal']],['Submaletas',['submaleta']],['Packs',['pack']]]){
     const rows=eligible.filter(g=>kinds.includes(g.kind)).sort((a,b)=>a.name.localeCompare(b.name,'es'));
     if(!rows.length)continue;const section=n('div',null,'grouping-transfer-category');section.append(n('h4',label));for(const g of rows)section.append(option(g));menu.append(section);
    }
    const footer=n('div',null,'grouping-transfer-confirm');footer.append(hint,apply);panel.append(menu,footer);row.append(panel);
   }
   list.append(row);
  }
  if(!list.children.length)list.append(sectionEmpty(currentSearch.value.trim()?'No hay equipos que coincidan con la búsqueda.':'Esta agrupación no tiene componentes.'));
  count.textContent=(currentRows.filter(p=>(!changes.has(p.id)||inside.has(changes.get(p.id).to_id))&&!movingGroups.some(ids=>ids.has(p.container_id))).length)+' equipos en la composición';
  for(const p of data.items.filter(p=>p.retired<p.quantity&&p.id!==c.equipment_item_id&&!originalIds.has(p.id)&&!changes.has(p.id)&&!(physical.has(p.id)&&descendants(physical.get(p.id).id).has(c.id))).filter(p=>normalize(p.name+' '+p.code+' '+origin(p)).includes(normalize(searchBox.value))).sort((a,b)=>a.name.localeCompare(b.name,'es'))){
   const transfer=!!p.container_id,caption=(transfer?'⚠ Ya pertenece a '+origin(p):'Sin maleta asignada')+physicalNote(p,c.id);
   const action=b(transfer?'Trasladar aquí':'＋ Añadir','grouping-edit-insert',()=>stage(p,c.id));if(transfer)action.classList.add('grouping-edit-transfer');
   const row=groupingEditRow(p,caption,action);if(transfer)row.dataset.source='assigned';choices.append(row);
  }
  if(!choices.children.length)choices.append(sectionEmpty('No hay equipos disponibles para añadir con esta búsqueda.'));
  updatePending();
 }
 function updatePending(){
  const renamed=nameInput.value.trim()!==c.name,valid=!!nameInput.value.trim()&&nameInput.value.trim().length<=160;
  const added=[...changes.values()].filter(x=>!originalIds.has(x.p.id)&&!x.p.container_id).length,removed=[...changes.values()].filter(x=>!x.to_id).length,transferred=changes.size-added-removed;
  const pending=changes.size+Number(renamed);
  notice.textContent=valid?(pending?pending+' cambios pendientes'+(renamed?' · Nombre modificado':'')+(changes.size?' · '+added+' por añadir · '+removed+' por quitar · '+transferred+' por trasladar':''):'Sin cambios pendientes.'):'Introduce un nombre válido para la agrupación.';
  nameInput.setAttribute('aria-invalid',String(!valid));undoAll.disabled=!pending;$('save').disabled=!valid||!pending;
 }
 const summaryBar=n('div',null,'wide grouping-editor-a-pending'),undoAll=b('Deshacer todo','grouping-edit-undo',()=>{changes.clear();nameInput.value=c.name;nameBeforeEdit=c.name;editingName=false;refreshNameView();transferOpen=null;draw()});nameInput.oninput=()=>{nameInput.value=nameInput.value.replace(/[\r\n]+/g,' ');resizeNameInput();updatePending();};summaryBar.append(recordIcon('warning'),notice,undoAll);const scrollArea=n('div',null,'wide grouping-editor-scroll');scrollArea.append(choices,compositionLabel,list);searchBox.oninput=draw;root.append(current,picker,scrollArea,summaryBar);draw();
}
function physicalContainerCards(groups){
 const grid=n('div',null,'kit-cards-grid container-cards-grid'+(groupingFilters.maletas.view==='list'?' grouping-list':''));
 grid.append(ungroupedContainerCard());
 for(const c of groups){
  const linked=item(c.equipment_item_id),items=contents(c),card=n('article',null,'card kit-card container-card');
  const header=n('div',null,'container-card-header'),picture=n('div',null,'container-card-photo');
  if(hasPhoto(linked))picture.append(photo(linked));else picture.append(recordIcon('container'));
  const identity=n('div',null,'container-card-identity'),identifier=linked?.equipment_letter||(/^[A-Z]$|^\d+$/i.test(c.code)?c.code:'');
  const location=recordPosition(c.shelf||linked?.shelf),position=n('span',null,'container-card-position');
  position.append(recordIcon('pin'),n('span',location.value));position.title=[c.location,location.label,location.value].filter(Boolean).join(' · ');
  identity.append(n('strong',identifier?'ID: '+identifier:'Sin ID'),n('small',linked?.code||c.code),position);
  const copy=n('div',null,'kit-card-copy');
  copy.append(n('h3',c.name),n('small',containerNames[c.kind]||'Agrupación'),n('p',items.length+' referencias · '+items.reduce((sum,p)=>sum+p.quantity-p.retired,0)+' unidades','kit-card-metrics'));
  header.append(picture,identity,copy);
  const buttons=n('div',null,'kit-card-actions'),panel=n('section',null,'kit-composition');
  const openDetail=()=>openContainerDetail(c);
  const details=b('','kit-card-edit-hit',openDetail);details.setAttribute('aria-label','Abrir agrupación '+c.name);header.append(details);
  card.classList.add('kit-card-editable');card.onclick=event=>{if(!event.target.closest('button,summary,.kit-composition'))openDetail();};
  panel.id='container-composition-'+c.id;panel.hidden=true;
  const toggle=b('','kit-card-toggle',()=>{
   const opened=toggle.getAttribute('aria-expanded')==='true';
   for(const other of grid.querySelectorAll('.kit-card-toggle[aria-expanded="true"]')){
    if(other===toggle)continue;
    other.setAttribute('aria-expanded','false');
    other.querySelector('.kit-toggle-label').textContent='Ver contenido';
    document.getElementById(other.getAttribute('aria-controls')).hidden=true;
   }
   toggle.setAttribute('aria-expanded',String(!opened));toggle.querySelector('.kit-toggle-label').textContent=opened?'Ver contenido':'Ocultar contenido';panel.hidden=opened;
   if(!opened)positionGroupingComposition(card,panel);
  });
  toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-expanded','false');
  toggle.append(n('span','Ver contenido','kit-toggle-label'),n('span','⌄','kit-toggle-chevron'));
  const primaryActions=n('div',null,'kit-card-primary-actions');primaryActions.append(b('Imprimir inventario','primary kit-print-flat',()=>printSheet(c)));buttons.append(primaryActions,toggle);
  const nested=descendants(c.id);nested.delete(c.id);
  const members=[...nested].map(id=>({kind:'container',id}));
  panel.append(n('h4','Contenido de la agrupación ('+items.length+' referencias)'),kitCompositionTree({members},items.map(p=>({p,quantity:p.quantity-p.retired})),c));
  panel.append(b(manage()?'Verificar inventario':'Ver ficha e inventario','',openDetail));
  card.append(header,buttons,panel);grid.append(card);
 }
 return grid.children.length?grid:sectionEmpty('Crea una maleta o guacal y asigna sus elementos desde la ficha de equipo.');
}
function appendEquipmentZoomTrigger(picture,p){
 if(!hasPhoto(p))return;
 const zoomButton=b('','equipment-record-photo-open',()=>openGuidedPhoto(p,zoomButton));zoomButton.setAttribute('aria-label','Ampliar fotografía de '+p.name);zoomButton.title='Ampliar fotografía';
 const zoomIcon=recordIcon('search');zoomIcon.classList.add('guided-photo-zoom-icon');zoomButton.append(zoomIcon);picture.classList.add('equipment-photo-zoom-target');picture.append(zoomButton);
}
function openGuidedPhoto(p,trigger){
 if(!hasPhoto(p))return;
 const preview=n('dialog',null,'equipment-photo-preview equipment-zoom-viewer'),head=n('div',null,'equipment-photo-preview-head'),close=b('×','',()=>preview.close()),image=photo(p,false,false,true);
 const stage=n('div',null,'equipment-zoom-stage'),toolbar=n('div',null,'equipment-zoom-toolbar'),hint=n('p','Toca una zona para acercarla · Arrastra para ver detalles','equipment-zoom-hint');
 const minus=b('−','equipment-zoom-control',()=>zoomTo(scale-.5)),plus=b('+','equipment-zoom-control',()=>zoomTo(scale+.5)),reset=b('100%','equipment-zoom-reset',()=>zoomTo(1));
 minus.setAttribute('aria-label','Alejar fotografía');plus.setAttribute('aria-label','Acercar fotografía');reset.setAttribute('aria-label','Restablecer zoom');
 const zoomValue=n('span','100%','equipment-zoom-value');zoomValue.setAttribute('aria-live','polite');toolbar.append(minus,zoomValue,plus,reset);
 preview.setAttribute('aria-label','Fotografía ampliada de '+p.name);close.setAttribute('aria-label','Cerrar fotografía');head.append(n('strong',p.name),close);
 stage.tabIndex=0;stage.setAttribute('aria-label','Fotografía ampliable. Usa más y menos para cambiar el zoom.');image.draggable=false;stage.append(image);preview.append(head,stage,toolbar,hint);document.body.append(preview);
 let scale=1,x=0,y=0,fitWidth=0,fitHeight=0,moved=false,pinch=null,dragOrigin=null;const pointers=new Map();
 function paint(){
  const width=stage.clientWidth,height=stage.clientHeight,maxX=Math.max(0,(fitWidth*scale-width)/2),maxY=Math.max(0,(fitHeight*scale-height)/2);
  x=Math.min(maxX,Math.max(-maxX,x));y=Math.min(maxY,Math.max(-maxY,y));image.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+scale+')';
  stage.classList.toggle('zoomed',scale>1);zoomValue.textContent=Math.round(scale*100)+'%';minus.disabled=scale<=1;plus.disabled=scale>=5;
 }
 function fit(){const width=stage.clientWidth,height=stage.clientHeight,ratio=(image.naturalWidth||1)/(image.naturalHeight||1);fitWidth=Math.min(width,height*ratio);fitHeight=fitWidth/ratio;image.style.width=fitWidth+'px';image.style.height=fitHeight+'px';paint();}
 function zoomTo(target,clientX,clientY){
  const next=Math.min(5,Math.max(1,target)),rect=stage.getBoundingClientRect(),px=Number.isFinite(clientX)?clientX-rect.left-rect.width/2:0,py=Number.isFinite(clientY)?clientY-rect.top-rect.height/2:0;
  const factor=next/scale;x=px-(px-x)*factor;y=py-(py-y)*factor;scale=next;if(scale===1){x=0;y=0;}paint();
 }
 function twoPointers(){const [a,b]=[...pointers.values()];return {distance:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
 stage.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;stage.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1){moved=false;dragOrigin={x:e.clientX,y:e.clientY};}
  else if(pointers.size===2){pinch=twoPointers();moved=true;}
 });
 stage.addEventListener('pointermove',e=>{
  const old=pointers.get(e.pointerId);if(!old)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){const next=twoPointers();if(pinch?.distance>0&&next.distance>0){x+=next.x-pinch.x;y+=next.y-pinch.y;zoomTo(scale*next.distance/pinch.distance,next.x,next.y);}pinch=next;moved=true;return;}
  if(pointers.size!==1||!dragOrigin)return;
  if(Math.hypot(e.clientX-dragOrigin.x,e.clientY-dragOrigin.y)>5)moved=true;
  if(moved&&scale>1){x+=e.clientX-old.x;y+=e.clientY-old.y;paint();}
 });
 function release(e,cancelled=false){
  if(!pointers.has(e.pointerId))return;const single=pointers.size===1;pointers.delete(e.pointerId);pinch=null;
  if(single&&!moved&&!cancelled)zoomTo(scale===1?2.5:1,e.clientX,e.clientY);
  if(!pointers.size){moved=false;dragOrigin=null;}else{moved=true;dragOrigin=[...pointers.values()][0];}
 }
 stage.addEventListener('pointerup',e=>release(e));stage.addEventListener('pointercancel',e=>release(e,true));
 stage.addEventListener('wheel',e=>{e.preventDefault();zoomTo(scale*(e.deltaY<0?1.2:1/1.2),e.clientX,e.clientY);},{passive:false});
 stage.addEventListener('keydown',e=>{if(['+','=','-','0','Enter',' '].includes(e.key)){e.preventDefault();zoomTo(e.key==='0'?1:e.key==='-'?scale-.5:e.key==='Enter'||e.key===' '?scale===1?2.5:1:scale+.5);}else if(scale>1&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();x+=e.key==='ArrowLeft'?40:e.key==='ArrowRight'?-40:0;y+=e.key==='ArrowUp'?40:e.key==='ArrowDown'?-40:0;paint();}});
 const resize=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;resize?.observe(stage);image.addEventListener('load',fit);
 preview.addEventListener('click',e=>{if(e.target===preview)preview.close()});
 preview.addEventListener('close',()=>{resize?.disconnect();preview.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true});},{once:true});
 preview.showModal();fit();stage.focus({preventScroll:true});
 if(image._equipmentLoad)void image._equipmentLoad().then(fit).catch(()=>{hint.textContent='No se pudo cargar la fotografía original. Vuelve a abrir el visor para reintentar.';});
}
function openContainerDetail(c,initialFilter='total',initialQuery=''){
 const items=contents(c),linked=item(c.equipment_item_id),counts=new Map(),canVerify=manage()&&items.length>0;let verificationIndex=0,differenceMode=false,draftCount=0;
 const registerVerification=async()=>{
   if(counts.size!==items.length||items.some(p=>!counts.has(p.id)||!Number.isInteger(counts.get(p.id))||counts.get(p.id)<0||counts.get(p.id)>99999))throw Error('Confirma todos los equipos antes de registrar la verificación.');
   await rpc('equipment_verify',{p_container:c.id,p_counts:items.map(p=>({item_id:p.id,count:counts.get(p.id)}))});
 };
 const root=showDialog('Agrupación',null);
 dialog.classList.add('equipment-container-dialog','equipment-container-concept-c');$('dialog-title').prepend(recordIcon('container'));$('save').textContent='Registrar verificación';
 const header=n('section',null,'wide equipment-container-summary'),picture=n('span',null,'equipment-container-picture'),info=n('div',null,'equipment-container-info');
 picture.append(hasPhoto(linked)?photo(linked):recordIcon('container'));appendEquipmentZoomTrigger(picture,linked);
 const tags=n('div',null,'container-concept-tags');for(const label of [linked?.equipment_letter,linked?.code||c.code,c.location,c.shelf||linked?.shelf,containerNames[c.kind]])if(label)tags.append(n('span',label));
 if(linked&&linked.unit_value!=null){const value=n('span',null,'container-concept-value');value.append(recordIcon('value'),n('span',money(linked.unit_value)));value.title='Valor unitario de la agrupación';tags.append(value);}
 info.append(n('h3',c.name),tags);
 const metrics=n('div',null,'equipment-container-metrics');let activeFilter=['total','available','issue','repair'].includes(initialFilter)?initialFilter:'total';
 const activeUnits=p=>Math.max(0,Number(p.quantity)-Number(p.retired));
 // Historical incidents are independently counted even if repaired and available again.
 const hasIncidentHistory=p=>equipmentIncidentRecords(p).length>0||groupingEquipmentHealth(p)!=='good';
 const isInactive=p=>groupingEquipmentHealth(p)!=='good';
 const matchHealth=(p,filter)=>filter==='total'||(filter==='available'?groupingAvailable(p)>0:filter==='issue'?hasIncidentHistory(p):isInactive(p));
 for(const [key,label,value] of [['total','Unidades',items.reduce((a,p)=>a+activeUnits(p),0)],['available','Disponibles',items.reduce((a,p)=>a+groupingAvailable(p),0)],['issue','Con antecedentes de incidencia',items.filter(hasIncidentHistory).reduce((a,p)=>a+activeUnits(p),0)],['repair','Inactivos',items.filter(isInactive).reduce((a,p)=>a+activeUnits(p),0)]]){const tile=b('','equipment-container-filter',()=>{if(busy)return;activeFilter=key;if(!verification.hidden)setVerification(false);drawComposition();});tile.dataset.health=key;tile.setAttribute('aria-label',label+': '+value);tile.setAttribute('aria-pressed',String(key===activeFilter));tile.append(recordIcon({total:'stock',available:'check',issue:'warning',repair:'tool'}[key]),n('strong',String(value)),n('small',label));metrics.append(tile);}
 const qrMenu=equipmentQrMenu(c,linked?.code||c.code),qrWrap=qrMenu.element,closeQr=qrMenu.close;
 header.addEventListener('click',e=>{if(!qrWrap.contains(e.target))closeQr();});metrics.addEventListener('click',closeQr);
 header.append(picture,info,qrWrap);root.append(header,metrics);
 const nested=descendants(c.id);nested.delete(c.id);
 const composition=n('section',null,'wide equipment-container-section container-concept-content'),toolbar=n('div',null,'container-concept-toolbar'),searchWrap=n('div',null,'container-concept-search'),searchBox=n('input'),list=n('div',null,'container-concept-list');
 searchBox.type='search';searchBox.placeholder='Buscar equipo o accesorio…';searchBox.value=initialQuery;searchBox.setAttribute('aria-label','Buscar en la agrupación');searchWrap.append(recordIcon('search'),searchBox);
 const clear=b('Limpiar filtro','container-concept-clear',()=>{activeFilter='total';searchBox.value='';drawComposition()});toolbar.append(searchWrap,clear);composition.append(toolbar,list);root.append(composition);composition.addEventListener('pointerdown',closeQr);searchBox.oninput=drawComposition;
 function drawComposition(){
  const query=normalize(searchBox.value.trim());
  const visible=items.filter(p=>matchHealth(p,activeFilter)&&(!query||normalize([p.name,p.code,p.brand_model,kitLocation(p)].filter(Boolean).join(' ')).includes(query)));
  const titles={total:'Contenido de la agrupación',available:'Equipos disponibles',issue:'Equipos con antecedentes de incidencia',repair:'Equipos inactivos'};
  const empty={total:'No hay equipos asignados.',available:'No hay equipos disponibles.',issue:'No hay equipos con antecedentes de incidencia.',repair:'No hay equipos inactivos.'};
  for(const tile of metrics.children)tile.setAttribute('aria-pressed',String(tile.dataset.health===activeFilter));
  const tree=kitCompositionTree({members:activeFilter==='total'&&!query?[...nested].map(id=>({kind:'container',id})):[]},visible.map(p=>({p,quantity:activeFilter==='available'?groupingAvailable(p):p.quantity-p.retired})),c,{expandGroups:activeFilter!=='total'||!!query,showStatus:true,emptyMessage:query?'No hay equipos que coincidan con la búsqueda.':empty[activeFilter],onItem:(p,trigger)=>showQuickPreview(p,null,trigger),onGroup:(p,group,trigger)=>showQuickPreview(p,group,trigger)});
  list.replaceChildren(n('h3',titles[activeFilter]),tree);clear.disabled=activeFilter==='total'&&!searchBox.value;
 }
 const verification=n('section',null,'wide equipment-container-section grouping-guided-verification');root.append(verification);
 function expected(p){return Math.max(0,p.quantity-p.retired);}
 function moveVerification(index){verificationIndex=Math.max(0,Math.min(items.length-1,index));differenceMode=false;draftCount=0;drawVerification();}
 function confirmCount(p,value){if(!canVerify||busy)return;counts.set(p.id,value);differenceMode=false;if(verificationIndex<items.length-1)moveVerification(verificationIndex+1);else drawVerification();}
 function drawVerification(){
  verification.replaceChildren();
  const checked=counts.size,differences=items.filter(p=>counts.has(p.id)&&counts.get(p.id)!==expected(p)).length,progress=n('div',null,'guided-verify-progress'),label=n('div',null,'guided-verify-progress-label'),track=n('div',null,'guided-verify-track'),fill=n('span');
  label.append(n('strong','Progreso de verificación'),n('span',checked+' de '+items.length+' comprobados'));track.append(fill);fill.style.width=(items.length?checked/items.length*100:0)+'%';progress.append(label,track,n('small',checked-differences+' coinciden · '+differences+' diferencias · '+(items.length-checked)+' pendientes'));verification.append(progress);
  if(!items.length){verification.append(sectionEmpty('No hay equipos asignados.'));return;}
  if(!canVerify){verification.append(sectionEmpty('No tienes permiso para registrar verificaciones.'));return;}
  const p=items[verificationIndex],amount=expected(p),nav=n('div',null,'guided-verify-nav'),prev=b('‹','',()=>moveVerification(verificationIndex-1)),next=b('›','',()=>moveVerification(verificationIndex+1));prev.disabled=verificationIndex===0;next.disabled=verificationIndex===items.length-1;prev.setAttribute('aria-label','Equipo anterior');next.setAttribute('aria-label','Equipo siguiente');nav.append(prev,n('strong','Equipo '+(verificationIndex+1)+' de '+items.length),next);
  const hero=n('div',null,'guided-verify-hero'),pic=hasPhoto(p)?b('','guided-verify-photo guided-verify-photo-open',()=>openGuidedPhoto(p,pic)):n('span',null,'guided-verify-photo'),copy=n('div',null,'guided-verify-copy'),expectedRow=n('div',null,'guided-verify-expected');pic.append(photo(p));if(hasPhoto(p)){pic.setAttribute('aria-label','Ampliar fotografía de '+p.name);pic.title='Ampliar fotografía';const zoomIcon=recordIcon('search');zoomIcon.classList.add('guided-photo-zoom-icon');pic.append(zoomIcon);}expectedRow.append(n('span','Cantidad esperada'),groupingQuantityBadge(amount));copy.append(n('h3',p.name),n('small',[p.code,p.shelf||c.shelf].filter(Boolean).join(' · ')),expectedRow,n('small','En almacén: '+p.on_hand));if(counts.has(p.id))copy.append(n('span',counts.get(p.id)===amount?'✓ Confirmado':'Cantidad confirmada: '+counts.get(p.id),'guided-verify-recorded'));hero.append(pic,copy);
  const actions=n('div',null,'guided-verify-actions'),match=b('Coincide','guided-verify-match',()=>confirmCount(p,amount));match.prepend(recordIcon('check'));const difference=b('Diferencia','guided-verify-difference',()=>{differenceMode=true;draftCount=counts.has(p.id)?counts.get(p.id):amount;drawVerification()});difference.prepend(recordIcon('warning'));actions.append(match,difference);
  verification.append(nav,hero,actions);
  if(differenceMode){const counter=n('div',null,'guided-verify-counter'),stepper=n('div',null,'guided-verify-stepper'),value=n('strong',String(draftCount)),minus=b('−','',()=>{draftCount=Math.max(0,draftCount-1);updateDraft()}),plus=b('+','',()=>{draftCount=Math.min(99999,draftCount+1);updateDraft()}),confirm=b('Confirmar cantidad','primary',()=>confirmCount(p,draftCount));minus.setAttribute('aria-label','Reducir cantidad contada');plus.setAttribute('aria-label','Aumentar cantidad contada');function updateDraft(){value.textContent=String(draftCount);minus.disabled=draftCount===0;plus.disabled=draftCount===99999;}stepper.append(minus,value,plus);counter.append(n('span','Cantidad encontrada'),stepper,confirm);verification.append(counter);updateDraft();}
  const jump=b(checked===items.length?'Todos los equipos comprobados':'Siguiente pendiente ›','guided-verify-next',()=>{const index=items.findIndex((x,i)=>i>verificationIndex&&!counts.has(x.id));const fallback=items.findIndex(x=>!counts.has(x.id));if(index>=0||fallback>=0)moveVerification(index>=0?index:fallback)});jump.disabled=checked===items.length;verification.append(jump);
  $('save').disabled=checked!==items.length;
 }
 const footer=form.querySelector('footer'),save=$('save'),cancel=$('cancel');
 const actions=n('div',null,'equipment-container-footer-actions');
 const print=b('Imprimir inventario','equipment-container-action container-action-print',()=>printSheet(c));print.prepend(recordIcon('detail'));
 actions.append(print);
 let edit=null;if(manage()){edit=b('Editar agrupación','equipment-container-action container-action-edit',()=>{if(!busy)editGroupingMembers(c,activeFilter,searchBox.value)});edit.prepend(recordIcon('tool'));actions.append(edit);}
 const verify=b('Verificar inventario','equipment-container-action container-action-verify',()=>{if(!busy)setVerification(verification.hidden)});verify.prepend(recordIcon('check'));verify.setAttribute('aria-expanded','false');actions.append(verify);
 footer.insertBefore(actions,cancel);
 function setVerification(active){
  dialog.classList.toggle('equipment-container-verifying',active);cancel.hidden=active;
  if(active)save.replaceChildren(recordIcon('check'),document.createTextNode(' Registrar verificación'));
  composition.hidden=active;metrics.hidden=active;verification.hidden=!active;closeQr();
  print.hidden=active;if(edit)edit.hidden=active;
  verify.replaceChildren(recordIcon(active?'return':'check'),document.createTextNode(active?' Volver al inventario':' Verificar inventario'));
  verify.setAttribute('aria-expanded',String(active));
  submitAction=active&&canVerify?registerVerification:null;save.hidden=!submitAction;if(active)drawVerification();else save.disabled=false;
  $('form-error').textContent='';root.scrollTop=0;
 }
 function showQuickPreview(p,group,trigger){
  if(busy||kitPreviewReturn)return;
  closeQr();
  const original=[...root.children].map(el=>[el,el.hidden]),title=$('dialog-title'),oldTitle=[...title.childNodes],oldCancel=[...cancel.childNodes],oldClose=$('close').getAttribute('aria-label'),error=$('form-error'),oldError=error.hidden,oldSave=save.hidden,oldActions=actions.hidden;
  const pane=groupingQuickPreview(p,group);
  for(const [el] of original)el.hidden=true;
  root.append(pane);actions.hidden=true;save.hidden=true;error.hidden=true;setGroupingPreviewTitle(title,p,group);
  cancel.replaceChildren(recordIcon('return'),document.createTextNode(' Volver a la agrupación'));$('close').setAttribute('aria-label','Volver a la agrupación');dialog.classList.add('kit-product-preview-mode');
  kitPreviewReturn=()=>{kitPreviewReturn=null;pane.remove();for(const [el,hidden] of original)el.hidden=hidden;actions.hidden=oldActions;save.hidden=oldSave;error.hidden=oldError;title.replaceChildren(...oldTitle);cancel.replaceChildren(...oldCancel);$('close').setAttribute('aria-label',oldClose||'Cerrar');dialog.classList.remove('kit-product-preview-mode');trigger?.focus({preventScroll:true});};
  cancel.focus();
 }
 setVerification(false);drawComposition();
}
function containersView(includeKits=true){
 if(includeKits)operationalKits();
 const selected=container(selectedContainer);selectedContainer=null;
 const picker=select([['','Seleccionar agrupación'],...data.containers.map(c=>[c.id,containerDisplay(c)])],'',v=>{const c=container(v);picker.value='';if(c)openContainerDetail(c);});picker.setAttribute('aria-label','Seleccionar agrupación');
 const results=n('div'),state=groupingFilters.maletas;
 function draw(){
  const groups=data.containers.filter(c=>includeKits||['maleta','guacal'].includes(c.kind)).filter(c=>{
   const linked=item(c.equipment_item_id),members=contents(c);
   return groupingMatches(state,[containerDisplay(c),c.location,c.shelf,containerNames[c.kind]],linked?[linked,...members]:members);
  });
  results.replaceChildren(physicalContainerCards(groups));
 }
 const controls=groupingToolbar('maletas',draw,()=>editContainer(),'＋ Nueva agrupación');controls.insertBefore(picker,controls.children[1]);content.append(controls,results);draw();
 if(selected)openContainerDetail(selected);
}
function editOrder(initialKit,direct=false){
 const loose=new Map();
 const chosen=new Set(typeof initialKit==='string'?[initialKit]:[]),root=showDialog(direct?'Nueva salida':'Nuevo pedido de tecnología',async()=>{
  const lines=manualLines(),expected=expanded();
  if(direct&&lines.length!==wrap.querySelector('.line-list').children.length)throw Error('Selecciona los equipos de todas las filas.');
  if(!expected.length)throw Error('Agrega equipos o kits.');
  if((direct||chosen.size)&&expected.some(x=>!item(x.item_id)||x.quantity>available(item(x.item_id))))throw Error('Hay equipos sin disponibilidad suficiente. Revisa el pedido.');
  const payload={...values(),lines,kit_ids:[...chosen],expected_lines:expected};delete payload.order_item;
  if(direct){payload.verified=verified.checked;payload.receivers=Object.fromEntries(expected.filter(x=>receivers.has(x.item_id)).map(x=>[x.item_id,receivers.get(x.item_id)]));if(!verified.checked)throw Error('Confirma la verificación de entrega.');}
  await mutate(direct?'direct_out':'order',null,payload);
 });
 field(root,'Proyecto','project','','text',{required:true});field(root,'Responsable','responsible','','text',{required:true});field(root,direct?'Fecha de salida':'Fecha del pedido','requested_on',today(),'date',{required:true,readonly:direct});field(root,'Fecha prevista de devolución','due_on','','date',{required:direct,min:direct?today():undefined});
 const wrap=n('div',null,'wide'),kitList=n('div',null,'kit-order-options'),lines=n('div',null,'line-list'),preview=n('div',null,'kit-order-preview'),receivers=new Map(),verified=n('input');verified.type='checkbox';verified.required=direct;
 function manualLines(){if(!direct)return [...loose].map(([item_id,quantity])=>({item_id,quantity}));return [...lines.children].map(row=>({item_id:row.querySelector('[name=order_item]').value,quantity:Number(row.querySelector('input[type=number]').value)})).filter(x=>x.item_id);}
 function expanded(){const totals=new Map();for(const x of manualLines())totals.set(x.item_id,(totals.get(x.item_id)||0)+x.quantity);for(const id of chosen){const kit=(data.kits||[]).find(k=>k.id===id);if(kit)for(const {p,quantity} of kitContents(kit))totals.set(p.id,(totals.get(p.id)||0)+quantity);}return [...totals].sort(([a],[b])=>a.localeCompare(b)).map(([item_id,quantity])=>({item_id,quantity}));}
 function drawPreview(){preview.replaceChildren(n('h3',direct?'Equipos de la salida':'Contenido del pedido'));const rows=expanded();if(direct)verified.checked=false;if(rows.length)preview.append(table(['Equipo','Cantidad','Disponible','Estado',...(direct?['Recibe / especialidad']:[])],rows.map(x=>{const p=item(x.item_id),label=n('div',null,'equipment-order-condition-copy');label.append(n('strong',p?.name||'Equipo'));const note=equipmentConditionNote(p);if(note){const details=n('details');details.append(n('summary',equipmentHistoryLabel(p)||'Observaciones de estado'),note);label.append(details);}const cells=[label,x.quantity,available(p),x.quantity<=available(p)?'Disponible':'Insuficiente'];if(direct){const receiver=n('input');receiver.placeholder='Responsable general';receiver.value=receivers.get(x.item_id)||'';receiver.oninput=()=>receivers.set(x.item_id,receiver.value);cells.push(receiver);}return cells;})));else preview.append(n('p','Selecciona un kit o equipo.','muted'));}
 if(direct)for(const k of data.kits||[]){const label=n('label',null,'kit-order-option'),check=n('input');check.type='checkbox';check.checked=chosen.has(k.id);check.onchange=()=>{if(check.checked)chosen.add(k.id);else chosen.delete(k.id);drawPreview();};label.append(check,n('span',k.name+' · '+kitContents(k).length+(kitContents(k).length===1?' referencia':' referencias')));kitList.append(label);}
 function add(){const row=n('div',null,'ops-order-line'),slot=n('div'),qty=n('input');equipmentChoice(slot,'Equipo','order_item','',[['','Seleccionar equipo'],...data.items.filter(p=>p.retired<p.quantity).map(p=>[p.id,p.name+' · '+available(p)+' disponibles'])],drawPreview);qty.type='number';qty.min=1;qty.step=1;qty.required=true;qty.value=1;qty.setAttribute('aria-label','Cantidad');qty.oninput=drawPreview;row.append(slot,qty,b('×','',()=>{row.remove();drawPreview();}));lines.append(row);drawPreview();}
 if(direct)wrap.append(n('h3','Kits operativos'),kitList,n('h3','Equipos adicionales'),lines,b('＋ Agregar equipo','',add),preview);root.append(wrap);if(direct){const check=n('label',null,'ops-check wide');check.append(verified,n('span','Confirmo que comprobé cantidades, accesorios, estado y funcionamiento con quienes reciben los medios.'));root.append(check);field(root,'Observaciones de entrega','notes','','textarea',{wide:true});$('save').textContent='Registrar salida';}if(direct){drawPreview();return;}
 const info=n('section',null,'wide po-info'),review=n('section',null,'wide po-review'),summary=n('p'),find=n('input');
 info.append(...[...root.children].filter(x=>x!==wrap));
 info.querySelector('[name=project]').placeholder='Ej. Sesión de fotos en el Vedado';
 info.querySelector('[name=responsible]').placeholder='Nombre de quien coordina';
 $('dialog-title').textContent='Nuevo pedido';
 review.append(summary,preview);
 const tabs=n('div',null,'pick-tabs'),list=n('div',null,'pick-list'),head=n('div',null,'pick-head');
 const kits=(data.kits||[]).map(k=>({k,parts:kitContents(k)}));
 const stock=data.items.filter(p=>p.quantity>p.retired);
 let mode=0,limit=10;
 find.type='search';find.setAttribute('aria-label','Buscar en el catálogo');
 find.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find.blur();}};
 find.oninput=()=>{limit=10;draw();};
 const labels=['Kits','Equipos','Mi selección'];
 const buttons=labels.map((label,i)=>b(label,'',()=>{mode=i;limit=10;find.value='';root.scrollTop=0;draw();}));
 tabs.append(...buttons);head.append(tabs,find);wrap.classList.add('po-pick');wrap.replaceChildren(head,list);
 function row(p,title,sub){
  const card=n('div',null,'pick-row'),copy=n('div',null,'pick-copy'),thumb=n('div',null,'pick-thumb');
  if(p&&hasPhoto(p))thumb.append(photo(p,true,true));else thumb.append(recordIcon('container'));
  copy.append(n('strong',title),n('small',sub));card.append(thumb,copy);return card;
 }
 function draw(){
  $('form-error').textContent='';
  buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===mode)));
  buttons[2].textContent='Mi selección ('+(chosen.size+loose.size)+')';
  find.hidden=mode===2;find.placeholder=mode===0?'Buscar kit o contenido':'Buscar nombre o código';
  const q=normalize(find.value.trim()),match=p=>normalize([p.name,p.code,p.category,p.brand_model].join(' ')).includes(q);
  const groups=mode===1?[]:kits.filter(({k,parts})=>mode===2?chosen.has(k.id):!q||match(k)||parts.some(x=>match(x.p)));
  const singles=mode===0?[]:stock.filter(p=>mode===2?loose.has(p.id):!q||match(p));
  list.replaceChildren();
  const total=groups.length+singles.length;
  for(const {k,parts} of groups.slice(0,limit)){
   const on=chosen.has(k.id),card=row(hasPhoto(k)?k:parts.find(x=>hasPhoto(x.p))?.p,k.name,parts.length+(parts.length===1?' referencia':' referencias'));
   const action=b(on?'Quitar':'+ Añadir',on?'picked':'',()=>{if(on)chosen.delete(k.id);else chosen.add(k.id);draw();});
   action.disabled=!parts.length&&!on;
   const details=n('details');details.append(n('summary','Ver contenido'));
   details.ontoggle=()=>{if(details.open&&details.children.length===1)for(const x of parts)details.append(n('div',x.quantity+' × '+x.p.name));};
   card.append(action,details);list.append(card);
  }
  for(const p of singles.slice(0,Math.max(0,limit-groups.length))){
   const qty=loose.get(p.id)||0,card=row(p,p.name,[p.code,available(p)+' disponibles'].filter(Boolean).join(' · '));
   function set(v){if(v)loose.set(p.id,v);else loose.delete(p.id);draw();}
   if(!qty)card.append(b('+ Añadir','',()=>set(1)));
   else{
    const step=n('div',null,'pick-qty'),minus=b('−','',()=>set(qty-1)),plus=b('+','',()=>set(qty+1));
    minus.setAttribute('aria-label','Restar '+p.name);plus.setAttribute('aria-label','Sumar '+p.name);
    step.append(minus,n('strong',qty),plus);card.append(step);
   }
   list.append(card);
  }
  if(total>limit)list.append(b('Mostrar más','',()=>{limit+=10;draw();}));
  if(!total)list.append(n('p',mode===2?'Tu selección está vacía. Añade un kit o un equipo.':'Sin resultados. Prueba con otro nombre.','muted'));
 }
 function reviewItems(){
  preview.replaceChildren();
  for(const x of expanded()){
   const p=item(x.item_id),card=row(p,p.name,available(p)+' disponibles');
   card.append(n('strong','× '+x.quantity));
   if(x.quantity>available(p))card.append(n('small','Disponibilidad insuficiente','pick-warning'));
   const note=equipmentConditionNote(p);
   if(note){const details=n('details');details.append(n('summary','Estado del equipo'),note);card.append(details);}
   preview.append(card);
  }
 }
 draw();
 const style=n('style',`
 #editor:has(.po-info){width:min(540px,94vw)!important;max-height:92dvh!important;overflow:auto;background:linear-gradient(140deg,#ffffff12,transparent),rgba(13,21,32,.69)!important;backdrop-filter:blur(26px) saturate(145%);-webkit-backdrop-filter:blur(26px) saturate(145%);border:1px solid #ffffff38!important;border-radius:22px!important;color:white}
 #editor:has(.po-info) :is(#form,#fields,.dialog-head,footer){background:transparent!important}
 #editor:has(.po-info) [hidden]{display:none!important}
 #editor:has(.po-info) .equipment-wizard-progress{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:5px}
 #editor:has(.po-info) .equipment-wizard-step{padding:6px 3px!important;min-width:0;gap:5px;justify-content:center}
 #editor:has(.po-info) .equipment-wizard-step small{font-size:12px!important}
 #editor:has(.po-info) #fields{display:block!important;max-height:49dvh;overflow:auto}
 #editor .po-info{display:grid;grid-template-columns:1fr 1fr;gap:14px}
 #editor .po-info label{min-width:0}
 #editor .po-info label:nth-child(-n+2){grid-column:1/-1}
 #editor:has(.po-info) input:not([type=checkbox]){min-width:0;width:100%;background:#0003!important;border:1px solid #ffffff36!important;border-radius:12px!important;color:white;color-scheme:dark}
 #editor:has(.po-info) :is(button,.equipment-wizard-step,.equipment-wizard-progress){background:rgba(255,255,255,.065)!important;box-shadow:none!important;transform:none!important;color:white!important;border:1px solid #ffffff25!important;text-shadow:none!important}
 #editor:has(.po-info) .equipment-wizard-progress{padding:0!important;border:0!important;background:transparent!important}
 #editor:has(.po-info) .equipment-wizard-step{flex-direction:row!important;min-height:34px!important;border:none!important;background:transparent!important;border-radius:0!important;border-bottom:2px solid #ffffff15!important}
 #editor:has(.po-info) .equipment-wizard-step :is(span,small){color:inherit!important;background:none!important;border:none!important;box-shadow:none!important;width:auto;height:auto}
 #editor:has(.po-info) .equipment-wizard-step:after,#editor:has(.po-info) .equipment-wizard-step:before{display:none!important}
 #editor:has(.po-info) :is(.active,button[aria-pressed=true],button.primary){color:#ffe465!important;border-color:#ffdf5559!important;background:#ffde5412!important}
 #editor:has(.po-info) .done,#editor .po-pick .picked{color:#96edc8!important}
 #editor:has(.po-info) #fields{max-height:min(56dvh,calc(92dvh - 235px));min-height:115px}
 #editor .pick-head{position:sticky;top:0;z-index:2;background:#151f2de8;backdrop-filter:blur(20px);padding:6px;border-radius:15px}
 #editor .pick-tabs{display:grid;grid-template-columns:1fr 1.15fr 1.85fr;gap:4px}
 #editor .po-pick button{min-height:38px;padding:5px 9px;font-size:13px;border-radius:11px}
 #editor .pick-tabs button{padding:4px 1px;min-width:0;white-space:nowrap;font-size:clamp(11px,3.2vw,13px)}
 #editor .pick-head input{margin-top:6px;font-size:14px}
 #editor .pick-row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:6px 10px;margin:7px 0;padding:10px;background:#ffffff0b;border:1px solid #ffffff1c;border-radius:15px;font-size:14px;overflow-wrap:anywhere}
 #editor .pick-thumb{display:grid;place-items:center;width:44px;height:44px;border-radius:10px;background:#ffffff0d}
 #editor .pick-thumb svg{width:22px;height:22px}
 #editor .pick-thumb img{width:44px;height:44px;object-fit:contain}
 #editor .pick-copy small{display:block;color:#bbc9d9;margin-top:3px}
 #editor .pick-row :is(details,.pick-warning){grid-column:2/-1;font-size:12px;color:#ffdf76}
 #editor .pick-row summary{cursor:pointer;padding:4px 0;color:#c7ddf9}
 #editor .pick-row details div{padding:4px 0;color:white}
 #editor .pick-qty{display:flex;align-items:center;gap:7px}
 #editor .pick-qty button{min-width:34px}
 #editor .po-review{overflow-wrap:anywhere}
 @media(max-width:365px){#editor .pick-row{grid-template-columns:minmax(0,1fr) auto}#editor .pick-thumb{display:none}#editor .pick-row details{grid-column:1/-1}}
 #editor:has(.po-info) footer{flex-wrap:wrap;gap:6px}
 @media(max-width:440px){#editor:has(.po-info) footer button{padding:8px;font-size:12px}#editor .po-info{grid-template-columns:1fr}#editor:has(.po-info) .equipment-wizard-step{flex-direction:column}}
 `);
 root.replaceChildren(style,info,wrap,review);
 $('save').textContent='Crear pedido';
 activeEquipmentWizard=startEquipmentWizard(root,[info,wrap,review],index=>{
  if(index===0){
   const v=values();
   if(v.due_on&&v.due_on<v.requested_on)throw Error('La devolución debe ser igual o posterior a la fecha del pedido.');
   summary.textContent=[v.project,v.responsible,v.requested_on.split('-').reverse().join('/'),v.due_on?'Devolución '+v.due_on.split('-').reverse().join('/'):''].filter(Boolean).join(' · ');
  }
  if(index===1){
   if(!expanded().length)throw Error('Selecciona un kit o agrega un equipo.');
   reviewItems();
  }
 },{labels:['Proyecto','Equipos','Resumen'],descriptions:['Completa los datos de la producción.','Añade un kit completo o elige equipos sueltos.','Revisa las cantidades antes de crear el pedido.']});
}
let orderCategory='',orderSort='recent',orderView='list';
function ordersView(){
 const wrap=n('section',null,'po'),bar=n('div',null,'po-bar'),nav=n('div',null,'po-nav'),tools=n('div',null,'po-tools'),panel=n('div',null,'po-panel'),results=n('div',null,'equipment-order-results');
 const style=n('style',`
 #content .po{width:100%;min-width:0;grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin:10px 0;color:#fff}
 #content .po [hidden]{display:none!important}
 #content .po-bar,#content .po-tools,#content .po-nav{display:flex;align-items:center;gap:6px;min-width:0}
 #content .po-bar{justify-content:space-between;flex-wrap:wrap}
 #content .po-nav{gap:0;border-bottom:1px solid #ffffff20}
 #content .po .po-nav button,#content .po .po-tools button{font:600 13px system-ui;display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;min-height:39px;width:auto;padding:0 12px;border:0;background:transparent;color:#cbd1db;box-shadow:none;transform:none}
 #content .po .po-nav button{border-radius:0;border-bottom:2px solid transparent}
 #content .po .po-nav button[aria-pressed=true]{color:#ffda03;border-color:currentColor}
 #content .po-nav span{border-radius:12px;background:#ffffff15;font-size:11px;padding:2px 6px}
 #content .po .po-tools button{border-radius:13px;background:#ffffff10;border:1px solid #ffffff20;width:40px;padding:0;color:white}
 #content .po :is(.po-tools,.po-panel) button{
  background:rgba(10,19,30,.32)!important;color:#fff!important;border:1px solid rgba(255,255,255,.22)!important;border-radius:12px!important;
  box-shadow:none!important;text-shadow:none!important;transform:none!important;filter:none!important;appearance:none;
  -webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);transition:background-color .16s,border-color .16s!important
 }
 #content .po :is(.po-tools,.po-panel) button:is(:hover,:active,[aria-expanded=true],.filtered){background:rgba(255,255,255,.16)!important;border-color:#ffffff73!important}
 #content .po :is(.po-tools,.po-panel) button:focus-visible{outline:2px solid white;outline-offset:2px}
 #content .po :is(.po-tools,.po-panel) button::before,#content .po :is(.po-tools,.po-panel) button::after{content:none!important}
 #content .po-tools input,#content .po-panel :is(input,select){width:100%;min-width:0;height:40px;min-height:40px;border-radius:12px;font-size:14px;background:rgba(10,19,30,.32)!important;color:white;border:1px solid #ffffff26;padding:0 10px;color-scheme:dark}
 #content .po-tools input{width:225px;flex:1}
 #content .po-panel{display:flex;gap:9px;align-items:end;flex-wrap:wrap;background:linear-gradient(115deg,#ffffff12,#ffffff03),rgba(12,20,31,.32)!important;backdrop-filter:blur(20px) saturate(150%);-webkit-backdrop-filter:blur(20px) saturate(150%);padding:12px;border-radius:16px;border:1px solid #ffffff35;box-shadow:inset 0 1px #ffffff14,0 5px 16px #0001}
 #content .po-panel label{flex:1 1 135px;font-size:12px;display:grid;gap:5px;color:#ced6df;min-width:0}
 #content .po-panel select option{background:#1b2532;color:white}#content .po-panel button{font-size:13px;min-height:40px}
 #content .po .equipment-order-card{padding:14px 16px;background:linear-gradient(115deg,#29313ad9,#161b24db);border-radius:18px;border:1px solid #ffffff21;backdrop-filter:blur(16px);overflow-wrap:anywhere}
 #content .po .equipment-order-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
 #content .po h3{font-size:17px;margin:0}
 #content .po .muted{font-size:13px;margin:4px 0;color:#c4ced9}
 #content .po summary{font-size:13px}
 #content .po details{min-width:0;overflow:auto}
 #content .po button:hover{filter:brightness(1.16)}
 @media(max-width:860px){#content .po-nav,#content .po-tools{width:100%}#content .po .po-nav button{flex:1;padding:0 2px;font-size:clamp(10px,3.05vw,13px);gap:3px}#content .po-nav span{padding:2px 4px;font-size:10px}#content .po-tools input{width:0;font-size:16px}#content .po-panel label{flex-basis:42%}}
 `);
 let group=['returns','overdue','delivered'].includes(status)?1:['history','returned','cancelled'].includes(status)?2:0;
 let state=['requested','preparing','overdue','returned','cancelled'].includes(status)?status:'',date='';
 const bucket=o=>pendingReturn(o)>0?1:['returned','cancelled','delivered'].includes(o.status)?2:0;
 const shortDay=d=>d?new Date(d+'T12:00:00').toLocaleDateString('es',{day:'numeric',month:'short',...(d.slice(0,4)!==today().slice(0,4)?{year:'numeric'}:{})}):'Sin fecha';
 const query=searchInput('Buscar pedido…',draw);
 const icon=(title,path,fn,cls='')=>{const el=b('',cls,fn);el.title=title;el.setAttribute('aria-label',title);el.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';return el;};
 const filters=icon('Filtros y vista','M3 7h4m4 0h10M3 17h10m4 0h4M7 4v6m10 4v6',()=>toggle('filters'));
 
 const plus=icon('Nueva solicitud','M12 4v16M4 12h16',()=>editOrder(),'po-plus');
 tools.append(query,filters);if(canOrder())tools.append(plus);
 bar.append(nav,tools);wrap.append(style,bar,panel,results);content.append(wrap);
 const labels=['Solicitudes','Salidas activas','Historial'];
 const buttons=labels.map((label,i)=>{const el=b(label,'',()=>{group=i;state='';status=['pending','returns','history'][group];toggle('');draw();});el.append(n('span'));nav.append(el);return el;});
 function reset(){status=['pending','returns','history'][group];state=date=search=orderCategory=query.value='';orderSort='recent';}
 function toggle(key){
  key=key&&panel.dataset.key===key?'':key;panel.dataset.key=key;panel.hidden=!key;panel.replaceChildren();
  filters.setAttribute('aria-expanded',String(key==='filters'));  if(!key)return;
  function fieldFor(label,el){const row=n('label',label);row.append(el);panel.append(row);}
  const day=n('input');day.type='date';day.value=date;day.onchange=()=>{date=day.value;draw();};fieldFor('Fecha del pedido',day);
  fieldFor('Estado',select([['','Todos'],...[[['requested','Solicitado'],['preparing','En preparación']],[['overdue','Vencidas'],['current','En plazo']],[['returned','Devuelto'],['cancelled','Cancelado']]][group]],state,v=>{state=v;status=['pending','returns','history'][group];draw();}));
  fieldFor('Categoría',select([['','Todas'],...categories.map(c=>[c,c])],orderCategory,v=>{orderCategory=v;draw();}));
  fieldFor('Orden',select([['recent','Más recientes'],['oldest','Más antiguos'],['due','Devolución'],['name','Proyecto A–Z']],orderSort,v=>{orderSort=v;draw();}));
  fieldFor('Vista',select([['list','Lista'],['cards','Tarjetas']],orderView,v=>{orderView=v;draw();}));
  panel.append(b('Limpiar','',()=>{reset();toggle('');draw();}));
 }
 wrap.addEventListener('keydown',e=>{if(e.key==='Escape')toggle('');});
 toggle('');
 function draw(){
  const source=data.orders;
  buttons.forEach((el,i)=>{el.lastChild.textContent=source.filter(o=>bucket(o)===i).length;el.setAttribute('aria-pressed',String(group===i));});
  filters.classList.toggle('filtered',!!(date||state||orderCategory));
  results.replaceChildren();results.classList.toggle('equipment-order-list',orderView==='list');
  const orders=source.filter(o=>{
   if(bucket(o)!==group||(date&&date!==o.requested_on))return false;
   const late=!!o.due_on&&o.due_on<today();
   const matchesStatus=!state||(state==='overdue'?late:state==='current'?!late:o.status===state);
   const items=o.lines.map(l=>item(l.item_id)).filter(Boolean);
   return matchesStatus&&groupingMatches({category:orderCategory,query:search},[o.project,o.responsible,...(o.kits||[]).map(k=>k.name)],items);
  }).sort((a,b)=>orderSort==='name'?String(a.project).localeCompare(String(b.project),'es'):orderSort==='due'?String(a.due_on||'9999').localeCompare(String(b.due_on||'9999')):orderSort==='oldest'?String(a.requested_on).localeCompare(String(b.requested_on)):String(b.requested_on).localeCompare(String(a.requested_on)));
  for(const o of orders){
   const card=n('article',null,'card equipment-order-card'),title=n('div',null,'equipment-order-heading'),copy=n('div');
   copy.append(n('h3',o.project),n('p',o.responsible+' · '+shortDay(o.requested_on)+(o.due_on&&o.due_on!==o.requested_on?' → '+shortDay(o.due_on):''),'muted'));if(o.kits?.length)copy.append(n('p','Kits: '+o.kits.map(k=>k.name).join(' · '),'muted'));title.append(copy,badge(orderNames[o.status]));card.append(title);
   const details=table(['Equipo','Solicitado','Entregado','Devuelto'],o.lines.map(l=>[item(l.item_id)?.name||'—',l.requested,l.delivered,l.returned]));
   if(orderView==='list'){const expand=n('details');expand.append(n('summary','Ver detalle · '+o.lines.length+(o.lines.length===1?' referencia':' referencias')),details);card.append(expand);}else card.append(details);
   const actions=n('div',null,'actions');
   if(manage()&&o.status==='requested')actions.append(b('Preparar y reservar','primary',()=>simpleAction('prepare',o.id)));
   if(manage()&&['requested','preparing'].includes(o.status)&&o.lines.every(l=>l.delivered===0))actions.append(b('Cancelar pedido','',()=>{if(confirm('¿Cancelar este pedido?'))simpleAction('cancel_order',o.id);}));
   if(manage()&&pendingReturn(o)>0)actions.append(b('Gestionar devolución','primary',()=>groupReturnDialog(o)));
   if(manage()&&['preparing','delivered'].includes(o.status))actions.append(b('▦ Escanear '+(o.status==='preparing'?'salida':'devolución'),'primary',()=>scanDialog(o)),b('Registrar manualmente','',()=>moveDialog(null,o)));
   actions.append(b('Ver salida','',()=>openOutgoing(o)));if(orderView==='list')card.querySelector('details').append(actions);else card.append(actions);results.append(card);
  }
  if(!orders.length)results.append(sectionEmpty('No hay pedidos en esta selección.'));
 }
 draw();
}
async function simpleAction(action,id,values={}){if(busy)return;busy=true;try{await mutate(action,id,values);await load(true);}catch(e){$('message').textContent=e.message||'No se pudo realizar la operación.';}finally{busy=false;}}
function movementTable(list){return table(['Fecha','Movimiento','Equipo','Cantidad','Proyecto / responsable','Observaciones'],list.map(m=>[new Date(m.occurred_at).toLocaleString('es-CU'),moveNames[m.kind],item(m.item_id)?.name||'—',m.quantity,[m.project,m.responsible].filter(Boolean).join(' · '),m.notes]));}
function movesView(){content.append(heading('Histórico de movimientos'));content.append(data.movements.length?movementTable(data.movements):sectionEmpty('Todavía no hay movimientos.'));}
function moveDialog(p,o){
  const root=showDialog('Registrar movimiento',async()=>{
    const v=values(),id=p?.id||v.item_id;delete v.item_id;
    if(!id)throw Error('Selecciona el equipo.');
    if(!o&&v.kind==='out'){
      const lines=[{item_id:id,quantity:Number(v.quantity)}];
      if(!v.project.trim()||!v.responsible.trim()||!v.due_on||!verified.checked)throw Error('Completa proyecto, responsable, fecha prevista y comprobación.');
      await mutate('direct_out',null,{project:v.project,responsible:v.responsible,requested_on:today(),due_on:v.due_on,lines,receivers:{[id]:v.received_by},notes:v.notes,verified:true});
    }else{
      const group=o?.id||(v.kind==='return'?v.return_order:'')||'';
      if(!o&&v.kind==='return'&&group==='__choose__')throw Error('Selecciona la salida correspondiente.');
      delete v.return_order;delete v.due_on;
      await mutate('move',id,{...v,order_id:group,replacement_value:v.kind==='retire'&&v.replacement_value==='yes'});
    }
  });
  dialog.classList.add('equipment-move-dialog');
  $('dialog-title').prepend(recordIcon('transfer'));
  let selection;
  if(p){
    selection=n('input');selection.type='hidden';selection.name='item_id';selection.value=p.id;root.append(selection);
  }else{
    const choices=o?o.lines.map(l=>[l.item_id,item(l.item_id)?.name||'—']):data.items.map(x=>[x.id,x.code+' · '+x.name]);
    selection=equipmentChoice(root,'Equipo','item_id','',[['','Seleccionar equipo'],...choices],()=>{updatePreview();updateReturnGroups();});
  }
  const preview=n('section',null,'equipment-move-preview wide');
  preview.hidden=true;root.append(preview);
  function updatePreview(){
    const current=p||item(selection.value);preview.hidden=!current;preview.replaceChildren();
    if(!current)return;
    const picture=n('div',null,'equipment-move-picture');picture.append(photo(current));
    const copy=n('div',null,'equipment-move-copy');
    copy.append(n('small',current.code),n('strong',current.name),badge('Disponible: '+available(current),available(current)>0?'good':'maintenance'));
    preview.append(picture,copy);const note=equipmentConditionNote(current);if(note){note.classList.add('wide','equipment-movement-condition');preview.append(note);}
  }
  updatePreview();
  const kinds=o?[o.status==='preparing'?'out':'return']:['out','return','retire'];
  const labels={out:'Salida',return:'Devolución',retire:'Baja'};
  const operations=n('div',null,'equipment-move-operations wide'),operationButtons=n('div',null,'equipment-move-segments');
  operationButtons.setAttribute('role','group');operationButtons.setAttribute('aria-label','Tipo de movimiento');
  const kind=n('input');kind.type='hidden';kind.name='kind';kind.value=kinds[0];
  operations.append(n('span','Tipo de movimiento','equipment-label'),kind,operationButtons);root.append(operations);
  field(root,'Cantidad','quantity',1,'number',{required:true,min:1,step:1});
  field(root,'Proyecto','project',o?.project||'');
  field(root,'Entrega / responsable','responsible',o?.responsible||'');
  field(root,'Recibe','received_by','');
  const due=field(root,'Fecha prevista de devolución','due_on','','date',{wide:true});
  const verified=n('input');verified.type='checkbox';const verification=n('label',null,'wide ops-check');verification.append(verified,n('span','Confirmo la verificación de cantidades, accesorios y funcionamiento en la entrega.'));root.append(verification);
  const returnGroup=n('div',null,'wide');root.append(returnGroup);
  function updateReturnGroups(){
    returnGroup.replaceChildren();if(o||kind.value!=='return')return;
    const id=p?.id||selection.value;if(!id)return;
    const groups=data.orders.filter(x=>x.lines.some(l=>l.item_id===id&&l.delivered>l.returned));
    const current=item(id),tracked=groups.reduce((s,x)=>s+x.lines.filter(l=>l.item_id===id).reduce((n,l)=>n+l.delivered-l.returned,0),0),legacy=current&&current.quantity-current.retired-current.on_hand-tracked>0;
    const choices=groups.map(x=>[x.id,x.project+' · '+orderCode(x)]);
    if(legacy||!groups.length)choices.push(['','Movimiento anterior sin grupo']);
    if(choices.length>1)choices.unshift(['__choose__','Seleccionar salida']);
    equipmentChoice(returnGroup,'Salida que se devuelve','return_order',choices[0][0],choices);
  }
  const replacement=equipmentChoice(root,'Reposición del valor (baja)','replacement_value','no',[['no','No'],['yes','Sí']]);
  const replacementControl=replacement.parentElement,replacementMenu=replacementControl.querySelector('details');
  field(root,'Observaciones / motivo de baja','notes','','textarea',{wide:true});
  function choose(value){
    kind.value=value;
    due.parentElement.hidden=verification.hidden=!!o||value!=='out';due.required=!o&&value==='out';verified.required=!o&&value==='out';returnGroup.hidden=!!o||value!=='return';updateReturnGroups();
    for(const button of operationButtons.children)button.setAttribute('aria-pressed',String(button.dataset.kind===value));
    replacementControl.hidden=value!=='retire';
    if(value!=='retire'){replacementMenu.open=false;replacementMenu.querySelector('[data-value="no"]').click();}
    const save=$('save');save.replaceChildren(recordIcon(value),n('span',value==='out'?'Registrar salida':value==='return'?'Registrar devolución':'Registrar baja'));
  }
  for(const value of kinds){
    const button=b('','equipment-move-operation',()=>choose(value));button.dataset.kind=value;
    button.append(recordIcon(value),n('span',labels[value]));operationButtons.append(button);
  }
  choose(kind.value);
}
function stopScan(){if(scanTick){clearTimeout(scanTick);scanTick=null;}if(scanStream){for(const track of scanStream.getTracks())track.stop();scanStream=null;}}
function scanDialog(o,identify=false){const root=showDialog('Escanear código',null),box=n('div',null,'wide scan'),video=n('video'),canvas=n('canvas'),msg=n('p','Enfoca el QR del equipo o introduce su código.','muted'),input=n('input');video.setAttribute('playsinline','');video.muted=true;video.hidden=true;canvas.hidden=true;input.placeholder='Código de equipo o maleta';const epoch=dialogEpoch;function found(code){const p=data.items.find(x=>x.code.toLowerCase()===code.toLowerCase());if(p){if(o&&!o.lines.some(l=>l.item_id===p.id)){msg.textContent='Este equipo no pertenece al pedido.';return;}if(identify)detailItem(p);else moveDialog(p,o);return;}const c=data.containers.find(x=>x.code.toLowerCase()===code.toLowerCase());if(c){if(o){stopScan();const choices=contents(c).filter(p=>o.lines.some(l=>l.item_id===p.id));box.replaceChildren(n('h3',c.name),n('p','Selecciona un componente para verificarlo.','muted'),...choices.map(p=>b(p.name,'',()=>moveDialog(p,o))));if(!choices.length)box.append(sectionEmpty('Ningún componente de este contenedor pertenece al pedido.'));return;}dialog.close();stopScan();selectedContainer=c.id;setTab('containers');return;}msg.textContent='Código no encontrado en el inventario.';}
async function camera(){try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Cámara no disponible en este navegador.');const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(epoch!==dialogEpoch||!dialog.open){stream.getTracks().forEach(t=>t.stop());return;}stopScan();scanStream=stream;video.srcObject=stream;video.hidden=false;await video.play();const context=canvas.getContext('2d',{willReadFrequently:true});async function tick(){if(!scanStream||epoch!==dialogEpoch||!dialog.open)return;if(video.readyState>=2&&video.videoWidth){const scale=Math.min(1,640/video.videoWidth);canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);context.drawImage(video,0,0,canvas.width,canvas.height);const pixels=context.getImageData(0,0,canvas.width,canvas.height);const qr=window.jsQR?.(pixels.data,pixels.width,pixels.height,{inversionAttempts:'dontInvert'});if(qr?.data){stopScan();video.hidden=true;found(qr.data);return;}}scanTick=setTimeout(tick,150);}tick();}catch(e){msg.textContent='No se pudo activar la cámara. Puedes introducir el código manualmente.';stopScan();}}box.append(video,canvas,msg,b('Activar cámara','primary',camera),input,b('Buscar código','',()=>found(input.value.trim())));input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();found(input.value.trim());}};root.append(box);}
function incidentSolution(root,value='',required=false){
  const solution=field(root,'Solución y medida adoptada','solution',value,'textarea',{wide:true,required});
  solution.rows=4;
  solution.placeholder='Describe la medida tomada: reparación, reposición del equipo, aplicación o no de responsabilidad material y motivo. Si está pendiente, indica qué falta por decidir.';
  const guidance=n('p','Consulta el protocolo correspondiente antes de decidir. Deja constancia de la solución, si procede responsabilidad material, si se repondrá el equipo y qué medida se acordó. Si aún no se ha decidido, registra el seguimiento pendiente.','equipment-incident-guidance');
  solution.parentElement.insertBefore(guidance,solution);
  return solution;
}
const incidentOutcomes={active:[['reviewed','Revisado y funcional'],['repaired','Reparado y funcional'],['cosmetic','Funcional con afectación estética'],['limitations','Funcional con limitaciones temporales'],['preventive','Pendiente de reparación preventiva'],['economic','Pendiente de reposición de su valor'],['accessory','Pendiente de reposición de un accesorio']],inactive:[['diagnosis','Pendiente de diagnóstico técnico'],['repair','Pendiente de reparación'],['repairing','En proceso de reparación'],['spare','Pendiente de adquisición de repuesto'],['replacement','Pendiente de reposición del equipo'],['economic','Pendiente de reposición de su valor'],['retirement','Pendiente de aprobación de baja'],['retired','Baja definitiva']]};
const incidentNoFollow=new Set(['reviewed','repaired','cosmetic','retired']);
// Evidence keeps the original framing and aspect ratio (unlike catalog photos).
const evidenceUploadLimit=5,evidenceByteLimit=200*1024;
async function compressIncidentEvidence(file){
 if(!file||file.size>30*1024*1024||file.type&&!file.type.startsWith('image/'))throw Error('Selecciona una fotografía válida de hasta 30 MB.');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('No se pudo leer la fotografía. Usa una imagen JPEG, PNG o WebP.'));img.src=url;});
  const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h)throw Error('La fotografía no tiene dimensiones válidas.');
  let side=Math.min(1600,Math.max(w,h));const canvas=n('canvas');
  while(side>=1){
   const scale=Math.min(1,side/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar la fotografía.');
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.85,.76,.66,.56,.46]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(!blob||blob.type!=='image/jpeg')throw Error('No se pudo comprimir la fotografía.');
    if(blob.size<=evidenceByteLimit){const content=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('No se pudo preparar la evidencia.'));reader.readAsDataURL(blob);});if(!safePhoto(content))throw Error('Fotografía no válida.');return {filename:(file.name||'Evidencia').replace(/\.[^.]+$/,'')+'.jpg',content};}
   }
   if(side<=320)break;side=Math.max(320,Math.floor(side*.8));
  }
  throw Error('No se pudo reducir la fotografía a 200 KB. Intenta otra imagen.');
 }finally{URL.revokeObjectURL(url);}
}
const pendingIncidentEvidence=new WeakSet();
function incidentEvidenceInput(root,list,multiple=true){
 const wrap=n('section',null,'wide incident-evidence-picker'),title=n('strong','Evidencias fotográficas (opcional)'),gallery=n('input'),camera=n('input'),feedback=n('p','','muted'),actions=n('div',null,'incident-evidence-actions'),preview=n('div',null,'incident-evidence-grid');
 for(const input of [gallery,camera]){input.type='file';input.accept='image/*';input.hidden=true;}gallery.multiple=multiple;camera.setAttribute('capture','environment');gallery.setAttribute('aria-label','Seleccionar fotografías de evidencia');camera.setAttribute('aria-label','Tomar fotografía de evidencia');feedback.setAttribute('role','status');
 const limit=multiple?evidenceUploadLimit:1;
 const selectPhoto=b('Galería','',()=>gallery.click()),takePhoto=b('Tomar foto','',()=>camera.click());selectPhoto.prepend(recordIcon('gallery'));takePhoto.prepend(recordIcon('camera'));actions.append(selectPhoto,takePhoto);
 const header=n('div',null,'incident-evidence-header'),counter=n('span',null,'incident-evidence-count');header.append(title,counter);
 wrap.append(header,preview,actions,gallery,camera,feedback);root.append(wrap);
 function render(){preview.replaceChildren();counter.textContent=list.length+' de '+limit;preview.classList.toggle('is-empty',!list.length);if(!list.length){const empty=n('div',null,'incident-evidence-empty');empty.append(recordIcon('gallery'),n('span','Sin fotografías'));preview.append(empty);}for(const [index,f] of list.entries()){const card=n('div',null,'incident-evidence-card'),image=n('img'),remove=b('×','incident-evidence-remove',()=>{list.splice(index,1);render();feedback.textContent=summary();});image.src=f.content;image.alt=f.filename;remove.setAttribute('aria-label','Quitar foto '+(index+1));remove.disabled=pendingIncidentEvidence.has(list);card.append(image,remove);preview.append(card);}selectPhoto.disabled=takePhoto.disabled=pendingIncidentEvidence.has(list)||list.length>=limit;}
 function summary(){return 'Puedes añadir hasta '+limit+' '+(limit===1?'foto.':'fotos.');}
 async function addFiles(files){
  if(!files.length||pendingIncidentEvidence.has(list))return;
  if(files.length>limit-list.length){feedback.textContent='Puedes añadir '+(limit-list.length)+' fotografía(s) más. Quita una si necesitas reemplazarla.';return;}
  pendingIncidentEvidence.add(list);gallery.setCustomValidity('Espera a que se compriman las fotografías.');render();
  const errors=[];
  try{for(const [index,file] of files.entries()){feedback.textContent='Comprimiendo fotografía '+(index+1)+' de '+files.length+'…';try{list.push(await compressIncidentEvidence(file));}catch(error){errors.push(error.message||'No se pudo preparar una fotografía.');}}}
  finally{pendingIncidentEvidence.delete(list);gallery.setCustomValidity('');render();feedback.textContent=errors.length?errors.join(' ')+' '+summary():summary();}
 }
 for(const input of [gallery,camera])input.onchange=()=>{const files=[...input.files];input.value='';void addFiles(files);};
 render();feedback.textContent=summary();return gallery;
}
function incidentDialog(p,existing=null,embedded=null){
 const draft={detected_on:existing?.detected_on||today(),project:existing?.project||'',responsible:existing?.responsible||'',problem:existing?.problem||'',solution:existing?.solution||'',existing_incident:existing?.id||null,operational_state:'',resulting_state:'',technical:false,economic:false,obligations:[],evidence:[]};
 if(embedded?.draft)Object.assign(draft,JSON.parse(JSON.stringify(embedded.draft)));
 let step=0,op=embedded?.draft?.operation_id||crypto.randomUUID();
 let root,errorBox,saveButton,hostFooter,popup,cancelButton;
 const finish=async(detection=false)=>{if(pendingIncidentEvidence.has(draft.evidence))throw Error('Espera a que se compriman las fotografías.');if(embedded){embedded.onComplete({...draft,detection_only:detection,operation_id:op});popup.close();return;}await rpc('incident_v2_register',{p_item:p.id,p_data:{...draft,operation_id:op}});};
 if(embedded){
  popup=n('dialog',null,'equipment-incident-dialog incident-workflow-dialog incident-draft-dialog incident-registration-dialog');const head=n('header',null,'dialog-head'),title=n('h2','Registrar incidencia'),close=b('×','',()=>cancelDraft());title.prepend(recordIcon('warning'));head.append(title,close);close.setAttribute('aria-label','Cancelar incidencia');
  root=n('div',null,'incident-draft-fields');errorBox=n('p','','incident-draft-error');errorBox.setAttribute('role','alert');hostFooter=n('footer');saveButton=b('Guardar incidencia','primary',()=>{if(step===4)void finish().catch(e=>errorBox.textContent=e.message);});cancelButton=b('Cancelar','incident-registration-cancel',cancelDraft);hostFooter.append(cancelButton,saveButton);popup.append(head,root,errorBox,hostFooter);document.body.append(popup);
  function cancelDraft(){embedded.onCancel();popup.close();}
  popup.addEventListener('cancel',event=>{if(event.target!==popup)return;event.preventDefault();cancelDraft();});popup.addEventListener('close',()=>popup.remove());popup.showModal();
 }else{
  root=showDialog('Registrar incidencia',async()=>{if(step!==4)throw Error('Completa todos los pasos.');await finish();});dialog.classList.add('equipment-incident-dialog','incident-workflow-dialog','incident-registration-dialog');$('dialog-title').prepend(recordIcon('warning'));errorBox=$('form-error');saveButton=$('save');cancelButton=$('cancel');hostFooter=form.querySelector('footer');
 }
 const steps=n('div',null,'wide incident-workflow-steps incident-registration-steps'),body=n('div',null,'wide incident-v2-body incident-registration-body');
 const hero=incidentHero({item_id:p.id,status:'detected'},p);
 const heroCopy=hero.querySelector('.equipment-move-copy'),heroMeta=n('div',null,'incident-registration-equipment-meta');
 heroMeta.append(heroCopy.querySelector('small'),heroCopy.querySelector('.equipment-incident-badge'));heroCopy.append(heroMeta);
 if(!embedded)appendEquipmentZoomTrigger(hero.querySelector('.incident-workflow-photo'),p);
 const evidenceDock=n('div',null,'wide incident-registration-evidence-dock');evidenceDock.hidden=true;root.append(steps,hero,body,evidenceDock);
 const footer=n('div',null,'wide incident-workflow-actions incident-registration-actions'),back=b('Atrás','incident-registration-back',()=>{step=step===4&&!needsFollow()?2:step-1;draw();}),next=b('Continuar','primary incident-registration-next',()=>{if(!validate())return;if(step===3)collectObligations();step=step===2&&!needsFollow()?4:step+1;draw();});
 back.prepend(recordIcon('arrow-left'));next.append(recordIcon('arrow-right'));hostFooter.prepend(footer);footer.append(back,next);
 const preliminary=b('Registrar como detectada','incident-registration-preliminary',async()=>{if(!validate())return;if(embedded){await finish(true);return;}preliminary.disabled=true;try{await rpc('incident_v2_register',{p_item:p.id,p_data:{...draft,detection_only:true,operation_id:op}});dialog.close();await load(true);}catch(e){errorBox.textContent=e.message||'No se pudo registrar';}finally{preliminary.disabled=false;}});footer.prepend(preliminary);
 const needsFollow=()=>draft.technical||draft.economic,controls=[];
 let requiredChoice=null;
 function headingWithHelp(title,help){const section=n('div',null,'incident-registration-heading');section.append(n('h3',title));if(help)section.append(n('p',help));body.append(section);}
 function requiredLabel(label,required){const title=n('span',label,'incident-field-label');title.append(n('span',required?' *':' (opcional)',required?'incident-required':'incident-optional'));return title;}
 function add(label,key,type='text',opts={}){
  const {icon,half,locked,...inputOpts}=opts,required=inputOpts.required!==false,f=field(body,label,key,draft[key]??'',type,{wide:true,required,...inputOpts}),wrap=f.parentElement;
  wrap.firstChild.replaceWith(requiredLabel(label,required));wrap.classList.add('incident-registration-field');if(half)wrap.classList.add('incident-half');
  if(icon){const inputWrap=n('span',null,'incident-input-icon');f.before(inputWrap);inputWrap.append(recordIcon(icon),f);}
  if(locked){f.disabled=true;f.required=false;wrap.classList.add('incident-locked-field');}f.dataset.fieldLabel=label;const clear=()=>{draft[key]=f.value;clearEquipmentValidation(f);errorBox.textContent='';};f.oninput=f.onchange=clear;controls.push(f);return f;
 }
 function groupLabel(label,group){const title=n('div',null,'incident-registration-group-label');title.append(requiredLabel(label,true));group.prepend(title);requiredChoice=group;}
 function validate(){
  if(pendingIncidentEvidence.has(draft.evidence)){errorBox.textContent='Espera a que se compriman las fotografías.';return false;}
  let first=null;for(const f of controls){if(!f.checkValidity()||(f.required&&!String(f.value).trim())){const msg=f.validity.rangeUnderflow||f.validity.rangeOverflow||f.validity.stepMismatch?'Introduce un valor válido.':'Completa '+(f.dataset.fieldLabel||'este campo').toLocaleLowerCase('es')+'.';markEquipmentValidation(f,msg);first||=f;}}
  if(first){errorBox.textContent='Revisa los campos señalados.';first.focus({preventScroll:true});first.scrollIntoView?.({block:'nearest'});return false;}
  if(step===1&&!draft.operational_state||step===2&&!draft.resulting_state){errorBox.textContent='Selecciona una opción para continuar.';if(requiredChoice){requiredChoice.setAttribute('aria-invalid','true');if(!requiredChoice.querySelector('.equipment-field-error'))requiredChoice.append(n('small','Selecciona una opción.','equipment-field-error'));}return false;}
  if(step===3&&draft.economic&&!(Number(draft.amount)>0)){errorBox.textContent='El importe a recuperar debe ser mayor que cero.';return false;}
  errorBox.textContent='';return true;
 }
 function choice(label,selected,fn,icon,description='',kind='row'){
  const button=b('','incident-v2-choice incident-registration-'+kind,fn);button.setAttribute('aria-label',label);button.setAttribute('aria-pressed',String(selected));if(icon)button.append(recordIcon(icon));
  const copy=n('span',null,'incident-choice-copy');copy.append(n('span',label));if(description)copy.append(n('small',description));button.append(copy);if(kind==='row')button.append(n('span',null,'incident-choice-radio'));return button;
 }
 function toggleChoice(label,selected,fn,icon){const button=choice(label,selected,fn,icon,'','toggle');button.append(n('span',null,'incident-choice-switch'));return button;}
 function collectObligations(){draft.obligations=[];if(draft.technical){const kind=draft.resulting_state==='economic'||incidentNoFollow.has(draft.resulting_state)?draft.technical_kind:draft.resulting_state;draft.obligations.push({kind,description:obligationNames[kind]||'Seguimiento técnico',due_on:null,priority:'normal',followup_responsible:'Gestor Técnico',notes:draft.technical_notes||''});}if(draft.economic){
  const description=[draft.value_mode==='total'?'Valor total del equipo':'Valor declarado',draft.payment_mode==='installments'?'Por cuotas · pagos registrados según se reciban':'Pago único'].join(' · ');
  draft.obligations.push({kind:'economic',payer:draft.payer,amount:Number(draft.amount),currency:draft.currency,due_on:draft.payment_due,description,notes:draft.economic_notes||'',priority:draft.economic_priority||'normal',followup_responsible:'Gestor Técnico'});
 }}
 const outcomeIcons={reviewed:'check',repaired:'tool',cosmetic:'gallery',limitations:'clock',preventive:'tool',economic:'value',accessory:'container',diagnosis:'search',repair:'tool',repairing:'tool',spare:'container',replacement:'transfer',retirement:'retire',retired:'retire'};
 function info(text,highlight=false){const note=n('div',null,'incident-registration-info'+(highlight?' highlight':''));note.append(recordIcon(highlight?'clipboard':'info'),n('span',text));body.append(note);}
 function summaryRow(box,icon,label,value,tone=''){const row=n('div',null,'incident-summary-row');row.append(recordIcon(icon),n('span',label),n('strong',String(value??'—'),tone?'incident-summary-value '+tone:'incident-summary-value'));box.append(row);}
 function draw(){
  controls.length=0;requiredChoice=null;body.replaceChildren();evidenceDock.replaceChildren();evidenceDock.hidden=step!==0;steps.replaceChildren();errorBox.textContent='';body.dataset.step=String(step+1);
  ['Registro','Medida','Estado','Seguimiento','Confirmar'].forEach((label,index)=>{
   const skipped=index===3&&step===4&&!needsFollow(),el=n('div',null,'incident-workflow-step'),dot=n('span',null,'incident-workflow-dot');
   el.dataset.phase=skipped?'skipped':index===step?'current':index<step?'past':'future';
   dot.append(recordIcon(index<step&&!skipped?'check':['clipboard','ruler','pulse','refresh','check'][index]));el.append(dot,n('span',label));if(index===step)el.setAttribute('aria-current','step');
   if(index<step&&!skipped){el.tabIndex=0;el.setAttribute('role','button');const jump=()=>{step=index;draw();};el.onclick=jump;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();jump();}};}steps.append(el);
  });
  cancelButton.hidden=step!==0;preliminary.hidden=step!==0||!!existing;back.hidden=step===0;next.hidden=step===4;saveButton.hidden=step!==4;saveButton.replaceChildren(n('span',embedded?'Guardar incidencia':'Registrar incidencia'),recordIcon('check'));
  if(step===0){
   headingWithHelp('¿Qué ocurrió?','Describe la incidencia de forma clara y breve.');
   add('Fecha de detección','detected_on','date',{half:true,icon:'calendar'});add('Proyecto','project','text',{required:false,half:true,icon:'folder'});add('Responsable','responsible','text',{icon:'person'});add('Descripción de la incidencia','problem','textarea');controls.push(incidentEvidenceInput(evidenceDock,draft.evidence));
  }
  if(step===1){
   const measure=add('¿Qué medida se adoptó?','solution','textarea',{required:true});measure.closest('label').classList.add('incident-measure-field');
   const protocol=b('','incident-registration-protocol',()=>{
    const panel=n('dialog',null,'incident-protocol-overlay'),header=n('header',null,'dialog-head'),close=b('×','',()=>panel.close()),frame=n('iframe');
    panel.setAttribute('aria-label','Consultar protocolo');close.setAttribute('aria-label','Cerrar protocolos');header.append(n('h2','Consultar protocolo'),close);
    frame.title='Gestión de incidencias en equipamiento audiovisual';frame.src='/protocolos.html?protocol=a893cd71-a69e-443c-a3a9-db345a8be690';panel.append(header,frame);document.body.append(panel);
    const onProtocolClose=event=>{if(event.origin===location.origin&&event.source===frame.contentWindow&&event.data?.type==='cartel-direct-protocol-close')panel.close();};
    window.addEventListener('message',onProtocolClose);panel.addEventListener('close',()=>{window.removeEventListener('message',onProtocolClose);panel.remove();protocol.focus({preventScroll:true});},{once:true});panel.showModal();
   });
   const protocolIcon=n('span',null,'incident-protocol-icon'),protocolCopy=n('span',null,'incident-protocol-copy');protocolIcon.append(recordIcon('clipboard'));protocolCopy.append(n('strong','Consultar protocolo'),n('small','Ver procedimiento de actuación'));protocol.append(protocolIcon,protocolCopy,recordIcon('chevron-right'));body.append(protocol);
   const group=n('section',null,'incident-registration-selection'),choices=n('div',null,'incident-v2-choices incident-operational-choices');groupLabel('¿Cómo queda el equipo?',group);
   for(const [key,label,icon,description] of [['active','Activo','check','Puede continuar utilizándose.'],['inactive','Inactivo','pause','Fuera de servicio.']]){
    const card=choice(label,draft.operational_state===key,()=>{if(draft.operational_state!==key){draft.operational_state=key;draft.resulting_state='';draft.technical=false;draft.economic=false;}draw();},icon,description,'operational');card.dataset.operational=key;choices.append(card);
   }group.append(choices);body.append(group);info('El estado operativo no determina si existe una responsabilidad económica pendiente.');
  }
  if(step===2){
   headingWithHelp('Estado resultante','Selecciona el resultado de la evaluación.');
   const group=n('section',null,'incident-registration-selection incident-result-list incident-result-tiles');group.setAttribute('role','group');group.setAttribute('aria-label','Resultado de la evaluación');requiredChoice=group;
   const outcomes=(incidentOutcomes[draft.operational_state]||[]).filter(([key])=>!['retired','repairing','replacement'].includes(key));if(draft.resulting_state==='repairing')draft.resulting_state='repair';if(['retired','replacement'].includes(draft.resulting_state)){draft.resulting_state='';draft.technical=false;}
   const captions={reviewed:'Revisado',repaired:'Reparado',cosmetic:'Daño estético',limitations:'Limitación temporal',preventive:'Reparación preventiva',economic:'Reponer valor',accessory:'Reponer accesorio',diagnosis:'Diagnóstico',repair:'Reparación',repairing:'En reparación',spare:'Adquirir repuesto',replacement:'Reponer equipo',retirement:'Solicitar baja',retired:'Baja aprobada'};
   if(draft.resulting_state)draft.technical=!incidentNoFollow.has(draft.resulting_state)&&draft.resulting_state!=='economic';
   for(const [tone,sectionTitle,requiresFollow] of [['green','Sin seguimiento',false],['yellow','Con seguimiento',true]]){
    const options=outcomes.filter(([key])=>!incidentNoFollow.has(key)===requiresFollow);if(!options.length)continue;
    const section=n('section',null,'incident-result-section'),heading=n('h4',sectionTitle+' ('+options.length+')','incident-result-section-heading'),grid=n('div',null,'incident-result-grid');section.dataset.tone=tone;grid.dataset.count=String(options.length);
    for(const [key,label] of options){
     const selected=draft.resulting_state===key,tile=choice(label,selected,()=>{if(draft.resulting_state!==key){draft.resulting_state=key;draft.technical=!incidentNoFollow.has(key)&&key!=='economic';draft.economic=key==='economic';}draw();},outcomeIcons[key]||'detail','','tile');
     tile.querySelector('.incident-choice-copy>span').textContent=captions[key]||label;
     tile.title=key==='retirement'?'Solicitar autorización de baja al Jefe de Área':label;if(key==='retirement')tile.dataset.outcome='retirement';grid.append(tile);
    }
    const note=n('p',requiresFollow?'Se generará una tarea en el Plan de Trabajo del Gestor Técnico.':'La incidencia quedará registrada en el equipo, sin generar tareas en el Plan de Trabajo del Gestor Técnico por este resultado.','incident-result-note');
    note.prepend(recordIcon('info'));section.append(heading,note,grid);group.append(section);
   }
   const selectedOutcome=outcomes.find(([key])=>key===draft.resulting_state);
   if(selectedOutcome)group.append(n('p',draft.resulting_state==='retirement'?'Se notificará al Jefe de Área Audiovisual para que autorice la baja.':selectedOutcome[1],'incident-result-caption'));
   body.append(group);
   if(draft.resulting_state&&draft.resulting_state!=='economic')body.append(toggleChoice('Responsabilidad económica adicional',draft.economic,()=>{draft.economic=!draft.economic;draw();},'value'));
   if(draft.economic)info('En Continuar podrás declarar el responsable material, el valor a reponer y los plazos de pago.',true);
  }
  if(step===3){
   headingWithHelp('Seguimiento pendiente','Define las acciones pendientes y los datos de seguimiento.');

   if(draft.economic){const card=n('section',null,'incident-economic-intro'),title=n('h4');title.append(recordIcon('value'),n('span','Reposición económica'));card.append(title,facts([['Valor del equipo',money(p.unit_value)],['Seguimiento','Gestor Técnico']]));body.append(card);draft.payer??=draft.responsible;draft.currency||='USD';draft.value_mode||='custom';draft.payment_mode||='single';
   add('Responsable material','payer','text',{icon:'person'});
   const valueMode=add('Valor a reponer','value_mode','text',{options:[['custom','Valor declarado'],['total','Valor total del equipo']]});valueMode.onchange=()=>{if(draft.value_mode==='custom'){draft.declared_amount=draft.amount;draft.declared_currency=draft.currency;}draft.value_mode=valueMode.value;if(draft.value_mode==='custom'){draft.amount=draft.declared_amount||'';draft.currency=draft.declared_currency||'USD';}draw();};
   if(draft.value_mode==='total'){draft.amount=Number(p.unit_value||0).toFixed(2);draft.currency='USD';}
   add('Importe a recuperar','amount','number',{half:true,min:.01,step:.01,locked:draft.value_mode==='total'});add('Moneda','currency','text',{half:true,locked:draft.value_mode==='total',options:draft.value_mode==='total'?[['USD','USD']]:[['USD','USD'],['CUP','CUP'],['EUR','EUR']]});
   const paymentMode=add('Modalidad de pago','payment_mode','text',{options:[['single','Pago único'],['installments','Por cuotas']]});paymentMode.onchange=()=>{draft.payment_mode=paymentMode.value;draw();};
   if(draft.payment_mode==='installments')info('Los pagos se registrarán a medida que se reciban, con su fecha, importe y saldo pendiente.');
   draft.economic_responsible='Gestor Técnico';add('Responsable del seguimiento','economic_responsible','text',{icon:'person',locked:true});
   add('Fecha límite','payment_due','date',{half:true,icon:'calendar'});draft.economic_priority||='normal';add('Prioridad','economic_priority','text',{half:true,options:[['normal','Normal'],['high','Alta'],['urgent','Urgente'],['low','Baja']]});
   add('Observaciones','economic_notes','textarea',{required:false});}
   if(draft.technical){body.append(n('h4','Seguimiento técnico','incident-registration-subheading'));if(draft.resulting_state==='economic'||incidentNoFollow.has(draft.resulting_state)){draft.technical_kind||='diagnosis';add('Acción pendiente','technical_kind','text',{options:[...incidentOutcomes.inactive,...incidentOutcomes.active].filter(([k])=>!incidentNoFollow.has(k)&&!['economic','repairing','replacement'].includes(k))});}draft.technical_responsible='Gestor Técnico';add('Responsable del seguimiento','technical_responsible','text',{icon:'person',locked:true});add('Observaciones','technical_notes','textarea',{required:false});}
   info('Se creará una tarea automática por obligación en el Plan de Trabajo del Gestor Técnico.',true);
  }
  if(step===4){
   if(!needsFollow())draft.obligations=[];headingWithHelp('Revisa y confirma','Comprueba la información antes de registrar.');
   const box=n('section',null,'incident-registration-summary');summaryRow(box,'person','Responsable',draft.responsible);summaryRow(box,'warning','Problema',draft.problem);summaryRow(box,'ruler','Medida',draft.solution);summaryRow(box,'pulse','Estado operativo',draft.operational_state==='active'?'Activo':'Inactivo',draft.operational_state==='active'?'green':'red');summaryRow(box,'refresh','Resultado',incidentOutcomes[draft.operational_state].find(x=>x[0]===draft.resulting_state)?.[1],'yellow');
   for(const o of draft.obligations){summaryRow(box,o.kind==='economic'?'value':'tool',o.kind==='economic'?'Importe a recuperar':'Seguimiento técnico',o.kind==='economic'?o.amount+' '+o.currency:o.description);if(o.kind==='economic'){summaryRow(box,'person','Responsable material',o.payer);summaryRow(box,'calendar','Acuerdo de pago',o.description);}summaryRow(box,'person','Seguimiento',o.followup_responsible||'Gestor Técnico');if(o.kind==='economic')summaryRow(box,'calendar','Fecha límite',o.due_on);summaryRow(box,'detail','Prioridad',({normal:'Normal',high:'Alta',urgent:'Urgente',low:'Baja'})[o.priority]||o.priority);if(o.notes)summaryRow(box,'detail','Observaciones',o.notes);}
   body.append(box);if(draft.obligations.length)info('Se generará una tarea por cada obligación pendiente.');
  }
 }
 draw();
}
const incidentStages=['detected','review','repair','resolved'];
function incidentNextStates(status){
 if(status==='detected')return ['review'];
 if(status==='review')return ['repair','resolved'];
 if(status==='repair')return ['resolved'];
 return [];
}
function incidentHistory(solution){
 const raw=String(solution||'').trim(),pattern=/^\[Seguimiento (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z) · (detected|review|repair|resolved)\]$/gm;
 const matches=[...raw.matchAll(pattern)],entries=[];
 const previous=raw.slice(0,matches[0]?.index??raw.length).trim();if(previous)entries.push({legacy:true,text:previous});
 for(let j=0;j<matches.length;j++){const m=matches[j],end=matches[j+1]?.index??raw.length;entries.push({date:m[1],status:m[2],text:raw.slice(m.index+m[0].length,end).trim()});}
 return entries;
}
function incidentAppendFollowup(old,status,note,date=new Date().toISOString()){
 return [String(old||'').trim(),'[Seguimiento '+date+' · '+status+']\n'+note.trim()].filter(Boolean).join('\n\n');
}
function incidentProgress(status){
 const stage=n('div',null,'wide incident-workflow-steps'),index=incidentStages.indexOf(status);
 stage.setAttribute('aria-label','Estado actual: '+(incidentNames[status]||status));
 for(const [j,key] of incidentStages.entries()){const step=n('div',null,'incident-workflow-step'),circle=n('span',String(j+1),'incident-workflow-dot');step.dataset.phase=j===index?'current':j<index?'past':'future';if(j===index)step.setAttribute('aria-current','step');step.append(circle,n('span',incidentNames[key]));stage.append(step);}
 return stage;
}
function incidentHero(i,equipment=null){
 const p=equipment||item(i.item_id),preview=n('section',null,'wide incident-workflow-hero'),picture=n('div',null,'incident-workflow-photo'),copy=n('div',null,'equipment-move-copy');
 picture.append(photo(p));copy.append(n('strong',p?.name||'Equipo'),n('small',p?.code||'—'),badge(i.archived_at?'Archivada':i.workflow_version===2&&i.status==='repair'?'En seguimiento':incidentNames[i.status]||i.status,'equipment-incident-badge '+i.status));preview.append(picture,copy);return preview;
}
const incidentGuide={
 detected:{title:'Comprobar y revisar el problema',instruction:'Comprueba el estado real del equipo y confirma qué ocurrió. Inicia la revisión para decidir la medida que corresponde.',actions:[['review','Iniciar revisión']]},
 review:{title:'Decidir cómo resolver la incidencia',instruction:'Determina si el equipo necesita reparación o si puede resolverse mediante reposición u otra medida sin reparación.',actions:[['repair','Enviar a reparación'],['resolved','Resolver sin reparación']]},
 repair:{title:'Verificar el resultado de la reparación',instruction:'Comprueba que la reparación se haya completado y registra el resultado antes de cerrar la incidencia.',actions:[['resolved','Confirmar resolución']]},
 resolved:{title:'Incidencia resuelta',instruction:'La gestión está cerrada. Puedes consultar el historial o añadir una observación.',actions:[]}
};
function incidentGuidePanel(i){
 const config=incidentGuide[i.status]||incidentGuide.detected,section=n('section',null,'wide incident-guide-panel'),copy=n('div',null,'incident-guide-copy');
 copy.append(n('small','PASO '+(incidentStages.indexOf(i.status)+1)+' DE 4'),n('h3',config.title),n('p',config.instruction));section.append(recordIcon(i.status==='resolved'?'check':'detail'),copy);
 return section;
}
function incidentEdit(i,mode='followup',targetStatus=null){
 if(!manage())return;
 const next=incidentNextStates(i.status);if(mode==='advance'&&!next.includes(targetStatus)){incidentDetail(i);return;}
 const advancing=mode==='advance',target=advancing?targetStatus:i.status,action=incidentGuide[i.status]?.actions.find(([key])=>key===target)?.[1]||'Confirmar paso';
 const prompt=advancing?(target==='review'?'¿Qué comprobaste al revisar el equipo?':target==='repair'?'¿Qué reparación se necesita y cómo se gestionará?':'¿Qué medida resolvió la incidencia y cómo verificaste el resultado?'):'¿Qué avance o medida quieres registrar?';
 const root=showDialog(advancing?action:'Añadir seguimiento',async()=>{
  const note=noteField.value.trim();
  if(!note)throw Error('Completa la información solicitada para continuar.');
  if(advancing&&!next.includes(target))throw Error('Selecciona el siguiente paso.');
  await mutate('incident_update',i.id,{status:target,solution:incidentAppendFollowup(i.solution,target,note)});
 });
 detailReturn={incidentId:i.id};dialog.classList.add('equipment-incident-dialog','incident-workflow-dialog');$('dialog-title').prepend(recordIcon('warning'));root.append(incidentHero(i),incidentProgress(i.status));
 const guidance=n('section',null,'wide incident-guide-panel'),copy=n('div',null,'incident-guide-copy');copy.append(n('small',advancing?'PASO '+(incidentStages.indexOf(target)+1)+' DE 4':'SEGUIMIENTO DEL PASO '+(incidentStages.indexOf(i.status)+1)),n('h3',advancing?incidentNames[target]:'Registrar avance'),n('p',prompt));guidance.append(recordIcon('detail'),copy);root.append(guidance);
 const noteField=field(root,prompt,'solution','','textarea',{wide:true,required:true});noteField.rows=5;noteField.placeholder=advancing?'Describe la comprobación, decisión o resultado…':'Describe el seguimiento…';
 $('cancel').textContent='Volver';$('save').textContent=advancing?(target==='review'?'Confirmar revisión':target==='repair'?'Confirmar envío a reparación':'Confirmar resolución'):'Guardar seguimiento';
}
let incidentType='',incidentFrom='',incidentTo='';
function incidentDetail(i){
 if(i.workflow_version===2){
  // Keep the selector available when multiple actions still need attention.
  const open=(i.obligations||[]).filter(isObOpen);
  if(!i.archived_at&&i.status==='repair'&&open.length===1&&open[0].kind==='economic'){
   void economicDetail(i,open[0]);return;
  }
  void incidentV2Detail(i);return;
 }
 const root=showDialog('Gestión de incidencia',null);dialog.classList.add('equipment-incident-dialog','incident-workflow-dialog');$('dialog-title').prepend(recordIcon('warning'));
 root.append(incidentHero(i),incidentProgress(i.status));
 const problem=n('section',null,'wide incident-workflow-problem'),glyph=recordIcon('warning'),problemCopy=n('div');problemCopy.append(n('h3','Problema detectado'),n('p',i.problem||'Sin descripción'));problem.append(glyph,problemCopy);root.append(problem,incidentGuidePanel(i));const evidenceBox=n('section',null,'wide');root.append(evidenceBox);if(i.id)void rpc('incident_v2_evidence',{p_incident:i.id}).then(files=>{if(!evidenceBox.isConnected||!files.length)return;evidenceBox.append(heading('Evidencias'));for(const f of files){const a=n('a'),image=n('img');a.href=f.content;a.download=f.filename;image.src=f.content;image.alt=f.filename;image.className='incident-evidence-thumb';a.append(image);evidenceBox.append(a);}}).catch(()=>{});
 const meta=n('section',null,'wide incident-workflow-meta');meta.append(facts([['Detección',i.detected_on],['Última actualización',i.updated_at?localDay(i.updated_at):'—'],['Proyecto',i.project||'Sin asignar'],['Responsable',i.responsible||'Sin asignar']]));root.append(meta);
 const history=n('section',null,'wide incident-workflow-history');history.append(n('h3','Seguimiento'));
 const timeline=n('div',null,'incident-workflow-timeline'),initial=n('article',null,'incident-workflow-event');initial.append(n('strong',i.detected_on||'Fecha no registrada'),n('p','Incidencia detectada.'));timeline.append(initial);
 for(const entry of incidentHistory(i.solution)){const row=n('article',null,'incident-workflow-event');row.append(n('strong',entry.legacy?'Registro anterior':localDay(entry.date)+' · '+(incidentNames[entry.status]||entry.status)),n('p',entry.text||'Sin descripción'));timeline.append(row);}
 history.append(timeline);root.append(history);
 const footer=n('div',null,'wide incident-workflow-actions');footer.append(b(taskIncidentMode?'Volver a la tarea':'Volver','',closeEditor));
 if(manage()&&i.status!=='resolved')footer.append(b('Evaluar con nuevo sistema','primary',()=>incidentDialog(item(i.item_id),i)));
 if(manage()){footer.append(b('＋ Seguimiento','',()=>incidentEdit(i,'followup')));for(const [target,label] of incidentGuide[i.status]?.actions||[])footer.append(b(label,target==='repair'||i.status!=='review'?'primary':'incident-guide-secondary',()=>incidentEdit(i,'advance',target)));}
 form.querySelector('footer').append(footer);$('cancel').hidden=true;
}
const incidentEconomicNames={approval:'Pendiente de aprobación del Jefe de Área',pending:'Por cobrar · Jefe de Área',partial:'Cobro parcial · Jefe de Área',destination_pending:'Pagado · Pendiente de destino',paid:'Finalizado',exempt:'Exonerado',rejected:'Rechazado'};
const obligationNames=Object.fromEntries([...incidentOutcomes.active,...incidentOutcomes.inactive]);
const isObOpen=o=>!['resolved','paid','exempt','rejected'].includes(o.status);
const overdueOb=o=>isObOpen(o)&&o.status!=='destination_pending'&&!!o.due_on&&o.due_on<today();
const currencyAmount=(v,c)=>Number(v||0).toLocaleString('es-CU',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+c;
const obBalance=o=>['exempt','rejected'].includes(o.status)?0:Math.max(0,Number(o.amount)-Number(o.recovered||0));
let incidentV2Mode='detected';
// Keep the legacy evaluation state visible under the unified follow-up tab.
const incidentListGroup=state=>state==='review'?'repair':state;
// Independent display preferences for the two status-based equipment views.
let incidentRecordView='list',incidentFollowupView='list',incidentEconomicView='list',incidentRecordSort='created',incidentEconomicSort='state',retirementRecordView='list',retirementRecordSort='created',retirementFrom='',retirementTo='';
const equipmentRecordOrderOptions=[['created','Por creación'],['oldest','Más antiguos'],['modified','Por modificación'],['name-asc','Nombre A–Z'],['name-desc','Nombre Z–A'],['code-asc','Código ascendente'],['code-desc','Código descendente']];
function compareEquipmentRecords(a,b,order,project){
 const x=project(a),y=project(b),name=inventoryCollator.compare(x.name||'',y.name||''),code=inventoryCollator.compare(x.code||'',y.code||''),created=(Date.parse(y.created||'')||0)-(Date.parse(x.created||'')||0),modified=(Date.parse(y.modified||y.created||'')||0)-(Date.parse(x.modified||x.created||'')||0);
 return ({created,oldest:-created,modified,'name-asc':name,'name-desc':-name,'code-asc':code,'code-desc':-code}[order]??created)||name||code||String(x.id||'').localeCompare(String(y.id||''));
}
function equipmentRecordTable(headers,records,cells,open,label){
 const view=table(headers,records.map(cells));view.classList.add('equipment-incident-clickable','equipment-status-record-list');
 [...view.querySelectorAll('tbody tr')].forEach((row,index)=>{const record=records[index],p=item(record.item_id||record.i?.item_id);row.tabIndex=0;row.setAttribute('aria-label',label+' · '+(p?.name||'Equipo'));row.onclick=()=>open(record);row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(record);}};});return view;
}
function equipmentStatusCell(p){const cell=n('span',null,'equipment-incident-equipment'),picture=n('span',null,'equipment-incident-thumbnail'),copy=n('span');picture.append(photo(p,true,true));copy.append(n('strong',p?.name||'Equipo'),n('small',p?.code||'—'));cell.append(picture,copy);return cell;}
function equipmentRecordDateField(label,value,onChange){const wrap=n('label',null,'equipment-incident-date'),input=n('input');input.type='date';input.value=value;input.setAttribute('aria-label',label);input.onchange=()=>onChange(input.value);wrap.append(n('span',label),input);return wrap;}
function incidentRecordProjection(i){const p=item(i.item_id);return {id:i.id,name:p?.name,code:p?.code,created:i.created_at||i.detected_on,modified:i.updated_at||i.detected_on};}
// Follow-up cards project the real pending obligation, never a fabricated action.
function incidentFollowupCardInfo(i,preferred=''){
 const open=(i.obligations||[]).filter(isObOpen),o=open.find(x=>preferred==='repair'?['repair','repairing','preventive','limitations'].includes(x.kind):preferred==='overdue'?overdueOb(x):x.kind===preferred)||open[0];
 const labels={diagnosis:'Diagnóstico',repair:'Reparación',repairing:'Reparación',preventive:'Reparación preventiva',limitations:'Limitaciones',spare:'Adquirir repuesto',accessory:'Reponer accesorio',replacement:'Reposición de equipo',economic:'Reposición económica',retirement:'Solicitud de baja'};
 const icons={diagnosis:'search',repair:'tool',repairing:'tool',preventive:'tool',limitations:'warning',spare:'container',accessory:'container',replacement:'transfer',economic:'value',retirement:'retire'};
 const kind=o?.kind||i.resulting_state||'',label=labels[kind]||'En seguimiento';
 let action=o?.description||i.solution||'Sin acción pendiente registrada';
 if(o?.kind==='economic')action=o.status==='destination_pending'&&Number(o.area_collected||0)>Number(o.area_handover?.amount||0)?'Pendiente de entrega económica':incidentEconomicNames[o.status]||action;
 if(o?.kind==='retirement')action=({requested:'Pendiente de autorización del Jefe de Área',approved:'Pendiente de entrega física y firma',handed_over:'Pendiente de recepción firmada'}[o.retirement_stage||'requested'])||action;
 return {label,kind,icon:icons[kind]||'tool',action,additional:Math.max(0,open.length-1)};
}
function incidentCardDate(value){if(!value)return '—';const day=String(value).slice(0,10),date=new Date(day+'T12:00:00Z');return Number.isNaN(+date)?day:new Intl.DateTimeFormat('es-CU',{day:'2-digit',month:'short',year:'numeric',timeZone:'America/Havana'}).format(date);}
function followupSummaryCard(i,preferred){
 const p=item(i.item_id),data=incidentFollowupCardInfo(i,preferred),card=b('','equipment-incident-summary-card incident-followup-visual-card',()=>incidentDetail(i)),head=n('div',null,'incident-followup-card-head'),picture=n('span',null,'incident-followup-card-photo'),copy=n('span',null,'incident-followup-card-identity'),state=n('span',data.label,'incident-followup-card-state');
 picture.append(photo(p,true,true));state.dataset.kind=data.kind;if(data.additional)state.append(n('small',' +'+data.additional,'incident-followup-extra'));copy.append(n('strong',p?.name||'Equipo'),n('small',p?.code||'—'),state);head.append(picture,copy,recordIcon('chevron-right'));
 const problem=n('div',null,'incident-followup-card-problem');problem.append(n('small','Problema detectado'),n('p',i.problem||'—'));problem.title=i.problem||'';
 const action=n('div',null,'incident-followup-card-action'),actionCopy=n('span');actionCopy.append(n('small','Acción pendiente'),n('p',data.action));action.append(recordIcon(data.icon),actionCopy);action.title=data.action;
 const meta=n('div',null,'incident-followup-card-dates');for(const [icon,label,value] of [['calendar','Detectada',incidentCardDate(i.detected_on)],['clock','Actualizada',incidentCardDate(i.updated_at?localDay(i.updated_at):null)]]){const cell=n('span',null,'incident-followup-card-date'),text=n('span');text.append(n('small',label),n('strong',value));cell.append(recordIcon(icon),text);meta.append(cell);}
 card.append(head,problem,action,meta);card.setAttribute('aria-label','Ver seguimiento de incidencia · '+(p?.name||'Equipo'));return card;
}
function incidentV2List(){
 const nav=n('div',null,'equipment-incident-metrics incident-guide-nav'),result=n('section',null,'equipment-incident-panel'),rows=(data.incidents||[]).filter(i=>
  !(i.status==='resolved'&&i.archived_at&&i.history?.some(event=>event.action==='Anulación administrativa')));
 const economic=rows.filter(i=>!i.archived_at&&i.status!=='resolved')
  .flatMap(i=>(i.obligations||[]).filter(o=>o.kind==='economic'&&isObOpen(o)).map(o=>({i,o})));
 const navigation=[
  ['detected','Detectadas','warning',rows.filter(i=>i.status==='detected').length,'Problemas recién registrados, aún pendientes de evaluar.','Incidencias'],
  ['repair','En seguimiento','tool',rows.filter(i=>incidentListGroup(i.status)==='repair').length,'Incidencias evaluadas con acciones por completar.','Incidencias'],
  ['economic','Reposiciones económicas','value',economic.length,'Responsabilidades económicas en aprobación, cobro o cierre.','Activas'],
  ['resolved','Cerradas','check',rows.filter(i=>i.status==='resolved').length,'Incidencias resueltas, sin obligaciones pendientes.','Incidencias']
 ];
 if(status&&['detected','review','repair','resolved','economic'].includes(status))incidentV2Mode=incidentListGroup(status);
 const searchField=searchInput('Buscar equipo, código o responsable…',draw),filters=toolbar(searchField);
 let closedSort='modified';
 const currentSort=()=>incidentV2Mode==='resolved'?closedSort:incidentV2Mode==='economic'?incidentEconomicSort:incidentRecordSort;
 const sortFilter=select([...equipmentRecordOrderOptions,['state','Por estado']],currentSort(),v=>{
  if(incidentV2Mode==='resolved')closedSort=v;
  else if(incidentV2Mode==='economic')incidentEconomicSort=v;
  else incidentRecordSort=v;
  draw();
 });
 sortFilter.setAttribute('aria-label','Orden de incidencias');
 const viewFilter=select([['cards','▦ Tarjetas'],['list','☰ Lista']],incidentV2Mode==='economic'?incidentEconomicView:incidentV2Mode==='repair'?incidentFollowupView:incidentRecordView,v=>{if(incidentV2Mode==='economic')incidentEconomicView=v;else if(incidentV2Mode==='repair')incidentFollowupView=v;else incidentRecordView=v;draw();});viewFilter.setAttribute('aria-label','Tipo de vista');
 filters.append(equipmentRecordDateField('Desde',incidentFrom,v=>{incidentFrom=v;draw();}),equipmentRecordDateField('Hasta',incidentTo,v=>{incidentTo=v;draw();}),sortFilter,viewFilter);filters.classList.add('equipment-catalog-toolbar','grouping-toolbar','equipment-incident-filters','equipment-status-filters');
 const results=n('div',null,'equipment-incident-results single-panel');results.append(result);content.append(nav,filters,results);
 function inRange(date){return (!incidentFrom||date>=incidentFrom)&&(!incidentTo||date<=incidentTo);}
 function draw(){
  searchField.placeholder=incidentV2Mode==='repair'?'Buscar equipo, código, responsable o estado…':'Buscar equipo, código o responsable…';
  searchField.setAttribute('aria-label',searchField.placeholder);
  nav.replaceChildren();result.replaceChildren();result.classList.toggle('incident-economic-list-panel',incidentV2Mode==='economic');result.classList.toggle('incident-followup-open-grid',incidentV2Mode==='repair'&&incidentFollowupView==='cards');sortFilter.value=currentSort();viewFilter.value=incidentV2Mode==='economic'?incidentEconomicView:incidentV2Mode==='repair'?incidentFollowupView:incidentRecordView;sortFilter.querySelector('option[value=state]').hidden=incidentV2Mode!=='economic';
  for(const [key,label,icon,count,description,unit] of navigation){
   const button=b('','equipment-incident-metric incident-guide-tile',()=>{incidentV2Mode=key;status=key;draw();});button.dataset.tone=key;button.title=description;button.setAttribute('aria-pressed',String(incidentV2Mode===key));
   const top=n('span',null,'incident-guide-top'),glyph=n('span',null,'incident-guide-icon'),number=n('span',null,'incident-guide-count');glyph.append(recordIcon(icon));number.append(n('strong',String(count)),n('small',unit));top.append(glyph,number);
   const copy=n('span',null,'incident-guide-copy');copy.append(n('strong',label),n('small',description));const end=n('span',null,'incident-guide-end');end.append(n('span',incidentV2Mode===key?'Vista actual':'Consultar'),recordIcon(incidentV2Mode===key?'check':'chevron-right'));button.append(top,copy,end);nav.append(button);
  }
  const terms=normalize(search).trim().split(/\s+/);
  const match=(i,o)=>{
   if(!inRange(i.detected_on))return false;
   const p=item(i.item_id),fields=[p?.name,p?.code,i.responsible,i.problem,i.solution,i.project,o?.payer];
   if(incidentV2Mode!=='repair')return normalize(fields.join(' ')).includes(normalize(search));
   if(incidentListGroup(i.status)!=='repair')return false;
   const info=incidentFollowupCardInfo(i);
   const text=normalize([...fields,info.label,info.action,...(i.obligations||[]).filter(isObOpen).map(ob=>ob.followup_responsible)].join(' '));
   return terms.every(term=>text.includes(term));
  };
  if(incidentFrom&&incidentTo&&incidentFrom>incidentTo){result.append(sectionEmpty('Selecciona un período válido.'));return;}
  if(incidentV2Mode==='economic'){
   const list=economic.filter(({i,o})=>match(i,o));
   const cards=n('div',null,'incident-economic-grid');const order={destination_pending:0,approval:1,pending:2,partial:3,paid:4,exempt:5,rejected:6};
   list.sort((a,b)=>incidentEconomicSort==='state'?((order[a.o.status]??9)-(order[b.o.status]??9)||compareEquipmentRecords(a,b,'created',x=>incidentRecordProjection(x.i))):compareEquipmentRecords(a,b,incidentEconomicSort,x=>incidentRecordProjection(x.i)));
   if(incidentEconomicView==='cards')for(const {i,o} of list)cards.append(economicCard(i,o));
   const listHead=n('header',null,'incident-list-heading'),listCopy=n('div');listCopy.append(n('h2','Reposiciones económicas'),n('p','Consulta cada compromiso, sus pagos y el destino del equipo.'));listHead.append(listCopy,n('span',list.length+' '+(list.length===1?'registro':'registros'),'incident-list-count'));
   result.append(listHead,list.length?(incidentEconomicView==='cards'?cards:equipmentRecordTable(['Equipo','Responsable','Total','Pagado','Pendiente','Fecha límite','Estado'],list,({i,o})=>[equipmentStatusCell(item(i.item_id)),o.payer||'—',currencyAmount(o.amount,o.currency),currencyAmount(o.recovered||0,o.currency),currencyAmount(obBalance(o),o.currency),o.due_on||'—',economicBadge(o)],({i,o})=>void economicDetail(i,o),'Ver reposición económica')):sectionEmpty('No hay reposiciones económicas.'));return;
  }
  const list=rows.filter(i=>incidentListGroup(i.status)===incidentV2Mode&&match(i));
  list.sort((a,b)=>compareEquipmentRecords(a,b,currentSort(),incidentRecordProjection));
  if(incidentV2Mode==='repair'&&incidentFollowupView==='cards'){const title=n('header',null,'incident-followup-grid-title');title.append(n('h2','En seguimiento'),n('span',list.length+' '+(list.length===1?'incidencia':'incidencias'),'incident-list-count'));result.append(title);}else result.append(n('h2','Incidencias ('+list.length+')'));
  const stateLabel=i=>i.archived_at?'Archivada':i.status==='repair'&&i.workflow_version===2?'En seguimiento':i.status==='review'?'En evaluación':i.status==='resolved'?'Cerrada':incidentNames[i.status]||i.status;
  if(!list.length)result.append(sectionEmpty('No hay incidencias en esta selección.'));
  else if((incidentV2Mode==='repair'?incidentFollowupView:incidentRecordView)==='list'){
   const tracking=incidentV2Mode==='repair',closed=incidentV2Mode==='resolved';const headers=[...(tracking?['Estado operativo']:[]),'Equipo',...(tracking||closed?['Estado actual']:[]),'Descripción de la incidencia','Detectada','Última actualización',...(tracking||closed?[]:['Estado'])];
   result.append(equipmentRecordTable(headers,list,i=>{const row=[];if(tracking){const operating=i.operational_state==='active'?'Activo':i.operational_state==='inactive'?'Inactivo':'Sin evaluar',operatingBadge=n('span',operating,'incident-operating-table-badge');operatingBadge.dataset.operating=i.operational_state||'unknown';row.push(operatingBadge);}row.push(equipmentStatusCell(item(i.item_id)));if(tracking){const info=incidentFollowupCardInfo(i),label=['economic','retirement'].includes(info.kind)?info.action:info.label,stage=n('span',label,'incident-followup-card-state incident-followup-list-stage');stage.dataset.kind=info.kind;stage.title=info.action;row.push(stage);}else if(closed){const key=i.resulting_state||'',label=[...incidentOutcomes.active,...incidentOutcomes.inactive].find(([value])=>value===key)?.[1]||'—',stage=n('span',label,'incident-closed-list-stage');stage.dataset.kind=key;stage.title=label;row.push(stage);}row.push(i.problem||'—',i.detected_on,i.updated_at?localDay(i.updated_at):'—');if(!tracking&&!closed)row.push(badge(stateLabel(i),'equipment-incident-badge '+i.status));return row;},incidentDetail,'Ver detalle de incidencia'));
  }
  else if(incidentV2Mode==='repair'){const grid=n('div',null,'equipment-incident-card-grid incident-followup-visual-grid');for(const i of list)grid.append(followupSummaryCard(i));result.append(grid);}
  else{const grid=n('div',null,'equipment-incident-card-grid');for(const i of list){const p=item(i.item_id),card=b('','equipment-incident-summary-card',()=>incidentDetail(i)),head=n('div',null,'equipment-incident-summary-head'),meta=n('div',null,'equipment-incident-summary-meta');head.append(equipmentStatusCell(p),recordIcon('chevron-right'));meta.append(n('small','Detectada: '+(i.detected_on||'—')),n('small','Actualizada: '+(i.updated_at?localDay(i.updated_at):'—')));card.append(head,badge(stateLabel(i),'equipment-incident-badge '+i.status),n('p',i.problem||'—'),meta);card.setAttribute('aria-label','Ver detalle de incidencia · '+(p?.name||'Equipo'));grid.append(card);}result.append(grid);}

 }
 draw();
}
const economicDestinations={keep:'Mantener en inventario',retire:'Dar de baja',deliver:'Baja y entrega'};
const economicMethods={cash:'Efectivo',transfer:'Transferencia',card:'Tarjeta',other:'Otro',unspecified:'No especificado'};
function economicBadge(o){return incidentFollowup().economicBadge(o);}
function economicBalances(o){return incidentFollowup().economicBalances(o);}
function economicProgress(o){return incidentFollowup().economicProgress(o);}
function economicCard(i,o){const p=item(i.item_id),card=b('','incident-economic-card-compact',()=>void economicDetail(i,o)),head=n('span',null,'incident-economic-card-head'),pic=n('span',null,'incident-economic-card-photo'),copy=n('span',null,'incident-economic-card-copy');
 pic.append(photo(p,true,true));copy.append(n('strong',p?.name||'Equipo'),n('small',p?.code||'—'),n('span',o.payer||'—','incident-economic-payer'));head.append(pic,copy,recordIcon('chevron-right'));card.append(head,economicBadge(o),economicBalances(o),economicProgress(o),n('small',o.due_on?'Fecha límite: '+o.due_on:'Sin fecha límite','incident-economic-card-date'));card.setAttribute('aria-label','Abrir reposición económica · '+(p?.name||'Equipo')+' · '+(o.payer||''));return card;}
// The form renderer is shared with the work plan; the inventory provides its normal dialog host.
let followupRenderer;
function incidentFollowup(){return followupRenderer??=window.CartelIncidentFollowup.create({dialog,form,$,rpc,item,photo,appendEquipmentZoomTrigger,showDialog,closeEditor,getEpoch:()=>dialogEpoch,setReturn:v=>{detailReturn=v;},getTaskId:()=>new URLSearchParams(location.search).get('task'),taskIncidentMode,incidentDialog});}
function incidentV2Detail(i){return incidentFollowup().incidentV2Detail(i);}
function economicDetail(i,o){return incidentFollowup().economicDetail(i,o);}
function incidentV2Action(i,o,action,destination=null){return incidentFollowup().incidentV2Action(i,o,action,destination);}
function economicPanel(o,compact=false){return incidentFollowup().economicPanel(o,compact);}
function incidentEvidenceThumbnail(f){return incidentFollowup().incidentEvidenceThumbnail(f);}
// An outstanding approval takes precedence over a pre-recorded retirement movement for the same physical unit.
// Multi-unit catalog entries may legitimately contain both pending and previously retired units.
function retirementStages(incidents,movements,lookup){
 const pending=incidents.filter(i=>!i.archived_at).flatMap(i=>(i.obligations||[]).filter(o=>(o.kind==='retirement'&&isObOpen(o))||(o.kind==='economic'&&o.status==='destination_pending'&&!o.destination&&o.destination_plan&&['proposed','approved'].includes(o.destination_plan.stage))).map(o=>({i,o})));
 const pendingSingleUnits=new Set(pending.filter(({i})=>Number(lookup(i.item_id)?.quantity)===1).map(({i})=>i.item_id));
 return {pending,completed:movements.filter(m=>m.kind==='retire'&&!pendingSingleUnits.has(m.item_id))};
}
function retirementsView(){
 const nav=n('div',null,'retirement-status-nav');nav.setAttribute('aria-label','Estados de baja');
 const order=select(equipmentRecordOrderOptions,retirementRecordSort,v=>{retirementRecordSort=v;draw();});order.setAttribute('aria-label','Orden de bajas');
 const view=select([['cards','▦ Tarjetas'],['list','☰ Lista']],retirementRecordView,v=>{retirementRecordView=v;draw();});view.setAttribute('aria-label','Tipo de vista');
 const controls=toolbar(searchInput('Buscar equipo, código, receptor o motivo…',draw),equipmentRecordDateField('Desde',retirementFrom,v=>{retirementFrom=v;draw();}),equipmentRecordDateField('Hasta',retirementTo,v=>{retirementTo=v;draw();}),order,view);controls.classList.add('equipment-catalog-toolbar','grouping-toolbar','retirement-search','equipment-status-filters');
 const root=n('section',null,'equipment-retirement-view retirement-designed-view');content.append(nav,controls,root);let allRetired=null,loading=true,loadError=false,filter='authorise';
 function empty(icon,title,description){const box=n('div',null,'retirement-empty-state'),glyph=n('span',null,'retirement-empty-icon');glyph.append(recordIcon(icon));box.append(glyph,n('strong',title),n('p',description));return box;}
 function chip(icon,label,value,tone){const cell=n('span',null,'retirement-card-fact');cell.dataset.tone=tone||'';const copy=n('span');copy.append(n('small',label),n('strong',value));cell.append(recordIcon(icon),copy);return cell;}
 function card(p,stage,tone,details,action,handler){
  const el=b('','equipment-retirement-card retirement-designed-card',handler);el.dataset.tone=tone;const header=n('span',null,'retirement-card-head'),pic=n('span',null,'retirement-card-photo'),copy=n('span',null,'retirement-card-title');pic.append(photo(p,true,true));copy.append(n('strong',p?.name||'Equipo'),n('small',p?.code||'—'));header.append(pic,copy);
  const flag=n('span',null,'retirement-card-stage');flag.append(recordIcon(tone==='complete'?'check':tone==='authorise'?'shield-check':'transfer'),n('span',stage));const body=n('span',null,'retirement-card-details');body.append(...details);const footer=n('span',null,'retirement-card-action');footer.append(n('span',action),recordIcon('chevron-right'));el.append(header,flag,body,footer);return el;
 }
 function draw(){
  root.replaceChildren();nav.replaceChildren();const match=fields=>normalize(fields.filter(Boolean).join(' ')).includes(normalize(search));const range=date=>{const day=String(date||'').slice(0,10);return (!retirementFrom||day>=retirementFrom)&&(!retirementTo||day<=retirementTo);};
  const stages=retirementStages(data.incidents||[],allRetired||data.movements||[],item);
  const pending=stages.pending.filter(({i,o})=>range(i.detected_on)&&match([item(i.item_id)?.name,item(i.item_id)?.code,o.payer,o.destination_plan?.note,o.description,i.responsible])).sort((a,b)=>compareEquipmentRecords(a,b,retirementRecordSort,x=>incidentRecordProjection(x.i)));
  const toAuthorise=({o})=>o.kind==='retirement'?(!o.retirement_stage||o.retirement_stage==='requested'):o.destination_plan.stage==='proposed';
  const authorise=pending.filter(toAuthorise),deliver=pending.filter(x=>!toAuthorise(x));
  const completed=stages.completed.filter(m=>range(m.occurred_at)&&match([item(m.item_id)?.name,item(m.item_id)?.code,m.notes,m.responsible,m.received_by])).sort((a,b)=>compareEquipmentRecords(a,b,retirementRecordSort,m=>({id:m.id,name:item(m.item_id)?.name,code:item(m.item_id)?.code,created:m.occurred_at,modified:m.occurred_at})));
  for(const [key,label,description,value,icon,tone] of [['authorise','Por autorizar','Pendientes de aprobación',String(authorise.length),'shield-check','authorise'],['deliver','Por entregar','Pendientes de recepción física',String(deliver.length),'transfer','deliver'],['complete','Bajas definitivas','Equipos retirados del inventario',loading||loadError?'…':String(completed.length),'retire','complete']]){
   const tile=b('','retirement-status-tile',()=>{filter=key;draw();});tile.dataset.tone=tone;tile.title=description;tile.setAttribute('aria-pressed',String(filter===key));const top=n('span',null,'retirement-status-top');top.append(recordIcon(icon),n('strong',value));const copy=n('span',null,'retirement-status-copy');copy.append(n('strong',label),n('small',description));tile.append(top,copy);nav.append(tile);
  }if(retirementFrom&&retirementTo&&retirementFrom>retirementTo){root.append(sectionEmpty('Selecciona un período válido.'));return;}
  function group(title,description,count,tone){const section=n('section',null,'retirement-card-section');section.dataset.tone=tone;const head=n('header',null,'retirement-group-header'),copy=n('div');copy.append(n('h2',title),n('p',description));head.append(copy,n('span',count,'incident-list-count'));section.append(head);root.append(section);return section;}
  if(filter!=='complete'){
   const selected=filter==='authorise'?authorise:deliver,section=group(filter==='authorise'?'Bajas por autorizar':'Bajas por entregar','Solicitudes que aún requieren una actuación antes de la baja definitiva.',String(selected.length),'pending');
   if(!selected.length)section.append(empty('shield-check','No hay bajas en esta etapa','Las solicitudes correspondientes aparecerán aquí cuando se registren.'));
   else{
    const detailsFor=({i,o})=>{const authorising=toAuthorise({o}),stage=authorising?'Por autorizar':o.kind==='retirement'&&o.retirement_stage==='handed_over'?'Por firmar':'Por entregar',responsible=authorising?'Jefe de Área':o.kind==='retirement'?'Manager General':o.destination_plan.kind==='retire'?'Manager General':o.payer||'Trabajador que pagó',destination=o.kind==='retirement'?(authorising?'Solicitud de baja':o.retirement_stage==='handed_over'?'Recepción y firma':'Entrega física al Manager General'):o.destination_plan.kind==='retire'?'Recepción por Manager General':'Entrega al pagador';return {authorising,stage,responsible,destination};};
    const open=({i,o})=>o.kind==='retirement'?incidentDetail(i):void economicDetail(i,o);
    if(retirementRecordView==='list')section.append(equipmentRecordTable(['Equipo','Estado','Responsable','Destino','Detección'],selected,r=>{const d=detailsFor(r);return [equipmentStatusCell(item(r.i.item_id)),badge(d.stage,'retirement-list-state '+(d.authorising?'authorise':'deliver')),d.responsible,d.destination,r.i.detected_on||'—'];},open,'Consultar trámite de baja'));
    else{const grid=n('div',null,'retirement-card-grid');for(const r of selected){const {i,o}=r,d=detailsFor(r);grid.append(card(item(i.item_id),d.stage,d.authorising?'authorise':'deliver',[chip('person',d.authorising?'Autorización':'Recibe',d.responsible),chip('retire','Destino',d.destination)],'Consultar trámite',()=>open(r)));}section.append(grid);}
   }
  }
  if(filter==='complete'){
   const section=group('Bajas definitivas','Equipos retirados del inventario y sus constancias de entrega.',loading||loadError?'…':String(completed.length),'complete');
   if(loading)section.append(empty('clock','Cargando histórico completo','Consultando las bajas registradas.'));
   if(loadError){const error=empty('warning','No se pudo cargar el histórico completo','Se muestran los registros recientes disponibles.');error.append(b('Reintentar','',fetchHistory));section.append(error);}
   if(!completed.length&&!loading&&!loadError)section.append(empty('folder','Todavía no hay bajas registradas','Las bajas definitivas aparecerán aquí con su detalle y constancia.'));
   if(completed.length){
    if(retirementRecordView==='list')section.append(equipmentRecordTable(['Equipo','Fecha','Unidades','Recibe','Valor total','Estado'],completed,m=>[equipmentStatusCell(item(m.item_id)),localDay(m.occurred_at),String(m.quantity),m.received_by||'Sin receptor registrado',money(Number(m.unit_value)*Number(m.quantity)),badge('Baja definitiva','retirement-list-state complete')],retirementDetail,'Ver detalle de baja'));
    else{const grid=n('div',null,'retirement-card-grid');for(const m of completed){const p=item(m.item_id),linked=(data.incidents||[]).some(i=>(i.obligations||[]).some(o=>(o.destination?.movement_id===m.id&&(o.destination.receipt_signed||o.destination.proof_type==="photo"))||(o.resolution?.movement_id===m.id&&o.resolution.receipt_signed)));grid.append(card(p,'Baja definitiva','complete',[chip('calendar','Fecha',localDay(m.occurred_at)),chip('stock','Unidades',String(m.quantity)),chip('person','Recibe',m.received_by||'Sin receptor registrado'),chip('value','Valor total',money(Number(m.unit_value)*Number(m.quantity)))],linked?'Ver detalle y constancia':'Ver detalle',()=>retirementDetail(m)));}section.append(grid);}
   }
  }
 }draw();async function fetchHistory(){loading=true;loadError=false;draw();try{allRetired=await rpc('equipment_retirements');}catch{loadError=true;}finally{loading=false;if(root.isConnected)draw();}}void fetchHistory();
}
function retirementDetail(m){
 const p=item(m.item_id),root=showDialog('Detalle de baja definitiva',null);dialog.classList.add('equipment-incident-dialog','incident-workflow-dialog','equipment-retirement-detail-dialog');
 const related=(data.incidents||[]).flatMap(i=>(i.obligations||[]).filter(o=>o.destination?.movement_id===m.id||o.resolution?.movement_id===m.id).map(o=>({i,o})))[0],i=related?.i,o=related?.o;
 const pictured=o?.destination?.proof_type==="photo",signed=Boolean(pictured||o?.destination?.receipt_signed||o?.resolution?.receipt_signed),authoriser=o?.destination?.authorisation?.authorised_name||o?.retirement_authorisation?.actor_name||'—',receiver=o?.resolution?.recipient||o?.destination?.recipient||m.received_by||'Sin receptor registrado',role=o?.resolution?.recipient_role||'';
 const preview=n('section',null,'wide retirement-detail-hero'),picture=n('div',null,'incident-workflow-photo'),copy=n('div',null,'retirement-detail-identity'),status=n('span',null,'retirement-detail-closed');picture.append(photo(p));if(p)appendEquipmentZoomTrigger(picture,p);status.append(recordIcon('retire'),n('span','Baja definitiva'));copy.append(n('small',p?.code||'—'),n('strong',p?.name||'Equipo'),status);preview.append(picture,copy);root.append(preview);
 const metrics=n('section',null,'wide retirement-detail-metrics');for(const [icon,label,value] of [['calendar','Fecha de baja',localDay(m.occurred_at)],['stock','Unidades',String(m.quantity)],['value','Valor total',money(Number(m.unit_value)*Number(m.quantity))]]){const cell=n('div',null,'retirement-detail-metric'),labelCopy=n('span');labelCopy.append(n('small',label),n('strong',value));cell.append(recordIcon(icon),labelCopy);metrics.append(cell);}root.append(metrics);
 function panel(icon,title){const box=n('section',null,'wide retirement-detail-panel'),head=n('header',null,'retirement-detail-panel-head');head.append(recordIcon(icon),n('strong',title));box.append(head);root.append(box);return box;}
 const motive=panel('warning','Motivo de baja'),problem=n('div',null,'retirement-detail-reason');problem.append(n('small',i?'Problema detectado':'Observaciones'),n('p',i?.problem||m.notes||'Sin observaciones'));motive.append(problem);if(i?.solution){const measure=n('div',null,'retirement-detail-reason');measure.append(n('small','Medida adoptada'),n('p',i.solution));motive.append(measure);}
 const people=panel('clipboard','Autorización y recepción'),route=n('div',null,'retirement-detail-route');
 const peopleRows=[['shield-check','Autorizado por',authoriser,''],['transfer','Registrado por',m.responsible||'—',''],['person','Recibido por',receiver,role]];
 for(const [icon,label,name,subtitle] of peopleRows){const row=n('div',null,'retirement-detail-person'),glyph=n('span',null,'retirement-detail-person-icon'),who=n('div');glyph.append(recordIcon(icon));who.append(n('small',label),n('strong',name));if(subtitle)who.append(n('small',subtitle,'retirement-detail-role'));row.append(glyph,who);route.append(row);}people.append(route);
 const verification=n('div',null,'retirement-detail-proof');verification.dataset.signed=String(signed);verification.append(recordIcon(signed?'shield-check':'info'),n('div',null,'retirement-detail-proof-copy'));verification.children[1].append(n('strong',pictured?'Entrega con fotografía':signed?'Recepción firmada':'Constancia no registrada'),n('small',signed?'Entrega física confirmada':'Consulta el registro de baja'));people.append(verification);
 const details=n('details',null,'wide retirement-detail-more'),summary=n('summary'),body=n('div',null,'retirement-detail-more-body');summary.append(recordIcon('info'),n('strong','Información adicional'),recordIcon('chevron-right'));body.append(facts([['Valor unitario',money(m.unit_value)],['Reposición',m.replacement_value?'Sí':'No']]));if(i&&m.notes){body.append(n('small','Registro de baja'),n('p',m.notes));}details.append(summary,body);root.append(details);
 $('cancel').textContent='Volver';
 if(related){const footer=n('div',null,'wide incident-workflow-actions retirement-detail-footer');footer.append(b('Volver','',closeEditor),b('Ver seguimiento y constancia','primary',()=>o.kind==='retirement'?incidentDetail(i):void economicDetail(i,o)));form.querySelector('footer').append(footer);$('cancel').hidden=true;}
}
function incidentsView(){incidentV2List();}
function warehouseScene(canvas,groups,onSelect){
  const ctx=canvas.getContext('2d');if(!ctx)return {draw(){},rotate(){},zoom(){}};
  let yaw=-.68,zoom=1,selected='',hits=[];
  const racks=Array.from('ABCDEFGH',(letter,i)=>({letter,x:i<4?3.25:6.6,z:1.05+(i%4)*1.87}));
  function draw(position=selected){
    selected=position;hits=[];
    const width=canvas.width,height=canvas.height,scale=Math.min(width/15.2,height/12.4)*zoom;
    const centerX=width/2,centerY=height*.54,cos=Math.cos(yaw),sin=Math.sin(yaw);
    function project(x,y,z){
      const xx=x-4.2,zz=z-4.65,rx=xx*cos-zz*sin,rz=xx*sin+zz*cos;
      return {x:centerX+rx*scale,y:centerY+(rz*.51-y*.86)*scale,depth:rz*.86+y*.51};
    }
    const faces=[],labels=[];
    function face(points,color,edge='',code=''){
      const projected=points.map(p=>project(...p));
      faces.push({points:projected,color,edge,code,depth:projected.reduce((sum,p)=>sum+p.depth,0)/projected.length});
    }
    function box(x,y,z,w,h,d,colors,code=''){
      const [top,front,side]=colors;
      face([[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]],top,'#0003',code);
      face([[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]],front,'#0003',code);
      face([[x,y,z],[x,y,z+d],[x,y+h,z+d],[x,y+h,z]],side,'#0003',code);
      face([[x+w,y,z],[x+w,y,z+d],[x+w,y+h,z+d],[x+w,y+h,z]],side,'#0003',code);
    }
    function label(text,x,y,z,code='',color='#f5f5f5'){labels.push({text,point:project(x,y,z),code,color});}
    ctx.clearRect(0,0,width,height);
    const gradient=ctx.createLinearGradient(0,0,0,height);gradient.addColorStop(0,'#202a31');gradient.addColorStop(1,'#11171d');ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
    // The cutaway room uses the visible building finishes from the reference photographs.
    for(let x=0;x<9;x++)for(let z=0;z<10;z++)face([[x*.93,0,z*.93],[(x+1)*.93,0,z*.93],[(x+1)*.93,0,(z+1)*.93],[x*.93,0,(z+1)*.93]],(x+z)%2?'#92989a':'#a3a7a8','#737b7c');
    box(0,0,0,8.37,.16,.16,['#e0e3e2','#a8b1b2','#909a9b']);
    box(0,0,0,.16,.16,9.3,['#e0e3e2','#a8b1b2','#909a9b']);
    // Windows are displayed as low cutaway wall panels so the aisles remain visible.
    box(.2,.15,.14,8,.55,.1,['#e6e9e8','#c5ccca','#b0b8b8']);
    box(.2,.7,.13,7.9,.1,.12,['#dce3e1','#c3cdcc','#a5adad']);
    for(let i=0;i<8;i++)box(.35+i*.95,.7,.13,.065,.43,.08,['#dce3e1','#adb7b5','#919b9a']);
    const steel=['#363b3d','#171a1d','#252a2c'],wood=['#c4a575','#8a6b45','#a48a64'];
    for(const rack of racks){
      const {x,z,letter}=rack,w=1.32,d=1.66;
      for(let level=1;level<=equipmentShelfLevels;level++){
        const y=.25+(equipmentShelfLevels-level)*.67,code=letter+level,active=selected===code;
        box(x,y,z,w,.09,d,active?['#ffda03','#d3af00','#efc800']:wood,code);
        const list=groups.get(code)||[];
        const containersOnShelf=data.containers.filter(c=>String(c.shelf||'').replace('-','').toUpperCase()===code&&(!c.location||['Almacén','Almacén tecnológico'].includes(c.location)));
        for(const [index,c] of containersOnShelf.slice(0,3).entries()){
          const linked=item(c.equipment_item_id),identifier=linked?.equipment_letter||(/^[A-Z]$|^\d+$/i.test(c.code)?c.code:'');
          const depth=.43,objectZ=z+.09+index*.49;
          box(x+.16,y+.09,objectZ,w-.32,.40,depth,['#3e4245','#181b1d','#272c2e'],code);
          box(x+.13,y+.49,objectZ-.015,w-.26,.055,depth+.03,c.kind==='guacal'?['#ffda03','#c5a700','#e1c300']:['#474d50','#23272a','#303639'],code);
          if(identifier)label(identifier,x+w*.5,y+.30,objectZ+depth,code);
        }
        if(!containersOnShelf.length&&list.length)box(x+.23,y+.09,z+.23,w-.46,.27,.63,['#555d60','#303638','#41484a'],code);
        label(code,x+w*.52,y+.13,z+d+.025,code,active?'#ffda03':'#fff');
      }
      for(const dx of [0,w-.055])for(const dz of [0,d-.055])box(x+dx,.14,z+dz,.055,3.42,.055,steel);
      label('Estante '+letter,x+w*.5,3.65,z+d*.5,'','#ffda03');
    }
    // White cabinet, technician's desk and chair visible in the photographs.
    box(.33,.14,7.65,1.35,2.25,1.1,['#fafafa','#dadfdf','#bfc7c7']);
    for(let i=0;i<6;i++)box(.37,.2+i*.34,8.74,1.26,.27,.055,['#f2f4f4','#e0e5e5','#b4bdbd']);
    label('Gavetas',1,2.53,8.2,'','#fff');
    box(.4,.14,.45,1.52,.78,.85,['#92554b','#573a34','#6c4540']);
    box(.75,.94,.65,.84,.46,.10,['#373a40','#22282b','#15191c']);
    box(.83,.98,.76,.68,.32,.035,['#e4e7ed','#a9b9c3','#8297a1']);
    box(1.1,.14,1.67,.64,.4,.6,['#f4cf03','#b6a400','#c6ad00']);box(1.1,.53,1.67,.64,.57,.10,['#f4cf03','#b6a400','#c6ad00']);
    label('Puesto técnico',1.15,1.65,.9,'','#fff');
    faces.sort((a,b)=>a.depth-b.depth);
    for(const f of faces){
      ctx.beginPath();f.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=f.color;ctx.fill();
      if(f.edge){ctx.strokeStyle=f.edge;ctx.lineWidth=.7;ctx.stroke();}
      hits.push(f);
    }
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const {text,point,code,color} of labels){
      const size=code?12:13;ctx.font='600 '+size+'px system-ui';const length=ctx.measureText(text).width+10;
      ctx.fillStyle=code&&selected===code?'#4b4209':'#12181dcc';ctx.fillRect(point.x-length/2,point.y-10,length,20);
      ctx.fillStyle=color;ctx.fillText(text,point.x,point.y);
      if(code)hits.push({code,points:[{x:point.x-length/2,y:point.y-10},{x:point.x+length/2,y:point.y-10},{x:point.x+length/2,y:point.y+10},{x:point.x-length/2,y:point.y+10}]});
    }
  }
  function pointInPolygon(x,y,points){
    let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
      const a=points[i],b=points[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }return inside;
  }
  canvas.addEventListener('click',event=>{
    const rect=canvas.getBoundingClientRect(),x=(event.clientX-rect.left)*canvas.width/rect.width,y=(event.clientY-rect.top)*canvas.height/rect.height;
    const hit=[...hits].reverse().find(f=>pointInPolygon(x,y,f.points));if(hit?.code)onSelect(hit.code);
  });
  return {draw,rotate(delta){yaw+=delta;draw();},zoom(delta){zoom=Math.max(.75,Math.min(1.45,zoom+delta));draw();},reset(){yaw=-.68;zoom=1;draw();}};
}
function mapView(){
  content.append(heading('Mapa del almacén'));
  const groups=new Map(),allPositions=equipmentPositions[0][1];
  for(const p of data.items.filter(p=>p.retired<p.quantity)){
    const root=containerBreadcrumb(p.container_id)[0],location=(root?.location||p.location||'');
    if(location&&!['Almacén','Almacén tecnológico'].includes(location))continue;
    const raw=root?.shelf||p.shelf||'Sin estante',key=String(raw).replace(/^([A-H])-([1-5])$/i,'$1$2').toUpperCase();
    const group=allPositions.includes(key)?key:raw;if(!groups.has(group))groups.set(group,[]);groups.get(group).push(p);
  }
  const panel=n('section',null,'card warehouse-map-panel'),toolbarRow=n('div',null,'warehouse-map-toolbar');
  const title=n('div',null,'warehouse-map-title');title.append(n('h3','Almacén tecnológico'),n('p','Distribución aproximada a partir de las fotografías · selecciona un nivel para consultar su inventario.','muted'));
  const controls=n('div',null,'warehouse-map-controls'),canvas=n('canvas',null,'warehouse-map-canvas');canvas.width=1100;canvas.height=670;canvas.setAttribute('aria-label','Vista tridimensional del almacén tecnológico. Usa los selectores de estante para consultar sus niveles.');
  const layout=n('div',null,'warehouse-map-layout'),viewport=n('div',null,'warehouse-map-viewport'),side=n('div',null,'warehouse-map-side'),rackGrid=n('div',null,'warehouse-map-racks'),details=n('div',null,'warehouse-map-details');
  const scene=warehouseScene(canvas,groups,choose);
  controls.append(b('↶','',()=>scene.rotate(-Math.PI/6)),b('↷','',()=>scene.rotate(Math.PI/6)),b('−','',()=>scene.zoom(-.12)),b('+','',()=>scene.zoom(.12)),b('Restablecer','',()=>scene.reset?.()));
  ['Girar a la izquierda','Girar a la derecha','Alejar','Acercar','Restablecer vista'].forEach((label,index)=>controls.children[index].setAttribute('aria-label',label));
  toolbarRow.append(title,controls);viewport.append(canvas);side.append(n('h3','Estantes y niveles'),rackGrid,details);layout.append(viewport,side);panel.append(toolbarRow,layout);content.append(panel);
  for(const letter of 'ABCDEFGH'){
    const rack=n('div',null,'warehouse-map-rack');rack.append(n('strong',letter));
    for(let i=1;i<=equipmentShelfLevels;i++){const code=letter+i,button=b(code,'warehouse-map-level',()=>choose(code));button.dataset.position=code;button.setAttribute('aria-pressed','false');button.title=(groups.get(code)||[]).length+' referencias';rack.append(button);}rackGrid.append(rack);
  }
  function choose(code){
    scene.draw(code);for(const button of rackGrid.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.position===code));
    const items=groups.get(code)||[];details.replaceChildren(n('h3','Estante '+code),n('p',items.length+' referencias · '+items.reduce((sum,p)=>sum+p.on_hand,0)+' unidades en almacén','muted'));
    if(!items.length)details.append(sectionEmpty('Sin equipos registrados en este nivel.'));
    for(const p of items){const row=b('','warehouse-map-item',()=>detailItem(p));const thumb=n('span',null,'warehouse-map-item-photo');thumb.append(photo(p,true));const copy=n('span');copy.append(n('strong',p.name),n('small',p.code+' · '+p.on_hand+' en almacén'));row.append(thumb,copy,n('span','›'));details.append(row);}
  }
  choose('A1');
  const other=[...groups].filter(([key])=>!allPositions.includes(key));
  if(other.length){const extra=n('section',null,'card');extra.append(n('h3','Otras ubicaciones del almacén'));for(const [key,items] of other){const group=n('div',null,'warehouse-map-other');group.append(n('strong',key),table(['Código','Equipo','En almacén'],items.map(p=>[p.code,p.name,p.on_hand])));extra.append(group);}content.append(extra);}
}
function render(){
 const sections=$('equipment-sections'),overview=$('dashboard-overview');
 const gallery=categoryGallery();if(gallery.parentNode!==sections)sections.replaceChildren(gallery);sections.hidden=false;overview.hidden=tab!=='summary';$('dashboard-charts').replaceChildren();$('hero-actions').hidden=tab!=='summary';
 content.replaceChildren();({summary,items:itemsView,containers:containersView,orders:ordersView,moves:movesView,incidents:incidentsView,retirements:retirementsView,map:mapView}[tab]||summary)();
 for(const view of [content,overview]){
  view.classList.remove('equipment-view-enter');
  if(!view.hidden)requestAnimationFrame(()=>{if(!view.hidden)view.classList.add('equipment-view-enter');});
 }
}
function restoreEquipmentDetail(){const previous=detailReturn;detailReturn=null;if(previous?.incidentId){const incident=data.incidents.find(i=>i.id===previous.incidentId);if(!incident)return false;const economic=previous.economicId&&incident.obligations?.find(o=>o.id===previous.economicId);if(economic)void economicDetail(incident,economic);else incidentDetail(incident);return true;}if(previous?.ungrouped){openUngroupedDetail();return true;}if(previous?.containerId){const group=container(previous.containerId);if(!group)return false;openContainerDetail(group,previous.filter,previous.query||'');return true;}const p=previous&&item(previous.id);if(!p)return false;detailItem(p,previous.tab,previous.origin);return true;}
const taskIncidentMode=new URLSearchParams(location.search).get('taskReturn')==='1'&&new URLSearchParams(location.search).get('requestCenter')==='1'&&window.parent!==window;
const taskIncidentMessage=(type,extra={})=>{if(taskIncidentMode)window.parent.postMessage({type,...extra},location.origin);};
function closeEditor(){if(!busy){if(kitPreviewReturn){kitPreviewReturn();return;}if(restoreEquipmentDetail())return;dialogEpoch++;stopScan();submitAction=null;dialog.close();if(taskIncidentMode)taskIncidentMessage('task-incidence-return');else if(new URLSearchParams(location.search).get('requestCenter')==='1'&&window.parent!==window)window.parent.postMessage({type:'unified-request-return'},location.origin);}}
$('close').onclick=$('cancel').onclick=closeEditor;// File inputs emit a bubbling 'cancel' when the native gallery is dismissed.
// Only the editor's own cancel event may close the equipment draft.
dialog.addEventListener('cancel',e=>{if(e.target!==dialog)return;e.preventDefault();closeEditor();});form.onsubmit=async e=>{e.preventDefault();if(!submitAction||busy||kitPreviewReturn)return;if(activeEquipmentWizard&&!activeEquipmentWizard.atEnd()){activeEquipmentWizard.advance();return;}if(activeEquipmentWizard&&!activeEquipmentWizard.validateAll())return;busy=true;taskIncidentMessage('task-incidence-busy',{busy:true});const save=$('save'),original=[...save.childNodes],isItem=dialog.classList.contains('equipment-editor');save.disabled=true;if(isItem){save.textContent='Guardando…';$('form-error').textContent='';}let committed=false;try{await submitAction();committed=true;if(window.parent!==window)window.parent.postMessage({type:'equipment-incidents-changed'},location.origin);dialogEpoch++;stopScan();submitAction=null;if(isItem){save.textContent='Guardado';$('form-error').textContent='Actualizando inventario…';}if(!detailReturn)dialog.close();await load(true);if(detailReturn&&!restoreEquipmentDetail())dialog.close();}catch(err){if(committed){detailReturn=null;dialog.close();const msg=$('message');msg.textContent='Cambios guardados. No se pudo actualizar el inventario.';for(const node of [content,$('equipment-sections'),$('hero-actions'),$('dock')])node.inert=true;msg.append(document.createTextNode(' '),b('Actualizar','',async()=>{try{await load(true);}catch{msg.textContent='Cambios guardados. Recarga la vista para actualizar el inventario.';}}));}else{$('form-error').textContent=err.message||'No se pudo guardar.';if(isItem)save.replaceChildren(...original);}}finally{busy=false;save.disabled=false;taskIncidentMessage('task-incidence-busy',{busy:false});if(!dialog.open)taskIncidentMessage('task-incidence-unavailable');}};
client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){equipmentLoadEpoch++;ready=false;detailReturn=null;pendingOperations.clear();stopScan();data={caps:{},items:[],containers:[],orders:[],movements:[],incidents:[]};content.replaceChildren();content.hidden=true;$('equipment-sections').hidden=true;$('dashboard-overview').hidden=true;$('dashboard-charts').replaceChildren();$('dock').hidden=true;$('hero-actions').hidden=true;$('hero-actions').replaceChildren();dialog.close();closeMore();$('message').textContent='Sesión terminada.';requestNav();}});
window.addEventListener('pagehide',stopScan);
async function initialEquipmentLoad(){try{$('message').textContent=new URLSearchParams(location.search).get('requestCenter')==='1'?'Cargando solicitud…':'Cargando inventario…';await load();const params=new URLSearchParams(location.search),view=params.get('view'),action=params.get('action');if(params.get('requestCenter')!=='1'&&tabs.some(x=>x[0]===view)){const requested=params.get('status');status=view==='orders'&&['returns','overdue','pending'].includes(requested)||view==='incidents'&&(Object.hasOwn(incidentNames,requested)||requested==='economic')?requested:'';setTab(view,true);}const selected=item(params.get('item'));if(selected)detailItem(selected);else if(params.get('incident')){const inc=data.incidents.find(i=>i.id===params.get('incident'));if(inc){const ob=inc.obligations?.find(o=>o.kind==='economic'&&(o.id===params.get('economic')||taskIncidentMode&&o.task_id===params.get('task')));if(ob)void economicDetail(inc,ob);else incidentDetail(inc);taskIncidentMessage('task-incidence-ready');}else if(params.get('requestCenter')==='1'){$('message').textContent=taskIncidentMode?'La incidencia ya no está disponible. Vuelve a la tarea.':'La solicitud ya no está disponible para este perfil. Regresa a Solicitudes.';taskIncidentMessage('task-incidence-unavailable');}}if(manage()){if(action==='scan')scanDialog(null,true);else if(action==='incident')incidentPicker();else if(action==='out')editOrder(null,true);else if(action==='return')returnPicker();}}catch(e){const message=$('message');message.textContent=e.message||'No se pudo cargar el inventario.';message.append(document.createTextNode(' '),b('Reintentar','',()=>void initialEquipmentLoad()));taskIncidentMessage('task-incidence-unavailable');}};void initialEquipmentLoad();
})();