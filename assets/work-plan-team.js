(()=>{'use strict';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const metrics=[['this_week','Esta semana'],['upcoming','Próximas'],['undated','Por distribuir'],['recurring','Recurrentes'],['done','Completadas']];
const roleIcons={
 manager_general:'<path d="m3 7 4.5 5L12 4l4.5 8L21 7l-2 12H5L3 7zM5 22h14"/>',
 administrador:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>',
 jefe_grafica:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1.7 1.7 0 0 1 1-3.3h2.5C21 14 22 5 12 3Z"/><path d="M7 10h.01M10 6.5h.01M15 7h.01"/>',
 jefe_audiovisuales:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
 gestor_tecnico:'<path d="M14 6a5 5 0 0 0-6 6L3 17a2.8 2.8 0 0 0 4 4l5-5a5 5 0 0 0 6-6l-3 3-4-4 3-3z"/>',
 gestor_operativo_audiovisual:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 10h8m-8 4h8m-8 4h5"/>',
 gestor_comercial_grafica:'<path d="M4 10h16l-2 11H6L4 10zm3 0V7a5 5 0 0 1 10 0v3"/>',
 person:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'
};
const metricIcons={
 this_week:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
 late:'<path d="M10.3 4.8 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4.8a2 2 0 0 0-3.4 0ZM12 9v4m0 4h.01"/>',
 upcoming:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M10 15h5m-2-2 2 2-2 2"/>',
 undated:'<path d="m12 3 10 5-10 5L2 8l10-5zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
 recurring:'<path d="M20 7h-9a5 5 0 0 0-5 5m14-5-4-4m4 4-4 4M4 17h9a5 5 0 0 0 5-5M4 17l4 4m-4-4 4-4"/>',
 done:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
};
function iconNode(path,cls){const node=el('span','',cls);node.setAttribute('aria-hidden','true');node.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';return node;}
function compactRole(p){return (p.role_title||'Trabajador').replace(/\s*\(Dpto\.\s*([^)]*)\)/i,' · $1');}
const today=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')};
const shift=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const monday=date=>shift(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
const activeTask=t=>['pending','in_progress'].includes(t.status);
const isOverdue=(t,date=today())=>activeTask(t)&&!!t.scheduled_on&&t.scheduled_on<date;
const isUndated=t=>activeTask(t)&&!t.scheduled_on;
const isUpcoming=(t,date=today())=>activeTask(t)&&!!t.scheduled_on&&t.scheduled_on>shift(monday(date),6);
// Exclusive date buckets based on the actual scheduled day, not the task's original week.
function upcomingGroups(tasks,date=today()){
 const first=shift(monday(date),7),second=shift(first,7),after=shift(second,7),month=date.slice(0,7),groups=new Map();
 const priority={urgent:0,high:1,normal:2,low:3,none:4};
 const sorted=tasks.filter(t=>isUpcoming(t,date)).slice().sort((a,b)=>a.scheduled_on.localeCompare(b.scheduled_on)||(priority[a.priority]??5)-(priority[b.priority]??5)||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id||'').localeCompare(String(b.id||'')));
 for(const t of sorted){
  const day=t.scheduled_on;let key,label,from,to;
  if(day<second){key='next_week';label='Próxima semana';from=first;to=shift(second,-1);}
  else if(day<after){key='two_weeks';label='Dentro de dos semanas';from=second;to=shift(after,-1);}
  else if(day.slice(0,7)===month){key='rest_month';label='Resto del mes';from=after;const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);to=shift(d.toISOString().slice(0,10),-1);}
  else{const m=day.slice(0,7);key='later-'+m;label='Meses posteriores · '+new Intl.DateTimeFormat('es-CU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T12:00:00Z'));from=m+'-01';const d=new Date(from+'T12:00:00Z');if(from<after)from=after;d.setUTCMonth(d.getUTCMonth()+1);to=shift(d.toISOString().slice(0,10),-1);}
  if(!groups.has(key))groups.set(key,{key,label,from,to,tasks:[]});groups.get(key).tasks.push(t);
 }return [...groups.values()];
}
function weekPending(tasks,date=today()){
 const end=shift(monday(date),6),priority={urgent:0,high:1,normal:2,low:3,none:4};
 const unique=new Map(tasks.filter(t=>activeTask(t)&&t.scheduled_on&&t.scheduled_on<=end).map(t=>[t.id,t]));
 return [...unique.values()].sort((a,b)=>Number(b.scheduled_on<date)-Number(a.scheduled_on<date)
  ||(priority[a.priority]??5)-(priority[b.priority]??5)||a.scheduled_on.localeCompare(b.scheduled_on)||String(a.id).localeCompare(String(b.id)));
}
function weekDone(data,date=today()){
 const start=monday(date),end=shift(start,6);
 const rows=(data.weekly_done??data.tasks??[]).filter(t=>t.status==='done'&&t.scheduled_on&&t.scheduled_on<=end&&(t.completed_on||t.scheduled_on)>=start&&(t.completed_on||t.scheduled_on)<=end);
 return [...new Map(rows.map(t=>[t.id,t])).values()];
}
function counts(data,worker,date=today()){
 const own=t=>t.worker_id===worker,global=(data.global||[]).filter(own);
 return {this_week:weekPending(global,date).length,upcoming:global.filter(t=>isUpcoming(t,date)).length,undated:global.filter(isUndated).length,recurring:(data.recurring||[]).filter(own).length,done:weekDone(data,date).filter(own).length};
}
const indirectRoles=['gestor_tecnico','gestor_operativo_audiovisual','gestor_comercial_grafica'];
function indirectPeople(data){return (data.people||[]).filter(p=>indirectRoles.includes(p.role_code)&&!p.can_manage&&!p.is_self);}
function managerView(data){return data.viewer_role==='manager_general'||(indirectPeople(data).length>0&&(data.people||[]).some(p=>p.can_manage&&['administrador','jefe_audiovisuales','jefe_grafica'].includes(p.role_code)));}
function directPeople(data){const people=data.people||[];if(!managerView(data))return people;return people.filter(p=>p.can_manage||p.is_self).sort((a,b)=>['administrador','jefe_grafica','jefe_audiovisuales'].indexOf(a.role_code)-['administrador','jefe_grafica','jefe_audiovisuales'].indexOf(b.role_code));}
function visiblePeople(data,selectedPerson=''){if(managerView(data)&&selectedPerson){const selected=indirectPeople(data).find(p=>p.user_id===selectedPerson);if(selected)return [selected];}return directPeople(data);}
function dailyTasks(data,worker,date=today()){
 const unique=new Map();for(const t of [...(data.global||[]),...(data.tasks||[])])if(t.worker_id===worker&&t.scheduled_on===date&&!['deleted','cancelled'].includes(t.status))unique.set(t.id,t);
 const priority={urgent:0,high:1,normal:2,low:3,none:4},status={in_progress:0,pending:1,done:2};
 return [...unique.values()].sort((a,b)=>(status[a.status]??3)-(status[b.status]??3)||(priority[a.priority]??4)-(priority[b.priority]??4)||String(a.start_time||'99:99').localeCompare(String(b.start_time||'99:99'))||String(a.title||'').localeCompare(String(b.title||''),'es'));
}
function missedLabel(task){
 const n=Number(task.repeat_missed);
 return n>0&&activeTask(task)?n+(n===1?' frecuencia sin completar':' frecuencias sin completar'):'';
}
function dailyTaskNode(task,person,onTask){
 const status={pending:'Pendiente',in_progress:'En curso',done:'Completada'},priority={urgent:'Urgente',high:'Alta',normal:'Normal',low:'Baja',none:'Sin prioridad'};
 const row=el('button','','plan-team-day-task');row.type='button';row.dataset.status=task.status;row.dataset.priority=task.priority||'none';
 const name=el('span',task.title,'plan-team-day-title'),mark=el('span','','plan-team-day-priority');
 const statusIcon=task.status==='done'?'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>':task.status==='in_progress'?'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>':'<circle cx="12" cy="12" r="9"/>';
 mark.setAttribute('aria-hidden','true');row.append(iconNode(statusIcon,'plan-team-day-status'),name,mark);
 row.title=task.title+' · '+(status[task.status]||task.status)+' · '+(priority[task.priority]||'Sin prioridad');row.setAttribute('aria-label',row.title);row.onclick=()=>onTask?.(task,person);return row;
}
function renderGroups(container,data,{onSelect,onOpen,onTask,daily=false,selectedPerson='',selectedFilter='',date=today()}){
 const workers=visiblePeople(data,selectedPerson);
 container.replaceChildren();
 container.classList.add('plan-team-grid-a');container.classList.toggle('plan-team-grid-b-daily',daily);
 container.style.setProperty('--team-columns',String(Math.max(1,Math.min(workers.length,4))));
 container.style.setProperty('--team-mobile-columns',String(Math.max(1,Math.min(workers.length,2))));
 for(const p of workers){
  const tasks=daily?dailyTasks(data,p.user_id,date):[],values=daily?null:counts(data,p.user_id,date),card=el('section','','plan-team-card'),head=el('div','','plan-team-head'),avatar=iconNode(roleIcons[p.role_code]||roleIcons.person,'plan-team-avatar'),copy=el('div','','plan-team-person');
  card.dataset.role=p.role_code||'person';
  copy.append(el('strong',compactRole(p)),el('small',p.full_name+(!p.is_self&&!p.can_manage?' · Consulta':'')));head.append(avatar,copy);if(daily){const count=el('span','Hoy · '+tasks.length,'plan-team-day-count');count.setAttribute('aria-label',tasks.length+' tareas para hoy');head.append(count);}
  if(onOpen){const open=el('button','','plan-team-open plan-team-card-open');open.type='button';open.setAttribute('aria-label','Ver plan de '+p.full_name);open.title='Ver plan de '+p.full_name;open.append(iconNode('<path d="m9 5 7 7-7 7"/>','plan-team-chevron'));open.onclick=()=>onOpen(p.user_id);head.append(open);}
  card.append(head);
  if(daily){const list=el('div','','plan-team-day-list');list.setAttribute('aria-label','Tareas de hoy de '+p.full_name);for(const task of tasks)list.append(dailyTaskNode(task,p,onTask));if(!tasks.length)list.append(el('p','Sin tareas programadas para hoy','plan-team-day-empty'));card.append(list);container.append(card);continue;}
  const grid=el('div','','plan-team-metrics');
  for(const [key,label] of metrics){const b=el('button','','plan-team-metric'),value=el('span','','plan-team-metric-value');b.type='button';b.dataset.kind=key;b.setAttribute('aria-pressed',String(selectedPerson===p.user_id&&selectedFilter===key));b.setAttribute('aria-label',label+': '+values[key]+' · '+p.full_name);value.append(iconNode(metricIcons[key],'plan-team-symbol'),el('strong',String(values[key])));b.append(value,el('span',label,'plan-team-label'));b.onclick=()=>onSelect(p.user_id,key);grid.append(b);}
  card.append(grid);container.append(card);
 }

}
function mount(home,client,openPlan,mode='area'){
 if(home.querySelector('.plan-team-home'))return;
 const panel=el('section','','plan-team-home'),heading=el('div','','plan-team-home-heading');heading.append(el('h2',mode==='manager'?'Planes de subordinados directos':mode==='self'?'Mi plan de trabajo':'Plan de trabajo del área'));const all=el('button',mode==='self'?'Abrir mi plan ›':mode==='manager'?'Ver planes directos ›':'Ver todos los planes ›','plan-team-open');all.type='button';all.onclick=()=>openPlan();if(mode!=='manager')heading.append(all);
 const groups=el('div','','plan-team-grid'),status=el('p','Consultando los planes…','plan-team-status');panel.append(heading,groups,status);const anchor=home.querySelector('#exchange-mobile-trigger')||home.querySelector('.operational-welcome');anchor?.after(panel);
 let serial=0;
 async function refresh(){const token=++serial;try{const date=today(),{data,error}=await client.rpc('work_plan_global',{p_week:monday(date)});if(error)throw error;if(token!==serial)return;renderGroups(groups,data,{date,onSelect:(id,key)=>openPlan(id,key),onOpen:id=>openPlan(id)});status.textContent=data.people?.length?'':'No hay planes disponibles.';}catch(e){if(token===serial)status.textContent=mode==='manager'?'No se pudieron consultar los planes. Se actualizarán al regresar al panel.':'No se pudieron consultar los planes. Pulsa Actualizar para reintentar.';}}
 const retry=el('button','↻ Actualizar','plan-team-open');retry.type='button';retry.onclick=refresh;if(mode!=='manager')heading.append(retry);void refresh();
 let renderedDay=today(),dirty=false;
 function requestRefresh(){
  if(document.hidden||document.querySelector('#workspace.embedded,#workspace.selection-mode')){dirty=true;return;}
  dirty=false;renderedDay=today();void refresh();
 }
 document.querySelector('[data-home]')?.addEventListener('click',()=>{if(dirty)queueMicrotask(requestRefresh);});
 window.addEventListener('online',requestRefresh);
 const clock=setInterval(()=>{if(!panel.isConnected){clearInterval(clock);return;}if(!document.hidden&&!dirty&&renderedDay!==today())requestRefresh();},30000);
 document.addEventListener('visibilitychange',requestRefresh);
 window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===document.getElementById('frame')?.contentWindow&&event.data?.type==='work-plan-changed')requestRefresh()});
}
window.CartelPlanTeam={missedLabel,weekPending,weekDone,counts,dailyTasks,isOverdue,isUndated,isUpcoming,upcomingGroups,activeTask,renderGroups,mount,managerView,directPeople,visiblePeople};
})();
