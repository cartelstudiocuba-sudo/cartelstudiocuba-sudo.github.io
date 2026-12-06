(()=>{'use strict';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text!==null)n.textContent=text;if(cls)n.className=cls;return n};
const icons={check:'M4 4h16v16H4zM7 12l3 3 7-7',warning:'M12 3 2 21h20zM12 9v5m0 3h.01',tool:'M14 6a5 5 0 0 0-6 6L3 17a3 3 0 0 0 4 4l5-5a5 5 0 0 0 6-6',out:'M3 5h15v11H3zM7 20h8M12 16v4M3 3l18 18',box:'M12 3 3 8v9l9 5 9-5V8zM3 8l9 5 9-5M12 13v9',doc:'M5 3h10l4 4v14H5zM14 3v6h5M8 12h8M8 16h8',calendar:'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16',camera:'M3 7h5l2-3h4l2 3h5v13H3zM16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0',brush:'M14 3l7 7-9 9-4-4zM8 15l-5 1-1 6 6-2z',art:'M4 4h16v12H4zM12 16v6M6 22l6-6 6 6',bolt:'M13 2 4 14h7l-1 8 10-13h-7z',snow:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3',truck:'M2 5h13v12H2zM15 9h4l3 4v4h-7M7 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6M18 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6',building:'M4 21V4h12v17M16 10h4v11M2 21h20M8 8h4M8 12h4M8 16h4',qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4h-7z',plus:'M12 4v16M4 12h16',arrow:'M9 18l6-6-6-6',refresh:'M20 8a8 8 0 1 0 0 8M20 3v5h-5',person:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-2a8 8 0 0 1 16 0v2'};
function icon(key){const s=el('span',null,'tech-icon');s.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[key]+'"/></svg>';return s}
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const shift=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const monday=s=>shift(s,-((new Date(s+'T12:00:00Z').getUTCDay()+6)%7));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const formatDate=s=>new Intl.DateTimeFormat('es-CU',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T12:00:00Z'));
const states={pending:'Pendiente',in_progress:'En proceso',done:'Completada'};
const active=t=>!['cancelled','deleted'].includes(t.status);
const areas=[['Almacén','box','almacen'],['Set fotográfico','camera','set fotograf'],['Maquillaje','brush','maquillaje'],['Arte','art','closet de arte'],['Electricidad','bolt','electric'],['Climatización','snow','climatiz'],['Transporte','truck','transporte'],['Inmueble','building','inmueble']];
const unique=rows=>[...new Map(rows.map(t=>[t.id,t])).values()];
// Session-bound, in-memory deduplication for the two authorized inventory views.
// Refresh unchanged item photos by reference rather than downloading them again.
async function equipmentDeltaRead(client,previous){
 const full=async()=>{const r=await client.rpc('equipment_list');if(r.error)throw r.error;return r.data;};
 if(!previous?.items?.length)return full();
 const prior=new Map(previous.items.filter(p=>typeof p.updated_at==='string'&&Object.hasOwn(p,'photo')).map(p=>[p.id,p]));
 const known=Object.fromEntries([...prior].map(([id,p])=>[id,p.updated_at]));
 if(!prior.size)return full();
 const r=await client.rpc('equipment_list_delta',{p_known:known});
 if(r.error){if(r.error.code==='PGRST202'||r.error.code==='42883')return full();throw r.error;}
 if(!Array.isArray(r.data?.items))return full();
 const items=[];
 for(const p of r.data.items){if(Object.hasOwn(p,'photo'))items.push(p);else{const old=prior.get(p.id);if(!old||old.updated_at!==p.updated_at)return full();items.push({...p,photo:old.photo});}}
 return {...r.data,items};
}
function equipmentBroker(client,userId){
 let value=null,received=0,pending=null,epoch=0,active=true;
 const ttl=60000;
 function clear(){epoch++;value=null;received=0;pending=null;}
 client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session?.user?.id&&session.user.id!==userId)){active=false;clear();}});
 function read(id,force=false){
  if(!active||id!==userId)return Promise.reject(new Error('Sesión de inventario no disponible.'));
  const previous=value;
  if(force)clear();
  if(!force&&value&&Date.now()-received<ttl)return Promise.resolve(value);
  if(pending)return pending;
  const token=epoch;
  const request=(async()=>{const next=await equipmentDeltaRead(client,previous);if(token!==epoch||!active)throw new Error('La consulta del inventario cambió.');value=next;received=Date.now();return value;})();
  pending=request;
  request.then(()=>{if(pending===request)pending=null},()=>{if(pending===request)pending=null});
  return request;
 }
 return {read,invalidate(id){if(active&&id===userId)clear()}};
}
function mount(home,client,user,nav,openModule){
 if(home.querySelector('.tech-home'))return;
 const shared=equipmentBroker(client,user.id);window.CartelEquipmentShared=shared;
 const motto=home.querySelector('.home-brand-motto');const root=el('section',null,'tech-home');home.prepend(root);home.classList.add('technical-dashboard-ready');
 const links=()=>[...nav.querySelectorAll('a[href]')].filter(a=>!a.closest('[hidden]'));
 function route(path){const url=new URL(path,location.href);return links().find(a=>new URL(a.href,location.href).pathname===url.pathname);}
 function go(path){const a=route(path);if(a){if(path==='/protocolos.html')path=a.getAttribute('href');openModule(path,a);}}
 function button(label,key,action,cls=''){const b=el('button',null,'tech-button '+cls);b.type='button';if(key)b.append(icon(key));b.append(el('span',label));b.onclick=action;return b}
 function link(label,path,key,cls=''){const b=button(label,key,()=>go(path),cls);b.disabled=!route(path);return b}
 const banner=el('header',null,'tech-banner'),who=el('div',null,'tech-who'),avatar=el('span',null,'tech-avatar');avatar.append(icon('person'));const identity=el('div',null,'tech-identity'),name=el('small','Área Audiovisual');identity.append(el('h1','Gestor Técnico'),name);who.append(avatar,identity);
 let portraitUrl=null,portraitActive=true,avatarInitials='';
 function resetPortrait(){if(portraitUrl){URL.revokeObjectURL(portraitUrl);portraitUrl=null;}avatar.replaceChildren(avatarInitials?document.createTextNode(avatarInitials):icon('person'));}
 async function loadPortrait(){
  try{
   const {data:source,error}=await client.rpc('technical_home_portrait');
   if(error||!portraitActive||!source||!['hr-hiring-private','hr-candidate-files'].includes(source.bucket)||typeof source.path!=='string')return;
   const result=await client.storage.from(source.bucket).download(source.path);
   if(result.error||!portraitActive||!avatar.isConnected||!result.data||!/^image\/(jpeg|png|webp)$/i.test(result.data.type))return;
   portraitUrl=URL.createObjectURL(result.data);const image=el('img');image.alt='Fotografía de perfil';image.decoding='async';image.onerror=()=>{if(portraitActive)resetPortrait();};image.src=portraitUrl;avatar.replaceChildren(image);
  }catch{/* Keep the existing initials or person icon if the private photo cannot load. */}
 }
 client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session?.user?.id&&session.user.id!==user.id)){portraitActive=false;resetPortrait();}});
 window.addEventListener('pagehide',event=>{if(!event.persisted){portraitActive=false;resetPortrait();}});
 const meta=el('div',null,'tech-meta'),date=el('span',null,'tech-date'),status=el('span','Estado por verificar','tech-badge unverified');date.append(icon('calendar'),el('span',''));meta.append(date,status);if(motto){motto.hidden=false;meta.append(motto)}else meta.append(el('span','Siempre positivo','tech-motto'));banner.append(who,meta);root.append(banner);
 const kpis=el('div',null,'tech-kpis'),metrics={};for(const [id,label,key,path,tone] of [['tasks','Tareas de hoy','check','/plan-trabajo.html','yellow'],['issues','Incidencias','warning','/equipamiento.html?view=incidents','red'],['repair','En reparación','tool','/equipamiento.html?view=incidents&status=repair','orange'],['out','Equipos fuera','out','/equipamiento.html?view=orders&status=returns','red'],['stock','Por reponer','box','/nevera-audiovisual.html','yellow'],['budget','Presupuestos','doc','/inventario-presupuesto.html','yellow']]){const b=el('button',null,'tech-kpi '+tone);b.type='button';b.disabled=!route(path);b.onclick=()=>go(path);const copy=el('span',null,'tech-kpi-copy'),v=el('strong','—');copy.append(el('small',label),v);b.append(icon(key),copy);kpis.append(b);metrics[id]=v}root.append(kpis);
 const upper=el('div',null,'tech-upper'),lower=el('div',null,'tech-lower');
 function panel(title,key,path,holder){const p=el('section',null,'tech-panel'),h=el('header',null,'tech-panel-head');h.append(icon(key),el('h2',title));if(path)h.append(link('Ver más',path,'arrow','tech-more'));const body=el('div',null,'tech-panel-body');p.append(h,body);holder.append(p);return body}
 const journey=panel('Mi jornada de trabajo','calendar','/plan-trabajo.html',upper),areaGrid=panel('Estado operativo del estudio','box',null,upper),issues=panel('Equipamiento e incidencias','tool','/equipamiento.html?view=incidents',lower),plan=panel('Plan de trabajo','doc','/plan-trabajo.html',lower),maintenance=panel('Mantenimiento preventivo','tool','/plan-trabajo.html',lower),supplies=panel('Abastecimiento y presupuestos','box',null,lower);root.append(upper,lower);
 const actions=el('div',null,'tech-actions');for(const [label,key,path,primary] of [['Escanear QR','qr','/equipamiento.html?action=scan',true],['Registrar incidencia','warning','/equipamiento.html?action=incident'],['Registrar salida','out','/equipamiento.html?action=out'],['Solicitar presupuesto','doc','/inventario-presupuesto.html?new=1'],['Nueva tarea','plus','/plan-trabajo.html?new=1',true]])actions.append(link(label,path,key,primary?'tech-primary':''));root.append(actions);
 const foot=el('div',null,'tech-foot'),message=el('span','Consultando información…');message.setAttribute('role','status');const refresh=button('Actualizar','refresh',()=>void load());foot.append(message,refresh);root.append(foot);
 let serial=0,model={tasks:null,equipment:null,stock:null,budget:null};
 function empty(body,text){body.replaceChildren(el('p',text,'tech-empty'))}
 function taskLink(t){return '/plan-trabajo.html?week='+encodeURIComponent(t.week_start||monday(day()))+'&task='+encodeURIComponent(t.id)}
 function taskRow(t){const b=el('button',null,'tech-task-row');b.type='button';b.disabled=!route('/plan-trabajo.html');b.onclick=()=>go(taskLink(t));const mark=el('span',t.status==='done'?'✓':t.status==='in_progress'?'◐':'','tech-check '+t.status);const copy=el('span',null,'tech-task-copy');copy.append(el('strong',t.title||'Tarea'),el('small',t.description||''));b.append(mark,el('time',t.start_time?.slice(0,5)||'—'),copy,el('span',states[t.status]||'Pendiente','tech-badge '+t.status));return b}
 function renderTasks(d){if(!d){metrics.tasks.textContent='—';empty(journey,'Plan de trabajo no disponible.');empty(plan,'No se pudo consultar el avance.');empty(maintenance,'No se pudo consultar la programación.');return}
 const self=(d.people||[]).find(p=>p.user_id===user.id);if(self?.full_name){name.textContent='Área Audiovisual · '+self.full_name;avatarInitials=self.full_name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();if(!portraitUrl)avatar.textContent=avatarInitials}
 const rows=(d.tasks||[]).filter(t=>t.worker_id===user.id),global=(d.global||[]).filter(t=>t.worker_id===user.id),all=unique([...global,...rows]).filter(active),today=day(),end=shift(monday(today),6),daily=all.filter(t=>t.scheduled_on===today).sort((a,b)=>(a.start_time||'99').localeCompare(b.start_time||'99'));
 metrics.tasks.textContent=daily.filter(t=>t.status==='done').length+'/'+daily.length;journey.replaceChildren();if(!daily.length)journey.append(el('p','No hay tareas programadas para hoy.','tech-empty'));else for(const t of daily)journey.append(taskRow(t));
 if(!daily.length)journey.append(link('Consultar rutina diaria','/protocolos.html','doc','tech-inline'));
 const week=unique([...global.filter(t=>t.scheduled_on&&t.scheduled_on<=end&&['pending','in_progress'].includes(t.status)),...rows.filter(t=>t.scheduled_on&&t.scheduled_on<=end&&active(t))]),done=week.filter(t=>t.status==='done').length,pct=week.length?Math.round(done/week.length*100):0;
 const ring=el('div',null,'tech-ring'),center=el('div',null,'tech-ring-center');ring.style.setProperty('--progress',pct+'%');center.append(el('strong',pct+'%'),el('small','Completado'));ring.append(center);ring.setAttribute('aria-label',pct+' por ciento completado');ring.setAttribute('role','img');
 const late=all.filter(t=>t.status!=='done'&&t.scheduled_on&&t.scheduled_on<today);
 const summary=el('div',null,'tech-plan-overview'),copy=el('div',null,'tech-plan-overview-copy');copy.append(el('strong','Avance semanal'),el('small',done+' de '+week.length+' tareas completadas'));
 const stats=el('div',null,'tech-plan-stats');for(const [label,count,tone] of [['Completadas',done,'done'],['Pendientes',week.length-done,'pending'],['Atrasadas',late.length,'late']]){const metric=el('div',null,'tech-plan-stat '+tone);metric.append(el('strong',String(count)),el('small',label));stats.append(metric);}
 copy.append(stats);summary.append(ring,copy);const wrap=el('div',null,'tech-plan-redesign');wrap.append(summary);
 const list=el('div',null,'tech-plan-priority-list'),heading=el('div',null,'tech-plan-priority-heading');heading.append(el('strong','Prioridades por atender'),el('small','Hasta 3 tareas'));wrap.append(heading);
 const priorityRank={urgent:0,high:1,normal:2,low:3,none:4},pending=week.filter(t=>t.status!=='done').sort((a,b)=>(priorityRank[a.priority]??5)-(priorityRank[b.priority]??5)||String(a.scheduled_on||'9999').localeCompare(String(b.scheduled_on||'9999'))).slice(0,3);
 for(const t of pending){const row=el('button',null,'tech-plan-priority-row');row.type='button';row.disabled=!route('/plan-trabajo.html');row.onclick=()=>go(taskLink(t));const overdue=t.scheduled_on&&t.scheduled_on<today,urgent=t.priority==='urgent',mark=el('span',null,'tech-plan-priority-mark '+(overdue||urgent?'late':'pending'));mark.append(icon(overdue||urgent?'warning':'calendar'));const text=el('span',null,'tech-plan-priority-copy');text.append(el('strong',t.title||'Tarea pendiente'));if(t.scheduled_on)text.append(el('small',new Intl.DateTimeFormat('es-CU',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(t.scheduled_on+'T12:00:00Z'))));const tag=el('span',overdue?'Atrasada':urgent?'Urgente':t.status==='in_progress'?'En proceso':'Pendiente','tech-badge '+(overdue||urgent?'red':t.status==='in_progress'?'in_progress':'pending'));row.append(mark,text,tag,icon('arrow'));list.append(row);}
 if(!pending.length)list.append(el('p','No hay tareas pendientes en el alcance semanal.','tech-empty'));wrap.append(list);plan.replaceChildren(wrap);
 const maint=all.filter(t=>t.status!=='done'&&/mantenimiento|preventiv|auditoria/.test(norm(t.title))).sort((a,b)=>(a.scheduled_on||'9999').localeCompare(b.scheduled_on||'9999'));maintenance.replaceChildren();if(maint.length){const t=maint[0],b=button(t.scheduled_on&&t.scheduled_on<today?'Atrasado':'Programado','calendar',()=>go(taskLink(t)),'tech-maint');b.append(el('strong',t.scheduled_on?formatDate(t.scheduled_on):'Sin fecha asignada'),el('small',t.title));maintenance.append(b);if(maint.length>1)maintenance.append(el('small',maint.length+' actividades de mantenimiento pendientes'))}else maintenance.append(el('p','No hay mantenimiento pendiente en el plan.','tech-empty'),link('Consultar protocolo mensual','/protocolos.html','doc','tech-inline'));
 }
 function health(p,d){const inc=(d.incidents||[]).filter(i=>i.item_id===p.id&&i.status!=='resolved');return p.condition==='maintenance'||inc.some(i=>i.status==='repair')?'repair':p.condition==='issue'||inc.some(i=>['detected','review'].includes(i.status))?'issue':'good'}
 function renderEquipment(d){areaGrid.replaceChildren();areaGrid.classList.add('tech-area-grid');let problematic=[];if(d){const items=(d.items||[]).filter(p=>Number(p.retired||0)<Number(p.quantity||0));problematic=items.filter(p=>health(p,d)!=='good');metrics.issues.textContent=String(problematic.filter(p=>health(p,d)==='issue').length);metrics.repair.textContent=String(problematic.filter(p=>health(p,d)==='repair').length);metrics.out.textContent=String((d.orders||[]).reduce((s,o)=>s+(o.lines||[]).reduce((v,l)=>v+Math.max(0,Number(l.delivered||0)-Number(l.returned||0)),0),0));status.textContent=problematic.length?'Incidencias registradas':'Sin incidencias de equipos';status.className='tech-badge '+(problematic.length?'issue':'unverified');issues.replaceChildren();for(const p of problematic.slice(0,4)){const b=el('button',null,'tech-equipment-row');b.type='button';b.disabled=!route('/equipamiento.html');b.onclick=()=>go('/equipamiento.html?view=items&item='+encodeURIComponent(p.id));const photo=el('span',null,'tech-equipment-photo');if(typeof p.photo==='string'&&/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(p.photo)){const img=el('img');img.src=p.photo;img.alt='';img.onerror=()=>{photo.replaceChildren(icon('box'))};photo.append(img)}else photo.append(icon('box'));const copy=el('span',null,'tech-task-copy');copy.append(el('strong',p.name),el('small',p.code||''));b.append(photo,copy,el('span',health(p,d)==='repair'?'En reparación':'Con incidencia','tech-badge '+health(p,d)));issues.append(b)}if(!problematic.length)issues.append(el('p','No hay equipos activos con incidencias o reparación.','tech-empty'))}else{for(const key of ['issues','repair','out'])metrics[key].textContent='—';empty(issues,'Inventario no disponible.');status.textContent='Estado por verificar';status.className='tech-badge unverified'}
 for(const [label,key,match] of areas){const hits=problematic.filter(p=>norm(p.location).includes(match)),b=el('button',null,'tech-area');b.type='button';b.append(icon(key),el('strong',label),el('span',hits.length?hits.length+' con incidencia':'Sin verificar','tech-area-status '+(hits.length?'issue':'unverified')),icon('arrow'));b.onclick=()=>{
  const dlg=el('dialog',null,'tech-area-dialog tech-area-detail');dlg.setAttribute('aria-label','Estado operativo: '+label);
  const header=el('header',null,'tech-area-detail-head'),identity=el('div',null,'tech-area-detail-identity'),heading=el('div',null,'tech-area-detail-title');heading.append(el('small','ESTADO OPERATIVO DEL ESTUDIO'),el('h2',label));identity.append(icon(key),heading);
  const close=button('×',null,()=>dlg.close(),'tech-area-close');close.setAttribute('aria-label','Cerrar');header.append(identity,close);
  const body=el('div',null,'tech-area-detail-body');
  if(d&&hits.length){
   const repairCount=hits.filter(p=>health(p,d)==='repair').length,metrics=el('div',null,'tech-area-detail-metrics');
   for(const [title,count,glyph,tone] of [['Con incidencia',hits.length-repairCount,'warning','issue'],['En reparación',repairCount,'tool','repair']]){const card=el('div',null,'tech-area-detail-metric '+tone),copy=el('div',null,'tech-area-detail-metric-copy');copy.append(el('small',title),el('strong',String(count)));card.append(icon(glyph),copy);metrics.append(card);}
   body.append(metrics);
   const listHeading=el('div',null,'tech-area-detail-list-heading');listHeading.append(el('h3','Equipos que requieren atención'),el('small',hits.length+' equipos'));body.append(listHeading);
   const list=el('div',null,'tech-area-detail-list');
   for(const p of hits){const state=health(p,d),row=el('button',null,'tech-area-detail-row');row.type='button';row.disabled=!route('/equipamiento.html');row.onclick=()=>{dlg.close();go('/equipamiento.html?view=items&item='+encodeURIComponent(p.id));};const photo=el('span',null,'tech-area-detail-photo');
    if(typeof p.photo==='string'&&/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(p.photo)){const image=el('img');image.src=p.photo;image.alt='';image.loading='lazy';image.decoding='async';image.onerror=()=>photo.replaceChildren(icon('box'));photo.append(image);}else photo.append(icon('box'));
    const copy=el('span',null,'tech-area-detail-copy');copy.append(el('strong',p.name||'Equipo'),el('small',[p.code,p.location].filter(Boolean).join(' · ')));row.append(photo,copy,el('span',state==='repair'?'En reparación':'Con incidencia','tech-badge '+state),icon('arrow'));list.append(row);}
   body.append(list);
  }else{const emptyState=el('div',null,'tech-area-detail-empty');emptyState.append(icon('check'),el('strong',d?'Sin incidencias de equipos registradas':'Información no disponible'),el('p',d?'Todavía no se ha registrado una verificación operativa del área.':'No se pudo consultar el inventario; vuelve a actualizar el dashboard.'));body.append(emptyState);}
  const note=el('div',null,'tech-area-detail-note');note.append(icon('doc'),el('span','La ausencia de incidencias no sustituye la verificación operativa del área.'));body.append(note);
  const footer=el('footer',null,'tech-area-detail-footer'),protocols=link('Consultar protocolos','/protocolos.html','doc');protocols.addEventListener('click',()=>dlg.close());footer.append(protocols);
  if(hits.length){const inv=link('Ver incidencias','/equipamiento.html?view=incidents','warning','tech-area-detail-action');inv.addEventListener('click',()=>dlg.close());footer.append(inv)}
  dlg.append(header,body,footer);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove());dlg.showModal();
 };areaGrid.append(b)}
 }
 function renderSupplies(){const stock=model.stock,budget=model.budget;metrics.stock.textContent=stock?String(stock.length):'—';metrics.budget.textContent=budget?String(budget.pending):'—';supplies.replaceChildren();const a=link('Abastecimiento','/nevera-audiovisual.html','box','tech-supply');a.append(el('small',stock?stock.length+' productos por reponer':'No disponible'));const b=link('Presupuestos','/inventario-presupuesto.html','doc','tech-supply');b.append(el('small',budget?budget.pending+' en revisión / trámite':'No disponible'));supplies.append(a,b);if(stock?.length)for(const p of stock.slice(0,2))supplies.append(el('small',(p.name||p.product||'Producto')+' · '+Number(p.stock||0)+' disponibles','tech-stock-item'))}
 async function load(){const token=++serial;refresh.disabled=true;message.textContent='Consultando información…';date.lastChild.textContent=formatDate(day());const rpc=async(name,args={})=>{const r=await client.rpc(name,args);if(r.error)throw r.error;return r.data};
 const jobs=[rpc('work_plan_global',{p_week:monday(day())}),shared.read(user.id),rpc('fridge_state'),Promise.all(['chief_pending','manager_pending'].map(async status=>{const r=await client.from('purchase_budget_requests').select('id',{head:true,count:'exact'}).eq('requester',user.id).eq('status',status);if(r.error)throw r.error;return r.count||0}))];
 const results=await Promise.allSettled(jobs);if(token!==serial)return;const value=i=>results[i].status==='fulfilled'?results[i].value:null;model={tasks:value(0),equipment:value(1),stock:value(2)?(value(2).products||[]).filter(p=>p.active&&Number(p.stock)<=Number(p.minimum||0)):null,budget:value(3)?{pending:value(3).reduce((a,b)=>a+b,0)}:null};renderTasks(model.tasks);renderEquipment(model.equipment);renderSupplies();message.textContent=results.some(r=>r.status==='rejected')?'Algunos datos no están disponibles. Puedes reintentar.':'Actualizado · '+new Intl.DateTimeFormat('es-CU',{hour:'2-digit',minute:'2-digit',timeZone:'America/Havana'}).format(new Date());refresh.disabled=false;}
 document.querySelector('[data-home]')?.addEventListener('click',()=>void load());document.addEventListener('visibilitychange',()=>{if(!document.hidden)void load()});window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===document.getElementById('frame')?.contentWindow&&e.data?.type==='work-plan-changed')void load()});
 void loadPortrait();void load();
}
window.CartelTechnicalHome={mount};
})();