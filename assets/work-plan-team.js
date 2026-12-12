(()=>{'use strict';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const metrics=[['this_week','Esta semana','▦'],['late','Atrasadas','!'],['upcoming','Próximas','▦'],['undated','Por distribuir','◷'],['recurring','Recurrentes','↻'],['done','Completadas','✓']];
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
function counts(data,worker,date=today()){
 const global=(data.global||[]).filter(t=>t.worker_id===worker),rows=(data.tasks||[]).filter(t=>t.worker_id===worker),end=shift(monday(date),6);
 return {this_week:global.filter(t=>activeTask(t)&&t.scheduled_on&&t.scheduled_on>=date&&t.scheduled_on<=end).length,late:global.filter(t=>isOverdue(t,date)).length,upcoming:global.filter(t=>isUpcoming(t,date)).length,undated:global.filter(isUndated).length,recurring:(data.recurring||[]).filter(t=>t.worker_id===worker).length,done:rows.filter(t=>t.status==='done').length};
}
const indirectRoles=['gestor_tecnico','gestor_operativo_audiovisual','gestor_comercial_grafica'];
function indirectPeople(data){return (data.people||[]).filter(p=>indirectRoles.includes(p.role_code)&&!p.can_manage&&!p.is_self);}
function managerView(data){return data.viewer_role==='manager_general'||(indirectPeople(data).length>0&&(data.people||[]).some(p=>p.can_manage&&['administrador','jefe_audiovisuales','jefe_grafica'].includes(p.role_code)));}
function directPeople(data){const people=data.people||[];if(!managerView(data))return people;return people.filter(p=>p.can_manage||p.is_self).sort((a,b)=>['administrador','jefe_grafica','jefe_audiovisuales'].indexOf(a.role_code)-['administrador','jefe_grafica','jefe_audiovisuales'].indexOf(b.role_code));}
function visiblePeople(data,selectedPerson=''){if(managerView(data)&&selectedPerson){const selected=indirectPeople(data).find(p=>p.user_id===selectedPerson);if(selected)return [selected];}return directPeople(data);}
function renderGroups(container,data,{onSelect,onOpen,selectedPerson='',selectedFilter='',date=today()}){
 container.replaceChildren();
 for(const p of visiblePeople(data,selectedPerson)){
  const values=counts(data,p.user_id,date),card=el('section','','plan-team-card'),head=el('div','','plan-team-head'),avatar=el('span',p.is_self?'★':p.full_name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase(),'plan-team-avatar'),copy=el('div');
  copy.append(el('strong',p.is_self?'Mi plan':p.full_name),el('small',p.is_self?p.full_name+' · '+p.role_title:p.role_title+(!p.can_manage?' · Consulta':'')));head.append(avatar,copy);
  if(onOpen){const open=el('button','Ver plan ›','plan-team-open');open.type='button';open.onclick=()=>onOpen(p.user_id);head.append(open);}
  card.append(head);
  const grid=el('div','','plan-team-metrics');
  for(const [key,label,icon] of metrics){const b=el('button','','plan-team-metric');b.type='button';b.dataset.kind=key;b.setAttribute('aria-pressed',String(selectedPerson===p.user_id&&selectedFilter===key));b.append(el('span',icon,'plan-team-symbol'),el('span',label,'plan-team-label'),el('strong',String(values[key])));b.onclick=()=>onSelect(p.user_id,key);grid.append(b);}
  card.append(grid);container.append(card);
 }
 if(managerView(data)&&indirectPeople(data).length){
  const details=el('details','','plan-team-indirect');details.append(el('summary','Consultar planes de los equipos ›'));
  const content=el('div','','plan-team-indirect-content');
  for(const [name,roles] of [['Producciones gráficas',['gestor_comercial_grafica']],['Audiovisuales',['gestor_tecnico','gestor_operativo_audiovisual']]]){
   const members=indirectPeople(data).filter(p=>roles.includes(p.role_code));if(!members.length)continue;
   const group=el('section','','plan-team-indirect-group');group.append(el('strong',name));
   for(const p of members){const b=el('button','','plan-team-indirect-person');b.type='button';b.append(el('span',p.full_name),el('small',p.role_title+' · Consulta ›'));b.onclick=()=>onSelect(p.user_id,'this_week');group.append(b);}
   content.append(group);
  }
  details.append(content);container.append(details);
 }
}
function mount(home,client,openPlan,mode='area'){
 if(home.querySelector('.plan-team-home'))return;
 const panel=el('section','','plan-team-home'),heading=el('div','','plan-team-home-heading');heading.append(el('h2',mode==='manager'?'Planes de subordinados directos':mode==='self'?'Mi plan de trabajo':'Plan de trabajo del área'));const all=el('button',mode==='self'?'Abrir mi plan ›':mode==='manager'?'Ver planes directos ›':'Ver todos los planes ›','plan-team-open');all.type='button';all.onclick=()=>openPlan();heading.append(all);
 const groups=el('div','','plan-team-grid'),status=el('p','Consultando los planes…','plan-team-status');panel.append(heading,groups,status);const anchor=home.querySelector('#exchange-mobile-trigger')||home.querySelector('.operational-welcome');anchor?.after(panel);
 let serial=0;
 async function refresh(){const token=++serial;try{const date=today(),{data,error}=await client.rpc('work_plan_global',{p_week:monday(date)});if(error)throw error;if(token!==serial)return;renderGroups(groups,data,{date,onSelect:(id,key)=>openPlan(id,key),onOpen:id=>openPlan(id)});status.textContent=data.people?.length?'':'No hay planes disponibles.';}catch(e){if(token===serial)status.textContent='No se pudieron consultar los planes. Pulsa Actualizar para reintentar.';}}
 const retry=el('button','↻ Actualizar','plan-team-open');retry.type='button';retry.onclick=refresh;heading.append(retry);void refresh();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh()});
 window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===document.getElementById('frame')?.contentWindow&&event.data?.type==='work-plan-changed')void refresh()});
}
window.CartelPlanTeam={counts,isOverdue,isUndated,isUpcoming,upcomingGroups,activeTask,renderGroups,mount,managerView,directPeople,visiblePeople};
})();
