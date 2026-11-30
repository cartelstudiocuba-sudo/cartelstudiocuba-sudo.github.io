(()=>{'use strict';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const metrics=[['this_week','Esta semana','▦'],['late','Atrasadas','!'],['undated','Por distribuir','◷'],['done','Completadas','✓']];
const today=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')};
const shift=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const monday=date=>shift(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
function counts(data,worker,date=today()){
 const global=(data.global||[]).filter(t=>t.worker_id===worker),rows=(data.tasks||[]).filter(t=>t.worker_id===worker),end=shift(monday(date),6);
 return {this_week:global.filter(t=>t.scheduled_on&&t.scheduled_on>=date&&t.scheduled_on<=end).length,late:global.filter(t=>(t.scheduled_on||shift(t.week_start,6))<date).length,undated:global.filter(t=>!t.scheduled_on).length,done:rows.filter(t=>t.status==='done').length};
}
function renderGroups(container,data,{onSelect,onOpen,selectedPerson='',selectedFilter='',date=today()}){
 container.replaceChildren();
 for(const p of data.people||[]){
  const values=counts(data,p.user_id,date),card=el('section','','plan-team-card'),head=el('div','','plan-team-head'),avatar=el('span',p.is_self?'★':p.full_name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase(),'plan-team-avatar'),copy=el('div');
  copy.append(el('strong',p.is_self?'Mi plan':p.full_name),el('small',p.is_self?p.full_name+' · '+p.role_title:p.role_title));head.append(avatar,copy);
  if(onOpen){const open=el('button','Ver plan ›','plan-team-open');open.type='button';open.onclick=()=>onOpen(p.user_id);head.append(open);}
  card.append(head);
  const grid=el('div','','plan-team-metrics');
  for(const [key,label,icon] of metrics){const b=el('button','','plan-team-metric');b.type='button';b.dataset.kind=key;b.setAttribute('aria-pressed',String(selectedPerson===p.user_id&&selectedFilter===key));b.append(el('span',icon,'plan-team-symbol'),el('span',label,'plan-team-label'),el('strong',String(values[key])));b.onclick=()=>onSelect(p.user_id,key);grid.append(b);}
  card.append(grid);container.append(card);
 }
}
function mount(home,client,openPlan){
 if(home.querySelector('.plan-team-home'))return;
 const panel=el('section','','plan-team-home'),heading=el('div','','plan-team-home-heading');heading.append(el('h2','Plan de trabajo del área'));const all=el('button','Ver todos los planes ›','plan-team-open');all.type='button';all.onclick=()=>openPlan();heading.append(all);
 const groups=el('div','','plan-team-grid'),status=el('p','Consultando los planes…','plan-team-status');panel.append(heading,groups,status);const anchor=home.querySelector('#exchange-mobile-trigger')||home.querySelector('.operational-welcome');anchor?.after(panel);
 let serial=0;
 async function refresh(){const token=++serial;try{const date=today(),{data,error}=await client.rpc('work_plan_global',{p_week:monday(date)});if(error)throw error;if(token!==serial)return;renderGroups(groups,data,{date,onSelect:(id,key)=>openPlan(id,key),onOpen:id=>openPlan(id)});status.textContent=data.people?.length?'':'No hay planes disponibles.';}catch(e){if(token===serial)status.textContent='No se pudieron consultar los planes. Pulsa Actualizar para reintentar.';}}
 const retry=el('button','↻ Actualizar','plan-team-open');retry.type='button';retry.onclick=refresh;heading.append(retry);void refresh();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh()});
 window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===document.getElementById('frame')?.contentWindow&&event.data?.type==='work-plan-changed')void refresh()});
}
window.CartelPlanTeam={counts,renderGroups,mount};
})();
