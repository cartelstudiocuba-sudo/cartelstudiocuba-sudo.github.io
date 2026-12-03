(()=>{'use strict';
const client=CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
const $=id=>document.getElementById(id),content=$('content'),dialog=$('editor'),form=$('form');
const tabs=[['summary','Resumen','⌂'],['items','Equipos','▣'],['containers','Kits y maletas','▤'],['orders','Pedidos','▧'],['moves','Movimientos','⇄'],['incidents','Incidencias y bajas','⚠'],['map','Mapa 3D','⌖']];
const categories=['Medios','Cámara','Sonido','Luces','Fotografía','Arte','Almacén','Activos fijos','Generación de contenido'];
const categoryIcons=["<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M7 8h10M7 12h10M7 16h6\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"6\" width=\"18\" height=\"15\" rx=\"3\"/><path d=\"M8 6l2-3h4l2 3\"/><circle cx=\"12\" cy=\"13\" r=\"4\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"9\" y=\"2\" width=\"6\" height=\"14\" rx=\"3\"/><path d=\"M5 11v2a7 7 0 0 0 14 0v-2M12 20v2m-4 0h8\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 15a7 7 0 1 1 8 0l-1 4H9zM10 22h4\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><circle cx=\"12\" cy=\"13\" r=\"4\"/><path d=\"M7 5l2-3h6l2 3\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4 2 2 0 0 1 1-3h2a3 3 0 0 0 3-3 9 9 0 0 0-9-8z\"/><circle cx=\"7\" cy=\"11\" r=\"1\"/><circle cx=\"11\" cy=\"7\" r=\"1\"/><circle cx=\"17\" cy=\"9\" r=\"1\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"17\" rx=\"2\"/><path d=\"M3 10h18M3 16h18M8 7h2m4 0h2M8 13h2m4 0h2\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M12 17v4m-5 0h10\"/></svg>","<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"m10 8 6 4-6 4z\"/></svg>"];
const conditionNames={good:'Buen estado',issue:'Con incidencia',maintenance:'En mantenimiento'},orderNames={requested:'Solicitado',preparing:'En preparación',delivered:'Entregado',returned:'Devuelto',cancelled:'Cancelado'},moveNames={entry:'Entrada',out:'Salida',return:'Devolución',retire:'Baja',adjust_in:'Ajuste de cantidad (+)',adjust_out:'Ajuste de cantidad (−)'},incidentNames={detected:'Detectada',review:'En revisión',repair:'En reparación',resolved:'Resuelta'},containerNames={kit:'Kit',maleta:'Maleta',guacal:'Guacal',submaleta:'Submaleta',pack:'Pack'};
let data={caps:{},items:[],containers:[],orders:[],movements:[],incidents:[]},tab='summary',category='',search='',status='',selectedContainer=null,globalLinks=[],ready=false,busy=false,submitAction=null,scanStream=null,scanTick=null,dialogEpoch=0,activeEquipmentWizard=null,detailReturn=null;
const n=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const b=(text,cls,fn)=>{const el=n('button',text,cls);el.type='button';el.onclick=fn;return el;};
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const money=v=>new Intl.NumberFormat('es-CU',{style:'currency',currency:'USD',currencyDisplay:'code'}).format(v);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const item=id=>data.items.find(x=>x.id===id),container=id=>data.containers.find(x=>x.id===id);
const manage=()=>data.caps.manage===true,canOrder=()=>data.caps.order===true;
const reserved=p=>data.orders.filter(o=>o.status==='preparing').reduce((sum,o)=>sum+o.lines.filter(l=>l.item_id===p.id).reduce((a,l)=>a+l.requested-l.delivered,0),0);
const available=p=>p.condition==='good'?Math.max(0,p.on_hand-reserved(p)):0;
const currentStatus=p=>p.retired===p.quantity?'retired':p.condition;
const safePhoto=s=>typeof s==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
async function rpc(name,args={}){const {data,error}=await client.rpc(name,args);if(error)throw error;return data;}
const pendingOperations=new Map();
async function mutate(action,id,values){const key=JSON.stringify([action,id||null,values]);let req=pendingOperations.get(key);if(!req){req=crypto.randomUUID();pendingOperations.set(key,req);}const result=await rpc('equipment_action',{p_action:action,p_id:id||null,p_data:{...values,operation_id:req}});pendingOperations.delete(key);return result;}
function heading(title){return n('h2',title,'heading')}
function toolbar(...nodes){const el=n('div',null,'toolbar');el.append(...nodes);return el;}
function sectionEmpty(text){return n('p',text,'empty');}
function badge(text,cls=''){return n('span',text,'badge '+cls);}
function photo(p,small=false){if(safePhoto(p?.photo)){const image=n('img',null,small?'device-photo':'');image.src=p.photo;image.alt=p.name||'';return image;}const placeholder=n('span','▧');return placeholder;}
function facts(rows){const root=n('div',null,'facts');for(const [label,value] of rows){const el=n('div');el.append(n('small',label),n('strong',String(value??'—')));root.append(el);}return root;}
function table(headers,rows){const wrap=n('div',null,'table-wrap'),t=n('table'),head=n('thead'),tr=n('tr');for(const h of headers)tr.append(n('th',h));head.append(tr);const body=n('tbody');for(const row of rows){const line=n('tr');for(const val of row){const td=n('td');if(val instanceof Node)td.append(val);else td.textContent=String(val??'—');line.append(td);}body.append(line);}t.append(head,body);wrap.append(t);return wrap;}
function searchInput(placeholder,callback){const input=n('input');input.type='search';input.placeholder=placeholder;input.value=search;input.setAttribute('aria-label',placeholder);input.oninput=()=>{search=input.value;callback();};return input;}
function select(options,value,fn){const el=n('select');for(const [key,label] of options)el.append(new Option(label,key));el.value=value;el.onchange=()=>fn(el.value);return el;}
function setTab(name,keep=false){if(!tabs.some(x=>x[0]===name))name='summary';tab=name;if(!keep){search='';category='';status='';}closeMore();drawDock();render();window.scrollTo(0,0);}
function drawDock(){const dock=$('dock');dock.replaceChildren();for(const [key,label,icon] of tabs){const el=b('', ['moves','incidents','map'].includes(key)?'extra':'',()=>setTab(key));el.append(n('i',icon),n('span',label));if(tab===key)el.setAttribute('aria-current','page');dock.append(el);}const more=b('','compact-more',openMore);more.append(n('i','☰'),n('span','Más'));if(['moves','incidents','map'].includes(tab))more.setAttribute('aria-current','page');dock.append(more);dock.hidden=!ready;}
function closeMore(){if($('more').open)$('more').close();}
function openMore(){const root=$('more-content');root.replaceChildren();const group=n('div',null,'menu-group');group.append(n('h3','Equipamiento'));for(const [key,label,icon] of tabs)group.append(b(icon+'  '+label,'',()=>setTab(key)));root.append(group);const groups=new Map();for(const link of globalLinks){if(link.key==='/equipamiento.html')continue;if(!groups.has(link.group))groups.set(link.group,[]);groups.get(link.group).push(link);}for(const [name,links] of groups){const section=n('div',null,'menu-group');section.append(n('h3',name));for(const link of links){const el=b(link.label,'',()=>{closeMore();window.parent.postMessage({type:'fridge-navigation-go',key:link.key},location.origin);});el.disabled=!!link.disabled;section.append(el);}root.append(section);}if(window.parent===window){const a=n('a','Volver a Inicio','action');a.href='/dashboard.html';root.append(a);}$('more').showModal();}
function requestNav(){if(window.parent!==window)window.parent.postMessage({type:'fridge-navigation-request',ready:ready&&matchMedia('(max-width:900px)').matches},location.origin);else document.body.classList.toggle('compact',matchMedia('(max-width:900px)').matches);}
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==window.parent)return;if(event.data?.type==='fridge-navigation-items'){globalLinks=Array.isArray(event.data.items)?event.data.items:[];document.body.classList.toggle('compact',event.data.unified===true);}if(event.data?.type==='fridge-navigation-refresh')requestNav();});
window.addEventListener('resize',requestNav);$('close-more').onclick=closeMore;
function drawHeroActions(){
  const actions=$('hero-actions');
  actions.replaceChildren();
  const add=(label,color,path,handler)=>{
    const button=b('','hero-action '+color,handler);
    const icon=n('span',null,'hero-action-icon');
    icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
    button.append(icon,n('span',label));
    actions.append(button);
  };
  if(manage())add('Nuevo equipo','hero-new','<path d="M12 5v14M5 12h14"/>',()=>editItem());
  if(canOrder())add('Pedido de tecnología','hero-order','<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6"/>',editOrder);
  if(manage())add('Escanear código','hero-scan','<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M3 12h18M7 7v2m5-2v2m5-2v2M7 15v2m5-2v2m5-2v2"/>',()=>scanDialog());
  add('Mapa del almacén','hero-map','<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',()=>setTab('map'));
  actions.hidden=false;
}
async function load(){data=await rpc('equipment_list');ready=true;drawHeroActions();$('message').textContent='';content.hidden=false;drawDock();render();requestNav();}
function categoryGallery(compact=false){const grid=n('div',null,compact?'categories equipment-category-strip':'categories');const entries=categories.map((label,i)=>[label,i]);if(compact)entries.unshift(['Todas',-1]);entries.forEach(([label,i])=>{const key=i===-1?'':label;const el=b('','category',()=>{category=compact&&category===key?'':key;search='';status='';setTab('items',true);});if(compact)el.setAttribute('aria-pressed',String(category===key));const img=n('img',null,'category-photo');img.src=i===-1?'/assets/protocol-project-equipment.webp':'/assets/equipment-category-'+i+'.webp';if(i===-1){el.classList.add('equipment-category-all');img.onerror=()=>{img.onerror=null;img.src='/assets/investment-banner.webp';};}img.alt='';const caption=n('span',null,'category-caption'),icon=n('span',null,'category-icon'),copy=n('span',null,'category-copy');icon.innerHTML=categoryIcons[i===-1?0:i];copy.append(n('strong',label),n('small',data.items.filter(p=>(i===-1||p.category===label)&&p.retired<p.quantity).length+' referencias'));caption.append(icon,copy,n('span','›','category-arrow'));el.append(img,caption);grid.append(el);});return grid;}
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
function summary(){
  const active=data.items.filter(p=>p.quantity>p.retired),todayKey=today();
  const totals={available:0,reserved:0,out:0,issue:0,maintenance:0};
  for(const p of active){
    totals.out+=Math.max(0,p.quantity-p.retired-p.on_hand);
    if(p.condition==='issue')totals.issue+=p.on_hand;
    else if(p.condition==='maintenance')totals.maintenance+=p.on_hand;
    else{totals.available+=available(p);totals.reserved+=Math.min(p.on_hand,reserved(p));}
  }
  const requests=data.orders.filter(pendingOrders),returns=data.orders.filter(o=>pendingReturn(o)>0).sort((a,b)=>(a.due_on||'9999').localeCompare(b.due_on||'9999'));
  const overdue=returns.filter(o=>o.due_on&&o.due_on<todayKey);
  const issues=active.filter(p=>p.condition==='issue'),repairs=active.filter(p=>p.condition==='maintenance');
  const stats=n('div',null,'stats dashboard-stats');
  for(const [label,count,color,icon,handler,unit] of [
    ['Disponibles',totals.available,'green','▣',()=>dashboardItems('available'),'unidades'],
    ['Solicitudes de salida',requests.length,'blue','▧',()=>dashboardOrders('pending'),'pedidos'],
    ['En proyectos',totals.out,'purple','⇄',()=>dashboardItems('out'),'unidades fuera'],
    ['Pendientes de devolución',returns.reduce((a,o)=>a+pendingReturn(o),0),'orange','↩',()=>dashboardOrders('returns'),overdue.length+(overdue.length===1?' pedido vencido':' pedidos vencidos')],
    ['Con incidencias',issues.length,'red','⚠',()=>dashboardItems('issue'),'referencias'],
    ['En reparación / mantenimiento',repairs.length,'violet','⚒',()=>dashboardItems('maintenance'),'referencias']
  ]){const card=b('','stat '+color,handler);card.append(n('span',label),n('strong',String(count)),n('small',unit),n('i',icon));stats.append(card);}
  content.append(stats);
  const charts=n('div',null,'dashboard-grid'),inventory=dashboardPanel('Estado del inventario','Ver equipos',()=>setTab('items'));
  const segments=[['Disponibles',totals.available,'#16cba4','available'],['Reservados',totals.reserved,'#338dff','reserved'],['En proyectos',totals.out,'#9876fb','out'],['Con incidencias',totals.issue,'#f15b85','issue'],['Mantenimiento',totals.maintenance,'#ffad49','maintenance']];
  const total=segments.reduce((a,x)=>a+x[1],0),graph=n('div',null,'dashboard-donut-wrap'),donut=n('div',null,'dashboard-donut'),center=n('div',null,'dashboard-donut-center'),legend=n('div',null,'dashboard-legend');
  let angle=0;const slices=[];for(const [label,count,color,filter] of segments){const next=angle+(total?count/total*360:0);if(count)slices.push(color+' '+angle+'deg '+next+'deg');angle=next;const row=b('','dashboard-legend-row',()=>dashboardItems(filter));const dot=n('i');dot.style.background=color;row.append(dot,n('span',label),n('strong',String(count)));legend.append(row);}
  donut.style.background=total?'conic-gradient('+slices.join(',')+')':'#304b63';center.append(n('strong',String(total)),n('small','unidades activas'));donut.append(center);graph.append(donut,legend);inventory.append(graph);
  const movement=dashboardPanel('Entradas y salidas · esta semana','Movimientos',()=>setTab('moves')),days=n('div',null,'dashboard-bars'),key=n('div',null,'dashboard-chart-key');key.append(n('span','● Entradas y devoluciones','dashboard-in'),n('span','● Salidas','dashboard-out'));
  const monday=new Date(todayKey+'T12:00:00Z');monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
  const week=Array.from({length:7},(_,i)=>{const date=new Date(monday);date.setUTCDate(date.getUTCDate()+i);const day=date.toISOString().slice(0,10),moves=data.movements.filter(m=>localDay(m.occurred_at)===day);return {day,incoming:moves.filter(m=>['entry','return'].includes(m.kind)).reduce((a,m)=>a+m.quantity,0),outgoing:moves.filter(m=>m.kind==='out').reduce((a,m)=>a+m.quantity,0)};});
  const max=Math.max(1,...week.flatMap(d=>[d.incoming,d.outgoing]));for(const [i,d] of week.entries()){const column=n('div',null,'dashboard-bar-day'),bars=n('div',null,'dashboard-bar-pair');for(const [value,cls] of [[d.incoming,'incoming'],[d.outgoing,'outgoing']]){const bar=n('div',null,'dashboard-bar '+cls),fill=n('div');fill.style.height=(value/max*100)+'%';bar.append(n('span',String(value)),fill);bars.append(bar);}column.append(bars,n('small',['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][i]));days.append(column);}movement.append(key,days);charts.append(inventory,movement);content.append(charts);
  const attention=dashboardPanel('Atención prioritaria',null),next=dashboardPanel('Devoluciones próximas y vencidas','Ver pedidos',()=>dashboardOrders('returns'));
  if(overdue.length)attention.append(dashboardRow('Devoluciones vencidas',overdue.length+(overdue.length===1?' pedido fuera de fecha':' pedidos fuera de fecha'),String(overdue.reduce((a,o)=>a+pendingReturn(o),0)),()=>dashboardOrders('overdue'),'alert'));
  if(requests.length)attention.append(dashboardRow('Solicitudes de salida',requests.length+(requests.length===1?' pedido por preparar o completar':' pedidos por preparar o completar'),String(requests.length),()=>dashboardOrders('pending'),'warning'));
  if(issues.length)attention.append(dashboardRow('Equipos con incidencias','Revisión pendiente',String(issues.length),()=>dashboardItems('issue'),'alert'));
  if(repairs.length)attention.append(dashboardRow('Reparaciones y mantenimiento','Equipos en seguimiento',String(repairs.length),()=>dashboardItems('maintenance'),'warning'));
  if(!attention.children.length||attention.children.length===1)attention.append(sectionEmpty('No hay alertas pendientes.'));
  for(const o of returns.slice(0,5)){const late=o.due_on&&o.due_on<todayKey;next.append(dashboardRow(o.project,o.responsible+' · '+pendingReturn(o)+' unidades',o.due_on||'Sin fecha',()=>dashboardOrders('returns'),late?'alert':''));}
  if(!returns.length)next.append(sectionEmpty('No hay devoluciones pendientes.'));
  const work=n('div',null,'dashboard-grid');work.append(attention,next);content.append(work);
  const kits=dashboardPanel('Kits y maletas incompletos','Ver agrupaciones',()=>setTab('containers')),recent=dashboardPanel('Movimientos recientes','Ver historial',()=>setTab('moves'));
  const latest=new Map();for(const v of data.verifications||[]){const prev=latest.get(v.container_id);if(!prev||v.checked_at>prev.checked_at)latest.set(v.container_id,v);}
  const incomplete=[...latest.values()].map(v=>({v,missing:(v.items||[]).reduce((sum,x)=>sum+Math.max(0,x.expected-x.checked),0)})).filter(x=>x.missing>0&&container(x.v.container_id)).sort((a,b)=>b.missing-a.missing);
  for(const {v,missing} of incomplete.slice(0,5)){const group=container(v.container_id);kits.append(dashboardRow(group.code+' · '+group.name,'Última verificación: '+localDay(v.checked_at),missing+' faltantes',()=>{selectedContainer=group.id;setTab('containers');},'warning'));}
  if(!incomplete.length)kits.append(sectionEmpty(latest.size?'Sin faltantes en las últimas verificaciones.':'Aún no hay verificaciones de contenido.'));
  for(const m of data.movements.slice(0,5)){recent.append(dashboardRow(moveNames[m.kind]+' · '+(item(m.item_id)?.name||'Equipo'),[m.project,m.responsible].filter(Boolean).join(' · ')||localDay(m.occurred_at),String(m.quantity),()=>setTab('moves')));}
  if(!data.movements.length)recent.append(sectionEmpty('Todavía no hay movimientos registrados.'));
  const lower=n('div',null,'dashboard-grid');lower.append(kits,recent);content.append(lower);
}
function itemMatches(p){return (!category||p.category===category)&&(!search||normalize([p.name,p.code,p.serial,p.equipment_letter,p.brand_model,p.shelf,p.location,containerBreadcrumb(p.container_id).map(x=>x.name+' '+x.code).join(' ')].join(' ')).includes(normalize(search)))&&(!status||(status==='available'?available(p)>0:status==='stock'?p.on_hand>0:status==='out'?p.quantity-p.on_hand-p.retired>0:status==='reserved'?reserved(p)>0:status==='retired'?p.retired>0:p.condition===status&&p.retired<p.quantity));}
function drawItems(){
 const grid=$('item-results');grid.replaceChildren();const list=data.items.filter(itemMatches);
 if(!list.length){grid.append(sectionEmpty('No hay equipos en esta selección. Registra el inventario real para comenzar.'));return;}
 for(const p of list){
  const card=b('','equipment-catalog-card equipment-compact-card',()=>detailItem(p));
  card.setAttribute('aria-label','Ver ficha de '+p.name);
  const picture=n('span',null,'equipment-compact-picture');picture.append(photo(p));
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

function itemsView(){content.append(heading('Categorías de equipamiento'),categoryGallery(true));const controls=toolbar(searchInput('Buscar equipo, código o referencia…',drawItems),select([['','Todas las categorías'],...categories.map(x=>[x,x])],category,v=>{category=v;render();}),select([['','Todos los estados'],['available','Disponibles'],['stock','En almacén'],['reserved','Reservados'],['out','En proyectos'],['issue','Con incidencias'],['maintenance','En mantenimiento'],['retired','Bajas']],status,v=>{status=v;render();}));if(manage())controls.append(b('＋ Nuevo equipo','primary',()=>editItem()),b('▦ Escanear','',()=>scanDialog()));content.append(controls);const grid=n('div',null,'grid equipment-catalog-grid');grid.id='item-results';content.append(grid);drawItems();}
function showDialog(title,action){detailReturn=null;$('close').setAttribute('aria-label','Cerrar');activeEquipmentWizard?.destroy();activeEquipmentWizard=null;form.noValidate=false;dialog.classList.remove('equipment-detail-dialog','equipment-move-dialog','equipment-incident-dialog');$('save').textContent='Guardar';dialog.classList.remove('equipment-wizard');dialog.classList.remove('equipment-editor');$('fields').classList.remove('equipment-editor-fields');stopScan();dialogEpoch++;submitAction=action;$('dialog-title').textContent=title;$('fields').replaceChildren();$('form-error').textContent='';$('save').hidden=!action;$('save').disabled=false;if(!dialog.open)dialog.showModal();return $('fields');}
function field(root,label,name,value='',type='text',opts={}){const wrap=n('label',label,opts.wide?'wide':'');let input;if(opts.options){input=n('select');for(const [v,t] of opts.options)input.append(new Option(t,v));}else if(type==='textarea'){input=n('textarea');input.rows=3;}else{input=n('input');input.type=type;}input.name=name;input.value=String(value??'');if(opts.required)input.required=true;if(opts.min!=null)input.min=opts.min;if(opts.step!=null)input.step=opts.step;if(opts.max!=null)input.max=opts.max;if(opts.readonly)input.readOnly=true;wrap.append(input);root.append(wrap);return input;}
function values(){return Object.fromEntries(new FormData(form).entries());}
async function compressed(file){if(file.size>15000000)throw Error('La imagen supera 15 MB.');const url=URL.createObjectURL(file),img=new Image();try{await new Promise((ok,fail)=>{img.onload=ok;img.onerror=()=>fail(Error('Imagen no compatible'));img.src=url;});const canvas=n('canvas'),size=720,ratio=size/Math.max(img.width,img.height),width=Math.max(1,Math.round(img.width*ratio)),height=Math.max(1,Math.round(img.height*ratio));canvas.width=size;canvas.height=size;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.drawImage(img,Math.round((size-width)/2),Math.round((size-height)/2),width,height);let result=canvas.toDataURL('image/jpeg',.78);if(result.length>350000)result=canvas.toDataURL('image/jpeg',.45);if(result.length>350000)throw Error('No se pudo comprimir la imagen');return result;}finally{URL.revokeObjectURL(url);}}
const equipmentLocations=['Almacén tecnológico','Clóset de arte','Set de maquillaje','Set fotográfico','Pantry','Cubículo de edición','Baño del cubículo de edición','Baño del set fotográfico','Área de fumadores','Balcón','Entrada','Estudio'];
const equipmentPositions=[
  ['Estantes',Array.from('ABCDEF',letter=>Array.from({length:4},(_,i)=>letter+(i+1))).flat()],
  ['Gavetas',Array.from({length:6},(_,i)=>'Gaveta '+(i+1)+' del clóset')],
  ['Divisiones',Array.from('ABCD',letter=>'División '+letter+' del clóset')],
  ['Otros',['Colgado en la pared','Suelto en el almacén','']]
];
function nextEquipmentCode(snapshot=data){
  const used=[...snapshot.items,...snapshot.containers].map(x=>String(x.code).trim());
  const highest=used.reduce((max,code)=>Math.max(max,Number(code.match(/^EQ-(\d{1,12})$/i)?.[1]||0)),0);
  return 'EQ-'+String(highest+1).padStart(4,'0');
}
function equipmentSection(root,title,cls=''){
  const section=n('section',null,'equipment-section '+cls);
  section.append(n('h3',title));root.append(section);return section;
}
function equipmentChoice(root,label,name,initial,options,onChange){
  const wrap=n('div',null,'equipment-choice wide'),input=n('input');
  input.type='hidden';input.name=name;input.value=initial;
  const details=n('details',null,'equipment-select'),summary=n('summary',initial||'Seleccionar…'),list=n('div',null,'equipment-options');
  const choices=options.some(([key])=>key===initial)||!initial?options:[[initial,initial],...options];
  function choose(key,text){input.value=key;summary.textContent=text;details.open=false;for(const option of list.children)option.setAttribute('aria-pressed',String(option.dataset.value===key));}
  for(const [key,text] of choices){const option=b('','equipment-option',()=>{choose(key,text);onChange?.(key);});option.dataset.value=key;
    const copy=n('span',null,'equipment-option-copy'),parts=String(text).split(' · ');
    if(name.startsWith('path_level_')&&parts.length>=2&&key&&key!=='__new__'){
      const identityLength=parts[0].startsWith('Letra ')?2:1,hasLocation=name==='path_level_0'&&parts.length>identityLength+1;
      const title=parts.slice(identityLength,hasLocation?-1:undefined).join(' · ')||text;
      copy.append(n('strong',title),n('small',parts.slice(0,identityLength).concat(hasLocation?[parts.at(-1)]:[]).join(' · ')));
    }else copy.append(n('strong',text));
    const mark=n('span','✓','equipment-option-check');mark.setAttribute('aria-hidden','true');option.append(copy,mark);if(key==='__new__')option.classList.add('equipment-option-create');list.append(option);
  }
  details.addEventListener('toggle',()=>{if(details.open){for(const other of root.closest('#fields')?.querySelectorAll('.equipment-select[open]')||[])if(other!==details)other.open=false;}});
  details.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&details.open){event.preventDefault();event.stopPropagation();details.open=false;summary.focus();}
    if(!['ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault();details.open=true;const rows=[...list.children],index=rows.indexOf(document.activeElement);const next=event.key==='ArrowDown'?Math.min(rows.length-1,index+1):index<0?rows.length-1:Math.max(0,index-1);rows[next]?.focus();
  });
  choose(initial,choices.find(([key])=>key===initial)?.[1]||'Seleccionar…');
  details.append(summary,list);wrap.append(n('span',label,'equipment-label'),input,details);root.append(wrap);return input;
}
function equipmentCategory(root,initial){
  const input=n('input');input.type='hidden';input.name='category';input.value=initial;
  const grid=n('div',null,'equipment-category-grid');
  const choose=value=>{input.value=value;for(const button of grid.children)button.setAttribute('aria-pressed',String(button.dataset.value===value));};
  categories.forEach((label,i)=>{const button=b('','equipment-category-button',()=>choose(label));button.dataset.value=label;const icon=n('span',null,'equipment-category-icon');icon.innerHTML=categoryIcons[i];button.append(icon,n('span',label));grid.append(button);});
  if(!categories.includes(initial)){const legacy=b(initial,'equipment-category-button',()=>choose(initial));legacy.dataset.value=initial;grid.append(legacy);}
  choose(initial);root.append(input,grid);
}
function equipmentShelf(root,initial,onChange){
  const input=n('input');input.type='hidden';input.name='shelf';input.value=initial;
  const tabs=n('div',null,'equipment-position-tabs'),panel=n('div',null,'equipment-position-panel'),panelTitle=n('h4',null,'equipment-position-panel-title'),grid=n('div',null,'equipment-position-grid'),current=n('p','Posición seleccionada: '+(initial||'Sin posición asignada'),'equipment-position-current');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Tipo de ubicación');panel.append(panelTitle,grid);
  const groups=equipmentPositions.map(([label,options])=>[label,[...options]]);
  if(initial&&!groups.some(([,options])=>options.includes(initial)))groups.push(['Actual',[initial]]);
  const choose=value=>{const changed=input.value!==value;input.value=value;current.textContent='Posición seleccionada: '+(value||'Sin posición asignada');for(const button of grid.children)button.setAttribute('aria-pressed',String(button.dataset.value===value));if(changed)onChange?.();};
  function show(index){
    for(const [i,button] of Array.from(tabs.children).entries())button.setAttribute('aria-pressed',String(i===index));
    panelTitle.textContent=groups[index][0]+' disponibles';
    grid.replaceChildren();grid.className='equipment-position-grid'+(index===0?' shelves':'');
    for(const value of groups[index][1]){const label=value.replace(' del clóset','')||'Sin posición asignada';const button=b(label,'equipment-position-button',()=>choose(value));button.dataset.value=value;button.setAttribute('aria-pressed',String(input.value===value));grid.append(button);}
  }
  const icons=['▤','▣','▦','⋯','⌖'];
  groups.forEach(([name],i)=>{const button=b('','equipment-position-tab',()=>show(i));const icon=n('span',icons[i]||'⌖','equipment-position-tab-icon');icon.setAttribute('aria-hidden','true');button.append(icon,n('span',name));tabs.append(button);});
  show(initial?Math.max(0,groups.findIndex(([,options])=>options.includes(initial))):0);
  root.append(input,n('span','Estante y nivel','equipment-label'),tabs,panel,current);return input;
}
function containerDisplay(c){
  const linked=c.equipment_item_id&&item(c.equipment_item_id);
  return [linked?.equipment_letter?'Letra '+linked.equipment_letter:null,linked?.code||c.code,c.name].filter(Boolean).join(' · ');
}
function containerBreadcrumb(id){
  const path=[],seen=new Set();
  while(id&&!seen.has(id)){seen.add(id);const current=container(id);if(!current)break;path.unshift(current);id=current.parent_id;}
  return path;
}
function equipmentContainerPath(root,initial,location,shelf,excludedContainer,onRootChange){
  const original=containerBreadcrumb(initial);
  const chosen=['','',''],drafts=new Map(),area=n('div',null,'equipment-container-path wide');
  if(original.length){chosen[0]=original[0].id;for(const entry of original.slice(1)){if(entry.kind==='pack')chosen[2]=entry.id;else chosen[1]=entry.id;}}
  root.append(area);
  const normalizedLocation=value=>value==='Almacén'?'Almacén tecnológico':value;
  const labels=['Maleta / guacal','Submaleta','Pack'];
  function draw(){
    const selectedRoot=container(chosen[0]);onRootChange?.(selectedRoot);
    area.replaceChildren(n('h3','Agrupación física'),n('p','Selecciona la maleta o guacal para heredar su ubicación.','muted'));
    for(let index=0;index<3;index++){
      const parent=index===0?'':index===1?chosen[0]:chosen[1]||chosen[0];
      const label=(index+1)+'. '+labels[index];
      if(index&&!chosen[0]){
        const unavailable=n('div',null,'equipment-path-unavailable');unavailable.append(n('span',label,'equipment-label'),n('p','Selecciona primero una maleta o guacal','muted'));area.append(unavailable);continue;
      }
      const kindMatches=x=>index===0?['maleta','guacal'].includes(x.kind):index===1?x.kind==='submaleta':x.kind==='pack';
      const children=parent==='__new__'?[]:data.containers.filter(x=>x.id!==excludedContainer&&(!excludedContainer||!containerBreadcrumb(x.id).some(parent=>parent.id===excludedContainer))&&(x.parent_id||'')===parent&&kindMatches(x));
      const current=container(chosen[index]);
      if(current&&!children.some(x=>x.id===current.id))children.push(current);
      equipmentChoice(area,label,'path_level_'+index,chosen[index],[['',index===0?'Sin maleta o guacal':index===1?'Sin submaleta':'Sin pack'],...children.map(x=>[x.id,containerDisplay(x)+(index===0?' · '+[normalizedLocation(x.location),x.shelf].filter(Boolean).join(' / '):'')]),['__new__','＋ Crear '+labels[index].toLowerCase()]],value=>{
        if(chosen[index]===value)return;
        chosen[index]=value;for(let next=index+1;next<3;next++)chosen[next]='';for(const key of drafts.keys())if(key>=index)drafts.delete(key);draw();
      });
      if(chosen[index]!=='__new__')continue;
      if(!drafts.has(index))drafts.set(index,{code:'',name:'',kind:['maleta','submaleta','pack'][index]});
      const draft=drafts.get(index),editor=n('div',null,'equipment-inline-group wide');
      const code=field(editor,'Código / letra','path_code_'+index,draft.code);code.oninput=()=>draft.code=code.value;
      const name=field(editor,'Nombre','path_name_'+index,draft.name);name.oninput=()=>draft.name=name.value;
      if(index===0)equipmentChoice(editor,'Tipo','path_kind_'+index,draft.kind,[['maleta','Maleta'],['guacal','Guacal']],value=>draft.kind=value);
      area.append(editor);
    }
    const names=[selectedRoot?.shelf||(!selectedRoot?shelf.value:'')||'Sin estante',...chosen.filter(Boolean).map((id)=>id==='__new__'?'Nueva agrupación':container(id)?.name||'Agrupación')];
    area.append(n('p',names.join(' › '),'equipment-path-preview'));
  }
  draw();
  return {
    refresh(){draw();},
    apply(payload){
      for(const key of Object.keys(payload))if(key.startsWith('path_'))delete payload[key];
      const selectedRoot=container(chosen[0]);if(selectedRoot){payload.location=normalizedLocation(selectedRoot.location);payload.shelf=selectedRoot.shelf||'';}
      let parent='';const newContainers=[];
      for(let i=0;i<chosen.length;i++){
        if(!chosen[i])continue;
        if(chosen[i]!=='__new__'){parent=chosen[i];continue;}
        const draft=drafts.get(i);
        if(!draft.code.trim()||!draft.name.trim())throw Error('Completa el código y nombre de cada agrupación nueva.');
        newContainers.push({code:draft.code.trim(),name:draft.name.trim(),kind:draft.kind,location:payload.location,shelf:payload.shelf});
      }
      payload.container_id=parent;
      if(newContainers.length)payload.new_containers=newContainers;
    }
  };
}
function startEquipmentWizard(root,sections,validateExtra){
  const labels=['Categoría','Identificación','Ubicación y kit','Estado y foto'];
  const descriptions=['Selecciona la categoría del equipo.','Declara identificación, marca, serie, cantidad y valor.','Indica letra, agrupación física, kit y ubicación.','Declara estado, fotografía y observaciones.'];
  const progress=n('div',null,'equipment-wizard-progress'),caption=n('p',null,'equipment-wizard-description'),footer=form.querySelector('footer');
  const back=b('‹ Anterior','equipment-wizard-back',()=>show(step-1)),next=b('Continuar ›','primary equipment-wizard-next',()=>advance());
  const indicators=labels.map((label,index)=>{const chip=n('div',null,'equipment-wizard-step');chip.append(n('span',String(index+1)),n('small',label));progress.append(chip);return chip;});
  form.insertBefore(progress,root);form.insertBefore(caption,root);footer.insertBefore(back,$('save'));footer.insertBefore(next,$('save'));
  dialog.classList.add('equipment-wizard');form.noValidate=true;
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
    const invalid=[...sections[index].querySelectorAll('input,select,textarea')].find(input=>input.willValidate&&!input.checkValidity());
    if(invalid){show(index);invalid.reportValidity();return false;}
    try{validateExtra(index);}catch(error){show(index);$('form-error').textContent=error.message;return false;}
    return true;
  }
  function advance(){if(step<sections.length-1&&validate(step))show(step+1);}
  show(0);
  return {advance,show,atEnd:()=>step===sections.length-1,validateAll:()=>sections.every((_,index)=>validate(index)),destroy(){progress.remove();caption.remove();back.remove();next.remove();form.noValidate=false;}};
}
function editItem(p){
  let image=p?.photo||'',processing=false;
  const root=showDialog(p?'Editar equipo':'Nuevo equipo',async()=>{
    if(processing)throw Error('Espera la compresión de la foto');
    const payload={...values(),photo:image};
    if(p){if(Number(payload.quantity)===Number(p.quantity))delete payload.quantity;else payload.expected_quantity=p.quantity;}
    containerPath.apply(payload);
    payload.accessory_parent_id=isAccessory.checked?accessoryParent.value:'';
    if(isAccessory.checked&&!payload.accessory_parent_id)throw Error('Selecciona el equipo principal del accesorio.');
    if(isContainer.checked)payload.physical_container_kind=containerKind.value;
    delete payload.physical_container_type;
    const kitName=newKitName.value.trim();
    const existingKit=(data.kits||[]).find(k=>k.name.trim().toLocaleLowerCase('es')===kitName.toLocaleLowerCase('es'));
    const requestedKits=new Set(selectedKits);if(kitName&&existingKit)requestedKits.add(existingKit.id);
    payload.direct_kit_ids=[...requestedKits];
    payload.removed_kit_ids=[...initialKits].filter(id=>!requestedKits.has(id));
    if(kitName&&!existingKit)payload.new_kit_name=kitName;
    delete payload.kit_name_draft;
    if(!p&&payload.initial_condition!=='good'&&!payload.initial_problem?.trim())throw Error('Describe el problema del equipo.');
    if(payload.initial_condition==='good')delete payload.initial_problem;
    try{await mutate('item',p?.id,payload);}
    catch(error){
      if(/equipment_items_unique_assigned_letter/i.test(error.message||'')){activeEquipmentWizard?.show(2);throw Error('Esta letra ya está asignada a otro equipo. Selecciona otra letra.');}
      if(!p&&/código ya existe|duplicate key/i.test(error.message||'')){
        const latest=await rpc('equipment_list');const code=root.querySelector('[name="code"]');if(![...latest.items,...latest.containers].some(x=>String(x.code).toLowerCase()===code.value.trim().toLowerCase()))throw error;code.value=nextEquipmentCode(latest);activeEquipmentWizard?.show(1);throw Error('El código ya fue utilizado. Se ha sugerido el siguiente consecutivo; revisa y guarda nuevamente.');
      }
      throw error;
    }
  });
  dialog.classList.add('equipment-editor');
  root.classList.add('equipment-editor-fields');
  const classification=equipmentSection(root,'Categoría del equipo','equipment-classification');
  equipmentCategory(classification,p?.category||category||categories[0]);
  const identity=equipmentSection(root,'Identificación','equipment-identity');
  field(identity,'Código de inventario','code',p?.code||nextEquipmentCode(),'text',{required:true});
  field(identity,'Nombre del equipo','name',p?.name||'','text',{required:true});
  const brand=field(identity,'Marca / modelo (opcional)','brand_model',p?.brand_model||'');
  brand.placeholder='Sin marca o modelo';
  const serial=field(identity,'Número de serie (opcional)','serial',p?.serial||'');
  serial.placeholder='Sin número de serie';
  serial.parentElement.append(n('small','Escribe la serie del fabricante si el equipo la tiene.','muted'));
  const quantityField=field(identity,p?'Cantidad total':'Cantidad inicial','quantity',p?.quantity||1,'number',{required:true,min:1,step:1,max:99999});
  if(p)quantityField.parentElement.append(n('small','La diferencia se registra como ajuste de inventario.','muted'));
  field(identity,'Valor unitario USD','unit_value',p?.unit_value||0,'number',{required:true,min:0,step:0.01});
  const accessoryLabel=n('label',null,'kit-order-option wide'),isAccessory=n('input');isAccessory.type='checkbox';isAccessory.checked=!!p?.accessory_parent_id;accessoryLabel.append(isAccessory,n('span','Este producto es un accesorio de otro equipo'));identity.append(accessoryLabel);
  const accessoryPanel=n('div',null,'wide');accessoryPanel.hidden=!isAccessory.checked;
  const parentChoices=data.items.filter(x=>x.id!==p?.id&&(x.retired<x.quantity||x.id===p?.accessory_parent_id)).sort((a,b)=>a.name.localeCompare(b.name,'es')).map(x=>[x.id,x.code+' · '+x.name]);
  const accessoryParent=equipmentChoice(accessoryPanel,'Equipo principal','accessory_parent_id',p?.accessory_parent_id||'',[['','Seleccionar equipo principal'],...parentChoices]);
  identity.append(accessoryPanel);
  isAccessory.onchange=()=>{accessoryPanel.hidden=!isAccessory.checked;};

  const storage=equipmentSection(root,'Ubicación y resguardo','equipment-storage');
  equipmentChoice(storage,'Letra asignada','equipment_letter',p?.equipment_letter||'',[['','Sin letra'],...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ').filter(letter=>!data.items.some(item=>item.id!==p?.id&&item.equipment_letter===letter)).map(x=>[x,x])]);
  const linkedContainer=data.containers.find(c=>c.equipment_item_id===p?.id&&p?.id);
  const physical=n('div',null,'wide equipment-physical-asset'),toggleLabel=n('label',null,'kit-order-option'),isContainer=n('input');isContainer.type='checkbox';isContainer.checked=!!linkedContainer;isContainer.disabled=!!linkedContainer;toggleLabel.append(isContainer,n('span','Este equipo es una agrupación física que contiene otros equipos'));
  const kindPanel=n('div',null,'wide');kindPanel.hidden=!isContainer.checked;
  const containerKind=equipmentChoice(kindPanel,'Tipo de agrupación','physical_container_type',linkedContainer?.kind||'maleta',[['maleta','Maleta'],['guacal','Guacal'],['submaleta','Submaleta'],['pack','Pack']]);
  isContainer.onchange=()=>{kindPanel.hidden=!isContainer.checked;};
  physical.append(toggleLabel,kindPanel,n('p','Al guardarlo podrás seleccionarlo como contenedor de otros equipos.','muted'));storage.append(physical);
  const manual=n('div',null,'wide equipment-manual-location'),inheritedLocation=n('p',null,'wide equipment-inherited-location');
  let refreshPath=()=>{};
  const currentLocation=p?.location==='Almacén'?'Almacén tecnológico':p?.location||'Almacén tecnológico';
  const loc=equipmentChoice(manual,'Ubicación habitual','location',currentLocation,equipmentLocations.map(x=>[x,x]),()=>refreshPath());
  const shelf=equipmentShelf(manual,p?.shelf||containerBreadcrumb(p?.container_id)[0]?.shelf||'',()=>refreshPath());
  const containerPath=equipmentContainerPath(storage,p?.container_id,loc,shelf,linkedContainer?.id,selected=>{
    manual.hidden=!!selected;inheritedLocation.hidden=!selected;
    inheritedLocation.textContent=selected?'✓ Ubicación heredada: '+[selected.location==='Almacén'?'Almacén tecnológico':selected.location,selected.shelf||'Sin estante'].filter(Boolean).join(' › '):'';
  });
  refreshPath=()=>containerPath.refresh();
  storage.append(inheritedLocation,manual);
  const selectedKits=new Set((data.kits||[]).filter(k=>k.members?.some(m=>m.kind==='item'&&m.id===p?.id)).map(k=>k.id));
  const initialKits=new Set(selectedKits);
  const kitPanel=n('div',null,'wide equipment-kit-picker'),combo=n('div',null,'equipment-kit-combo'),chips=n('div',null,'equipment-kit-chips'),newKitName=n('input'),menu=n('div',null,'equipment-kit-menu');
  kitPanel.append(n('h3','Kit operativo'));
  newKitName.type='text';newKitName.name='kit_name_draft';newKitName.placeholder='Selecciona o escribe un nuevo kit';newKitName.setAttribute('aria-label','Kit operativo');newKitName.setAttribute('aria-expanded','false');newKitName.autocomplete='off';
  const toggle=b('⌄','equipment-kit-toggle',()=>{if(menu.hidden){openKitMenu();newKitName.focus();}else closeKitMenu();});toggle.setAttribute('aria-label','Desplegar kits operativos');toggle.setAttribute('aria-expanded','false');
  function updateKitChips(){
    chips.replaceChildren();for(const kit of data.kits||[]){if(!selectedKits.has(kit.id))continue;const chip=b(kit.name+' ×','equipment-kit-chip',()=>{selectedKits.delete(kit.id);updateKitChips();drawKitOptions();});chip.setAttribute('aria-label','Quitar '+kit.name);chips.append(chip);}
    chips.hidden=!chips.children.length;
  }
  function selectKit(kit){
    if(selectedKits.has(kit.id))selectedKits.delete(kit.id);else selectedKits.add(kit.id);
    newKitName.value='';updateKitChips();drawKitOptions();closeKitMenu();newKitName.focus();
  }
  function kitOption(text,selected,action,create=false){
    const option=b('','equipment-option equipment-kit-option'+(create?' equipment-option-create':''),action);
    const copy=n('span',null,'equipment-option-copy'),mark=n('span','✓','equipment-option-check');copy.append(n('strong',text));mark.setAttribute('aria-hidden','true');option.append(copy,mark);option.setAttribute('aria-pressed',String(selected));return option;
  }
  function drawKitOptions(){
    const query=newKitName.value.trim().toLocaleLowerCase('es');menu.replaceChildren();
    const matches=(data.kits||[]).filter(k=>!query||k.name.toLocaleLowerCase('es').includes(query));
    if(!query){const none=kitOption('Sin kit',!selectedKits.size,()=>{selectedKits.clear();newKitName.value='';updateKitChips();closeKitMenu();});menu.append(none);}
    for(const kit of matches){const option=kitOption(kit.name,selectedKits.has(kit.id),()=>selectKit(kit));menu.append(option);}
    if(query&&!(data.kits||[]).some(k=>k.name.trim().toLocaleLowerCase('es')===query)){
      menu.append(kitOption('＋ Crear «'+newKitName.value.trim()+'»',false,()=>{closeKitMenu();newKitName.focus();},true));
    }else if(!matches.length)menu.append(n('p','Todavía no hay kits registrados.','muted'));
  }
  function openKitMenu(){drawKitOptions();menu.hidden=false;combo.classList.add('open');newKitName.setAttribute('aria-expanded','true');toggle.setAttribute('aria-expanded','true');}
  function closeKitMenu(){menu.hidden=true;combo.classList.remove('open');newKitName.setAttribute('aria-expanded','false');toggle.setAttribute('aria-expanded','false');}
  newKitName.oninput=()=>openKitMenu();newKitName.onclick=()=>openKitMenu();
  newKitName.onkeydown=event=>{
    if(event.key==='ArrowDown'){event.preventDefault();openKitMenu();menu.querySelector('button')?.focus();}
    if(event.key==='Escape'){event.stopPropagation();closeKitMenu();}
    if(event.key==='Enter'){event.preventDefault();const typed=newKitName.value.trim().toLocaleLowerCase('es'),existing=(data.kits||[]).find(k=>k.name.trim().toLocaleLowerCase('es')===typed);if(existing&&!selectedKits.has(existing.id))selectKit(existing);else closeKitMenu();}
  };
  kitPanel.addEventListener('focusout',event=>{if(!kitPanel.contains(event.relatedTarget))closeKitMenu();});
  combo.append(chips,newKitName,toggle);kitPanel.append(combo,menu);updateKitChips();closeKitMenu();storage.insertBefore(kitPanel,storage.querySelector('.equipment-container-path'));
  const detail=equipmentSection(root,'Estado, foto y observaciones','equipment-detail');
  if(!p){
    let problem;
    equipmentChoice(detail,'Estado del equipo','initial_condition','good',[
      ['good','🟢 Buen estado'],['issue','🟠 Con incidencia'],['maintenance','🔴 En reparación']
    ],value=>{problem.parentElement.style.display=value==='good'?'none':'';problem.required=value!=='good';});
    problem=field(detail,'Descripción del problema','initial_problem','','textarea',{wide:true});
    problem.parentElement.style.display='none';
    problem.placeholder='Describe la avería o defecto detectado';
  }else{
    const state=n('p','Estado del equipo: '+(conditionNames[p.condition]||'Buen estado'),'wide muted');
    detail.append(state);
  }
  const photoField=n('div',null,'wide equipment-photo-field'),card=n('div',null,'equipment-photo-card'),thumbnail=n('div',null,'equipment-photo-thumbnail'),preview=n('img',null,'equipment-photo-preview'),placeholder=n('span',null,'equipment-photo-placeholder');
  placeholder.innerHTML=categoryIcons[1];placeholder.setAttribute('aria-hidden','true');preview.alt='Vista previa del equipo';thumbnail.append(placeholder,preview);
  const copy=n('div',null,'equipment-photo-copy'),photoTitle=n('strong'),photoStatus=n('p',null,'equipment-photo-status'),photoActions=n('div',null,'equipment-photo-actions'),input=n('input');input.type='file';input.accept='image/*';input.hidden=true;
  photoStatus.setAttribute('role','status');photoStatus.setAttribute('aria-live','polite');
  const selectPhoto=b('Seleccionar foto','equipment-photo-select',()=>input.click());
  const removePhoto=b('Quitar','equipment-photo-remove',()=>{if(processing)return;image='';input.value='';renderPhoto();});
  const epoch=dialogEpoch;
  function renderPhoto(){
    preview.hidden=!image;placeholder.hidden=!!image;if(image)preview.src=image;else preview.removeAttribute('src');
    photoTitle.textContent=image?'Fotografía del equipo':'Añadir fotografía';
    photoStatus.textContent=image?'✓ Imagen preparada · '+Math.round(image.length*0.75/1000)+' KB':'Selecciona una imagen desde tu dispositivo.';
    photoStatus.classList.toggle('ready',!!image);photoStatus.classList.remove('error');selectPhoto.textContent=image?'Cambiar foto':'Seleccionar foto';removePhoto.hidden=!image;
  }
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;input.value='';
    processing=true;$('save').disabled=true;selectPhoto.disabled=true;removePhoto.disabled=true;photoStatus.classList.remove('ready','error');photoStatus.textContent='Comprimiendo imagen…';
    try{const result=await compressed(file);if(epoch!==dialogEpoch)return;image=result;renderPhoto();}
    catch(e){if(epoch===dialogEpoch){photoStatus.textContent=e.message||'No se pudo cargar la foto.';photoStatus.classList.add('error');}}
    finally{if(epoch===dialogEpoch){processing=false;$('save').disabled=false;selectPhoto.disabled=false;removePhoto.disabled=false;}}
  };
  photoActions.append(selectPhoto,removePhoto);copy.append(photoTitle,photoStatus,photoActions);card.append(thumbnail,copy);photoField.append(n('span','Foto del equipo','equipment-label'),card,input);detail.append(photoField);renderPhoto();
  field(detail,'Observaciones','notes',p?.notes||'','textarea',{wide:true});
  activeEquipmentWizard=startEquipmentWizard(root,[classification,identity,storage,detail],index=>{
    if(index===1&&isAccessory.checked&&!accessoryParent.value)throw Error('Selecciona el equipo principal del accesorio.');
    if(index===2){
      const draft=values();containerPath.apply(draft);
      if(isContainer.checked){
        const inside=!!draft.container_id||!!draft.new_containers?.length;
        if(['submaleta','pack'].includes(containerKind.value)&&!inside)throw Error('Selecciona la maleta o agrupación superior.');
        if(['maleta','guacal'].includes(containerKind.value)&&inside)throw Error('Para un contenedor interior selecciona Submaleta o Pack.');
      }
    }
    if(index===2&&isContainer.checked&&(!p||Number(values().quantity)!==Number(p.quantity))&&Number(values().quantity)-(p?.retired||0)!==1)throw Error('Registra una única unidad para cada contenedor físico.');
  });
}

function qrImage(code){const img=n('img',null,'qr');try{const q=qrcode(0,'M');q.addData(code);q.make();img.src=q.createDataURL(4,4);img.alt='Código QR '+code;}catch{img.alt='Código no disponible';}return img;}
function recordIcon(kind){
  const paths={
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
    container:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18M9 12v3m6-3v3"/>'
  };
  const icon=n('span',null,'equipment-record-svg');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[kind]+'</svg>';return icon;
}
function recordPosition(shelf){
  if(!shelf)return {label:'Ubicación',value:'Sin posición asignada'};
  if(equipmentPositions[0][1].includes(shelf))return {label:'Estante',value:shelf};
  if(equipmentPositions[1][1].includes(shelf)||/^gaveta\b/i.test(shelf))return {label:'Gaveta',value:shelf.replace(/^gaveta\s*/i,'').replace(/ del clóset$/i,'')};
  if(equipmentPositions[2][1].includes(shelf)||/^divisi[oó]n\b/i.test(shelf))return {label:'División',value:shelf.replace(/^divisi[oó]n\s*/i,'').replace(/ del clóset$/i,'')};
  return {label:'Ubicación',value:shelf};
}
function detailItem(p,initialTab=0){
  const root=showDialog('Detalle de equipo',null);dialog.classList.add('equipment-detail-dialog');
  const title=$('dialog-title');title.prepend(recordIcon('detail'));
  const ownContainer=data.containers.find(c=>c.equipment_item_id===p.id);
  const locationPath=containerBreadcrumb(p.container_id),rootContainer=locationPath[0],shelf=p.shelf||rootContainer?.shelf||container(p.container_id)?.shelf||'',position=recordPosition(shelf);
  const kits=(data.kits||[]).filter(k=>kitContents(k).some(x=>x.p.id===p.id)).map(k=>k.name);
  const box=n('div',null,'wide equipment-record');
  const hero=n('section',null,'equipment-record-hero'),picture=n('div',null,'equipment-record-picture'),copy=n('div',null,'equipment-record-hero-copy');
  picture.append(photo(p));
  const identity=n('div',null,'equipment-record-chips');
  identity.append(n('span',p.code,'equipment-record-code'));
  if(p.equipment_letter)identity.append(n('span',p.equipment_letter,'equipment-record-letter'));
  identity.append(badge(p.retired===p.quantity?'Baja':conditionNames[p.condition],currentStatus(p)));
  const metrics=n('div',null,'equipment-record-metrics');
  for(const [icon,label,value] of [['stock','Disponible',available(p)],['value','Valor unitario',money(p.unit_value)],['pin',position.label,position.value]]){
    const metric=n('div',null,'equipment-record-metric'),metricCopy=n('div',null,'equipment-record-metric-copy');
    const glyph=recordIcon(icon);glyph.classList.add('equipment-record-metric-icon');
    metricCopy.append(n('small',label),n('strong',String(value)));metric.append(glyph,metricCopy);metrics.append(metric);
  }
  copy.append(n('h3',p.name),identity,metrics);hero.append(picture,copy);box.append(hero);
  const tabBar=n('div',null,'equipment-record-tabs'),panels=n('div',null,'equipment-record-pages');
  tabBar.setAttribute('role','tablist');tabBar.setAttribute('aria-label','Información del equipo');box.append(tabBar,panels);
  const pages=[];let selectedPage=initialTab;
  function addPage(label,icon){const page=n('section',null,'equipment-record-page');const button=b(icon+'  '+label,'equipment-record-tab',()=>activate(pages.indexOf(entry)));const entry={button,page};pages.push(entry);button.id='equipment-tab-'+pages.length;page.id='equipment-page-'+pages.length;button.setAttribute('role','tab');button.setAttribute('aria-controls',page.id);page.setAttribute('role','tabpanel');page.setAttribute('aria-labelledby',button.id);tabBar.append(button);panels.append(page);return page;}
  function activate(index){selectedPage=index;pages.forEach(({button,page},i)=>{button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;page.hidden=i!==index;});}
  tabBar.addEventListener('keydown',e=>{const index=pages.findIndex(x=>x.button===document.activeElement);if(index<0)return;let next;if(e.key==='ArrowRight')next=(index+1)%pages.length;else if(e.key==='ArrowLeft')next=(index+pages.length-1)%pages.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=pages.length-1;else return;e.preventDefault();activate(next);pages[next].button.focus();});
  const general=addPage('General','▤'),location=addPage('Ubicación','⌖'),accessoryPage=addPage('Accesorios','◇'),historyPage=addPage('Historial','◷');
  function panel(title,icon){const section=n('section',null,'equipment-record-panel');const header=n('h3');header.append(n('span',icon,'equipment-record-panel-icon'),n('span',title));section.append(header);return section;}
  const idPanel=panel('Información general','▤'),idBody=n('div',null,'equipment-record-id-body'),idFacts=n('div',null,'equipment-record-facts');
  for(const [label,value] of [['Código',p.code],['Nombre',p.name],['Marca / modelo',p.brand_model?.trim()||'Sin marca o modelo'],['Categoría',p.category],['Número de serie',p.serial||'Sin número de serie'],['Letra asignada',p.equipment_letter||'Sin letra'],['Kit operativo',kits.join(' · ')||'Sin kit operativo']]){
    const row=n('div');row.append(n('small',label),n('strong',String(value)));idFacts.append(row);
  }
  const qrBlock=n('div',null,'equipment-record-qr');qrBlock.append(qrImage(p.code),n('small','Código de inventario'));
  idBody.append(idFacts,qrBlock);idPanel.append(idBody);
  const place=panel('Ubicación y resguardo','⌖');
  const route=n('div',null,'equipment-record-route');
  function routeStep(icon,label,value,letter){
    const step=n('div',null,'equipment-record-route-step'),copy=n('div',null,'equipment-record-route-copy'),name=n('strong',value);
    if(letter)name.append(n('span','Letra '+letter,'equipment-record-route-letter'));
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
  function openAction(action){action();detailReturn={id:p.id,tab:selectedPage};$('close').setAttribute('aria-label','Volver a la ficha');}
  const actions=n('div',null,'equipment-record-actions');
  if(manage())actions.append(b('✎ Editar ficha','primary',()=>openAction(()=>editItem(p))),b('⇄ Registrar movimiento','equipment-record-move',()=>openAction(()=>moveDialog(p))),b('⚠ Reportar incidencia','equipment-record-incident',()=>openAction(()=>incidentDialog(p))));
  actions.append(b('▦ Etiqueta QR','equipment-record-print',()=>printLabel(p)));
  for(const button of actions.children){const [icon,...words]=button.textContent.split(' ');const glyph=n('span',icon,'equipment-record-action-icon');glyph.setAttribute('aria-hidden','true');button.replaceChildren(glyph,n('span',words.join(' ')));}
  box.append(actions);root.append(box);
}

function editContainer(c){const root=showDialog(c?'Editar agrupación':'Nueva agrupación',()=>mutate('container',c?.id,values()));field(root,'Código / letra','code',c?.code||'','text',{required:true});field(root,'Nombre','name',c?.name||'','text',{required:true});field(root,'Tipo','kind',c?.kind||'maleta','text',{options:Object.entries(containerNames).filter(([key])=>key!=='kit'||c?.kind==='kit')});field(root,'Contenedor superior','parent_id',c?.parent_id||'','text',{options:[['','Sin contenedor superior'],...data.containers.filter(x=>x.id!==c?.id).map(x=>[x.id,x.code+' · '+x.name])]});field(root,'Estante','shelf',c?.shelf||'');field(root,'Ubicación','location',c?.location||'Almacén');field(root,'Observaciones','notes',c?.notes||'','textarea',{wide:true});}
function descendants(id){const ids=new Set([id]);let changed=true;while(changed){changed=false;for(const c of data.containers)if(ids.has(c.parent_id)&&!ids.has(c.id)){ids.add(c.id);changed=true;}}return ids;}
function contents(c){const ids=descendants(c.id);return data.items.filter(p=>ids.has(p.container_id)&&p.retired<p.quantity);}
async function printReady(sheet){await Promise.all([...sheet.querySelectorAll('img')].map(img=>img.decode?.().catch(()=>{})||Promise.resolve()));window.print();}
function printSheet(c){const sheet=$('print-sheet');sheet.replaceChildren();const header=n('div',null,'print-header'),title=n('div');title.append(n('small','EL CARTEL STUDIO'),n('h1','Inventario '+containerNames[c.kind]+' '+(item(c.equipment_item_id)?.equipment_letter||item(c.equipment_item_id)?.code||c.code)),n('h2',c.name),n('p','Ubicación: '+c.location+' · Estante: '+(c.shelf||'—')),n('p','Fecha de impresión: '+today()));header.append(title,qrImage(c.code));sheet.append(header,table(['Cant.','Medio','Valor USD/u','Ubicación','Foto','Verificado'],contents(c).map(p=>[p.quantity-p.retired,p.name,money(p.unit_value),p.shelf||container(p.container_id)?.shelf||c.shelf||'—',photo(p,true),'□'])),n('p','Responsable: ____________________________    Fecha de verificación: ______________'));void printReady(sheet);}
function printLabel(p){const sheet=$('print-sheet');sheet.replaceChildren(n('h2',p.name),n('p',p.code),qrImage(p.code));void printReady(sheet);}
function kitContents(kit){
 const quantities=new Map();
 for(const member of kit.members||[]){
  if(member.kind==='item'){const p=item(member.id);if(p)quantities.set(p.id,Math.max(quantities.get(p.id)||0,Number(member.quantity)));continue;}
  const box=container(member.id);if(box){const linked=item(box.equipment_item_id);if(linked&&linked.quantity>linked.retired)quantities.set(linked.id,Math.max(quantities.get(linked.id)||0,linked.quantity-linked.retired));for(const p of contents(box))quantities.set(p.id,Math.max(quantities.get(p.id)||0,p.quantity-p.retired));}
 }
 return [...quantities].map(([id,quantity])=>({p:item(id),quantity})).sort((a,b)=>a.p.name.localeCompare(b.p.name,'es'));
}
function kitLocation(p){const box=container(p.container_id);return [box?.name,p.shelf||box?.shelf,p.location||box?.location].filter(Boolean).join(' · ')||'Sin ubicación';}
function editKit(kit){
 const root=showDialog(kit?'Editar kit operativo':'Nuevo kit operativo',async()=>{
  const members=[...list.children].map(row=>{const kind=row.querySelector('select').value,id=row.querySelectorAll('select')[1].value;return {kind,id,...(kind==='item'?{quantity:Number(row.querySelector('input').value)}:{})};});
  if(!members.length)throw Error('Agrega al menos un componente.');
  await mutate('kit',kit?.id,{...values(),members});
 });
 field(root,'Nombre del kit','name',kit?.name||'','text',{required:true,wide:true});field(root,'Observaciones','notes',kit?.notes||'','textarea',{wide:true});
 const wrap=n('div',null,'wide'),list=n('div',null,'kit-member-list');
 function add(m={kind:'item',id:'',quantity:1}){
  const row=n('div',null,'kit-member-row'),kind=select([['item','Equipo individual'],['container','Maleta / guacal / agrupación']],m.kind,()=>refresh(''));
  const picker=n('select'),qty=n('input');picker.required=true;qty.type='number';qty.min=1;qty.max=99999;qty.step=1;qty.value=m.quantity||1;
  function refresh(value){
   const options=kind.value==='item'?data.items.filter(x=>x.retired<x.quantity||x.id===value).map(p=>[p.id,p.name+' · '+p.code]):data.containers.map(x=>[x.id,containerDisplay(x)]);
   picker.replaceChildren(new Option('Seleccionar…',''),...options.map(([id,label])=>new Option(label,id)));picker.value=value;qty.hidden=kind.value!=='item';qty.disabled=qty.hidden;qty.required=!qty.hidden;
  }
  refresh(m.id);row.append(kind,picker,qty,b('×','',()=>row.remove()));list.append(row);
 }
 wrap.append(n('h3','Componentes del kit'),n('p','Selecciona equipos individuales o contenedores con todo su contenido.','muted'),list,b('＋ Agregar componente','',()=>add()));root.append(wrap);
 for(const m of kit?.members||[])add(m);if(!list.children.length)add();
}
function printKit(kit){const sheet=$('print-sheet');sheet.replaceChildren(n('h1','Kit operativo · '+kit.name),n('p','Fecha: '+today()),table(['Cantidad','Equipo','Código','Ubicación','Foto','Verificado'],kitContents(kit).map(({p,quantity})=>[quantity,p.name,p.code,kitLocation(p),photo(p,true),'□'])),n('p','Responsable: ____________________________'));void printReady(sheet);}
let selectedKit=null;
function operationalKits(){
 const top=n('section',null,'kit-panel'),controls=toolbar();
 controls.append(n('h2','Kits operativos'));if(manage())controls.append(b('＋ Nuevo kit','primary',()=>editKit()));top.append(controls,n('p','Agrupaciones de trabajo para proyectos, con equipos y contenedores de distintas ubicaciones.','muted'));
 const kits=data.kits||[],grid=n('div',null,'grid');
 for(const k of kits){const entries=kitContents(k),card=n('article',null,'card kit-card'),ready=entries.length>0&&entries.every(({p,quantity})=>available(p)>=quantity);card.append(n('h3',k.name),badge(ready?'Disponible':'Revisar disponibilidad'),facts([['Componentes',k.members.length],['Referencias',entries.length],['Unidades',entries.reduce((s,x)=>s+x.quantity,0)]]));const buttons=n('div',null,'actions');buttons.append(b('Ver composición','primary',()=>{selectedKit=k.id;render();}));if(canOrder())buttons.append(b('Solicitar kit','',()=>editOrder(k.id)));card.append(buttons);grid.append(card);}
 top.append(kits.length?grid:sectionEmpty('Todavía no hay kits operativos registrados.'));
 const kit=kits.find(k=>k.id===selectedKit);if(kit){const panel=n('article',null,'card');panel.append(n('h3',kit.name),n('p',kit.notes||'','muted'));const actions=n('div',null,'actions');actions.append(b('Imprimir composición','',()=>printKit(kit)),b('Cerrar detalle','',()=>{selectedKit=null;render();}));if(manage())actions.append(b('Editar kit','primary',()=>editKit(kit)));panel.append(actions,n('h3','Maletas y agrupaciones incluidas'));for(const m of kit.members.filter(x=>x.kind==='container'))panel.append(n('p',container(m.id)?.name||'Agrupación no disponible'));panel.append(table(['Foto','Equipo','Necesarios','Disponibles','Ubicación'],kitContents(kit).map(({p,quantity})=>[photo(p,true),p.name,quantity,available(p),kitLocation(p)])));top.append(panel);}
 content.append(top);
}
function containersView(){operationalKits();content.append(heading('Maletas y agrupaciones físicas'));const controls=toolbar(select([['','Seleccionar agrupación'],...data.containers.map(c=>[c.id,containerDisplay(c)])],selectedContainer||'',v=>{selectedContainer=v;render();}));if(manage())controls.append(b('＋ Nueva agrupación','primary',()=>editContainer()));content.append(controls);const c=container(selectedContainer);if(!c){const grid=n('div',null,'grid');for(const x of data.containers){const card=n('article',null,'card');card.append(n('h3',containerDisplay(x)),n('p',containerNames[x.kind]+' · '+(x.shelf||'Sin estante'),'muted'),facts([['Referencias',contents(x).length],['Unidades',contents(x).reduce((a,p)=>a+p.quantity-p.retired,0)]]),b('Ver contenido','primary',()=>{selectedContainer=x.id;render();}));grid.append(card);}content.append(data.containers.length?grid:sectionEmpty('Crea un kit, maleta o guacal y asigna sus elementos desde la ficha de equipo.'));return;}const card=n('article',null,'card');card.append(n('h3',containerDisplay(c)),n('p',[containerNames[c.kind],container(c.parent_id)?.name,c.location,c.shelf].filter(Boolean).join(' · '),'muted'),qrImage(c.code));const actions=n('div',null,'actions');actions.append(b('Imprimir inventario','primary',()=>printSheet(c)));if(manage())actions.append(b(c.equipment_item_id?'Editar ficha del contenedor':'Editar agrupación','',()=>c.equipment_item_id?editItem(item(c.equipment_item_id)):editContainer(c)));card.append(actions);content.append(card,heading('Contenido de la agrupación'));const items=contents(c);if(!items.length){content.append(sectionEmpty('No hay equipos asignados.'));return;}
const counts=new Map();content.append(table(['Foto','Equipo','Cant. esperada','En almacén','Ubicación','Cant. verificada'],items.map(p=>{const check=n('input');check.type='number';check.min=0;check.max=99999;check.step=1;check.placeholder='—';check.disabled=!manage();check.setAttribute('aria-label','Cantidad verificada de '+p.name);counts.set(p.id,check);return [photo(p,true),p.name,p.quantity-p.retired,p.on_hand,p.shelf||c.shelf,check];})));
if(manage())content.append(toolbar(b('Registrar verificación','primary',async()=>{if(busy)return;for(const input of counts.values())if(input.value===''||!input.checkValidity()){$('message').textContent='Completa todas las cantidades verificadas.';input.focus();return;}busy=true;try{await rpc('equipment_verify',{p_container:c.id,p_counts:[...counts].map(([item_id,input])=>({item_id,count:Number(input.value)}))});await load();$('message').textContent='Verificación guardada.';}catch(e){$('message').textContent=e.message;}finally{busy=false;}})));
const history=(data.verifications||[]).filter(v=>v.container_id===c.id);if(history.length){content.append(heading('Últimas verificaciones'),table(['Fecha','Referencias','Diferencias'],history.map(v=>[new Date(v.checked_at).toLocaleString('es-CU'),v.items.length,v.items.filter(i=>i.expected!==i.checked).length])));}
}
function editOrder(initialKit){
 const chosen=new Set(typeof initialKit==='string'?[initialKit]:[]),root=showDialog('Nuevo pedido de tecnología',async()=>{
  const lines=manualLines(),expected=expanded();
  if(!expected.length)throw Error('Agrega equipos o kits.');
  if(chosen.size&&expected.some(x=>!item(x.item_id)||x.quantity>available(item(x.item_id))))throw Error('Hay equipos sin disponibilidad suficiente. Revisa el pedido.');
  await mutate('order',null,{...values(),lines,kit_ids:[...chosen],expected_lines:expected});
 });
 field(root,'Proyecto','project','','text',{required:true});field(root,'Responsable','responsible','','text',{required:true});field(root,'Fecha del pedido','requested_on',today(),'date',{required:true});field(root,'Fecha prevista de devolución','due_on','','date');
 const wrap=n('div',null,'wide'),kitList=n('div',null,'kit-order-options'),lines=n('div',null,'line-list'),preview=n('div',null,'kit-order-preview');
 function manualLines(){return [...lines.children].map(row=>({item_id:row.querySelector('select').value,quantity:Number(row.querySelector('input').value)})).filter(x=>x.item_id);}
 function expanded(){const totals=new Map();for(const x of manualLines())totals.set(x.item_id,(totals.get(x.item_id)||0)+x.quantity);for(const id of chosen){const kit=(data.kits||[]).find(k=>k.id===id);if(kit)for(const {p,quantity} of kitContents(kit))totals.set(p.id,(totals.get(p.id)||0)+quantity);}return [...totals].sort(([a],[b])=>a.localeCompare(b)).map(([item_id,quantity])=>({item_id,quantity}));}
 function drawPreview(){preview.replaceChildren(n('h3','Contenido del pedido'));const rows=expanded();if(rows.length)preview.append(table(['Equipo','Solicitado','Disponible','Estado'],rows.map(x=>[item(x.item_id)?.name,x.quantity,available(item(x.item_id)),x.quantity<=available(item(x.item_id))?'Disponible':'Insuficiente'])));else preview.append(n('p','Selecciona un kit o equipo.','muted'));}
 for(const k of data.kits||[]){const label=n('label',null,'kit-order-option'),check=n('input');check.type='checkbox';check.checked=chosen.has(k.id);check.onchange=()=>{if(check.checked)chosen.add(k.id);else chosen.delete(k.id);drawPreview();};label.append(check,n('span',k.name+' · '+kitContents(k).length+' referencias'));kitList.append(label);}
 function add(){const row=n('div',null,'line'),sel=select([['','Seleccionar equipo'],...data.items.filter(p=>p.retired<p.quantity).map(p=>[p.id,p.name+' · '+available(p)+' disponibles'])],'',drawPreview),qty=n('input');sel.required=true;qty.type='number';qty.min=1;qty.step=1;qty.required=true;qty.value=1;qty.oninput=drawPreview;row.append(sel,qty,b('×','',()=>{row.remove();drawPreview();}));lines.append(row);}
 wrap.append(n('h3','Kits operativos'),kitList,n('h3','Equipos adicionales'),lines,b('＋ Agregar equipo','',add),preview);root.append(wrap);drawPreview();
}
function ordersView(){content.append(heading('Pedidos de tecnología'));if(canOrder())content.append(toolbar(b('＋ Nuevo pedido','primary',editOrder)));const filters=toolbar(select([['','Todos los pedidos'],['pending','Solicitudes pendientes'],['returns','Pendientes de devolución'],['overdue','Devoluciones vencidas']],status,v=>{status=v;render();}));content.append(filters);const orders=data.orders.filter(o=>!status||(status==='pending'?pendingOrders(o):status==='returns'?pendingReturn(o)>0:status==='overdue'?pendingReturn(o)>0&&o.due_on&&o.due_on<today():true));for(const o of orders){const card=n('article',null,'card');card.append(n('h3',o.project),badge(orderNames[o.status]),n('p',o.responsible+' · '+o.requested_on,'muted'),n('p',(o.kits||[]).length?'Kits: '+o.kits.map(k=>k.name).join(' · '):'','muted'),table(['Equipo','Solicitado','Entregado','Devuelto'],o.lines.map(l=>[item(l.item_id)?.name||'—',l.requested,l.delivered,l.returned])));const actions=n('div',null,'actions');if(manage()&&o.status==='requested')actions.append(b('Preparar y reservar','primary',()=>simpleAction('prepare',o.id)));if(manage()&&['requested','preparing'].includes(o.status)&&o.lines.every(l=>l.delivered===0))actions.append(b('Cancelar pedido','',()=>{if(confirm('¿Cancelar este pedido?'))simpleAction('cancel_order',o.id);}));if(manage()&&['preparing','delivered'].includes(o.status))actions.append(b('▦ Escanear '+(o.status==='preparing'?'salida':'devolución'),'primary',()=>scanDialog(o)),b('Registrar manualmente','',()=>moveDialog(null,o)));card.append(actions);content.append(card);}if(!orders.length)content.append(sectionEmpty('No hay pedidos en esta selección.'));}
async function simpleAction(action,id,values={}){if(busy)return;busy=true;try{await mutate(action,id,values);await load();}catch(e){$('message').textContent=e.message||'No se pudo realizar la operación.';}finally{busy=false;}}
function movementTable(list){return table(['Fecha','Movimiento','Equipo','Cantidad','Proyecto / responsable','Observaciones'],list.map(m=>[new Date(m.occurred_at).toLocaleString('es-CU'),moveNames[m.kind],item(m.item_id)?.name||'—',m.quantity,[m.project,m.responsible].filter(Boolean).join(' · '),m.notes]));}
function movesView(){content.append(heading('Entradas, salidas y devoluciones'));if(manage())content.append(toolbar(b('▦ Escanear código','primary',()=>scanDialog()),b('Registrar movimiento','',()=>moveDialog())));content.append(data.movements.length?movementTable(data.movements.filter(m=>m.kind!=='retire')):sectionEmpty('Todavía no hay movimientos.'));}
function moveDialog(p,o){
  const root=showDialog('Registrar movimiento',async()=>{
    const v=values(),id=p?.id||v.item_id;delete v.item_id;
    if(!id)throw Error('Selecciona el equipo.');
    await mutate('move',id,{...v,order_id:o?.id||'',replacement_value:v.kind==='retire'&&v.replacement_value==='yes'});
  });
  dialog.classList.add('equipment-move-dialog');
  $('dialog-title').prepend(recordIcon('transfer'));
  let selection;
  if(p){
    selection=n('input');selection.type='hidden';selection.name='item_id';selection.value=p.id;root.append(selection);
  }else{
    const choices=o?o.lines.map(l=>[l.item_id,item(l.item_id)?.name||'—']):data.items.map(x=>[x.id,x.code+' · '+x.name]);
    selection=equipmentChoice(root,'Equipo','item_id','',[['','Seleccionar equipo'],...choices],()=>updatePreview());
  }
  const preview=n('section',null,'equipment-move-preview wide');
  preview.hidden=true;root.append(preview);
  function updatePreview(){
    const current=p||item(selection.value);preview.hidden=!current;preview.replaceChildren();
    if(!current)return;
    const picture=n('div',null,'equipment-move-picture');picture.append(photo(current));
    const copy=n('div',null,'equipment-move-copy');
    copy.append(n('small',current.code),n('strong',current.name),badge('Disponible: '+available(current),available(current)>0?'good':'maintenance'));
    preview.append(picture,copy);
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
  const replacement=equipmentChoice(root,'Reposición del valor (baja)','replacement_value','no',[['no','No'],['yes','Sí']]);
  const replacementControl=replacement.parentElement,replacementMenu=replacementControl.querySelector('details');
  field(root,'Observaciones / motivo de baja','notes','','textarea',{wide:true});
  function choose(value){
    kind.value=value;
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
function scanDialog(o){const root=showDialog('Escanear código',null),box=n('div',null,'wide scan'),video=n('video'),canvas=n('canvas'),msg=n('p','Enfoca el QR del equipo o introduce su código.','muted'),input=n('input');video.setAttribute('playsinline','');video.muted=true;video.hidden=true;canvas.hidden=true;input.placeholder='Código de equipo o maleta';const epoch=dialogEpoch;function found(code){const p=data.items.find(x=>x.code.toLowerCase()===code.toLowerCase());if(p){if(o&&!o.lines.some(l=>l.item_id===p.id)){msg.textContent='Este equipo no pertenece al pedido.';return;}moveDialog(p,o);return;}const c=data.containers.find(x=>x.code.toLowerCase()===code.toLowerCase());if(c){if(o){stopScan();const choices=contents(c).filter(p=>o.lines.some(l=>l.item_id===p.id));box.replaceChildren(n('h3',c.name),n('p','Selecciona un componente para verificarlo.','muted'),...choices.map(p=>b(p.name,'',()=>moveDialog(p,o))));if(!choices.length)box.append(sectionEmpty('Ningún componente de este contenedor pertenece al pedido.'));return;}dialog.close();stopScan();selectedContainer=c.id;setTab('containers');return;}msg.textContent='Código no encontrado en el inventario.';}
async function camera(){try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Cámara no disponible en este navegador.');const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(epoch!==dialogEpoch||!dialog.open){stream.getTracks().forEach(t=>t.stop());return;}stopScan();scanStream=stream;video.srcObject=stream;video.hidden=false;await video.play();const context=canvas.getContext('2d',{willReadFrequently:true});async function tick(){if(!scanStream||epoch!==dialogEpoch||!dialog.open)return;if(video.readyState>=2&&video.videoWidth){const scale=Math.min(1,640/video.videoWidth);canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);context.drawImage(video,0,0,canvas.width,canvas.height);const pixels=context.getImageData(0,0,canvas.width,canvas.height);const qr=window.jsQR?.(pixels.data,pixels.width,pixels.height,{inversionAttempts:'dontInvert'});if(qr?.data){stopScan();video.hidden=true;found(qr.data);return;}}scanTick=setTimeout(tick,150);}tick();}catch(e){msg.textContent='No se pudo activar la cámara. Puedes introducir el código manualmente.';stopScan();}}box.append(video,canvas,msg,b('Activar cámara','primary',camera),input,b('Buscar código','',()=>found(input.value.trim())));input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();found(input.value.trim());}};root.append(box);}
function incidentSolution(root,value='',required=false){
  const solution=field(root,'Solución y medida adoptada','solution',value,'textarea',{wide:true,required});
  solution.rows=4;
  solution.placeholder='Describe la medida tomada: reparación, reposición del equipo, aplicación o no de responsabilidad material y motivo. Si está pendiente, indica qué falta por decidir.';
  const guidance=n('p','Consulta el protocolo correspondiente antes de decidir. Deja constancia de la solución, si procede responsabilidad material, si se repondrá el equipo y qué medida se acordó. Si aún no se ha decidido, registra el seguimiento pendiente.','equipment-incident-guidance');
  solution.parentElement.insertBefore(guidance,solution);
  return solution;
}
function incidentDialog(p){
  const root=showDialog('Registrar incidencia',()=>{
    const payload=values();
    if(!payload.problem.trim())throw Error('Describe el problema detectado.');
    if(!payload.solution.trim())throw Error('Indica la medida adoptada o el seguimiento pendiente.');
    return mutate('incident',p.id,payload);
  });
  dialog.classList.add('equipment-incident-dialog');
  $('dialog-title').prepend(recordIcon('warning'));
  const preview=n('section',null,'equipment-move-preview equipment-incident-preview wide'),picture=n('div',null,'equipment-move-picture'),copy=n('div',null,'equipment-move-copy'),code=n('span',null,'equipment-incident-code');
  picture.append(photo(p));code.append(n('span',p.code),recordIcon('lock'));copy.append(code,n('strong',p.name));preview.append(picture,copy);root.append(preview);
  field(root,'Fecha de detección','detected_on',today(),'date',{required:true});
  field(root,'Proyecto','project','').placeholder='Nombre del proyecto';
  field(root,'Responsable','responsible','','text',{wide:true}).placeholder='Nombre del responsable';
  field(root,'Problema detectado','problem','','textarea',{wide:true,required:true}).placeholder='Describe qué ocurrió y en qué estado quedó el equipo.';
  incidentSolution(root,'',true);
  $('save').textContent='Registrar incidencia';
}
function incidentEdit(i){
  const root=showDialog('Seguimiento de incidencia',()=>mutate('incident_update',i.id,values()));
  dialog.classList.add('equipment-incident-dialog');$('dialog-title').prepend(recordIcon('warning'));
  equipmentChoice(root,'Estado','status',i.status,Object.entries(incidentNames));
  incidentSolution(root,i.solution||'');
  $('save').textContent='Guardar seguimiento';
}
function incidentsView(){content.append(heading('Incidencias y mantenimiento'));const stats=n('div',null,'stats');for(const [key,label,color] of [['detected','Detectadas','red'],['review','En revisión','blue'],['repair','En reparación','orange'],['resolved','Resueltas','green']]){const tile=b('','stat '+color,()=>{status=status===key?'':key;render();});tile.append(n('span',label),n('strong',String(data.incidents.filter(i=>i.status===key).length)));stats.append(tile);}content.append(stats);for(const i of data.incidents.filter(i=>!status||i.status===status)){const card=n('article',null,'card');card.append(n('h3',item(i.item_id)?.name||'Equipo'),badge(incidentNames[i.status]),facts([['Fecha',i.detected_on],['Proyecto',i.project||'—'],['Responsable',i.responsible||'—']]),n('p',i.problem),n('p',i.solution||'Sin solución registrada','muted'));if(manage())card.append(b('Registrar seguimiento','primary',()=>incidentEdit(i)));content.append(card);}if(!data.incidents.length)content.append(sectionEmpty('No hay incidencias registradas.'));content.append(heading('Registro de bajas'));const retired=data.movements.filter(m=>m.kind==='retire');content.append(retired.length?table(['Foto','Equipo','Cantidad','Fecha','Valor unitario','Motivo','Entrega','Recibe','Reposición'],retired.map(m=>[photo(item(m.item_id),true),item(m.item_id)?.name,m.quantity,new Date(m.occurred_at).toLocaleDateString('es-CU'),money(m.unit_value),m.notes,m.responsible,m.received_by,m.replacement_value?'Sí':'No'])):sectionEmpty('No hay bajas registradas.'));}
function mapView(){content.append(heading('Mapa del almacén'));const notice=n('div',null,'map-notice');notice.append(n('h3','Ubicaciones por estante'),n('p','El render interactivo se incorporará cuando esté confirmada la distribución física del almacén.','muted'));content.append(notice);const groups=new Map();for(const p of data.items.filter(p=>p.retired<p.quantity)){const key=p.shelf||container(p.container_id)?.shelf||'Sin estante';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);}for(const [key,items] of groups){const card=n('article',null,'card');card.append(n('h3',key),table(['Código','Equipo','En almacén'],items.map(p=>[p.code,p.name,p.on_hand])));content.append(card);}}
function render(){content.replaceChildren();({summary,items:itemsView,containers:containersView,orders:ordersView,moves:movesView,incidents:incidentsView,map:mapView}[tab]||summary)();}
function restoreEquipmentDetail(){const previous=detailReturn;detailReturn=null;const p=previous&&item(previous.id);if(!p)return false;detailItem(p,previous.tab);return true;}
function closeEditor(){if(!busy){if(restoreEquipmentDetail())return;dialogEpoch++;stopScan();submitAction=null;dialog.close();}}
$('close').onclick=$('cancel').onclick=closeEditor;dialog.addEventListener('cancel',e=>{e.preventDefault();closeEditor();});form.onsubmit=async e=>{e.preventDefault();if(!submitAction||busy)return;if(activeEquipmentWizard&&!activeEquipmentWizard.atEnd()){activeEquipmentWizard.advance();return;}if(activeEquipmentWizard&&!activeEquipmentWizard.validateAll())return;busy=true;$('save').disabled=true;try{await submitAction();dialogEpoch++;stopScan();submitAction=null;if(!detailReturn)dialog.close();await load();if(detailReturn&&!restoreEquipmentDetail())dialog.close();}catch(err){$('form-error').textContent=err.message||'No se pudo guardar.';}finally{busy=false;$('save').disabled=false;}};
client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){ready=false;detailReturn=null;pendingOperations.clear();stopScan();data={caps:{},items:[],containers:[],orders:[],movements:[],incidents:[]};content.replaceChildren();content.hidden=true;$('dock').hidden=true;$('hero-actions').hidden=true;$('hero-actions').replaceChildren();dialog.close();closeMore();$('message').textContent='Sesión terminada.';requestNav();}});
window.addEventListener('pagehide',stopScan);
(async()=>{try{await load();}catch(e){$('message').textContent=e.message||'No se pudo cargar el inventario.';}})();
})();