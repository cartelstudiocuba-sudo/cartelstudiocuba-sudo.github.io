(()=>{'use strict';
const root=document.getElementById('work-plan');const client=CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
const $=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(text,cls,click)=>{const b=$('button',text,cls);b.type='button';b.onclick=click;return b;};
const labels={pending:'Pendiente',in_progress:'En curso',done:'Completada',cancelled:'Cancelada',deleted:'Eliminada'},priorities={normal:'Normal',high:'Alta',urgent:'Urgente',low:'Baja',none:'Sin prioridad'};
const today=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');};
const shift=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const monday=date=>shift(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
const human=(date,options)=>new Intl.DateTimeFormat('es-CU',{...options,timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
const incoming=new URLSearchParams(location.search),incomingWeek=incoming.get('week');let requestedTask=incoming.get('task'),requestedNew=incoming.get('new')==='1';const openGroups=new Set();let calendarMode='month',calendarAnchor=incomingWeek&&/^\d{4}-\d{2}-\d{2}$/.test(incomingWeek)&&Number.isFinite(new Date(incomingWeek+'T12:00:00Z').getTime())?incomingWeek:today(),calendarTasks=[],calendarReady=false;let week=incomingWeek&&/^\d{4}-\d{2}-\d{2}$/.test(incomingWeek)&&Number.isFinite(new Date(incomingWeek+'T12:00:00Z').getTime())?monday(incomingWeek):monday(today()),selectedDay='',person=incoming.get('person')||'',dragged=null,globalOpen=true,data={people:[],tasks:[],global:[]},busy=false,serial=0;
const hero=$('header','','plan-hero plan-hero-gold'),copy=$('div','','plan-hero-copy'),heading=$('h1','','plan-hero-heading'),homeTitle=btn('Plan de trabajo','plan-hero-home',()=>navigatePlan('start')),heroIcon=$('span','','plan-title-icon');heroIcon.setAttribute('aria-hidden','true');heroIcon.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 9H11a4 4 0 0 0-4 4v28a4 4 0 0 0 4 4h26a4 4 0 0 0 4-4V13a4 4 0 0 0-4-4h-6"/><path d="M17 7h2a5 5 0 0 1 10 0h2v8H17zM20 24h12M20 31h12M20 38h12M14 24h.1M14 31h.1M14 38h.1"/></svg>';heading.append(homeTitle);copy.append($('small','EL CARTEL STUDIO'),heading,$('p','Distribuye las prioridades de tu semana'));hero.append(heroIcon,copy);
const toolbar=$('div','','plan-toolbar'),prev=btn('‹','plan-icon',()=>move(-7)),next=btn('›','plan-icon',()=>move(7)),period=$('strong'),nowButton=btn('Hoy','plan-secondary',()=>{week=monday(today());selectedDay=today();void load();});prev.setAttribute('aria-label','Semana anterior');next.setAttribute('aria-label','Semana siguiente');toolbar.append(prev,period,next,nowButton);
const people=$('div','','plan-people'),workerContext=$('div','','plan-worker-context'),calendar=$('div','','plan-calendar'),stats=$('div','','plan-stats'),list=$('div','','plan-list'),message=$('p','','plan-message');message.setAttribute('role','status');const add=btn('＋ Nueva tarea','plan-primary plan-hero-create',()=>edit(null));add.hidden=true;const refresh=btn('↻ Actualizar','plan-secondary plan-hero-refresh',()=>void load());const heroActions=$('div','','plan-hero-actions');const calendarButton=btn('','plan-hero-calendar',()=>navigatePlan('calendar')),historyButton=btn('','plan-hero-history',()=>navigatePlan('history'));for(const [button,label,svg] of [[calendarButton,'Calendario','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>'],[historyButton,'Historial','<path d="M3 12a9 9 0 1 1 3 6.7M3 12V5m0 7h7M12 7v5l3 2"/>']]){const icon=$('span','','plan-hero-action-icon');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg+'</svg>';button.append(icon,$('span',label));button.hidden=true;}heroActions.append(refresh,add,calendarButton,historyButton);hero.append(heroActions);workerContext.hidden=true;
let planMounted=false,planLoadToken=0;
function mountPlan(){
 if(planMounted)return;
 root.replaceChildren(hero,toolbar,people,workerContext,stats,message,list);
 planMounted=true;
}
async function rpc(name,args){const {data,error}=await client.rpc(name,args);if(error)throw Error(error.message);return data;}
function move(n){week=shift(week,n);selectedDay='';void load();}
function visibleTasks(){return data.tasks.filter(selectedWorker);}
const rank={urgent:0,high:1,normal:2,low:3,none:4};let initialPlanFilter=true;let taskListDialog=null,sectionPopup=null,section=incomingWeek?'calendar':'start',startFilter=['this_week','upcoming','undated','recurring','done'].includes(incoming.get('filter'))?incoming.get('filter'):'this_week',historyFilter='all',historyQuery='';
const chiefRoles=['jefe_audiovisuales','jefe_grafica'];
const selfPlanRoles=['manager_general','gestor_tecnico','administrador',...chiefRoles];
const schedulingRoles=[...selfPlanRoles,'gestor_operativo_audiovisual','gestor_comercial_grafica'];
function managerPlan(){return window.CartelPlanTeam.managerView(data);}
function chiefPlan(){return managerPlan()||data.people.some(p=>p.is_self&&chiefRoles.includes(p.role_code));}
function selectedWorker(t){return person?t.worker_id===person:window.CartelPlanTeam.directPeople(data).some(p=>p.user_id===t.worker_id);}
function canConfigureTask(p){return schedulingRoles.includes(p.role_code)&&(p.can_manage||(p.is_self&&selfPlanRoles.includes(p.role_code)));}
function canCreateTask(p){return p.can_manage||(p.is_self&&selfPlanRoles.includes(p.role_code));}
function canEditTask(p,t){return !t.area_debt_id&&(p.can_manage||(p.is_self&&selfPlanRoles.includes(p.role_code)&&t.created_by===p.user_id&&!['done','cancelled','deleted'].includes(t.status)));}
function technicalPilot(){return managerPlan()||data.people.some(p=>p.is_self&&(selfPlanRoles.includes(p.role_code)||p.role_code==='gestor_operativo_audiovisual'));}
function globalTasks(){return (data.global||[]).filter(selectedWorker);}
function appendMissed(target,t){
 if(!t.repeat_missed)return false;
 const label=window.CartelPlanTeam.missedLabel(t);
 if(label)target.append($('span',label,'plan-repeat-missed'));
 return Boolean(label);
}
function overdueTask(t){return window.CartelPlanTeam.isOverdue(t,today());}
function undatedTask(t){return window.CartelPlanTeam.isUndated(t);}
function upcomingTask(t){return window.CartelPlanTeam.isUpcoming(t,today());}
// The weekly allocation is a projection. Keep the original dates for delays, history and edits.
const workDaysByTask=new WeakMap();
function currentWeekPlan(tasks,day){
 const rows=window.CartelPlanTeam.weekPending(tasks,day);
 const days=Array.from({length:6},(_,i)=>shift(monday(day),i)).filter(d=>d>=day);
 if(!days.length)days.push(day);
 const loads=new Map();
 const loadFor=t=>{
  if(!loads.has(t.worker_id))loads.set(t.worker_id,new Map(days.map(d=>[d,0])));
  return loads.get(t.worker_id);
 };
 function place(t,date){
  workDaysByTask.set(t,date);
  const counts=loadFor(t);
  if(counts.has(date))counts.set(date,counts.get(date)+1);
 }
 const pending=[];
 for(const t of rows){
  if(t.scheduled_on>=day)place(t,t.scheduled_on);
  else if(t.priority==='urgent')place(t,day);
  else pending.push(t);
 }
 const order=(a,b)=>(rank[a.priority]??4)-(rank[b.priority]??4)||a.scheduled_on.localeCompare(b.scheduled_on)||String(a.id).localeCompare(String(b.id));
 for(const t of pending.sort(order)){
  const counts=loadFor(t);
  place(t,days.reduce((best,d)=>counts.get(d)<counts.get(best)?d:best));
 }
 return rows.sort((a,b)=>workDaysByTask.get(a).localeCompare(workDaysByTask.get(b))||order(a,b));
}
function tasksForKey(key){const global=globalTasks();if(key==='this_week')return currentWeekPlan(global,today());
 if(key==='done'&&technicalPilot())return window.CartelPlanTeam.weekDone(data,today()).filter(selectedWorker);
 if(key==='upcoming')return filteredTasks(global.filter(upcomingTask),'all');if(key==='undated')return filteredTasks(undatedPlanRows(),'all');if(key==='global')return filteredTasks(global,'all');return filteredTasks(visibleTasks(),key);}
function render(){
 closePriorityBubble(false,priorityBubble,true);
 period.textContent=human(week,{day:'numeric',month:'short'})+' – '+human(shift(week,6),{day:'numeric',month:'short',year:'numeric'});
 closePeoplePopover(false);people.hidden=technicalPilot()&&data.people.length===1;people.classList.toggle('plan-people-visual',chiefPlan());people.replaceChildren();if(data.people.length>1)people.append(personButton(managerPlan()?'Subordinados directos':'Todos los planes','',null));const direct=window.CartelPlanTeam.directPeople(data);for(const p of direct)people.append(managerPlan()&&reportManagerRoles.includes(p.role_code)?personTab(p):personButton(p.is_self?'Mi plan':p.full_name,p.user_id,p));const indirect=managerPlan()&&person&&!direct.some(p=>p.user_id===person)?data.people.find(p=>p.user_id===person):null;workerContext.hidden=!indirect;workerContext.replaceChildren();if(indirect)workerContext.append(dropdownIcon('person'),$('span','Plan de '+indirect.full_name+' · '+indirect.role_title));
 const rows=visibleTasks(),active=rows.filter(t=>!['cancelled','deleted'].includes(t.status)),done=active.filter(t=>t.status==='done').length;
 stats.replaceChildren();for(const [key,name,icon] of [['all','Tareas de la semana','▤'],['pending','Pendientes','◷'],['in_progress','En proceso','↻'],['upcoming','Próximas','▦'],['done','Completadas','✓'],['cancelled','Canceladas','×'],['deleted','Eliminadas','🗑︎'],['urgent','Urgentes','!'],['high','Prioridad alta','⚑'],['normal','Prioridad normal','○'],['low','Prioridad baja','⚑'],['none','Sin prioridad','⚐']]){
  const isPriority=Object.hasOwn(rank,key);const count=key==='all'?active.length:isPriority?active.filter(t=>t.priority===key).length:rows.filter(t=>t.status===key).length;const b=btn('','plan-stat',()=>openTaskList(key,name));b.setAttribute('aria-haspopup','dialog');b.dataset.status=key;if(isPriority)b.dataset.priority=key;const label=$('div');label.append($('small',name),$('strong',String(count)));b.append($('span',icon,'plan-stat-icon'),label);stats.append(b);
 }
 const progressBar=$('div','','plan-progress');const progressLabel=$('div','','plan-progress-label');const progress=weeklyProgressCounts(week===monday(today())?window.CartelPlanTeam.weekDone(data,today()).filter(selectedWorker):rows,globalTasks(),week);progressLabel.append($('strong','Avance semanal'),$('span',progress.done+' de '+progress.total+' completadas · '+progress.pct+'%'));const track=$('div','','plan-progress-track');for(const [kind,count] of [['urgent',progress.urgent],['pending',progress.remaining],['done',progress.done]]){const fill=$('span');fill.dataset.segment=kind;fill.style.width=(progress.total?count/progress.total*100:0)+'%';track.append(fill);}const legend=$('div','','plan-progress-legend');legend.append($('span','● Urgentes pendientes: '+progress.urgent),$('span','● Resto por completar: '+progress.remaining),$('span','● Completadas: '+progress.done));progressBar.append(progressLabel,track,legend,undistributedProgress(progress.undated));stats.append(progressBar);
 add.hidden=!data.people.some(p=>canCreateTask(p)&&(!person||p.user_id===person));list.replaceChildren();
 const result=filteredTasks(rows,'all');refreshTaskList();
 const pilot=technicalPilot();refresh.hidden=pilot;calendarButton.hidden=historyButton.hidden=!pilot;homeTitle.disabled=true;hero.classList.toggle('plan-hero-navigation',pilot);root.classList.toggle('plan-pilot-tabs',pilot);
 if(pilot){renderHeroNavigation();toolbar.hidden=true;stats.hidden=false;renderStart(rows);renderSectionPopup();return;
 }else{toolbar.hidden=false;stats.hidden=false;}
 const title=$('div','','plan-board-heading');const globalRows=globalTasks().sort((a,b)=>rank[a.priority]-rank[b.priority]||a.week_start.localeCompare(b.week_start));const globalButton=btn('▤ Global de tareas · '+globalRows.length,'plan-primary',()=>{globalOpen=!globalOpen;render()});globalButton.setAttribute('aria-expanded',String(globalOpen));title.append($('h2','Distribución semanal'),globalButton);if(pilot)title.append(btn('Tareas de la semana · '+active.length,'plan-secondary',()=>openTaskList('all','Tareas de la semana')));list.append(title);
 const layout=$('div','','plan-visual-layout');if(globalOpen){const sidebar=$('aside','','plan-global');const top=$('header','','plan-global-heading');top.append($('h2','Global de tareas'),$('span',String(globalRows.length),'plan-lane-count'));sidebar.append(top);const sections=[['Para esta semana',tasksForKey('this_week'),'current'],['Por distribuir',globalRows.filter(undatedTask),'backlog'],['Próximas semanas',globalRows.filter(upcomingTask),'future']];for(const [label,rows,kind] of sections){const group=$('details','','plan-global-group');group.open=openGroups.has(kind);group.ontoggle=()=>{if(group.open)openGroups.add(kind);else openGroups.delete(kind);};group.dataset.kind=kind;const summary=$('summary',label+' ('+rows.length+')');group.append(summary);if(kind==='backlog')appendOriginGroups(group,rows,'Sin tareas',t=>{const p=data.people.find(x=>x.user_id===t.worker_id);return p?taskCard(t,p,true):null;});else{for(const t of rows){const p=data.people.find(x=>x.user_id===t.worker_id);if(p)group.append(taskCard(t,p,true));}if(!rows.length)group.append($('p','Sin tareas','plan-global-empty'));}sidebar.append(group);}if(!add.hidden&&!pilot)sidebar.append(btn('＋ Añadir tarea global','plan-primary',()=>edit(null)));layout.append(sidebar);}
 const calendarPanel=$('div','','plan-calendar-panel');calendarPanel.append($('p','Arrastra una tarea del global a un día o selecciona su fecha.','plan-board-help'));const board=$('div','','plan-board');const dates=Array.from({length:7},(_,i)=>shift(week,i));
 for(const date of dates){const lane=$('section','','plan-lane');lane.dataset.day=date||'';if(date===today())lane.dataset.today='true';const items=result.filter(t=>(t.scheduled_on||null)===date);const heading=$('header','','plan-lane-heading');const label=$('div');label.append($('strong',date?human(date,{weekday:'long'}):'Por distribuir'),$('small',date?human(date,{day:'numeric',month:'short'}):'Prioridades de la semana'));heading.append(label,$('span',String(items.length),'plan-lane-count'));lane.append(heading);
  for(const t of items){const p=data.people.find(x=>x.user_id===t.worker_id);if(p)lane.append(taskCard(t,p));}
  if(!items.length)lane.append($('div',date?'Sin tareas':'Sin tareas por distribuir','plan-drop-empty'));
  lane.ondragover=e=>{if(dragged){e.preventDefault();e.dataTransfer.dropEffect='move';lane.classList.add('drop-target');}};lane.ondragleave=e=>{if(!lane.contains(e.relatedTarget))lane.classList.remove('drop-target');};lane.ondrop=e=>{e.preventDefault();lane.classList.remove('drop-target');const id=dragged;dragged=null;const task=[...data.tasks,...(data.global||[])].find(t=>t.id===id);if(task)void schedule(task,date);};
  board.append(lane);
 }
 calendarPanel.append(board);
 const undatedHistory=rows.filter(t=>!t.scheduled_on&&['done','cancelled','deleted'].includes(t.status));if(undatedHistory.length){const history=$('details','','plan-global-group');history.append($('summary','Historial sin fecha asignada ('+undatedHistory.length+')'));for(const t of undatedHistory){const p=data.people.find(x=>x.user_id===t.worker_id);if(p)history.append(taskCard(t,p));}calendarPanel.append(history);}
 layout.append(calendarPanel);list.append(layout);
}
function calendarMonth(date){return date.slice(0,7)+'-01';}
function calendarShiftMonth(date,n){const d=new Date(calendarMonth(date)+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,10);}
function calendarRange(){
 const first=calendarMode==='week'?monday(calendarAnchor):monday(calendarMonth(calendarAnchor));
 const last=calendarMode==='week'?shift(first,6):shift(monday(shift(calendarShiftMonth(calendarAnchor,1),-1)),6);
 return {first,last};
}
// Tap to open, drag the chip or grip immediately, hold a row to lift it while
// keeping ordinary vertical scrolling available in long task lists.
function enableCalendarDrag(card,t,chip=false){
 if(!chip){
  const grip=btn('⠿','plan-agenda-grip',e=>editTaskDate(t,false,e.currentTarget));
  grip.setAttribute('aria-label','Cambiar fecha de '+t.title);
  grip.title='Arrastra a un día o toca para elegir fecha';card.prepend(grip);
 }
 card.classList.add('cal-movable');
 card.oncontextmenu=e=>e.preventDefault();
 card.addEventListener('pointerdown',e=>{
  if(busy||!calendarReady||e.isPrimary===false||e.button!==0||e.target.closest('.cal-info'))return;
  const dialog=card.closest('dialog'),layout=card.closest('.cal-layout'),detail=dialog.classList.contains('cal-month-pop');
  const pointer=e.pointerId,immediate=chip||e.pointerType!=='touch'||e.target.closest('.plan-agenda-grip');
  const events=new AbortController(),options={signal:events.signal};
  let x=e.clientX,y=e.clientY,ghost,target,label,timer,frame;
  const pane=sectionPopup.body,targets=[...layout.querySelectorAll('.plan-agenda-day')];
  function paint(){
   if(!card.isConnected||!dialog.open){finish();return;}
   const bounds=pane.getBoundingClientRect();
   if(y<bounds.top+36)pane.scrollTop-=9;
   if(y>bounds.bottom-36)pane.scrollTop+=9;
   const next=targets.find(el=>{
    const r=el.getBoundingClientRect();
    return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
   });
   if(target!==next){
    target?.classList.remove('drop-target','cal-invalid');target=next;
    const date=target?.dataset.day;
    const blocked=date&&(date<today()||date<(t.original_week||t.week_start));
    target?.classList.add(blocked?'cal-invalid':'drop-target');
    label.textContent=blocked?'Fecha no disponible':date?human(date,{weekday:'long',day:'numeric',month:'short'}):'Suelta sobre un día';
   }
   const left=Math.max(6,Math.min(innerWidth-ghost.offsetWidth-6,x-ghost.offsetWidth/2));
   ghost.style.transform='translate3d('+left+'px,'+(y<96?y+20:y-82)+'px,0) rotate(-2deg)';
   frame=requestAnimationFrame(paint);
  }
  function lift(){
   if(ghost||!card.isConnected||busy||!dialog.open)return;
   card.setPointerCapture?.(pointer);
   card.classList.add('cal-lifted');layout.classList.add('cal-moving');
   if(detail)dialog.classList.add('cal-lift-dialog');
   ghost=$('div','','cal-float');label=$('small','Suelta sobre un día');
   ghost.setAttribute('aria-hidden','true');ghost.append($('strong',t.title),label);
   dialog.append(ghost);paint();
  }
  function finish(drop=false){
   clearTimeout(timer);events.abort();cancelAnimationFrame(frame);
   if(!ghost)return;
   const date=target?.dataset.day,valid=target?.classList.contains('drop-target');
   ghost.remove();card.classList.remove('cal-lifted');layout.classList.remove('cal-moving');
   dialog.classList.remove('cal-lift-dialog');target?.classList.remove('drop-target','cal-invalid');
   if(card.hasPointerCapture?.(pointer))card.releasePointerCapture(pointer);
   const stop=event=>{event.preventDefault();event.stopImmediatePropagation();};
   card.addEventListener('click',stop,{capture:true,once:true});
   setTimeout(()=>card.removeEventListener('click',stop,true),350);
   if(!drop||!valid||date===(workDaysByTask.get(t)||t.scheduled_on))return;
   if(detail)dialog.close();
   void calendarAssign(t,date);
  }
  if(!immediate)timer=setTimeout(lift,230);
  card.addEventListener('touchmove',ev=>{if(ghost&&ev.cancelable)ev.preventDefault();},{...options,passive:false});
  window.addEventListener('pointermove',ev=>{
   if(ev.pointerId!==pointer)return;
   x=ev.clientX;y=ev.clientY;
   if(!ghost&&Math.hypot(x-e.clientX,y-e.clientY)>6){if(immediate)lift();else finish();}
  },options);
  window.addEventListener('pointerup',ev=>{
   if(ev.pointerId!==pointer)return;
   if(ghost){x=ev.clientX;y=ev.clientY;cancelAnimationFrame(frame);paint();}
   finish(true);
  },options);
  window.addEventListener('pointercancel',ev=>{if(ev.pointerId===pointer)finish();},options);
  window.addEventListener('blur',()=>finish(),options);
  dialog.addEventListener('close',()=>finish(),options);
  dialog.addEventListener('cancel',ev=>{if(ghost)ev.preventDefault();finish();},options);
 });
}
const agenda={range:null,failed:false,group:'',query:'',taskId:null,sort:'priority',notice:''};
const calendarTitle=d=>human(d,{weekday:'long',day:'numeric'}).replace(/^./,c=>c.toUpperCase());
const calendarCount=n=>n+(n===1?' tarea':' tareas');
const calendarActive=task=>window.CartelPlanTeam.activeTask(task);
const calendarPerson=task=>data.people.find(p=>p.user_id===task.worker_id);
// Calendar previews mirror work_plan_repeat_next. Only the server advances
// a series or creates its next actionable task.
function calendarRepeatsOn(t,date){
 const current=t.repeat_occurrence_on||t.scheduled_on,anchor=t.repeat_anchor||current;
 if(!current||date<=current||date===t.scheduled_on||(t.repeat_until&&date>t.repeat_until))return false;
 const interval=Math.max(1,Number(t.repeat_interval)||1);
 const day=new Date(date+'T12:00:00Z'),weekday=day.getUTCDay();
 switch(t.repeat_kind){
  case 'daily':case 'weekly':{
   const delta=(day.getTime()-Date.parse(current+'T12:00:00Z'))/86400000;
   return delta%(interval*(t.repeat_kind==='weekly'?7:1))===0;
  }
  case 'weekdays':return weekday>=1&&weekday<=5;
  case 'workweek':return weekday!==0;
  case 'monthly':case 'monthly_last_weekday':case 'yearly':{
   const months=(Number(date.slice(0,4))-Number(current.slice(0,4)))*12+Number(date.slice(5,7))-Number(current.slice(5,7));
   if(months<=0||months%(interval*(t.repeat_kind==='yearly'?12:1)))return false;
   if(t.repeat_kind==='monthly_last_weekday'){
    return weekday===new Date(anchor+'T12:00:00Z').getUTCDay()&&day.getUTCDate()+7>new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth()+1,0)).getUTCDate();
   }
   const last=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth()+1,0)).getUTCDate();
   return day.getUTCDate()===Math.min(Number(anchor.slice(8,10)),last);
  }
  default:return false;
 }
}
function addCalendarRepeats(byDay,now){
 const {first,last}=calendarRange();
 const series=new Map(recurringTasks().map(t=>[t.id,t]));
 for(const t of series.values()){
  if(!calendarPerson(t)||['cancelled','deleted'].includes(t.status))continue;
  for(let date=first>now?first:now;date<=last;date=shift(date,1)){
   if(!calendarRepeatsOn(t,date))continue;
   const rows=byDay.get(date)||[];
   if(rows.some(r=>r.id===t.id||r.repeat_parent===t.id))continue;
   rows.push({...t,scheduled_on:date,calendarSource:t,repeat_missed:0});
   byDay.set(date,rows);
  }
 }
}
function calendarOpenTask(t){
 const p=calendarPerson(t);
 if(!t.calendarSource)return openTaskMenu(t,p);
 const source=t.calendarSource;
 const {dialog,body}=taskDialog('Repetición prevista','plan-repeat-preview');
 body.append($('strong',t.title),$('span',human(t.scheduled_on,{dateStyle:'full'})+(t.start_time?' · '+t.start_time.slice(0,5):'')),
  $('small',repeatRuleLabel(t.repeat_kind,t.repeat_interval,t.repeat_anchor||source.scheduled_on)),
  btn('Ver serie recurrente','plan-secondary',()=>{dialog.close();openRecurringDetail(source,p);}));
 dialog.showModal();
}
function calendarMovable(task){
 if(task.calendarSource)return false;
 const p=calendarPerson(task);
 return !!(p&&(p.can_manage||p.is_self)&&calendarActive(task));
}
function calendarChange(mode,date,group=''){
 if(busy)return;
 if(agenda.group!==group||!group){agenda.taskId=null;agenda.query='';}
 Object.assign(agenda,{group,notice:'',failed:false});
 calendarMode=mode;calendarAnchor=date;
 sectionPopup.body.scrollTop=0;
 const {first,last}=calendarRange();
 if(calendarReady&&agenda.range?.first<=first&&agenda.range.last>=last){
  renderSectionPopup();
 }else{
  calendarReady=false;renderSectionPopup();void load();
 }
}
function calendarPeriod(n){
 const month=calendarShiftMonth(calendarAnchor,n);
 const day=Math.min(+calendarAnchor.slice(-2),+shift(calendarShiftMonth(month,1),-1).slice(-2));
 calendarChange(calendarMode,calendarMode==='week'?shift(calendarAnchor,n*7):shift(month,day-1),agenda.group);
}
function calendarSwipe(node){
 let start=null;
 node.addEventListener('touchstart',e=>{start=!e.target?.closest?.('.cal-movable')&&e.touches.length===1?e.touches[0]:null;},{passive:true});
 node.addEventListener('touchcancel',()=>{start=null;});
 node.addEventListener('touchend',e=>{
  if(!start)return;
  const point=e.changedTouches[0],dx=point.clientX-start.clientX,dy=point.clientY-start.clientY;
  start=null;
  if(Math.abs(dx)<42||Math.abs(dx)<1.5*Math.abs(dy))return;
  if(e.cancelable)e.preventDefault();
  calendarPeriod(dx<0?1:-1);
 },{passive:false});
}
function calendarHeader(){
 const head=sectionPopup.dialog.querySelector('.plan-dialog-head');
 head.classList.toggle('cal-embedded',window.parent!==window);
 const close=head.querySelector('.plan-icon'),title=head.querySelector('h2');
 close.textContent='×';close.title='Cerrar calendario';
 title.replaceChildren(calendarButton.firstElementChild.cloneNode(true),'Calendario');
 const tabs=$('div','','cal-tabs'),actions=$('div','','cal-actions');
 tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Vista del calendario');
 for(const [key,label,shape] of [
  ['month','Mes','<path d="M7 13h2m2 0h2m2 0h2M7 17h2m2 0h2m2 0h2"/>'],
  ['week','Semana','<path d="M9 10v11m6-11v11"/>']
 ]){
  const tab=btn(label,'cal-tab',()=>calendarChange(key,calendarAnchor)),icon=$('span');
  icon.setAttribute('aria-hidden','true');
  icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>'+shape+'</svg>';
  tab.prepend(icon);tab.setAttribute('aria-pressed',String(calendarMode===key));tabs.append(tab);
 }
 actions.append(close);
 head.replaceChildren(title,tabs,actions);
}
function calendarNavigation(){
 const nav=$('div','','cal-nav'),weekView=calendarMode==='week',first=monday(calendarAnchor),last=shift(first,6);
 const prev=btn('‹','cal-arrow',()=>calendarPeriod(-1)),next=btn('›','cal-arrow',()=>calendarPeriod(1));
 prev.setAttribute('aria-label','Período anterior');next.setAttribute('aria-label','Período siguiente');
 const same=first.slice(0,7)===last.slice(0,7),crossYear=first.slice(0,4)!==last.slice(0,4);
 const month=human(calendarAnchor,{month:'long'}).replace(/^./,c=>c.toUpperCase());
 const full=d=>human(d,{day:'numeric',month:'short',year:'numeric'});
 const period=$('strong','','cal-period');period.setAttribute('aria-live','polite');
 if(weekView&&crossYear)period.textContent=full(first)+' – '+full(last);
 else{
  const label=weekView?human(first,same?{day:'numeric'}:{day:'numeric',month:'short'})+' – '+human(last,{day:'numeric',month:same?'long':'short'}):month;
  period.append($('span',label),' ',$('small',calendarAnchor.slice(0,4)));
 }
 nav.append(prev,period,next,btn('Hoy','cal-now',()=>calendarChange(calendarMode,today(),agenda.group)));
 return nav;
}
function calendarRing(date,count,plain=false){
 const ring=$('span',String(Number(date.slice(-2))),'cal-ring');
 ring.dataset.tone=plain?'plain':!count?'free':count<=2?'light':count<=4?'medium':'full';
 ring.style.setProperty('--angle',(!count?360:Math.min(count,6)*60)+'deg');
 ring.setAttribute('aria-hidden','true');return ring;
}
function calendarDrop(cell,date){
 cell.classList.add('plan-agenda-day');cell.dataset.day=date;
}
async function calendarAssign(task,date){
 if(busy||!calendarReady||!calendarMovable(task)||!selectedWorker(task))return;
 if(date<today()){message.textContent='Elige hoy o un día posterior.';return;}
 if(task.scheduled_on===date){message.textContent='Esta tarea ya está asignada a ese día.';return;}
 if(date<(task.original_week||task.week_start)){message.textContent='Elige una fecha desde la semana original de la tarea.';return;}
 // Keep revision checking and reloading in the same path as other date edits.
 await schedule(task,date);
}
function calendarTaskRow(t,compact=false){
 const p=calendarPerson(t),row=$('article','','cal-task');
 row.dataset.priority=t.priority;
 if(calendarMovable(t))enableCalendarDrag(row,t);
 const open=btn('','cal-open',()=>calendarOpenTask(t)),copy=$('span','','cal-copy');
 copy.append($('strong',t.title));
 open.append(copy);
 if(compact){
  if(t.calendarSource)copy.append($('small','↻ Repetición prevista','cal-time'));
  appendMissed(copy,t);
  if(!person)copy.append($('small',p.full_name));
  const flag=$('span',priorities[t.priority]||priorities.none,'cal-flag');
  flag.prepend(priorityFlagIcon(t.priority,'cal-flag-icon'));open.append(flag);
 }
 open.append(dropdownIcon('chevron'));open.title=t.title;
 open.setAttribute('aria-label','Ver tarea: '+t.title+(compact?' · '+(priorities[t.priority]||priorities.none):''));
 row.append(open);return row;
}
function calendarSuggestion(ctx,kind){
 const date=ctx.best;
 if(!date)return null;
 const box=$('div','','cal-suggest'),copy=$('div'),count=ctx.count(date);
 const label=calendarTitle(date)+(kind==='assign'?' · Día sugerido':kind==='week'&&!count?' disponible':'');
 copy.append($('strong',label),$('small',!count?'Sin tareas pendientes':calendarCount(count)+' · Menor carga de la semana'));
 box.append(copy);
 if(kind==='assign'){
  const action=btn('Asignar aquí','cal-assign',()=>void calendarAssign(ctx.chosen,date));
  action.disabled=!ctx.chosen;action.title=ctx.chosen?'Asignar «'+ctx.chosen.title+'» al '+calendarTitle(date):'Selecciona una tarea primero';
  box.append(action);
 }else{
  box.append(btn(kind==='week'?'Ver tareas por distribuir':'Distribuir en este día','cal-link',()=>calendarChange('week',date,'backlog')));
 }
 return box;
}
function calendarDetails(ctx,compact){
 const day=calendarAnchor,rows=ctx.items(day).slice(),panel=$('section','','cal-box cal-detail');
 const header=$('div','','cal-line'),title=$('h3',calendarTitle(day));
 if(day===ctx.now&&compact)title.append($('span','Hoy','cal-badge'));
 header.append(title);
 if(compact){

  panel.append(header,$('small',calendarCount(rows.length)+(rows.some(t=>t.calendarSource)?(rows.length===1?' prevista':' previstas'):rows.length===1?' activa':' activas'),'cal-number'));
 }else{
  title.append($('span',calendarCount(rows.length),'cal-badge'));
  const sort=select([['priority','Ordenar por prioridad'],['time','Ordenar por hora'],['title','Ordenar por nombre']],agenda.sort);
  sort.setAttribute('aria-label','Orden de las tareas');sort.onchange=()=>{agenda.sort=sort.value;renderSectionPopup();};
  if(agenda.sort==='time')rows.sort((a,b)=>(a.start_time||'99').localeCompare(b.start_time||'99'));
  if(agenda.sort==='title')rows.sort((a,b)=>a.title.localeCompare(b.title,'es'));
  header.append(sort);panel.append(header);
 }
 const tasks=$('div','','cal-tasks');
 if(!rows.length)tasks.append($('p','Día libre','cal-empty'));
 for(const t of rows)tasks.append(calendarTaskRow(t,compact));
 panel.append(tasks);
 if(compact){
  const suggestion=calendarSuggestion(ctx,'month');if(suggestion)panel.append(suggestion);
 }
 return panel;
}
function calendarDay(ctx,date){
 const n=ctx.count(date);
 const day=btn('','cal-day',()=>{
  if(busy||!calendarReady)return;
  calendarAnchor=date;renderSectionPopup();
  sectionPopup.target.querySelector('.cal-day[aria-pressed=true]')?.focus({preventScroll:true});
 });
 const todayDate=date===ctx.now;
 if(todayDate)day.setAttribute('aria-current','date');
 day.dataset.best=String(date===ctx.best);
 day.setAttribute('aria-pressed',String(date===calendarAnchor));
 day.setAttribute('aria-label',human(date,{dateStyle:'full'})+' · '+(n?calendarCount(n):'Día libre')+(date===ctx.best?' · Día sugerido':''));
 {
  const name=$('strong',human(date,{weekday:'long'}));
  name.append($('span',human(date,{weekday:'short'}).replace('.',''),'cal-short'));
  if(todayDate)name.append($('span','Hoy','cal-badge'));
  day.append(name);
 }
 const caption=n?calendarCount(n):'Día libre';
 const load=$('span',caption,'cal-load');
 load.dataset.small=n&&!todayDate?String(n):caption;
 day.append(calendarRing(date,n),load);
 if(!n)day.classList.add('cal-free');
 calendarDrop(day,date);
 return day;
}
function calendarMonthView(ctx){
 const board=$('section','','cal-board'),grid=$('div','','cal-month'),legend=$('div','','cal-legend');
 const {first,last}=calendarRange();
 board.append(ctx.bar);
 for(const name of ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo']){
  const label=$('span',name,'cal-dayname');label.dataset.short=name.slice(0,3);grid.append(label);
 }
 function showDate(date){
  if(busy||!calendarReady)return;
  if(calendarMonth(date)!==calendarMonth(calendarAnchor)){calendarChange('month',date);return;}
  calendarAnchor=date;
  for(const cell of grid.querySelectorAll('.cal-day'))cell.dataset.selected=String(cell.dataset.day===date);
  const popup=$('dialog','','cal-month-pop'),close=btn('×','cal-dismiss',()=>popup.close());
  close.setAttribute('aria-label','Cerrar día');
  popup.setAttribute('aria-label',human(date,{dateStyle:'full'}));
  const panel=calendarDetails(ctx,true);
  panel.querySelector('.cal-line').append(close);
  popup.append(panel);ctx.layout.append(popup);
  popup.onclose=()=>popup.remove();
  popup.onclick=e=>{if(e.target===popup)popup.close();};
  popup.showModal();
 }
 for(let date=first;date<=last;date=shift(date,1)){
  const outside=calendarMonth(date)!==calendarMonth(calendarAnchor),items=ctx.items(date);
  const cell=$('div','','cal-day'),open=btn('','cal-date-open',()=>showDate(date));
  cell.dataset.outside=String(outside);cell.dataset.selected=String(date===calendarAnchor);
  cell.dataset.best=String(date===ctx.best);
  open.setAttribute('aria-haspopup','dialog');
  open.setAttribute('aria-label',human(date,{dateStyle:'full'})+' · '+(items.length?calendarCount(items.length):'Día libre'));
  open.append($('strong',String(Number(date.slice(-2)))));
  if(date===ctx.now){
   open.setAttribute('aria-current','date');open.append($('span','Hoy','cal-badge'));
   cell.classList.add('cal-today');
  }
  if(items.length)open.append($('b',String(items.length)));
  cell.append(open);
  cell.onclick=e=>{if(e.target===cell)showDate(date);};
  for(const t of items.slice(0,2)){
   const chip=btn((t.calendarSource?'↻ ':'')+t.title,'cal-chip',()=>calendarOpenTask(t));
   chip.dataset.priority=t.priority;
   chip.title=(t.calendarSource?'Repetición prevista · ':'')+t.title+' · '+(priorities[t.priority]||priorities.none)+(!person?' · '+calendarPerson(t).full_name:'');
   chip.setAttribute('aria-label',chip.title);
   if(calendarMovable(t))enableCalendarDrag(chip,t,true);
   cell.append(chip);
  }
  if(items.length>2){
   const more=btn('+'+(items.length-2)+' más','cal-overflow',()=>showDate(date));
   more.setAttribute('aria-label','Ver las '+calendarCount(items.length)+' del '+calendarTitle(date));cell.append(more);
  }
  if(!items.length)cell.append($('span','Día libre','cal-free-label'));
  calendarDrop(cell,date);grid.append(cell);
 }
 calendarSwipe(grid);
 for(const key of ['urgent','high','normal','low']){
  const item=$('span',priorities[key]);item.dataset.priority=key;legend.append(item);
 }
 legend.append($('small','Arrastra una tarea a otro día o toca la fecha para verlas todas.'));
 board.append(grid,legend);ctx.layout.append(board);
}
function calendarWeekView(ctx){
 const days=$('div','','cal-week'),summary=$('section','','cal-box cal-summary'),head=$('div','','cal-line');

 for(const date of ctx.dates)days.append(calendarDay(ctx,date));
 calendarSwipe(days);
 const thisWeek=monday(ctx.now)===ctx.dates[0];
 head.append($('h3',thisWeek?'Esta semana':'Carga semanal'),$('strong',calendarCount(ctx.total)));summary.append(head);
 const chart=$('div','','cal-chart'),peak=Math.max(4,...ctx.dates.map(ctx.count));
 for(const date of ctx.dates){
  const n=ctx.count(date),row=btn('','cal-bar',()=>{calendarAnchor=date;renderSectionPopup();});
  const bar=$('span','','cal-track'),fill=$('i');
  fill.style.width=n/peak*100+'%';bar.append(fill);
  row.dataset.free=String(!n);row.setAttribute('aria-pressed',String(date===calendarAnchor));
  row.append($('span',human(date,{weekday:'short'}).replace('.','')),bar,$('b',n?String(n):'Día libre'));
  calendarDrop(row,date);chart.append(row);
 }
 summary.append(chart);
 const suggestion=calendarSuggestion(ctx,'week');if(suggestion)summary.append(suggestion);
 ctx.layout.append(ctx.bar,days,calendarDetails(ctx,false),summary);
}
function calendarPool(ctx){
 const pool=$('aside','','cal-box cal-pool'),top=$('div','','cal-line');
 const back=btn('‹','cal-arrow',()=>calendarChange('week',calendarAnchor));
 back.setAttribute('aria-label','Volver a la agenda semanal');
 top.append($('h3','Global de tareas'),back);
 const find=$('label','','cal-search'),search=$('input');
 search.type='search';search.placeholder='Buscar tarea';search.setAttribute('aria-label','Buscar tarea');search.value=agenda.query;
 find.append(dropdownIcon('search'),search);
 pool.append(top,find);
 const lists=[];
 for(const [key,group] of Object.entries(ctx.groups)){
  const active=agenda.group===key,button=btn('','cal-group',()=>calendarChange('week',calendarAnchor,key));
  button.setAttribute('aria-expanded',String(active));
  const count=$('b');
  button.append($('strong',group.title),count,dropdownIcon(active?'down':'chevron'));pool.append(button);
  const tasks=$('div','','cal-choices');
  if(active)pool.append(tasks);
  lists.push({active,group,tasks,count});
 }
 function filter(){
  const q=planSearchText(agenda.query.trim());
  for(const {active,group,tasks,count} of lists){
   const matches=group.items.filter(t=>!q||planSearchText([t.title,t.description,calendarPerson(t)?.full_name].join(' ')).includes(q));
   count.textContent=String(matches.length);
   if(!active)continue;
   tasks.replaceChildren();
   if(!matches.length)tasks.append($('p',q?'Sin resultados':'No hay tareas en este grupo','cal-empty'));
   for(const t of matches){
    const p=calendarPerson(t);if(!p)continue;
    const card=$('article','','cal-task cal-choice'),chosen=t.id===ctx.chosen?.id,movable=calendarMovable(t);
    card.dataset.priority=t.priority;card.dataset.selected=String(chosen);
    if(movable)enableCalendarDrag(card,t);
    const choose=btn('','cal-pick',()=>{
     if(!movable)return openTaskMenu(t,p);
     if(!calendarReady||busy)return;
     agenda.taskId=chosen?null:t.id;agenda.notice='';renderSectionPopup();
     const marked=sectionPopup.target.querySelector('.cal-choice[data-selected=true]');
     marked?.scrollIntoView({block:'nearest'});
    });
    const info=btn(chosen?'✓':'•••','cal-info',()=>openTaskMenu(t,p));
    info.setAttribute('aria-label','Ver detalles de '+t.title);
    const caption=chosen?'Seleccionada':(priorities[t.priority]||priorities.none)+(t.scheduled_on?' · '+human(workDaysByTask.get(t)||t.scheduled_on,{day:'numeric',month:'short'}):'');
    choose.append($('strong',t.title),$('small',caption+(!person?' · '+p.full_name:'')));
    choose.title=t.title;
    if(movable)choose.setAttribute('aria-pressed',String(chosen));
    card.append(choose,info);tasks.append(card);
   }
  }
 }
 search.oninput=()=>{
  agenda.query=search.value;
  if(ctx.chosen){
   agenda.taskId=null;renderSectionPopup();
   const replacement=sectionPopup.target.querySelector('input[type=search]');replacement.focus();
   replacement.setSelectionRange(search.selectionStart,search.selectionEnd);
  }else filter();
 };
 filter();return pool;
}
function calendarAllocation(ctx){
 const board=$('section','','cal-board'),nav=calendarNavigation();
 nav.append($('span',calendarCount(ctx.total),'cal-total'));board.append(nav);
 const suggestion=calendarSuggestion(ctx,'assign');
 if(suggestion)board.append(suggestion);
 else board.append($('p','No hay días disponibles en esta semana. Avanza a la siguiente.','cal-empty'));
 const days=$('div','','cal-destinations');
 for(const date of ctx.dates){
  const past=date<ctx.now,items=ctx.items(date),first=items[0],best=ctx.best===date;
  const row=btn('','cal-destination',()=>{
   if(ctx.chosen)void calendarAssign(ctx.chosen,date);
   else calendarChange('week',date);
  });
  row.dataset.best=String(best);row.disabled=past;
  row.setAttribute('aria-label',(ctx.chosen?'Asignar «'+ctx.chosen.title+'» al ':'Ver ')+human(date,{dateStyle:'full'})+' · '+calendarCount(items.length));
  const caption=$('span','','cal-dest-label'),name=$('strong',human(date,{weekday:'long'}));
  if(date===ctx.now)name.append($('span','Hoy','cal-badge'));
  caption.append(name,$('small',items.length?calendarCount(items.length):'Día libre'));
  row.append(calendarRing(date,items.length),caption);
  const example=$('span','','cal-sample');
  if(best&&ctx.chosen){
   example.textContent='Asignar «'+ctx.chosen.title+'»';example.classList.add('cal-here');
  }else if(first){
   example.textContent=first.title;example.dataset.priority=first.priority;
  }else example.textContent=past?'':'Sin tareas pendientes';
  row.append(example);
  if(items.length>1&&!(best&&ctx.chosen))row.append($('b','+'+(items.length-1),'cal-more'));
  row.append($('span',past?'Pasado':ctx.chosen?(best?'→':'＋'):'›','cal-action'));
  calendarDrop(row,date);days.append(row);
 }
 const hint=$('small',agenda.notice||(ctx.chosen?'Elige un día para «'+ctx.chosen.title+'»':'Selecciona una tarea y toca un día o arrástrala a la fecha.'),'cal-hint');
 hint.setAttribute('role','status');board.append(hint,days);
 ctx.layout.append(calendarPool(ctx),board);
}
function renderAgenda(target){
 calendarHeader();
 if(!calendarReady){
  const pending=$('div','','cal-empty');
  pending.setAttribute('role','status');
  if(agenda.failed)pending.append(btn('Reintentar','cal-now',()=>{agenda.failed=false;renderSectionPopup();void load();}));
  else pending.textContent='Consultando calendario…';
  target.append(pending);return;
 }
 const now=today(),layout=$('div','','cal-layout');
 layout.dataset.view=agenda.group?'assign':calendarMode;
 // Reuse the plan's per-worker allocation so late tasks appear once, on
 // their working date. The original date and revision stay intact for edits.
 const weekly=tasksForKey('this_week'),byId=new Map();
 for(const task of calendarTasks){
  if(selectedWorker(task)&&calendarPerson(task)&&calendarActive(task)&&task.scheduled_on>=now)byId.set(task.id,task);
 }
 for(const task of weekly)byId.set(task.id,task);
 const activeByDay=new Map();
 for(const task of filteredTasks([...byId.values()],'all')){
  const date=workDaysByTask.get(task)||task.scheduled_on;
  if(!activeByDay.has(date))activeByDay.set(date,[]);
  activeByDay.get(date).push(task);
 }
 addCalendarRepeats(activeByDay,now);
 for(const rows of activeByDay.values())rows.sort((a,b)=>(rank[a.priority]??4)-(rank[b.priority]??4));
 const items=d=>activeByDay.get(d)||[],count=d=>items(d).length;
 const dates=Array.from({length:7},(_,i)=>shift(monday(calendarAnchor),i));
 const groups={
  current:{title:monday(now)===dates[0]?'Esta semana':'Semana visible',items:dates.flatMap(items).filter(t=>!t.calendarSource)},
  backlog:{title:'Por distribuir',items:tasksForKey('undated').filter(selectedWorker)},
  future:{title:'Próximas semanas',items:tasksForKey('upcoming').filter(t=>t.scheduled_on>dates[6])}
 };
 const chosen=groups[agenda.group]?.items.find(t=>t.id===agenda.taskId&&calendarMovable(t));
 if(!chosen)agenda.taskId=null;
 const available=dates.filter(d=>{
  if(d<now||calendarMode==='month'&&calendarMonth(d)!==calendarMonth(calendarAnchor))return false;
  return !chosen||d>=(chosen.original_week||chosen.week_start||'')&&d!==(workDaysByTask.get(chosen)||chosen.scheduled_on);
 });
 const best=available.reduce((prev,d)=>!prev||count(d)<count(prev)?d:prev,'');
 const bar=$('div','','cal-toolbar');bar.append(calendarNavigation());
 const ctx={now,dates,items,count,groups,chosen,best,bar,layout,total:dates.reduce((sum,d)=>sum+count(d),0)};
 if(agenda.group)calendarAllocation(ctx);
 else if(calendarMode==='month')calendarMonthView(ctx);
 else calendarWeekView(ctx);
 target.append(layout);
 if(agenda.landed){
  const landed=layout.querySelector('.plan-agenda-day[data-day="'+agenda.landed+'"]');
  landed?.classList.add('cal-landed');agenda.landed='';
 }
}
function navigatePlan(key){
 if(busy)return;
 if(key==='start'){if(sectionPopup?.dialog.open)sectionPopup.dialog.close();return;}
 section=key;
 if(key==='calendar'){
  calendarMode='month';calendarAnchor=today();
  Object.assign(agenda,{group:'',taskId:null,query:'',notice:'',failed:false});
  calendarReady=false;calendarTasks=[];renderSectionPopup();void load();}
 else renderSectionPopup();
}
function renderHeroNavigation(){
 calendarButton.setAttribute('aria-haspopup','dialog');
 historyButton.setAttribute('aria-haspopup','dialog');
 homeTitle.textContent='Plan de trabajo';
 homeTitle.title='Plan de trabajo';
}
function renderSectionPopup(){
 if(section==='start')return;
 if(sectionPopup?.dialog.open&&sectionPopup.key!==section)sectionPopup.dialog.close();
 if(!sectionPopup?.dialog.open){
  const key=section,popup=taskDialog(key==='calendar'?'Calendario':'Historial de movimientos','plan-section-dialog plan-section-'+key);
  popup.key=key;
  const closeButton=popup.dialog.querySelector('.plan-dialog-head > .plan-icon');
  closeButton.textContent='× Cerrar';closeButton.setAttribute('aria-label','Cerrar '+(key==='calendar'?'calendario':'historial'));
  const status=$('p','','plan-section-status');status.setAttribute('role','status');
  const target=$('div','','plan-section-content');
  popup.body.append(status,target);popup.target=target;sectionPopup=popup;
  const sync=()=>{status.textContent=message.textContent;status.hidden=!status.textContent;};sync();
  const observer=new MutationObserver(sync);observer.observe(message,{childList:true,characterData:true,subtree:true});
  popup.dialog.addEventListener('close',()=>{observer.disconnect();if(sectionPopup!==popup)return;sectionPopup=null;section='start';renderHeroNavigation();});
  popup.dialog.showModal();
 }
 const target=sectionPopup.target;
 const scroll=sectionPopup.body.scrollTop;
 target.replaceChildren();
 if(section==='calendar')renderAgenda(target);else renderHistory(target);
 sectionPopup.body.scrollTop=scroll;
}
const reassignmentRoles={manager_general:['administrador','jefe_grafica','jefe_audiovisuales'],jefe_audiovisuales:['gestor_tecnico','gestor_operativo_audiovisual'],jefe_grafica:['gestor_comercial_grafica']};
function assignmentRole(p){return data.viewer_role==='manager_general'&&chiefRoles.includes(p.role_code)?(p.role_title||({jefe_grafica:'Jefe de Área · Gráfica',jefe_audiovisuales:'Jefe de Área · Audiovisual'})[p.role_code]):chiefRoles.includes(p.role_code)?'Jefe de área':({gestor_tecnico:'Gestor técnico',gestor_operativo_audiovisual:'Gestor operativo',gestor_comercial_grafica:'Gestor comercial'})[p.role_code]||p.role_title;}
function assignmentPeople(t){
 const me=data.people.find(p=>p.is_self&&Object.hasOwn(reassignmentRoles,p.role_code));
 if(!me||!['pending','in_progress'].includes(t.status))return [];
 if(me.role_code==='manager_general'&&(t.area_debt_id||t.bar_restock||t.equipment_incident_id))return [];
 const eligible=data.people.filter(p=>p.is_self||p.can_manage&&reassignmentRoles[me.role_code].includes(p.role_code));
 return eligible.some(p=>p.user_id===t.worker_id)?eligible:[];
}
function assignmentIcon(){
 const icon=$('span','','plan-assignment-icon');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/></svg>';return icon;
}
function editTaskAssignee(t){
 const eligible=assignmentPeople(t);if(eligible.length<2||busy)return;
 const {dialog,body}=taskDialog('Asignado a','plan-priority-dialog plan-assignment-dialog');
 const choices=$('div','','plan-priority-choices'),result=$('p','','plan-message');result.setAttribute('role','status');
 for(const p of eligible){
  const selected=p.user_id===t.worker_id;
  const choice=btn('','plan-priority-choice plan-assignment-choice',async()=>{if(busy)return;if(selected){dialog.close();return;}busy=true;choices.querySelectorAll('button').forEach(b=>b.disabled=true);result.textContent='Guardando…';try{await rpc('work_plan_reassign',{p_id:t.id,p_worker:p.user_id,p_expected:t.revision});dialog.close();await load();}catch(e){result.textContent=e.message;}finally{busy=false;choices.querySelectorAll('button').forEach(b=>b.disabled=false);}});
  choice.setAttribute('aria-pressed',String(selected));const label=$('span','','plan-assignment-choice-copy');label.append($('strong',assignmentRole(p)));if(data.viewer_role==='manager_general')label.append($('small',p.full_name));choice.append(assignmentIcon(),label,$('span',selected?'✓':'','plan-priority-check'));choices.append(choice);
 }
 body.append(choices,result);dialog.showModal();
}
// Catalog by actual task origin, not by arbitrary keywords in manually entered titles.
const taskOrigins={
 manual:{label:'Tarea manual',path:'<path d="M8 5h8M8 9h8M5 3h14v18H5zM8 14l2 2 4-4"/>'},
 bar:{label:'Abastecimiento del bar',path:'<path d="M3 3h2l3 12h12l2-9H6M9 20h.01M19 20h.01"/><circle cx="9" cy="20" r="1"/><circle cx="19" cy="20" r="1"/>'},
 equipment:{label:'Equipamiento e incidencias',path:'<path d="M14.5 6.5a5 5 0 0 0-6.3 6.3L3 18a2.1 2.1 0 0 0 3 3l5.2-5.2a5 5 0 0 0 6.3-6.3L14 13l-3-3z"/>'},
 finance:{label:'Finanzas · reposición económica',path:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M7 15h3M17 15h.01"/>'}
};
function taskOrigin(t){
 if(t.bar_restock===true)return 'bar';
 if(t.incident_action)return t.incident_action==='economic_approve'?'finance':'equipment';
 // Keep the direct economic workflow after the title starts naming the recipient.
 if(t.equipment_incident_id&&/^Entregar .+\.$/.test(t.title||'')){
  if(/ al Manager General\.$/.test(t.title)){
   if(t.progress_note==='Pendiente recepción física firmada por Manager General')return 'finance';
  }else if(/ a .+\.$/.test(t.title))return 'finance';
 }
 if(t.area_debt_id||t.task_source==='finance'||(t.equipment_incident_id&&/^(?:Gestionar recuperación del importe|Seguimiento de entrega económica|Definir destino del equipo|Seguimiento del destino|Entregar equipo al pagador)(?: ·|$)/i.test(t.title||'')))return 'finance';
 if(t.equipment_incident_id||t.equipment_item_id)return 'equipment';
 return 'manual';
}
function originIcon(origin){
 const def=taskOrigins[origin],badge=$('span','','plan-task-origin');
 badge.dataset.origin=origin;badge.title=def.label;badge.setAttribute('role','img');badge.setAttribute('aria-label',def.label);
 badge.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+def.path+'</svg>';
 return badge;
}
function taskOriginIcon(t){return originIcon(taskOrigin(t));}
function planDelayInfo(t,day){
 if(!t.scheduled_on||!['pending','in_progress'].includes(t.status))return null;
 // Undated time never counts. Each recurrence has its own scheduled occurrence.
 const recurring=t.repeat_kind&&t.repeat_kind!=='none';
 const since=(recurring?t.repeat_occurrence_on:t.first_scheduled_on)||t.scheduled_on;
 if(since>=day)return null;
 const short=d=>human(d,{day:'numeric',month:'short',...(d.slice(0,4)!==day.slice(0,4)?{year:'numeric'}:{})});
 const days=(Date.parse(day)-Date.parse(since))/86400000;
 const parts=['Desde el '+short(since)];
 parts.push(days+(days===1?' día':' días')+' de retraso');
 return parts.join(' · ');
}
function confirmUndatedRemoval(t){
 if(busy)return;
 const {dialog,body}=taskDialog('¿Eliminar tarea?','plan-remove-dialog');
 const head=dialog.querySelector('.plan-dialog-head'),close=head.querySelector('button'),symbol=$('span','','plan-remove-symbol');
 close.setAttribute('aria-label','Cerrar');
 symbol.innerHTML='<svg width="23" height="23" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 14q0 1 2 1h8q2 0 2-1l1-14M10 10v7m4-7v7"/></svg>';
 head.prepend(symbol);
 const taskName=$('strong',t.title,'plan-remove-name');
 taskName.id='plan-remove-task-name';dialog.setAttribute('aria-describedby',taskName.id);
 const actions=$('div','','plan-remove-actions'),error=$('div','','plan-remove-error');
 error.setAttribute('role','alert');
 const cancel=btn('Cancelar','plan-secondary',()=>{if(!busy)dialog.close()});
 const remove=btn('Eliminar','plan-secondary plan-remove-confirm',async()=>{
  if(busy)return;
  busy=true;remove.disabled=cancel.disabled=close.disabled=true;remove.textContent='Eliminando…';error.textContent='';
  try{
   await rpc('work_plan_status',{p_id:t.id,p_status:'deleted',p_note:t.progress_note||'',p_expected:t.revision});
   dialog.close();await load();
  }catch(e){error.textContent=e.message||'No se pudo eliminar la tarea.';}
  finally{busy=false;remove.disabled=cancel.disabled=close.disabled=false;remove.textContent='Eliminar';}
 });
 actions.append(cancel,remove);body.append(taskName,error,actions);
 dialog.showModal();cancel.focus();
}
function inlineTask(t,compact=false,distribution=false,view=''){
 const workDate=view==='this_week'?(workDaysByTask.get(t)||t.scheduled_on):t.scheduled_on;
 const completedView=view==='done';
 const p=data.people.find(x=>x.user_id===t.worker_id);if(!p)return null;
 const row=$('article','','plan-popup-task plan-quick-task');row.dataset.priority=t.priority;
 const open=btn('','plan-quick-task-open',()=>openTaskMenu(t,p)),text=$('span','','plan-popup-task-copy');text.append($('strong',t.title));
 const editable=(p.is_self||p.can_manage)&&!['done','cancelled','deleted'].includes(t.status);
 const flag=btn('','plan-quick-flag',e=>editTaskPriority(t,e.currentTarget));flag.setAttribute('aria-haspopup','menu');flag.dataset.priority=t.priority;flag.append(priorityFlagIcon(t.priority));flag.setAttribute('aria-label','Prioridad: '+priorities[t.priority]+'. Cambiar prioridad de '+t.title);flag.disabled=!editable||!(p.can_manage||selfPlanRoles.includes(p.role_code));
 const quick=$('div','','plan-quick-actions');
 const date=btn('','plan-quick-date',e=>editTaskDate(t,false,e.currentTarget,workDate));date.setAttribute('aria-haspopup','dialog');date.append($('span','▦','plan-quick-calendar-icon'),$('span',workDate?human(workDate,{day:'numeric',month:'short'}):'Asignar fecha'));date.setAttribute('aria-label',(workDate?'Cambiar fecha de ':'Asignar fecha a ')+t.title);date.disabled=!editable;
 if(distribution){
  row.className='plan-compact-row distribution-line';
  open.className='plan-compact-title';open.title=t.title;
  open.replaceChildren($('span',t.title));
  quick.className='plan-compact-tools';
  for(const control of [flag,date])control.title=control.getAttribute('aria-label');
  quick.append(flag,date);
  if(editable&&!t.scheduled_on&&taskOrigin(t)==='manual'){
   const trash=btn('','plan-quick-trash',()=>confirmUndatedRemoval(t));
   trash.title='Eliminar tarea';trash.setAttribute('aria-label','Eliminar tarea: '+t.title);trash.setAttribute('aria-haspopup','dialog');
   trash.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 14q0 1 2 1h8q2 0 2-1l1-14M10 10v7m4-7v7"/></svg>';
   quick.append(trash);
  }
  row.append(open,quick);return row;
 }
 if(!t.incident_action&&!t.area_debt_id&&assignmentPeople(t).length>1){const assigned=btn('','plan-quick-assignment',()=>editTaskAssignee(t));assigned.setAttribute('aria-label','Asignado a '+assignmentRole(p)+'. Cambiar responsable');assigned.setAttribute('aria-haspopup','dialog');assigned.append(assignmentIcon(),$('span',assignmentRole(p)),$('span','⌄','plan-state-chevron'));quick.append(assigned);}
 if(!completedView)quick.append(flag);
 const state=btn('','plan-quick-state',e=>editTaskStatus(t,e.currentTarget));state.dataset.status=t.status;state.setAttribute('aria-label','Estado: '+(statusNames[t.status]||labels[t.status])+'. Cambiar estado de '+t.title);state.setAttribute('aria-haspopup','menu');state.disabled=!!t.incident_action||!!t.area_debt_id||!(p.is_self||p.can_manage)||['cancelled','deleted'].includes(t.status);const stateIcon=$('span',statusIcons[t.status]||'×','plan-state-menu-icon');stateIcon.setAttribute('aria-hidden','true');state.append(stateIcon,$('span',statusNames[t.status]||labels[t.status],'plan-state-quick-label'));
 quick.append(state,date);
 if(compact){
  row.className='plan-compact-row';
  open.className='plan-compact-title';open.title=t.title;
  open.replaceChildren($('span',t.title));
  const arrow=btn('›','plan-compact-arrow',()=>{
   if(!t.area_debt_id&&!t.incident_action&&!t.equipment_incident_id&&!t.bar_restock){openTaskMenu(t,p);return;}
   const {dialog,body}=taskDialog('Detalle de tarea','plan-compact-options');
   body.append($('h3',t.title,'plan-task-menu-title'),$('p',p.full_name+' · '+labels[t.status],'plan-muted'));
   if(!t.incident_action&&!t.area_debt_id&&assignmentPeople(t).length>1)body.append(btn('Cambiar responsable','plan-secondary',()=>{dialog.close();editTaskAssignee(t)}));
   if(editable&&!t.incident_action&&!t.area_debt_id)body.append(btn('Cambiar estado','plan-secondary',()=>{dialog.close();editTaskStatus(t,arrow)}));
   if(editable)body.append(btn('Asignar fecha','plan-secondary',()=>{dialog.close();editTaskDate(t,false,arrow)}));
   body.append(btn('Abrir tarea','plan-primary',()=>{dialog.close();openTaskMenu(t,p)}));
   dialog.showModal();
  });
  arrow.setAttribute('aria-label','Detalle de '+t.title);
  quick.className='plan-compact-tools';
  const assigned=quick.querySelector('.plan-quick-assignment');
  if(assigned)assigned.replaceChildren(assignmentIcon());
  state.replaceChildren(stateIcon);
  date.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M9 15h6"/></svg>';
  date.setAttribute('aria-label','Asignar fecha a '+t.title);
  for(const control of quick.children)control.title=control.getAttribute('aria-label');
  quick.append(arrow);row.replaceChildren(open,quick);return row;
 }
 const meta=$('span','','plan-card-tags');
 if(appendMissed(meta,t)){
  text.classList.add('plan-inline-missed');text.title=t.title;
 }else{
  const history=planDelayInfo(t,today());
  if(history){const delay=$('span',history,'plan-delay');delay.title=history;meta.append(delay);}
 }
 if(completedView){
  const finished=t.completed_on||data.weekly_done?.find(item=>item.id===t.id)?.completed_on||t.scheduled_on;
  if(finished){
   text.classList.add('plan-finished-copy');
   text.append($('span','Completada el '+human(finished,{day:'numeric',month:'long'}),'plan-finished-date'));
  }
 }else if(t.completed_on&&t.scheduled_on!==t.completed_on)meta.append($('span','Completada el '+human(t.completed_on,{day:'numeric',month:'short'}),'plan-card-date'));
 if(t.start_time)meta.append($('span','◷ '+t.start_time.slice(0,5),'plan-card-date'));if(!person)meta.append($('span',p.full_name,'plan-card-date'));if(meta.childElementCount)text.append(meta);
 if((view==='this_week'||view==='upcoming')&&t.scheduled_on){
  const planned=workDate;
  row.dataset.workDay=planned;
  const dayIndex=new Date(planned+'T12:00:00Z').getUTCDay();
  const weekday=$('span',['DOM','LUN','MAR','MIÉ','JUE','VIE','SÁB'][dayIndex],'plan-row-weekday');
  weekday.title='Día de trabajo: '+human(planned,{weekday:'long',day:'numeric',month:'long'});
  weekday.setAttribute('aria-label',weekday.title);
  date.title=weekday.title;
  open.append(weekday);
 }
 open.append(taskOriginIcon(t),text);row.append(open);
row.append(quick);return row;
}
// Use exactly the same origin classification and icons as the individual rows.
const undatedOriginLabels={manual:'Tareas añadidas manualmente',bar:'Abastecimiento del bar',equipment:'Equipamiento e incidencias',finance:'Finanzas · reposiciones económicas'};
function groupTasksByOrigin(rows){
 const groups=new Map(Object.keys(taskOrigins).map(origin=>[origin,[]]));
 for(const t of rows)groups.get(taskOrigin(t)).push(t);
 return [...groups].filter(([,items])=>items.length).map(([origin,items])=>[origin,items.sort((a,b)=>(rank[a.priority]??rank.none)-(rank[b.priority]??rank.none)||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id||'').localeCompare(String(b.id||'')))]);
}
function appendOriginGroups(target,rows,empty,renderRow=inlineTask){
 appendCategoryNavigator(target,rows,empty,renderRow,'calendar');
}
// Category groups retain compact, expandable previews without a duplicate filter bar.
const categoryNavigationOrder=['manual','equipment','bar','finance'],categoryNavigationState=new Map();let categoryNavigationSerial=0;
function appendCategoryNavigator(target,rows,empty,renderRow=inlineTask,context=''){
 if(!rows.length){target.append($('p',empty,'plan-drop-empty'));return;}
 const itemsByOrigin=new Map(groupTasksByOrigin(rows)),scope=(context|| (target.classList.contains('plan-task-popup-list')?'popup':'main'))+':'+[...new Set(rows.map(t=>t.worker_id||''))].sort().join(',');
 let state=categoryNavigationState.get(scope);if(!state){state={expanded:new Set()};categoryNavigationState.set(scope,state);}
 const nonempty=categoryNavigationOrder.filter(key=>itemsByOrigin.has(key));
 const shell=$('div','','plan-category-navigator'),serial=++categoryNavigationSerial;
 target.append(shell);
 for(const origin of nonempty){
  const items=itemsByOrigin.get(origin),group=$('section','','plan-origin-group plan-category-group'),header=$('h3','','plan-origin-group-heading'),icon=originIcon(origin),label=$('span',undatedOriginLabels[origin],'plan-category-heading-label'),count=$('span',String(items.length)+(items.length===1?' tarea':' tareas'),'plan-origin-group-count'),body=$('div','','plan-origin-group-rows');
  group.dataset.origin=origin;group.id='plan-category-'+serial+'-'+origin;icon.setAttribute('aria-hidden','true');header.append(icon,label,count);
  if(origin==='equipment'||origin==='bar'){
   const note=$('small','(generadas automáticamente)','plan-origin-note');
   note.style.cssText='display:inline-block;font-size:0.82em;font-weight:400;color:#b8c8db;line-height:1.3;white-space:normal';
   label.append(' ',note);
  }
  if(origin==='manual'){
   const toggle=btn('','manual-fold',()=>{
    body.hidden=!body.hidden;
    more.hidden=body.hidden||taskNodes.length<=4;
    toggle.setAttribute('aria-expanded',String(!body.hidden));
   });
   toggle.setAttribute('aria-controls',group.id+'-rows');
   toggle.setAttribute('aria-expanded','true');
   toggle.setAttribute('aria-label',undatedOriginLabels.manual);
   toggle.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>';
   header.append(toggle);
  }
  const taskNodes=[];for(const t of items){const row=renderRow===inlineTask?inlineTask(t,true,true):renderRow(t);if(row){
    if(origin==='manual'&&renderRow!==inlineTask&&row.classList.contains('plan-compact-row')){
     const tools=row.querySelector('.plan-compact-tools'),dot=tools.querySelector('.plan-quick-flag'),date=tools.querySelector('.plan-quick-date');
     dot.classList.add('manual-dot');dot.replaceChildren();
     date.querySelector('path').setAttribute('d','M7 3v4m10-4v4M3 10h18M9 15h6M12 12v6');
     tools.replaceChildren(date);
     row.insertBefore(dot,row.querySelector('.plan-compact-title'));
     row.classList.add('manual-line');
    }
    taskNodes.push(row);body.append(row);
   }}
  if(!taskNodes.length)continue;
  const more=$('button','','plan-category-more');more.type='button';more.hidden=taskNodes.length<=4;more.setAttribute('aria-controls',group.id+'-rows');body.id=group.id+'-rows';
  function paint(){const expanded=state.expanded.has(origin);taskNodes.forEach((node,index)=>{node.hidden=!expanded&&index>=4;});more.setAttribute('aria-expanded',String(expanded));more.textContent=more.hidden?'':expanded?'− Mostrar menos':'+ Ver '+(taskNodes.length-4)+' '+(taskNodes.length-4===1?'tarea':'tareas')+' más';}
  more.onclick=()=>{if(state.expanded.has(origin))state.expanded.delete(origin);else state.expanded.add(origin);paint();};
  group.append(header,body,more);shell.append(group);paint();
 }
}
function appendTaskRows(target,rows,empty,groupByOrigin=false){if(groupByOrigin){appendCategoryNavigator(target,rows,empty);return;}for(const t of rows){const row=inlineTask(t,false,false,target.dataset.planView);if(row){
 const previous=target.lastElementChild?.dataset.workDay;
 if(target.dataset.planView==='this_week'&&previous&&previous!==row.dataset.workDay)row.classList.add('plan-new-workday');
 target.append(row);
}}if(!rows.length)target.append($('p',empty,'plan-drop-empty'));}
function appendUpcomingRows(target,rows,empty){
 // Keep the chronological ordering and all upcoming tasks, without week/month headers.
 const ordered=window.CartelPlanTeam.upcomingGroups(rows,today()).flatMap(group=>group.tasks);
 appendTaskRows(target,ordered,empty);
}
function startMetricIcon(key){
 const icons={this_week:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 10h18M8 14h1m6 0h1m-8 3h1m6 0h1"/>',late:'<path d="M10.3 4.8 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4.8a2 2 0 0 0-3.4 0ZM12 9v4m0 4h.01"/>',upcoming:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 10h18m-12 5h7m-3-3 3 3-3 3"/>',undated:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',recurring:'<path d="M20 7h-9a5 5 0 0 0-5 5m14-5-4-4m4 4-4 4M4 17h9a5 5 0 0 0 5-5M4 17l4 4m-4-4 4-4"/>',done:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'};
 const icon=$('span','','plan-kpi-watermark');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';return icon;
}
function animateMetricCount(node,count,delay,suffix=''){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!count)return;
 node.textContent='0'+suffix;const started=performance.now()+delay;
 function tick(now){if(!node.isConnected)return;const p=Math.max(0,Math.min(1,(now-started)/650));node.textContent=String(Math.round(count*(1-Math.pow(1-p,3))))+suffix;if(p<1)requestAnimationFrame(tick);}
 requestAnimationFrame(tick);
}
function weeklyProgressCounts(rows,global,weekStart){
 const weekEnd=shift(weekStart,6),active=new Map();
 for(const task of global){
  if(task.scheduled_on&&task.scheduled_on<=weekEnd&&['pending','in_progress'].includes(task.status))active.set(task.id,task);
 }
 for(const task of rows){
  if(task.scheduled_on&&task.scheduled_on<=weekEnd&&!['cancelled','deleted'].includes(task.status))active.set(task.id,task);
 }
 const tasks=[...active.values()],total=tasks.length,done=tasks.filter(t=>t.status==='done').length,urgent=tasks.filter(t=>t.status!=='done'&&t.priority==='urgent').length;
 const undated=new Set([...global,...rows].filter(t=>!t.scheduled_on&&['pending','in_progress'].includes(t.status)).map(t=>t.id)).size;
 return {total,done,urgent,remaining:total-done-urgent,pct:total?Math.round(done/total*100):0,undated};
}
function undistributedProgress(count){
 const row=$('button','','plan-progress-d-row plan-progress-undated');row.dataset.kind='undated';
 row.type='button';row.setAttribute('aria-haspopup','dialog');
 row.setAttribute('aria-label','Por distribuir · '+count+' tareas');
 row.onclick=()=>openTaskList('undated','Por distribuir');
 const icon=$('span','◷','plan-progress-d-icon');icon.setAttribute('aria-hidden','true');
 const body=$('div','','plan-progress-d-body');body.append($('strong','Por distribuir'),$('small','Estas tareas no están contempladas en el porcentaje de completamiento semanal.'));
 row.append(icon,body,$('strong',String(count),'plan-progress-d-count'));return row;
}
function weeklyProgressD(rows){
 const overview=managerPlan()&&!person;
 const completed=window.CartelPlanTeam.weekDone(data,today());
 const {total,done,urgent,remaining,pct,undated}=weeklyProgressCounts(overview?completed:completed.filter(selectedWorker),overview?(data.global||[]):globalTasks(),monday(today()));
 const panel=$('section','','plan-progress plan-progress-d'),left=$('div','','plan-progress-d-left');left.append($('h2',overview?'Avance global del plan de trabajo':'Avance semanal'),$('p',(overview?'Todas las áreas y sus subordinados · ':'')+done+' de '+total+' completadas','plan-progress-d-summary'));
 const metrics=$('div','','plan-progress-d-metrics');
 for(const [kind,label,count,icon] of [['urgent','Urgentes pendientes',urgent,'ϟ'],['pending','Resto por completar',remaining,'◷'],['done','Completadas',done,'✓']]){
  const row=$('div','','plan-progress-d-row');row.dataset.kind=kind;const mark=$('span',icon,'plan-progress-d-icon');mark.setAttribute('aria-hidden','true');const body=$('div','','plan-progress-d-body'),track=$('div','','plan-progress-d-track'),fill=$('span');fill.style.width=(total?count/total*100:0)+'%';track.append(fill);body.append($('strong',label),track);const number=$('strong',String(count),'plan-progress-d-count');row.append(mark,body,number);metrics.append(row);animateMetricCount(number,count,100);
 }
 metrics.append(undistributedProgress(undated));left.append(metrics);
 const gauge=$('div','','plan-progress-d-gauge');gauge.setAttribute('role','img');gauge.setAttribute('aria-label',pct+' por ciento completado, '+done+' de '+total+' tareas');
 const ring=$('div','','plan-progress-d-ring');ring.innerHTML='<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="plan-ring-track" cx="60" cy="60" r="51"/><circle class="plan-ring-fill" cx="60" cy="60" r="51" pathLength="100" stroke-dasharray="100" stroke-dashoffset="'+(100-(total?done/total*100:0))+'" style="--ring-offset:'+(100-(total?done/total*100:0))+'"/></svg>';
 const readout=$('div','','plan-progress-d-readout'),percent=$('strong',pct+'%');readout.append(percent,$('small',done+' de '+total+' completadas'));ring.append(readout);gauge.append(ring);panel.append(left,gauge);animateMetricCount(percent,pct,100,'%');return panel;
}
function renderStart(rows){
 stats.replaceChildren();const progress=weeklyProgressD(rows);
 if(chiefPlan()&&!person){
  const groups=$('div','','plan-team-grid'),date=today();
  window.CartelPlanTeam.renderGroups(groups,data,{
   date,daily:true,
   onTask:(task,worker)=>openTaskMenu(task,worker),
   onOpen:id=>chooseReportPerson(id)
  });
  if(progress)stats.append(progress);
  stats.append(teamDayHeading(date),groups);
  return;
 }
 const weekly=tasksForKey('this_week');
 for(const [key,label,icon,count] of [['this_week','Para esta semana','▦',weekly.length],['done','Completadas esta semana','✓',tasksForKey('done').length],['upcoming','Próximas','▦',tasksForKey('upcoming').length],['undated','Por distribuir','◷',tasksForKey('undated').length],['recurring','Recurrentes','↻',recurringTasks().length]]){const b=btn('','plan-stat plan-kpi-color',()=>{startFilter=key;stats.querySelectorAll('.plan-kpi-color').forEach(tile=>tile.setAttribute('aria-pressed',String(tile.dataset.status===key)));renderStartList();});b.setAttribute('aria-pressed',String(startFilter===key));b.setAttribute('aria-label',label+': '+count+' tareas');b.dataset.status=key;const copy=$('div','','plan-kpi-copy'),number=$('strong',String(count));copy.append($('small',label),number);b.append(copy,startMetricIcon(key));const delay=stats.childElementCount*75;b.style.setProperty('--kpi-delay',delay+'ms');stats.append(b);animateMetricCount(number,count,delay);}
 if(progress)stats.append(progress);renderStartList();
}
function teamDayHeading(date){
 const team=window.CartelPlanTeam;
 const tasks=team.visiblePeople(data).flatMap(p=>team.dailyTasks(data,p.user_id,date));
 const done=tasks.filter(t=>t.status==='done').length;
 const panel=$('header','','plan-team-today'),title=$('h2','¿En qué trabaja mi equipo hoy?');
 const icon=$('span');icon.setAttribute('aria-hidden','true');
 icon.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m6 9v-2a6 6 0 0 0-4-5.7"/></svg>';
 const day=$('time',human(date,{weekday:'long',day:'numeric',month:'long'}));day.dateTime=date;
 const summary=tasks.length?done+' de '+tasks.length+(tasks.length===1?' tarea completada':' tareas completadas'):'Sin tareas para hoy';
 panel.append(icon,title,day,$('strong',summary));
 return panel;
}
const planSearchTerms=new Map();
function planSearchText(value){return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function renderStartList(){
 const key=startFilter,scope=JSON.stringify([person,key]),rec=key==='recurring';
 const names={this_week:'Para esta semana',upcoming:'Próximas',undated:'Por distribuir',recurring:'Recurrentes',done:'Completadas esta semana'};
 const allRows=rec?recurringTasks():tasksForKey(key),owners=new Map(data.people.map(p=>[p.user_id,[p.full_name,p.role_title].join(' ')]));
 const heading=$('div','','plan-board-heading'+(rec?' plan-recurring-heading':'')),count=$('span','','plan-muted');
 count.setAttribute('aria-live','polite');heading.append($('h2',names[key]),count);
 const box=$('div','','plan-tab-search'),input=$('input'),clear=btn('×','plan-tab-clear',()=>{input.value='';update();input.focus();});
 box.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>';
 input.type='search';input.placeholder='Buscar en '+names[key]+'…';input.setAttribute('aria-label',input.placeholder);input.autocomplete='off';input.value=planSearchTerms.get(scope)||'';
 clear.setAttribute('aria-label','Limpiar búsqueda');box.append(input,clear);
 const daily=$('div','',rec?'plan-recurring-list':'plan-inline-list');daily.dataset.planView=key;
 list.replaceChildren(heading,box);
 if(rec)renderRecurringList(heading,daily,box);else list.append(daily);
 const prefix=key==='this_week'?human(monday(today()),{day:'numeric',month:'short'})+' – '+human(shift(monday(today()),6),{day:'numeric',month:'short'})+' · ':'';
 function update(){
  if(input.value)planSearchTerms.set(scope,input.value);else planSearchTerms.delete(scope);
  clear.hidden=!input.value;
  const terms=planSearchText(input.value).split(/\s+/).filter(Boolean);
  const selected=terms.length?allRows.filter(t=>{
   const field=planSearchText([t.title,t.description,owners.get(t.worker_id),key==='undated'?undatedOriginLabels[taskOrigin(t)]:'',rec?repeatRuleLabel(t.repeat_kind,t.repeat_interval,t.repeat_anchor||t.scheduled_on):''].join(' '));
   return terms.every(word=>field.includes(word));
  }):allRows;
  count.textContent=prefix+(terms.length?selected.length+' de ':'')+allRows.length+' '+(rec?(allRows.length===1?'serie activa':'series activas'):(allRows.length===1?'tarea':'tareas'));
  daily.replaceChildren();
  if(rec){paintRecurringRows(daily,selected,terms.length);return;}
  if(terms.length&&!selected.length){daily.append($('p','No hay coincidencias en '+names[key]+'.','plan-drop-empty'));return;}
  if(startFilter==='upcoming'){appendUpcomingRows(daily,selected,'No hay tareas programadas para semanas futuras.');}else if(chiefPlan()&&!person){for(const p of window.CartelPlanTeam.directPeople(data)){const items=selected.filter(t=>t.worker_id===p.user_id);if(terms.length&&!items.length)continue;const group=$('h3',p.is_self?'Mi plan':p.full_name,'plan-team-list-heading');group.append($('small',items.length+' tareas'));daily.append(group);appendTaskRows(daily,items,'No hay tareas en esta categoría.',startFilter==='undated');}}else appendTaskRows(daily,selected,startFilter==='this_week'?'No tienes tareas pendientes programadas para el resto de la semana.':'No hay tareas en esta categoría.',startFilter==='undated');

 }
 input.oninput=update;input.onkeydown=e=>{if(e.key==='Escape'&&input.value){e.preventDefault();e.stopPropagation();clear.click();}};
 update();
 if(rec)return;
 if(!person){const go=btn(managerPlan()?'▦ Ver calendario':'▦ Organizar mi semana','plan-primary',()=>{week=monday(today());navigatePlan('calendar');});const all=btn('▤ Todas las pendientes','plan-secondary',()=>openTaskList('global','Todas las tareas pendientes'));const actions=$('div','','plan-filter-list-actions');actions.append(go,all);list.append(actions);}
}
const historyFields={title:'Título',description:'Indicaciones',status:'Estado',priority:'Prioridad',scheduled_on:'Fecha',week_start:'Semana',original_week:'Semana original',progress_note:'Observación',start_time:'Hora de inicio',end_time:'Hora de fin',reminder_minutes:'Aviso',repeat_kind:'Repetición',repeat_interval:'Intervalo',repeat_until:'Fin de repetición',repeat_parent:'Tarea de origen',reminder_sent_at:'Recordatorio enviado',worker_id:'Trabajador'};
function historyValue(key,value){
 if(value==null||value==='')return 'Sin asignar';
 if(key==='worker_id'){const p=data.people.find(p=>p.user_id===value);return p?assignmentRole(p):'Responsable anterior';}
 if(key==='status')return labels[value]||value;
 if(key==='priority')return priorities[value]||value;
 if(key==='repeat_kind')return repeats[value]||value;
 if(['scheduled_on','week_start','original_week','repeat_until'].includes(key))return human(value,{day:'numeric',month:'short',year:'numeric'});
 if(key==='reminder_minutes')return value===0?'A la hora':value+' min antes';
 if(key==='reminder_sent_at')return new Intl.DateTimeFormat('es-CU',{dateStyle:'short',timeStyle:'short',timeZone:'America/Havana'}).format(new Date(value));
 if(key==='start_time'||key==='end_time')return String(value).slice(0,5);
 return String(value);
}
function historyEventTitle(event){
 if(event.event==='baseline')return 'Registro previo · '+(labels[event.snapshot_status]||event.snapshot_status);
 if(event.event==='created')return 'Tarea creada';
 if(event.event==='deleted')return 'Tarea eliminada';
 const fields=Object.keys(event.changes||{});
 if(fields.includes('worker_id'))return 'Responsable cambiado';
 if(fields.includes('status'))return 'Estado cambiado a '+(labels[event.snapshot_status]||event.snapshot_status);
 if(fields.includes('scheduled_on')||fields.includes('week_start'))return 'Fecha de tarea modificada';
 if(fields.includes('priority'))return 'Prioridad modificada';
 if(fields.includes('title')||fields.includes('description'))return 'Texto de tarea editado';
 if(fields.includes('reminder_sent_at'))return 'Recordatorio actualizado';
 return 'Configuración de tarea modificada';
}
function renderHistory(target){
 const closed=new Map();
 for(const r of data.weekly_results||[]){
  if(person&&r.worker_id!==person)continue;
  const sum=closed.get(r.week_start)||{total:0,done:0,carried:0};
  for(const k of Object.keys(sum))sum[k]+=r[k];
  closed.set(r.week_start,sum);
 }
 const head=target.closest('dialog').querySelector('.plan-dialog-head'),close=head.querySelector('.plan-icon');
 head.querySelector('.ht-tools')?.remove();
 const svg=paths=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';
 if(!head.querySelector('.ht-logo')){
  const logo=$('span','','ht-logo');logo.innerHTML=svg('<path d="M3 3v6h6M3 9a9 9 0 1 1 0 6M12 7v5l4 2"/>');
  head.querySelector('h2').prepend(logo);close.textContent='×';
 }
 const tools=$('div','','ht-tools'),box=$('label','','ht-search'),search=$('input');
 box.innerHTML=svg('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>');
 search.type='search';search.placeholder='Buscar tarea, cambio o responsable';search.setAttribute('aria-label',search.placeholder);search.value=historyQuery;box.append(search);
 const dateBox=$('label','','ht-date'),month=$('select');
 dateBox.innerHTML=svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4"/>');
 month.setAttribute('aria-label','Mes del movimiento');
 const now=today(),cap=s=>s[0].toUpperCase()+s.slice(1);
 month.add(new Option('Todos los meses',''));
 for(let i=0;i<60;i++){
  const first=new Date(Date.UTC(+now.slice(0,4),+now.slice(5,7)-1-i,1)).toISOString().slice(0,10);
  month.add(new Option(cap(human(first,{month:'long',year:first.slice(0,4)===now.slice(0,4)?undefined:'numeric'})),first.slice(0,7)));
 }
 month.value=sectionPopup.historyMonth??now.slice(0,7);
 dateBox.append(month);tools.append(box,dateBox);head.insertBefore(tools,close);
 const filters=$('div','','ht-filters'),results=$('div','','ht-results'),feedback=$('p','','ht-feedback');
 feedback.setAttribute('role','status');
 const more=btn('Cargar más','plan-secondary',()=>fetchPage(false));more.hidden=true;
 target.append(filters,results,feedback,more);
  const icons={all:'<path d="M9 6h12M9 12h12M9 18h12"/><path d="M3 6h.1M3 12h.1M3 18h.1"/>',created:'<path d="M12 5v14M5 12h14"/>',changed:'<path d="M4 7h16l-4-4m4 4-4 4M20 17H4l4-4m-4 4 4 4"/>',done:'<path d="m4 12 5 5L20 6"/>',cancelled:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',deleted:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>'};
 const kinds={all:'Todos',created:'Creadas',changed:'Cambios',done:'Completadas',cancelled:'Canceladas',deleted:'Eliminadas'};
 const counts={},buttons={};
 for(const [key,label] of Object.entries(kinds)){
  const b=btn('','ht-filter',()=>{historyFilter=key;draw();});
  b.dataset.kind=key;b.innerHTML=svg(icons[key]);counts[key]=$('span','0');b.append(label,counts[key]);buttons[key]=b;filters.append(b);
 }
 const toggle=btn('Cierres','ht-filter ht-closeweeks',()=>{weeks.hidden=!weeks.hidden;toggle.setAttribute('aria-expanded',String(!weeks.hidden))});
 toggle.setAttribute('aria-expanded','false');toggle.title='Cierres semanales';filters.append(toggle);
 const weeks=$('section','','ht-weeks');weeks.hidden=true;weeks.append($('strong','Cierres semanales'));filters.after(weeks);
 if(!closed.size)weeks.append($('p','Todavía no hay cierres semanales.'));
 for(const [start,r] of closed){
  const range=human(start,{day:'numeric',month:'short'})+' – '+human(shift(start,6),{day:'numeric',month:'short',year:'numeric'});
  weeks.append($('p',range+' · '+r.done+' de '+r.total+' completadas ('+(r.total?Math.round(100*r.done/r.total):0)+' %) · '+r.carried+' pendientes para la semana siguiente'));
 }
 const clock=new Intl.DateTimeFormat('es-CU',{hour:'numeric',minute:'2-digit',hour12:true,timeZone:'America/Havana'});
 const calendar=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Havana'});
 function classify(e){
  if(e.event==='deleted')return 'deleted';
  if(e.event==='created')return 'created';
  const state=e.changes?.status?.after??e.snapshot_status;
  if((e.changes?.status||e.event==='baseline')&&['done','cancelled','deleted'].includes(state))return state;
  return 'changed';
 }
 function appendEvent({e,when,kind},group){
  const row=$('div','','ht-row'),time=$('time',clock.format(when)),card=$('details','','ht-card'),summary=$('summary');
  time.dateTime=when.toISOString();row.dataset.kind=kind;
  const action=historyEventTitle(e);
  const tag=e.event==='baseline'?'Registro previo':({created:'Creada',done:'Completada',deleted:'Eliminada',cancelled:'Cancelada'})[kind]||
   (action==='Fecha de tarea modificada'?'Cambio de fecha':action==='Prioridad modificada'?'Prioridad':action==='Responsable cambiado'?'Responsable':'Cambio');
  summary.innerHTML=svg(icons[kind]);summary.append($('strong',e.title||'Sin título'),$('span',e.actor_name||'Sistema','ht-actor'),$('b',tag,'ht-tag'),$('i','','ht-arrow'));
  const body=$('div','','ht-detail');body.append($('strong',action));
  if(e.worker_name)body.append($('p','Responsable · '+e.worker_name));
  if(e.event==='baseline')body.append($('p','Este registro muestra el último estado disponible.'));
  for(const [key,change] of Object.entries(e.changes||{})){
   const line=$('div','','plan-history-change');
   line.append($('strong',historyFields[key]||key),$('span',(Object.hasOwn(change,'before')?historyValue(key,change.before)+' → ':'')+historyValue(key,change.after)));body.append(line);
  }
  card.append(summary,body);row.append(time,card);group.append(row);
 }
 let records=[],offset=0,request=0,timer,hasMore=false;
 function draw(){
  const rows=records.filter(r=>r.day.startsWith(month.value));
  for(const key in buttons){
   counts[key].textContent=String(key==='all'?rows.length:rows.filter(r=>r.kind===key).length)+(hasMore?'+':'');
   buttons[key].setAttribute('aria-pressed',String(historyFilter===key));
  }
  results.replaceChildren();
  const groups=new Map();
  for(const row of rows){
   if(historyFilter!=='all'&&historyFilter!==row.kind)continue;
   if(!groups.has(row.day))groups.set(row.day,[]);
   groups.get(row.day).push(row);
  }
  for(const [day,items] of groups){
   const title=$('h3',cap(human(day,{weekday:'long',day:'numeric',month:'long',year:day.slice(0,4)===now.slice(0,4)?undefined:'numeric'})));
   title.append($('small',items.length===1?'1 movimiento':items.length+' movimientos'));
   const group=$('section','','ht-group');group.append(title);items.forEach(r=>appendEvent(r,group));results.append(group);
  }
  feedback.textContent=hasMore?'Los contadores incluyen los movimientos cargados.':groups.size?'':'No hay movimientos con estos filtros.';
  more.hidden=!hasMore;
 }
 async function fetchPage(reset){
  const token=++request;
  if(reset){records=[];offset=0;hasMore=false;draw();}
  more.hidden=true;feedback.textContent='Cargando movimientos…';
  try{
   do{
    const page=await rpc('work_plan_history',{p_week:null,p_worker:person||null,p_kind:'all',p_search:historyQuery,p_offset:offset})||[];
    if(token!==request||!results.isConnected)return;
    for(const e of page.slice(0,100)){
     const when=new Date(e.occurred_at),parts=calendar.formatToParts(when);
     const day=['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
     records.push({e,when,day,kind:classify(e)});offset++;
    }
    const last=records.at(-1)?.day.slice(0,7);
    hasMore=page.length>100&&(!month.value||last>=month.value);
    if(!month.value||last<=month.value)break;
   }while(hasMore);
   draw();
  }catch(e){if(token===request){feedback.textContent=e.message||'No se pudo consultar el historial.';more.hidden=false;}}
 }
 month.onchange=()=>{sectionPopup.historyMonth=month.value;clearTimeout(timer);fetchPage(true)};
 search.oninput=()=>{historyQuery=search.value.trim();request++;clearTimeout(timer);timer=setTimeout(()=>fetchPage(true),250)};
 fetchPage(true);
}
function filteredTasks(rows,key){return rows.filter(t=>key==='all'?!['cancelled','deleted'].includes(t.status):Object.hasOwn(rank,key)?!['cancelled','deleted'].includes(t.status)&&t.priority===key:t.status===key).sort((a,b)=>(a.scheduled_on||'9999').localeCompare(b.scheduled_on||'9999')||rank[a.priority]-rank[b.priority]||String(a.created_at||'').localeCompare(String(b.created_at||'')));}
function taskDialog(title,cls){
 const dialog=$('dialog','','plan-dialog '+cls);dialog.setAttribute('aria-label',title);
 const head=$('header','','plan-dialog-head');head.append($('h2',title),btn('×','plan-icon',()=>{if(!busy)dialog.close()}));
 const body=$('div','','plan-popup-body');dialog.append(head,body);document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove());dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 return {dialog,body};
}
function openTaskList(key,title){
 if(taskListDialog?.dialog.open)return;
 const popup=taskDialog(title,'plan-task-list-dialog');const heading=popup.dialog.querySelector('h2'),mark=$('span',({undated:'◷',late:'!',upcoming:'▦',today:'▦',done:'✓'})[key]||'▤','plan-popup-heading-icon');mark.dataset.kind=key;mark.setAttribute('aria-hidden','true');heading.prepend(mark);popup.key=key;popup.dialog.dataset.filter=key;popup.title=title;taskListDialog=popup;
 popup.dialog.addEventListener('close',()=>{if(taskListDialog===popup)taskListDialog=null;});
 const search=$('input');search.type='search';search.placeholder='Buscar tarea…';search.setAttribute('aria-label','Buscar tarea');search.className='plan-task-search';
 const count=$('p','','plan-muted'),rows=$('div','','plan-task-popup-list');rows.dataset.planView=key;popup.body.append(search,count,rows);Object.assign(popup,{search,count,rows});search.oninput=refreshTaskList;
 popup.dialog.showModal();refreshTaskList();
}
function undatedPlanRows(){
 const overview=managerPlan()&&!person;
 const rows=overview?[...(data.global||[]),...(data.tasks||[])]:[...globalTasks(),...visibleTasks()];
 return [...new Map(rows.filter(undatedTask).map(t=>[t.id,t])).values()];
}
function refreshTaskList(){
 const popup=taskListDialog;if(!popup?.dialog.open)return;
 const all=tasksForKey(popup.key),q=popup.search.value.trim().toLocaleLowerCase('es');
 const rows=all.filter(t=>(t.title+' '+(t.description||'')).toLocaleLowerCase('es').includes(q));popup.count.textContent=rows.length+' de '+all.length+' tareas'+(['today','late','upcoming','undated','global'].includes(popup.key)?'':' · '+period.textContent);
 popup.rows.replaceChildren();
 if(popup.key==='upcoming')appendUpcomingRows(popup.rows,rows,q?'No se encontraron tareas.':'No hay tareas programadas para semanas futuras.');else appendTaskRows(popup.rows,rows,q?'No se encontraron tareas.':'No hay tareas en esta categoría.',popup.key==='undated');
}
function mountBarRestock(dialog,body,t){
 const section=$('section','','plan-bar-restock');body.append(section);let stopped=false,loading=false,signature='',urls=[];
 const clear=()=>{for(const url of urls)URL.revokeObjectURL(url);urls=[];};
 const stop=()=>{stopped=true;clearInterval(timer);document.removeEventListener('visibilitychange',resume);clear();};
 dialog.addEventListener('close',stop,{once:true});
 async function refresh(){
  if(stopped||!section.isConnected){stop();return;}
  if(loading)return;loading=true;
  try{
   const info=await rpc('bar_restock_detail',{p_task:t.id});if(stopped||!section.isConnected)return;
   const next=JSON.stringify(info);if(next===signature)return;const changed=Boolean(signature);signature=next;clear();section.replaceChildren();
   section.append($('h3','Abastecimiento del bar'),$('p','Productos agotados o por debajo del nivel mínimo. Compra sugerida hasta dos veces el mínimo.','plan-note'));
   const list=$('div','','plan-bar-products');section.append(list);
   if(!info.items.length)list.append($('p','No hay productos por reponer. Puedes completar la tarea.','plan-note'));
   for(const product of info.items){
    const row=$('div','','plan-bar-product'),photo=$('span','▣','plan-bar-photo'),copy=$('span');copy.append($('strong',product.name),$('small','Existencias: '+product.stock+' · Mínimo: '+product.minimum));const qty=$('span','','plan-bar-qty');qty.append($('small','Comprar'),$('strong',String(product.suggested)));row.append(photo,copy,qty);list.append(row);
    if(product.photo_path)void client.storage.from('fridge-images').download(product.photo_path).then(r=>{if(r.error||!r.data||!photo.isConnected||stopped)return;const url=URL.createObjectURL(r.data);urls.push(url);const img=$('img');img.src=url;img.alt='';photo.replaceChildren(img);}).catch(()=>{});
   }
   section.append($('h4','Presupuestos vinculados'));const status={chief_pending:'Pendiente del jefe de área',manager_pending:'Pendiente del Manager General',approved:'Aprobado · compra pendiente de registrar',rejected:'Rechazado'};
   if(!info.budgets.length)section.append($('p','Sin presupuesto solicitado.','plan-note'));
   for(const budget of info.budgets){const line=$('div','','plan-bar-budget');line.append($('strong',budget.status==='approved'&&!info.items.length?'Aprobado · abastecimiento registrado':status[budget.status]||budget.status),$('small',(budget.items||[]).map(i=>i.name+' × '+i.quantity).join(' · ')));section.append(line);}
   if(info.can_request&&info.items.length){if(info.budgets.some(b=>['chief_pending','manager_pending','approved'].includes(b.status)))section.append($('p','Revisa los presupuestos vinculados antes de solicitar otra compra.','plan-note'));section.append(btn('Solicitar presupuesto','plan-primary plan-bar-request',()=>openBarBudget(t,refresh)));}if(changed&&!busy&&!document.querySelector('.plan-bar-budget-dialog[open]'))void load();
  }catch(e){if(section.isConnected){section.replaceChildren($('p','No se pudo consultar el abastecimiento.','plan-message'),btn('Reintentar','plan-secondary',refresh));signature='';}}finally{loading=false;}
 }
 const timer=setInterval(()=>{if(!document.hidden)void refresh();},15000);
 const resume=()=>{if(!document.hidden)void refresh();};
 document.addEventListener('visibilitychange',resume);
 void refresh();
}
function openBarBudget(t,refresh){
 const popup=taskDialog('Solicitud de presupuesto','plan-bar-budget-dialog');const frame=$('iframe');frame.title='Solicitud de presupuesto';frame.src='/inventario-presupuesto.html?bar_task='+encodeURIComponent(t.id);popup.body.append(frame);
 const receive=e=>{if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.type!=='bar-budget-return'||e.data.task!==t.id)return;if(e.data.submitted&&window.parent!==window)window.parent.postMessage({type:'purchase-budget-changed'},location.origin);popup.dialog.close();};
 window.addEventListener('message',receive);popup.dialog.addEventListener('close',()=>{window.removeEventListener('message',receive);void refresh();void load();},{once:true});popup.dialog.showModal();
}
function openAreaDebtTask(t,p){
 if(!window.CartelAreaDebts?.openTask){message.textContent='No se pudo abrir la deuda. Actualiza el plan de trabajo.';return;}
 const incidentTask=!t.area_debt_id&&t.equipment_incident_id?t:null;
 window.CartelAreaDebts.openTask({debtId:t.area_debt_id,incidentTask,client,onTechnical:incidentTask?()=>openDirectIncident(t,p):null,onChanged:()=>{if(window.parent!==window)window.parent.postMessage({type:'equipment-incidents-changed'},location.origin);return load();}});
}
let pendingIncident=null;
function openDirectIncident(t,p){
 if(busy||pendingIncident?.id===t.id)return;
 pendingIncident?.cancel();
 const {dialog,body}=taskDialog(t.incident_action?t.title:'Seguimiento de reposición económica','plan-task-menu-dialog');
 dialog.dataset.taskId=t.id;dialog.dataset.taskWeek=t.week_start;
 const source=document.querySelector('dialog[open].plan-task-list-dialog');
 const release=()=>{
  document.removeEventListener('keydown',escape,true);
  source?.removeEventListener('close',cancel);
  if(pendingIncident?.cancel===cancel)pendingIncident=null;
 };
 const cancel=()=>{release();dialog.dispatchEvent(new Event('close'));};
 const escape=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}};
 pendingIncident={id:t.id,cancel};
 document.addEventListener('keydown',escape,true);
 source?.addEventListener('close',cancel);
 openIncidentFromTask(body,t,p,true,release);
}
function openTaskMenu(t,p){
 if(pendingIncident){
  if(pendingIncident.id===t.id)return;
  pendingIncident.cancel();
 }
 if(t.area_debt_id){openAreaDebtTask(t,p);return;}
 if(t.incident_action==='evaluate'){
  const params=new URLSearchParams({view:'incidents',incident:t.equipment_incident_id});
  location.assign('/equipamiento.html?'+params);return;
 }
 if(t.equipment_incident_id&&(t.incident_action||taskOrigin(t)==='finance')&&(!t.incident_action||['pending','in_progress'].includes(t.status))){
  openDirectIncident(t,p);return;
 }
 const {dialog,body}=taskDialog('Detalle de tarea','plan-task-menu-dialog');renderTaskMenu(dialog,body,t,p);dialog.showModal();
}
const incidentTaskKinds={diagnosis:'Diagnóstico del equipo',repair:'Reparación',repairing:'Seguimiento de reparación',preventive:'Reparación preventiva',economic:'Reposición económica',accessory:'Reposición de accesorio',spare:'Adquisición de repuesto',replacement:'Reposición del equipo',limitations:'Limitaciones del equipo',retirement:'Tramitación de baja'};
function cleanIncidentTaskText(value){return String(value||'').replace(/\/equipamiento\.html\?[^\s]+/g,'').trim();}
function renderIncidentTask(body,t,p,canEditText){
 const outer=$('section','','plan-incident-task-top'),hero=$('div','','plan-incident-hero'),photo=btn('','plan-incident-picture',()=>{}),copy=$('div','','plan-incident-hero-copy');
 photo.disabled=true;photo.append($('span','▣','plan-incident-placeholder'));photo.setAttribute('aria-label','Ampliar fotografía del equipo');
 const category=$('span','','plan-incident-category');category.append(taskOriginIcon(t),$('span',taskOrigin(t)==='finance'?'Finanzas':'Equipamiento'));
 const titleParts=String(t.title||'').split(' · '),equipmentName=$('h3',titleParts.length>1?titleParts.slice(1).join(' · '):t.title),code=$('small',(String(t.description||'').match(/^EQ-[^\s·]+/)||[])[0]||'Equipo vinculado','plan-incident-code');
 const tags=$('div','','plan-incident-tags');tags.append($('span','⚑ '+(priorities[t.priority]||t.priority),'plan-incident-tag'),$('span','◷ '+(labels[t.status]||t.status),'plan-incident-tag'));
 copy.append(category,code,equipmentName,tags);hero.append(photo,copy);
 const panel=$('section','','plan-incident-summary'),heading=$('div','','plan-incident-summary-heading'),kind=$('h3',titleParts[0]||'Seguimiento de incidencia'),caption=$('small','Seguimiento técnico','plan-incident-kicker');heading.append(kind);

 const desc=$('p',cleanIncidentTaskText(t.description).replace(/^EQ-[^\s·]+\s*·\s*/,''),'plan-incident-description'),detail=$('div','','plan-incident-facts'),details=$('div','','plan-incident-details');
 for(const [label,value] of [['Responsable',p.role_title||p.full_name||'Gestor Técnico'],['Distribución',t.scheduled_on?human(workDaysByTask.get(t)||t.scheduled_on,{day:'numeric',month:'short',year:'numeric'}):'Por distribuir']]){const fact=$('div');fact.append($('small',label),$('strong',value));detail.append(fact);}
 panel.append(caption,heading,desc,details,detail);
 const actions=$('div','','plan-incident-actions');actions.append(btn('⚠  Abrir incidencia','plan-primary',()=>openIncidentFromTask(body,t,p)));
 outer.append($('h3','Seguimiento de incidencia','plan-incident-block-heading'),hero,panel,actions);body.append(outer);
 const validPhoto=v=>typeof v==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v);
 if(t.equipment_item_id)void rpc('equipment_thumbnails',{p_ids:[t.equipment_item_id]}).then(async rows=>{
  let src=rows?.[0]?.photo;if(!validPhoto(src)){const full=await rpc('equipment_photos',{p_ids:[t.equipment_item_id]});src=full?.[0]?.photo;}if(!validPhoto(src)||!outer.isConnected)return;
  const image=$('img');image.src=src;image.alt='Fotografía del equipo';photo.replaceChildren(image,$('span','⌕','plan-incident-zoom'));photo.disabled=false;
  photo.onclick=()=>{const viewer=$('dialog','','plan-task-reference-view'),large=$('img'),close=btn('Cerrar','plan-secondary',()=>viewer.close());large.src=src;large.alt=image.alt;viewer.append(large,close);document.body.append(viewer);viewer.addEventListener('close',()=>viewer.remove());viewer.showModal();void rpc('equipment_photos',{p_ids:[t.equipment_item_id]}).then(full=>{if(viewer.open&&validPhoto(full?.[0]?.photo))large.src=full[0].photo;}).catch(()=>{});};
 }).catch(()=>{});
 void rpc('incident_task_followup',{p_incident:t.equipment_incident_id,p_task:t.id}).then(result=>{
  if(!outer.isConnected)return;const incident=result?.incident,equipment=result?.equipment,o=incident?.obligations?.find(o=>o.task_id===t.id);
  if(equipment){equipmentName.textContent=equipment.name;code.textContent=equipment.code+(equipment.category?' · '+equipment.category:'');}
  if(o){kind.textContent=incidentTaskKinds[o.kind]||titleParts[0];caption.textContent=o.kind==='economic'?'Seguimiento económico':'Seguimiento técnico';if(o.description)desc.textContent=cleanIncidentTaskText(o.description);}
  for(const [label,value] of [['Problema detectado',incident?.problem],['Medida adoptada',incident?.solution]])if(value){const block=$('div');block.append($('small',label),$('p',value));details.append(block);}
  if(o?.kind==='economic'){
   const balance=$('section','','plan-economic-balance'),amount=v=>Number(v||0).toLocaleString('es-CU',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+o.currency;
   balance.append($('h3','Seguimiento económico'),$('p','Responsable material: '+(o.payer||'—')));if(o.status==='approval')balance.append($('p','Pendiente de aprobación','plan-note'));if(o.status==='rejected')balance.append($('p','Reposición rechazada · '+(o.rejection?.note||''),'plan-note'));if(o.status==='destination_pending')balance.append($('p','Pago liquidado · Pendiente de decidir el destino del equipo','plan-note'));if(o.destination)balance.append($('p','Destino: '+({keep:'Mantener en inventario',retire:'Baja',deliver:'Baja y entrega'}[o.destination.kind]||o.destination.kind),'plan-note'));
   const metrics=$('div','','plan-economic-metrics');for(const [label,value] of [['Importe a recuperar',o.amount],['Pagado',o.recovered],['Saldo pendiente',['exempt','rejected'].includes(o.status)?0:Math.max(0,Number(o.amount)-Number(o.recovered||0))]]){const cell=$('div');cell.append($('small',label),$('strong',amount(value)));metrics.append(cell);}balance.append(metrics,$('h4','Historial de pagos'));
   if(!o.payments?.length)balance.append($('p','Todavía no se han registrado pagos.','plan-note'));else for(const pay of o.payments){const row=$('div','','plan-economic-payment');row.append($('span',pay.date),$('strong',amount(pay.amount)));if(pay.note)row.append($('small',pay.note));balance.append(row);}outer.insertBefore(balance,actions);
  }
 }).catch(()=>{if(outer.isConnected)details.append($('p','Consulta los datos actualizados en Abrir incidencia.','plan-note'));});
}
function openIncidentFromTask(body,t,p,direct=false,release=null){
 const dialog=body.closest('dialog');if(!dialog||dialog.dataset.incidentMode==='1'||busy)return;
 const header=dialog.querySelector('.plan-dialog-head'),title=header.querySelector('h2'),close=header.querySelector('button'),originalClose=close.onclick;
 dialog.dataset.incidentMode='1';dialog.classList.add('plan-task-incident-mode');dialog.setAttribute('aria-label','Seguimiento de incidencia');title.textContent='Seguimiento de incidencia';close.textContent=direct?'Volver al plan':'Volver a la tarea';close.classList.add('plan-incident-return');
 let returned=false,childBusy=false,mount=null;
 const finish=async()=>{if(returned||childBusy)return;returned=true;cleanup();if(direct){dialog.close();await load();return;}dialog.dataset.incidentMode='0';dialog.classList.remove('plan-task-incident-mode');dialog.setAttribute('aria-label','Detalle de tarea');header.hidden=false;title.textContent='Detalle de tarea';close.textContent='×';close.classList.remove('plan-incident-return');close.onclick=originalClose;renderTaskMenu(dialog,body,t,p);await load();};
 const cancel=e=>{e.preventDefault();if(childBusy)return;if(mount&&header.hidden)mount.back();else void finish();};
 const cleanup=()=>{mount?.dispose();dialog.removeEventListener('cancel',cancel);dialog.removeEventListener('close',cleanup);};
 const start=async()=>{
  mount?.dispose();header.hidden=false;
  const host=$('div','','plan-incident-native-host');host.hidden=true;
  const loading=direct?null:$('p','Cargando seguimiento…','plan-muted plan-incident-loading');
  const retry=direct&&dialog.open&&body.querySelector('.plan-secondary');
  if(retry){retry.disabled=true;body.append(host);}
  else if(loading)body.replaceChildren(loading,host);
  else body.replaceChildren(host);
  const active=()=>!returned&&dialog.isConnected&&(dialog.open||release);
  const reveal=()=>{if(release){release();release=null;dialog.showModal();}};
  try{
   mount=window.CartelIncidentFollowup.mountTask(host,{rpc,task:t,onReturn:result=>{
    if(result==='destination_propose'||result==='physical_delivery'){dialog.close();return;}
    void finish();
   },onBusy:value=>{childBusy=value;close.disabled=value;},onTitle:value=>dialog.setAttribute('aria-label',value),onChanged:()=>{if(window.parent!==window)window.parent.postMessage({type:'equipment-incidents-changed'},location.origin);void load();}});
   // The mounted form is hidden until its own stylesheet and incident data arrive.
   await mount.start();if(!active())return;if(retry)body.replaceChildren(host);host.hidden=false;loading?.remove();header.hidden=true;reveal();
  }catch(error){
   if(!active())return;
   mount?.dispose();
   body.replaceChildren($('p',error?.message||'No se pudo cargar el seguimiento.','plan-muted'),btn('Reintentar','plan-secondary',()=>void start()));
   reveal();
  }
 };
 close.onclick=()=>void finish();dialog.addEventListener('cancel',cancel);dialog.addEventListener('close',cleanup,{once:true});void start();
}
function renderRecurringTaskHeader(body,t,p,canEditText){
 const rule=repeatRuleLabel(t.repeat_kind||'none',t.repeat_interval,t.repeat_anchor||t.scheduled_on);
 const hero=$('section','','plan-recurring-unified-hero'),icon=$('span','↻','plan-recurring-icon'),copy=$('div','','plan-recurring-copy'),tags=$('div','','plan-recurring-unified-tags');
 tags.append($('span',p.role_title||p.full_name||'Sin responsable','plan-recurring-owner'),$('span',priorities[t.priority]||'Sin prioridad','plan-priority-tag'),$('span',labels[t.status]||t.status,'plan-status-tag'));
 appendMissed(tags,t);
 const textBlock=$('div','','plan-recurring-header-text'),notes=$('div','','plan-recurring-header-notes');
 notes.append($('small','Indicaciones'),$('p',t.description||'Sin indicaciones'));
 textBlock.append($('h3',t.title),notes);copy.append($('small','TAREA RECURRENTE','plan-recurring-unified-kicker'),textBlock,tags);hero.append(icon,copy);
 if(canEditText){
  const editText=btn('✎','plan-task-text-edit plan-recurring-inline-pencil',()=>{
   if(busy)return;
   const dialog=body.closest('dialog');if(!dialog||dialog.dataset.recurringEditing==='1')return;
   dialog.dataset.recurringEditing='1';editText.hidden=true;textBlock.hidden=true;
   const form=$('form','','plan-form plan-recurring-inline-editor'),title=field(form,'Nombre de la tarea',$('input')),description=field(form,'Indicaciones',$('textarea'));
   title.required=true;title.maxLength=180;title.value=t.title;description.maxLength=3000;description.rows=3;description.value=t.description||'';
   const error=$('p','','plan-message'),actions=$('div','','plan-recurring-inline-actions'),save=$('button','✓ Guardar','plan-primary');save.type='submit';error.setAttribute('role','status');
   const otherBlocks=[...body.children].filter(node=>node!==hero);for(const node of otherBlocks)node.inert=true;
   const finish=()=>{if(form.activeDictation)form.activeDictation();delete dialog.dataset.recurringEditing;for(const node of otherBlocks)node.inert=false;form.remove();textBlock.hidden=false;editText.hidden=false;};
   const cancel=btn('Cancelar','plan-secondary',()=>{if(busy)return;finish();editText.focus();});
   actions.append(cancel,save);form.append(error,actions);copy.insertBefore(form,tags);
   enableTaskDictation(form,dialog,title,'tarea');enableTaskDictation(form,dialog,description,'indicaciones');
   form.onsubmit=async e=>{
    e.preventDefault();if(busy||form.activeDictation)return;
    const name=title.value.trim(),detail=description.value;
    if(!name||name.length>180||detail.length>3000){error.textContent='Introduce un título válido y unas indicaciones de hasta 3000 caracteres.';return;}
    busy=true;for(const control of form.querySelectorAll('button,input,textarea'))control.disabled=true;error.textContent='Guardando…';
    try{
     await rpc('work_plan_edit_text',{p_id:t.id,p_title:name,p_description:detail,p_expected:t.revision});
     finish();renderTaskMenu(dialog,body,{...t,title:name,description:detail,revision:t.revision+1},p);await load();
    }catch(e){error.textContent=e.message||'No se pudo guardar. Inténtalo de nuevo.';}
    finally{busy=false;for(const control of form.querySelectorAll('button,input,textarea'))control.disabled=false;}
   };title.focus();
  });editText.setAttribute('aria-label','Editar nombre e indicaciones');editText.title='Editar nombre e indicaciones';hero.append(editText);
 }
 const panels=$('section','','plan-recurring-unified-panels'),recurrence=$('section','','plan-recurring-unified-repeat'),current=$('section','','plan-recurring-unified-current');
 const heading=(symbol,title)=>{const h=$('h4');h.append($('span',symbol,'plan-recurring-unified-panel-icon'),$('span',title));return h;};
 recurrence.append(heading('↻','Repetición'),$('strong',rule,'plan-recurring-unified-rule'),repeatGraphic(t.repeat_kind||'none',t.scheduled_on||t.repeat_anchor),$('small',t.repeat_until?'Hasta '+human(t.repeat_until,{day:'numeric',month:'long',year:'numeric'}):'Sin fecha límite'));
 const date=$('div','','plan-recurring-unified-date');if(t.scheduled_on){date.append($('strong',String(Number(t.scheduled_on.slice(8,10)))), $('span',human(t.scheduled_on,{weekday:'long',month:'long',year:'numeric'})));}else date.append($('span','Por distribuir'));
 current.append(heading('▦','Tarea actual'),$('small',t.scheduled_on&&t.scheduled_on>=today()&&t.repeat_kind!=='none'?'Próxima ocurrencia':'Fecha de la tarea'),date,$('small','Estado · '+(labels[t.status]||t.status)), $('small','Prioridad · '+(priorities[t.priority]||'Sin prioridad')));
 panels.append(recurrence,current);
 body.append(hero,panels);
}
const requirementOptions=[['any','Obligatoria · cualquier modalidad'],['photo','Obligatoria · fotografía'],['document','Obligatoria · documento o enlace'],['written','Obligatoria · constancia escrita']];
const budgetTaskLabels={chief_pending:'Pendiente de aprobación',manager_pending:'Pendiente de aprobación',approved:'Aprobada',rejected:'Rechazada'};
function taskEvidenceTime(value){try{return new Intl.DateTimeFormat('es-CU',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Havana'}).format(new Date(value));}catch{return '';}}
function openTaskEvidence(t,e){void (async()=>{try{const d=await rpc('work_plan_evidence_content',{p_task:t.id,p_id:e.id});if(!d)throw Error('Evidencia no disponible');const popup=taskDialog(d.name,'plan-evidence-view');if(d.kind==='photo'&&/^data:image\/jpeg;base64,/.test(d.content)){const img=$('img');img.src=d.content;img.alt=d.name;popup.body.append(img);}else if(d.kind==='document'&&/^data:application\/pdf;base64,/.test(d.content)){const binary=atob(d.content.split(',')[1]),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const a=$('a','Descargar PDF','plan-primary');a.href=url;a.download=d.name.endsWith('.pdf')?d.name:d.name+'.pdf';popup.body.append(a);popup.dialog.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});}else if(d.kind==='link'&&/^https?:\/\//i.test(d.content)){const a=$('a',d.content,'plan-task-source');a.href=d.content;a.target='_blank';a.rel='noopener noreferrer';popup.body.append(a);}else popup.body.append($('p',d.content,'plan-task-description'));popup.body.append($('small',taskEvidenceTime(e.created_at),'plan-muted'));popup.dialog.showModal();}catch(err){message.textContent=err.message;}})();}
function taskEvidenceEditor(t,type){
 modal(type==='photo'?'Evidencia fotográfica':type==='document'?'Documento o enlace':'Constancia escrita',form=>{
  const rows=[],status=$('p','','plan-message');let preparing=Promise.resolve(),problem=null;
  if(type==='photo'){
   const preview=$('div','','plan-evidence-previews'),controls=$('div','','plan-evidence-actions');const gallery=$('input'),camera=$('input');for(const input of [gallery,camera]){input.type='file';input.accept='image/*';input.hidden=true;}gallery.multiple=true;camera.setAttribute('capture','environment');
   const render=()=>{preview.replaceChildren();for(const row of rows){const item=$('div','','plan-evidence-thumb'),img=$('img');img.src=row.content;img.alt=row.name;item.append(img,btn('×','plan-secondary',()=>{if(!busy){rows.splice(rows.indexOf(row),1);render();}}));preview.append(item);}if(!rows.length)preview.append($('small','Sin fotografías','plan-muted'));};render();
   const pick=files=>{if(!files.length)return;problem=null;status.textContent='Preparando fotografías…';preparing=preparing.then(async()=>{try{for(const file of files){if(rows.length>=10)throw Error('Máximo 10 fotos por envío.');const content=await prepareTaskReferencePhoto(file);rows.push({id:crypto.randomUUID(),kind:'photo',name:String(file.name||'Fotografía').slice(0,180),content});}status.textContent=rows.length+' fotografías listas.';}catch(e){problem=e;status.textContent=e.message;}finally{render();}});};for(const input of [gallery,camera])input.onchange=()=>{pick([...input.files]);input.value='';};controls.append(btn('▧ Galería','plan-secondary',()=>gallery.click()),btn('▣ Tomar foto','plan-secondary',()=>camera.click()));form.append(preview,controls,gallery,camera,status);
  }else if(type==='document'){
   const mode=field(form,'Tipo',select([['link','Enlace'],['document','Documento PDF']], 'link')),name=field(form,'Nombre',$('input')),link=field(form,'Enlace',$('input')),file=field(form,'Archivo PDF',$('input'));name.maxLength=180;name.required=true;link.type='url';file.type='file';file.accept='application/pdf,.pdf';const sync=()=>{link.parentElement.hidden=mode.value!=='link';file.parentElement.hidden=mode.value!=='document';};mode.onchange=sync;sync();let previous=null;return async()=>{let content;if(mode.value==='link'){content=link.value.trim();if(!/^https?:\/\/\S+$/i.test(content))throw Error('Introduce un enlace http o https válido.');}else{const f=file.files?.[0];if(!f||f.size>2*1024*1024)throw Error('Selecciona un PDF de hasta 2 MB.');content=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).replace(/^data:[^,]*,/, 'data:application/pdf;base64,'));reader.onerror=reject;reader.readAsDataURL(f);});if(!content.startsWith('data:application/pdf;base64,JVBERi0'))throw Error('El archivo no es un PDF válido.');}const row={kind:mode.value,name:name.value.trim(),content};const signature=JSON.stringify(row);if(previous?.signature!==signature)previous={signature,id:crypto.randomUUID()};await rpc('work_plan_evidence_add',{p_task:t.id,p_id:previous.id,p_kind:row.kind,p_name:row.name,p_content:row.content});};
  }else{const note=field(form,'¿Qué trabajo realizaste?',$('textarea'));note.rows=5;note.required=true;note.maxLength=3000;let previous=null;return async()=>{const content=note.value.trim();if(!content)throw Error('Escribe una constancia.');if(previous?.content!==content)previous={content,id:crypto.randomUUID()};await rpc('work_plan_evidence_add',{p_task:t.id,p_id:previous.id,p_kind:'written',p_name:'Constancia escrita',p_content:content});};}
  return async()=>{await preparing;if(problem&&!rows.length)throw problem;if(!rows.length)throw Error('Añade al menos una fotografía.');for(const e of rows)await rpc('work_plan_evidence_add',{p_task:t.id,p_id:e.id,p_kind:e.kind,p_name:e.name,p_content:e.content});};
 });
}
function openTaskBudget(t,requestId){const popup=taskDialog('Solicitud de presupuesto','plan-bar-budget-dialog'),frame=$('iframe');frame.title='Solicitud de presupuesto';frame.src=requestId?'/inventario-presupuesto.html?request='+encodeURIComponent(requestId):'/inventario-presupuesto.html?plan_task='+encodeURIComponent(t.id);popup.body.append(frame);const receive=e=>{if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.type!=='plan-budget-return'||e.data.task!==t.id)return;if(e.data.submitted&&window.parent!==window)window.parent.postMessage({type:'purchase-budget-changed'},location.origin);popup.dialog.close();};window.addEventListener('message',receive);popup.dialog.addEventListener('close',()=>{window.removeEventListener('message',receive);void load();},{once:true});popup.dialog.showModal();}
const budgetRequirementOptions=[['null','Por definir'],['false','No requerida'],['true','Requerida']];
const budgetRequirementValue=value=>value==='null'?null:value==='true';
function editBudgetRequirement(t,info){modal('¿Requiere presupuesto?',form=>{form.append($('p','Define si necesitas adquirir materiales o contratar un servicio para realizar esta tarea.','plan-note'));const budget=field(form,'Solicitud de presupuesto',select(budgetRequirementOptions,String(info.budget_required)));return ()=>rpc('work_plan_budget_requirement',{p_task:t.id,p_budget:budgetRequirementValue(budget.value)});});}
function completionConfiguration(t,info){modal('Requisitos de realización',form=>{const requirement=field(form,'Evidencia',select(requirementOptions,info.requirement)),budget=field(form,'¿Requiere presupuesto?',select(budgetRequirementOptions,String(info.budget_required)));return ()=>rpc('work_plan_completion_config',{p_task:t.id,p_requirement:requirement.value,p_budget:budgetRequirementValue(budget.value)});});}
function mountTaskCompletion(body,t,p){const timeline=$('section','','plan-completion-timeline'),budget=$('section','','plan-completion-step'),evidence=$('section','','plan-completion-step');const detail=$('section','','plan-completion-step plan-completion-detail');detail.append($('strong','Detalle de la tarea'),$('small',t.title,'plan-completion-hint'));timeline.append(detail,budget,evidence);body.append(timeline);const editable=(p.is_self||p.can_manage)&&!['done','cancelled','deleted'].includes(t.status);const loadInfo=async()=>{budget.replaceChildren($('p','Consultando presupuesto…','plan-muted'));evidence.replaceChildren($('p','Consultando evidencias…','plan-muted'));try{const info=await rpc('work_plan_completion_detail',{p_task:t.id});if(!timeline.isConnected)return;if(editable&&(!info.requirement||['optional','none'].includes(info.requirement)))info.requirement='any';budget.replaceChildren();evidence.replaceChildren();const latest=info.budgets[0],stage=latest?budgetTaskLabels[latest.status]||latest.status:info.budget_required===null?'Por definir':info.budget_required?'Pendiente de solicitar':'No requerida';const budgetHead=btn('','plan-completion-budget',()=>{if(busy)return;const pop=taskDialog('Solicitud de presupuesto','plan-priority-dialog');pop.body.append($('p',stage,'plan-note'));for(const entry of info.budgets)pop.body.append(btn(budgetTaskLabels[entry.status]+' · '+entry.product,'plan-secondary',()=>openTaskBudget(t,entry.id)));if(editable&&!info.budgets.length)pop.body.append(btn('Definir requisito de presupuesto','plan-secondary',()=>{pop.dialog.close();editBudgetRequirement(t,info);}));if(editable&&info.budget_required&&info.can_request&&!info.budgets.some(b=>['chief_pending','manager_pending','approved'].includes(b.status)))pop.body.append(btn('Solicitar presupuesto','plan-primary',()=>{pop.dialog.close();openTaskBudget(t); }));pop.dialog.showModal();});const badge=$('span',stage,'plan-completion-badge');badge.dataset.tone=latest?.status|| (info.budget_required===null?'undefined':info.budget_required?'required':'none');budgetHead.append($('span','▤','plan-completion-symbol'),$('strong','Solicitud de presupuesto'),badge,$('span','›','plan-completion-chevron'));budget.append(budgetHead,$('small',latest?latest.product:info.budget_required===null?'Comprueba si necesitas comprar materiales o contratar un servicio.':info.budget_required?'Genera una solicitud vinculada a esta tarea.':'No se requiere una compra para realizar esta tarea.','plan-completion-hint'));
  const heading=$('div','','plan-completion-evidence-head');heading.append($('strong','Evidencia de realización'),$('span',requirementOptions.find(x=>x[0]===info.requirement)?.[1]||'Opcional','plan-completion-badge'));if(editable&&info.can_configure)heading.append(btn('✎','plan-task-text-edit',()=>completionConfiguration(t,info)));evidence.append(heading,$('small',info.evidence.length?info.evidence.length+' evidencia(s) registradas':info.requirement==='none'?'Esta tarea no requiere evidencia.':'Adjunta la evidencia del trabajo realizado.','plan-completion-hint'));
  for(const e of info.evidence){const actor=data.people.find(x=>x.user_id===e.created_by)?.full_name|| (e.created_by===t.worker_id?p.full_name:'Usuario registrado');const item=btn('','plan-evidence-record',()=>openTaskEvidence(t,e));const text=$('span');text.append($('strong',e.name),$('small',actor+' · '+taskEvidenceTime(e.created_at)));item.append($('span',({photo:'▧',document:'▤',link:'↗',written:'≡'})[e.kind]),text,$('span','›'));evidence.append(item);}
  if(editable&&info.requirement!=='none'){const actions=$('div','','plan-evidence-actions');for(const [kind,icon,label] of [['photo','▧','Fotografía'],['document','↗','Documento o enlace'],['written','≡','Constancia escrita']]){const b=btn('','plan-evidence-action',()=>taskEvidenceEditor(t,kind));b.append($('span',icon),$('strong',label));actions.append(b);}evidence.append(actions);}
 }catch(err){if(timeline.isConnected){budget.replaceChildren($('p','No se pudieron consultar los requisitos.','plan-message'),btn('Reintentar','plan-secondary',loadInfo));evidence.replaceChildren();}}};void loadInfo();}
function renderTaskMenu(dialog,body,t,p){
 dialog.dataset.taskId=t.id;dialog.dataset.taskWeek=t.week_start;body.replaceChildren();const redesigned=!t.area_debt_id&&!t.equipment_incident_id&&!t.bar_restock&&dialog.dataset.recurringView!=='1';dialog.classList.toggle('plan-task-detail-b2',redesigned);
 const unified=dialog.dataset.recurringView==='1';
 const canEditText=!t.area_debt_id&&!t.bar_restock&&(p.can_manage||(p.is_self&&selfPlanRoles.includes(p.role_code)))&&!['done','cancelled','deleted'].includes(t.status);
 if(t.area_debt_id){const debt=$('div','','plan-incident-block');debt.append(taskOriginIcon(t),$('h3',t.title,'plan-task-menu-title'),$('p',t.description||'','plan-task-description'),btn('Abrir deuda del área','plan-primary',()=>openAreaDebtTask(t)));body.append(debt);}
 else if(t.equipment_incident_id){renderIncidentTask(body,t,p,canEditText);}
 else if(unified){renderRecurringTaskHeader(body,t,p,canEditText);}
 else{
  const textHeader=$('div','','plan-task-text-heading');textHeader.append(taskOriginIcon(t),$('h3',t.title,'plan-task-menu-title'));
  if(canEditText){const editText=btn('✎','plan-task-text-edit',()=>editTaskText(t));editText.setAttribute('aria-label','Editar texto de la tarea');editText.title='Editar título e indicaciones';textHeader.append(editText);}
  const taskHeader=redesigned?$('section','','plan-task-header-c'):body;if(redesigned)body.append(taskHeader);taskHeader.append(textHeader);
  const meta=$('div','','plan-card-tags');meta.dataset.priority=t.priority;meta.dataset.status=t.status;meta.append($('span',priorities[t.priority],'plan-priority-tag'),$('span',labels[t.status],'plan-status-tag'));appendMissed(meta,t);taskHeader.append(meta);
  if(t.equipment_item_id){const image=$('img');image.alt='Fotografía del equipo';image.className='plan-incident-photo';void rpc('equipment_thumbnails',{p_ids:[t.equipment_item_id]}).then(async rows=>{let photo=rows?.[0]?.photo;if(!photo){const originals=await rpc('equipment_photos',{p_ids:[t.equipment_item_id]});photo=originals?.[0]?.photo;}if(photo&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo)&&textHeader.isConnected){image.src=photo;body.prepend(image);}}).catch(()=>{});}
  if(t.bar_restock)mountBarRestock(dialog,body,t);else if(t.description){if(redesigned){const source=t.description.match(/https?:\/\/(?:app\.)?notion\.(?:com|so)\/[^\s]+/i);if(source){const a=$('a','↗ Ver origen en Notion','plan-task-source');a.href=source[0];a.target='_blank';a.rel='noopener noreferrer';meta.append(a);}}else body.append($('p',t.description,'plan-task-description'));const incidentLinks=t.description.match(/\/equipamiento\.html\?view=(?:incidents&incident|items&item)=[0-9a-f-]{36}/g)||[];for(const link of incidentLinks){const a=$('a',link.includes('incident=')?'Abrir incidencia':'Ver ficha del equipo','plan-card-tags');a.href=link;a.target='_blank';a.rel='noopener';body.append(a);}}
 }
 if(t.progress_note&&!redesigned)body.append($('p',t.progress_note,'plan-note'));
 const photoSlot=$('div','','plan-task-reference-photo');body.append(photoSlot);
 void rpc('work_plan_task_photo',{p_id:t.id}).then(photo=>{
  if(!photoSlot.isConnected||typeof photo!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo))return;
  const image=$('img');image.alt='Fotografía de referencia de la tarea';image.src=photo;
  const open=btn('','plan-task-reference-open',()=>{const view=$('dialog','','plan-task-reference-view'),large=$('img'),close=btn('Cerrar','',()=>view.close());large.src=photo;large.alt=image.alt;view.append(large,close);document.body.append(view);view.addEventListener('close',()=>view.remove());view.showModal();});open.setAttribute('aria-label','Ampliar fotografía de referencia');open.append(image,$('span','Ampliar fotografía'));photoSlot.append($('small','Fotografía de referencia'),open);
 }).catch(()=>{});

 const menu=$('div','','plan-task-menu'),extras=$('div','','plan-task-extra-actions');if(redesigned)menu.classList.add('plan-task-readouts');const action=(icon,title,value,fn)=>{const separate=redesigned&&['Asignado a','Editar tarea'].includes(title);const b=btn('',redesigned?'plan-task-readout':'plan-task-menu-item',e=>{if(!busy)fn(e.currentTarget);});if(title==='Prioridad')b.setAttribute('aria-haspopup','menu');const copy=$('span');copy.append($('strong',title),$('small',value));b.append($('span',icon,'plan-task-menu-icon'),copy,$('span','›','plan-card-chevron'));(separate?extras:menu).append(b);};
 const editable=(p.is_self||p.can_manage)&&!['done','cancelled','deleted'].includes(t.status);
 if(!t.area_debt_id&&!t.bar_restock&&!t.equipment_incident_id&&assignmentPeople(t).length>1)action('♙','Asignado a',assignmentRole(p),()=>editTaskAssignee(t));
 if(redesigned||editable&&(p.can_manage||selfPlanRoles.includes(p.role_code))){action('⚑','Prioridad',priorities[t.priority],anchor=>editTaskPriority(t,anchor));if(!editable||!(p.can_manage||selfPlanRoles.includes(p.role_code)))menu.lastElementChild.disabled=true;}
 if(editable||redesigned){action('▦','Fecha',t.scheduled_on?human(workDaysByTask.get(t)||t.scheduled_on,{day:'numeric',month:'short',year:'numeric'}):'Por distribuir',anchor=>editTaskDate(t,false,anchor));if(!editable)menu.lastElementChild.disabled=true;}
 if(redesigned||!t.area_debt_id&&!['cancelled','deleted'].includes(t.status)&&(p.is_self||p.can_manage)){action('✓',redesigned?'Estado':'Estado y observación',labels[t.status],()=>progress(t,p));if(!(p.is_self||p.can_manage)||['cancelled','deleted'].includes(t.status))menu.lastElementChild.disabled=true;}
 if(redesigned||!t.area_debt_id&&!t.bar_restock&&!t.equipment_incident_id&&editable&&canConfigureTask(p)){
  const schedule=[t.start_time?t.start_time.slice(0,5)+(t.end_time?' – '+t.end_time.slice(0,5):''):'Sin horario',t.reminder_minutes==null?'Sin aviso':t.reminder_minutes===0?'A la hora de inicio':t.reminder_minutes+' min antes'];
  if(!unified)schedule.push(repeatRuleLabel(t.repeat_kind||'none',t.repeat_interval,t.repeat_anchor||t.scheduled_on));
  action('◷',redesigned?'Horario':unified?'Horario y avisos':'Horario, alarma y repetición',schedule.join(' · '),()=>configure(t,unified));if(!editable||!canConfigureTask(p))menu.lastElementChild.disabled=true;
 }
 if(unified&&editable&&repeatAllowed(t)){action('↻','Repetición','Editar frecuencia',anchor=>editTaskDate(t,true,anchor));menu.lastElementChild.classList.add('plan-recurring-repeat-action');}
 if(!unified&&!t.bar_restock&&canEditTask(p,t)&&!['cancelled','deleted'].includes(t.status))action('✎','Editar tarea','Título, prioridad e indicaciones',()=>edit(t));
 if((t.area_debt_id||t.equipment_incident_id||unified)&&menu.childElementCount)body.append($('h3','Gestión de tarea','plan-task-management-heading'));body.append(menu);if(redesigned){if(extras.childElementCount)body.append(extras);const obs=$('details','','plan-task-observations');obs.append($('summary','Observaciones y avances'));const desc=(t.description||'').replace(/(?:Origen:\s*)?https?:\/\/(?:app\.)?notion\.(?:com|so)\/[^\s]+/i,'').trim();if(desc)obs.append($('p',desc,'plan-task-description'));if(t.progress_note)obs.append($('p',t.progress_note,'plan-note'));if(!desc&&!t.progress_note)obs.append($('p','Sin observaciones','plan-muted'));body.append(obs);mountTaskCompletion(body,t,p);}else if(!t.area_debt_id&&!t.equipment_incident_id&&!t.bar_restock)mountTaskCompletion(body,t,p);if(editable&&t.area_debt_id){body.append($('p','La tarea se completa automáticamente al registrar el cobro total o la recepción firmada en Deudas del área.','plan-note'));}else if(editable&&t.equipment_incident_id){body.append($('p','Completa esta tarea resolviendo su obligación en Incidencias.','plan-note'));}else if(editable){const result=$('p','','plan-message');result.setAttribute('role','status');const done=btn('✓ Completar tarea','plan-primary plan-complete-task',async()=>{if(busy)return;busy=true;done.disabled=true;result.textContent='Guardando…';try{await rpc('work_plan_status',{p_id:t.id,p_status:'done',p_note:t.progress_note||'',p_expected:t.revision});dialog.close();await load();}catch(e){result.textContent=e.message;}finally{busy=false;done.disabled=false;}});body.append(done,result);}
}
async function refreshOpenTaskMenus(){
 for(const dialog of document.querySelectorAll('.plan-task-menu-dialog[open]')){
  if(dialog.dataset.incidentMode==='1'||dialog.dataset.recurringEditing==='1')continue;
  const id=dialog.dataset.taskId;let task=[...(data.global||[]),...calendarTasks,...data.tasks,...(data.weekly_done||[]),...(data.recurring||[])].find(t=>t.id===id);
  if(!task&&dialog.dataset.taskWeek){try{const result=await rpc('work_plan_week',{p_from:dialog.dataset.taskWeek,p_to:dialog.dataset.taskWeek});task=(result.tasks||[]).find(t=>t.id===id);}catch{}}
  if(!dialog.open)continue;const p=data.people.find(x=>x.user_id===task?.worker_id);
  if(task&&p)renderTaskMenu(dialog,dialog.querySelector('.plan-popup-body'),task,p);
  else{const body=dialog.querySelector('.plan-popup-body');body.replaceChildren($('p','La tarea ya no está disponible en este plan.','plan-muted'));}
 }
}
function priorityFlagIcon(key,cls='plan-priority-flag'){
 const flag=$('span','',cls+' plan-priority-vector');flag.setAttribute('aria-hidden','true');
 const shape=key==='none'?'<path d="M5 4h14l-3.4 4.8 3.4 4.7H5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>':'<path d="M5 3.7h13.7c.8 0 1.1.6.7 1.2l-3.2 4 3.2 4c.4.6.1 1.2-.7 1.2H5Z" fill="currentColor"/>';
 flag.innerHTML='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 3.5V21" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'+shape+'</svg>';return flag;
}
function paintPriorityOption(option,key,selected){
 option.dataset.priority=key;option.setAttribute('aria-pressed',String(selected));const flag=priorityFlagIcon(key);option.append(flag,$('span',key==='urgent'||key==='none'?priorities[key]:'Prioridad '+priorities[key].toLowerCase()),$('span',selected?'✓':'','plan-priority-check'));
}
function priorityField(form,initial){
 const fieldWrapper=$('div','','plan-priority-field'),value=$('input');value.type='hidden';value.value=initial;
 fieldWrapper.append($('span','Prioridad','plan-priority-field-label'),value);
 const trigger=btn('','plan-priority-choice plan-priority-trigger',e=>showPriorityBubble(e.currentTarget,value.value,key=>{value.value=key;paint();form.saveDraft?.();}));trigger.setAttribute('aria-haspopup','menu');
 function paint(){trigger.replaceChildren();paintPriorityOption(trigger,value.value,false);if(form.classList.contains('plan-create-form'))trigger.children[1].textContent=priorities[value.value];trigger.removeAttribute('aria-pressed');trigger.lastElementChild.textContent='⌄';trigger.setAttribute('aria-label','Prioridad: '+priorities[value.value]);}
 value.restorePriority=key=>{value.value=key;paint();};paint();fieldWrapper.append(trigger);form.append(fieldWrapper);return value;
}
const statusIcons={pending:'◷',in_progress:'↻',done:'✓',cancelled:'×',deleted:'🗑︎'},statusNames={pending:'Pendiente',in_progress:'En proceso',done:'Completada',cancelled:'Cancelada',deleted:'Eliminada'};
function editTaskStatus(t,anchor){
 showPriorityBubble(anchor,t.status,key=>rpc('work_plan_status',{p_id:t.id,p_status:key,p_note:t.progress_note||'',p_expected:t.revision}),true,'status');
}
// Compact priority picker: anchored to the invoking control, including in task dialogs.
let priorityBubble=null,closingPriorityBubble=null,priorityLensSerial=0,priorityLastDirection=null;
function priorityBubbleGeometry(rect,width,height,viewportWidth,viewportHeight,preferred=null,previous=null){
 const margin=8,gap=7,order=['down','left','up','right'];
 const clamp=(value,size,limit)=>Math.max(margin,Math.min(limit-size-margin,value));
 const alignX=rect.right-width,alignY=(rect.top+rect.bottom-height)/2;
 const candidates={
  down:{left:alignX,top:rect.bottom+gap,free:viewportHeight-rect.bottom-gap-margin,need:height},
  left:{left:rect.left-width-gap,top:alignY,free:rect.left-gap-margin,need:width},
  up:{left:alignX,top:rect.top-height-gap,free:rect.top-gap-margin,need:height},
  right:{left:rect.right+gap,top:alignY,free:viewportWidth-rect.right-gap-margin,need:width}
 };
 const fits=order.filter(key=>candidates[key].free>=candidates[key].need);
 // Cycle among the directions that can fully fit. A currently open menu keeps
 // its direction on resize/scroll unless it would no longer fit.
 const start=(order.indexOf(previous)+1)%order.length;
 const rotated=order.slice(start).concat(order.slice(0,start));
 const direction=fits.includes(preferred)?preferred:rotated.find(key=>fits.includes(key))||
  order.slice().sort((a,b)=>candidates[b].free/candidates[b].need-candidates[a].free/candidates[a].need)[0];
 const p=candidates[direction];
 return {left:clamp(p.left,width,viewportWidth),top:clamp(p.top,height,viewportHeight),above:direction==='up',direction};
}
// Animate a single travelling glass surface in real pixel dimensions. The button
// lends its surface to the menu; the menu's content is revealed inside that surface.
// Eight cubic segments keep the silhouette continuous while its neck stretches,
// releases, swells into a drop and finally settles into a rounded menu.
function priorityLiquidPath(w,h,nodes,ox=0,oy=0,radius=23){
 const clamp=n=>Math.max(0,Math.min(1,n));
 const coord=(x,y)=>(ox+x*w).toFixed(2)+' '+(oy+y*h).toFixed(2);
 if(!nodes){
  const rx=Math.min(.5,radius/w),ry=Math.min(.5,radius/h),k=.55228475;
  const c=(a,b,d)=>' C '+coord(...a)+' '+coord(...b)+' '+coord(...d);
  const n=[[rx,0],[1-rx,0],[1,ry],[1,1-ry],[1-rx,1],[rx,1],[0,1-ry],[0,ry]];
  return 'path("M '+coord(...n[0])+c(n[0],n[1],n[1])+c([1-rx+k*rx,0],[1,ry-k*ry],n[2])+c(n[2],n[3],n[3])+c([1,1-ry+k*ry],[1-rx+k*rx,1],n[4])+c(n[4],n[5],n[5])+c([rx-k*rx,1],[0,1-ry+k*ry],n[6])+c(n[6],n[7],n[7])+c([0,ry-k*ry],[rx-k*rx,0],n[0])+' Z")';
 }
 const m=nodes.length;let d='M '+coord(...nodes[0]);
 for(let i=0;i<m;i++){
  const prev=nodes[(i+m-1)%m],p=nodes[i],q=nodes[(i+1)%m],next=nodes[(i+2)%m],t=.18;
  d+=' C '+coord(clamp(p[0]+(q[0]-prev[0])*t),clamp(p[1]+(q[1]-prev[1])*t))+' '+coord(clamp(q[0]-(next[0]-p[0])*t),clamp(q[1]-(next[1]-p[1])*t))+' '+coord(...q);
 }
 return 'path("'+d+' Z")';
}
function priorityTravelFrames(rect,width,height,pos){
 const w=Math.max(24,rect.width),h=Math.max(22,rect.height);
 const x=rect.left+(rect.width-w)/2-pos.left,y=rect.top+(rect.height-h)/2-pos.top;
 const ax=x+w/2,ay=y+h/2,cx=width/2,cy=height/2,dx=cx-ax,dy=cy-ay;
 const direction=pos.direction||(dy<0?'up':'down'),side=direction==='left'||direction==='right';
 const drop=Math.min(width*.63,Math.max(58,w*.73));
 const directional=nodes=>{
  if(direction==='up')return [5,4,3,2,1,0,7,6].map(i=>[nodes[i][0],1-nodes[i][1]]);
  if(direction==='right')return [2,3,4,5,6,7,0,1].map(i=>[nodes[i][1],1-nodes[i][0]]);
  if(direction==='left')return [6,7,0,1,2,3,4,5].map(i=>[1-nodes[i][1],nodes[i][0]]);
  return nodes;
 };
 const stage=(offset,progress,bw,bh,nodes)=>({offset,x:ax+dx*progress-bw/2,y:ay+dy*progress-bh/2,w:bw,h:bh,nodes:directional(nodes)});
 const points=[
  {offset:0,x,y,w,h,radius:Math.min(w,h)/2},
  stage(.12,.06,side?Math.max(w*1.04,h*1.65):Math.max(32,w*.87),side?Math.max(30,h*.87):h*1.52,[[.30,.04],[.63,.02],[.72,.22],[.98,.59],[.80,.95],[.30,.97],[.03,.68],[.24,.27]]),
  stage(.25,.21,side?drop*1.32:drop*.72,side?drop*.72:drop*1.32,[[.39,.015],[.57,.045],[.59,.31],[.96,.59],[.78,.97],[.27,.96],[.04,.67],[.24,.30]]),
  stage(.40,.42,side?drop*1.13:drop*.98,side?drop*.98:drop*1.13,[[.34,.02],[.61,.07],[.78,.24],[.98,.64],[.73,.96],[.29,.98],[.03,.69],[.14,.29]]),
  stage(.56,.65,pos.large?Math.max(drop*1.32,width*.48):drop*1.32,pos.large?Math.max(drop*1.42,height*.46):Math.min(height*.82,drop*1.42),[[.22,.06],[.64,.02],[.93,.23],[.97,.67],[.77,.94],[.31,.98],[.04,.72],[.07,.33]]),
  stage(.73,.87,width*.94,height*.88,[[.18,.04],[.72,.02],[.95,.19],[.99,.70],[.85,.96],[.24,.99],[.02,.77],[.04,.24]]),
  stage(.89,1,width+2,height+2,[[.14,.02],[.85,.01],[.99,.15],[.98,.85],[.86,.99],[.13,.98],[.01,.84],[.02,.16]]),
  {offset:1,x:0,y:0,w:width,h:height,radius:pos.radius||23}
 ];
 return points.map((p,i)=>({offset:p.offset,
  shape:priorityLiquidPath(p.w,p.h,p.nodes,p.x,p.y,p.radius).slice(6,-2),
  content:priorityLiquidPath(p.w,p.h,p.nodes,p.x-6,p.y-6,p.radius),
  opacity:[0,0,0,0,.24,.80,1,1][i]}));
}
// Paint real SVG geometry synchronously before revealing the panel. Unlike an
// animated CSS box, this layer literally has no rectangular background to flash.
function priorityInterpolatePath(a,b,t){
 const numbers=/-?\d+(?:\.\d+)?/g,values=b.match(numbers).map(Number);let i=0;
 return a.replace(numbers,n=>(Number(n)+(values[i++]-Number(n))*t).toFixed(2));
}
function paintPriorityTravel(p,progress){
 const frames=p.frames;let i=0;while(i<frames.length-2&&progress>frames[i+1].offset)i++;
 const a=frames[i],b=frames[i+1],t=Math.max(0,Math.min(1,(progress-a.offset)/(b.offset-a.offset)));
 p.travelProgress=progress;p.travelShape.setAttribute('d',priorityInterpolatePath(a.shape,b.shape,t));
 const opacity=a.opacity+(b.opacity-a.opacity)*t;
 p.choices.style.opacity=String(opacity);
 p.choices.style.clipPath=priorityInterpolatePath(a.content,b.content,t);
 p.choices.style.pointerEvents=progress>.90?'':'none';
}
function planBubbleDuration(state,closing){
 return closing?380:state.panel.dataset.kind==='priority'?320:390;
}
function playPriorityTravel(p,closing){
 if(!p.frames||!p.travelShape||window.matchMedia('(prefers-reduced-motion:reduce)').matches)return false;
 cancelAnimationFrame(p.travelRaf||0);
 const from=closing?(p.travelProgress??1):0,to=closing?0:1;
 // First frame painted before exposing the travelling layer; never reveal the
 // already-sized menu at its destination during the motion.
 paintPriorityTravel(p,from);p.panel.setAttribute('data-priority-motion','');
 const duration=Math.max(100,planBubbleDuration(p,closing)*Math.abs(to-from)),start=performance.now();
 function tick(now){
  if(!p.panel.isConnected)return;
  const t=Math.min(1,Math.max(0,(now-start)/duration)),eased=closing?t*t*(3-2*t):t<.55?t*.95:t*.95+.05*((t-.55)/.45);
  paintPriorityTravel(p,from+(to-from)*eased);
  if(t<1){p.travelRaf=requestAnimationFrame(tick);return;}
  p.travelRaf=0;
  if(closing){if(closingPriorityBubble===p)finishClosingPriorityBubble();}
  else if(priorityBubble===p){p.choices.style.opacity='';p.choices.style.clipPath='';p.choices.style.pointerEvents='';p.panel.removeAttribute('data-priority-motion');}
 }
 animatePriorityRefraction(p,closing);p.travelRaf=requestAnimationFrame(tick);return true;
}
function positionPriorityBubble(){
 const p=priorityBubble;if(!p)return;
 if(!p.anchor.isConnected||!p.anchor.getClientRects().length){closePriorityBubble(false,p,true);return;}
 const rect=p.anchor.getBoundingClientRect(),panel=p.panel;
 if(rect.bottom<0||rect.top>window.innerHeight||rect.right<0||rect.left>window.innerWidth){closePriorityBubble(false,p,true);return;}
 const width=panel.offsetWidth,height=panel.offsetHeight,pos=priorityBubbleGeometry(rect,width,height,window.innerWidth,window.innerHeight,p.direction,priorityLastDirection);
 p.direction=pos.direction;panel.style.left=pos.left+'px';panel.style.top=pos.top+'px';panel.dataset.above=String(pos.above);panel.dataset.direction=pos.direction;
 p.frames=priorityTravelFrames(rect,width,height,pos);
 if(!p.opened){
  p.opened=true;priorityLastDirection=pos.direction;p.anchor.setAttribute('data-priority-liquid-origin','');playPriorityTravel(p,false);
 }
}
function animatePriorityRefraction(state,closing){
 if(!state.displacement||window.matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 const token=++state.refractionToken,duration=planBubbleDuration(state,closing),start=performance.now();
 function tick(now){
  if(token!==state.refractionToken||!state.panel.isConnected)return;
  const t=Math.max(0,Math.min(1,(now-start)/duration)),strength=closing?12*t*t:12*(1-t)*(1-t);
  state.displacement.setAttribute('scale',strength.toFixed(2));if(t<1)requestAnimationFrame(tick);
 }
 state.displacement.setAttribute('scale',closing?'0':'12');requestAnimationFrame(tick);
}
function finishClosingPriorityBubble(){
 const old=closingPriorityBubble;if(!old)return;closingPriorityBubble=null;clearTimeout(old.closeTimer);old.refractionToken++;cancelAnimationFrame(old.travelRaf||0);old.anchor.removeAttribute('data-priority-liquid-origin');
 if(typeof old.panel.hidePopover==='function'&&old.panel.matches(':popover-open')){try{old.panel.hidePopover();}catch(_){}}
 old.panel.remove();
}
function closePriorityBubble(restoreFocus=false,target=priorityBubble,immediate=false){
 if(!target||priorityBubble!==target)return;priorityBubble=null;finishClosingPriorityBubble();
 target.anchor.setAttribute('aria-expanded','false');target.anchor.removeAttribute('aria-controls');
 if(restoreFocus&&target.anchor.isConnected)target.anchor.focus({preventScroll:true});
 closingPriorityBubble=target;target.panel.removeAttribute('id');target.panel.setAttribute('aria-hidden','true');target.panel.style.pointerEvents='none';
 if(immediate||!target.panel.isConnected||!target.anchor.isConnected||window.matchMedia('(prefers-reduced-motion:reduce)').matches){finishClosingPriorityBubble();return;}
 if(!playPriorityTravel(target,true)){finishClosingPriorityBubble();return;}
 target.closeTimer=setTimeout(()=>{if(closingPriorityBubble===target)finishClosingPriorityBubble();},450);
}
function showPriorityBubble(anchor,current,apply,refresh=false,kind='priority'){
 if(busy||!anchor)return;
 if(priorityBubble?.anchor===anchor){closePriorityBubble(true);return;}
 closePriorityBubble(false);finishClosingPriorityBubble();
 const isStatus=kind==='status',keys=isStatus?['pending','in_progress','done','deleted']:['urgent','high','normal','low','none'];
 const panel=$('div','','plan-priority-bubble');panel.dataset.kind=kind;panel.setAttribute('role','menu');panel.setAttribute('aria-label',isStatus?'Estado':'Prioridad');panel.id='plan-priority-bubble';panel.style.visibility='hidden';
 // The site-wide cinematic theme also styles native popovers AND role=menu
 // with an opaque fill, blur and its own zoom. This shell is only a position/
 // accessibility container: enforce a paint-free shell before entering top layer.
 for(const [property,value] of Object.entries({
  background:'transparent','background-image':'none','box-shadow':'none','border':'0','outline':'0',
  'backdrop-filter':'none','-webkit-backdrop-filter':'none',filter:'none',
  animation:'none',transition:'none',scale:'1',translate:'none',transform:'none',opacity:'1'
 }))panel.style.setProperty(property,value,'important');
 const choices=$('div','','plan-priority-bubble-options'),result=$('p','','plan-priority-bubble-result');result.setAttribute('role','status');result.hidden=true;
 const state={anchor,panel,choices,pending:false,refractionToken:0};priorityBubble=state;anchor.setAttribute('aria-expanded','true');anchor.setAttribute('aria-controls',panel.id);
 for(const key of keys){
  const selected=key===current;
  const option=btn('','plan-priority-bubble-option',async()=>{
   if(state.pending||busy)return;
   if(selected){closePriorityBubble(true,state);return;}
   state.pending=true;if(refresh)busy=true;choices.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{await apply(key);closePriorityBubble(true,state);if(refresh)await load();}
   catch(e){if(priorityBubble===state){result.textContent=e.message||'No se pudo guardar.';result.hidden=false;positionPriorityBubble();}else message.textContent=e.message||(isStatus?'No se pudo guardar el estado.':'No se pudo guardar la prioridad.');}
   finally{state.pending=false;if(refresh)busy=false;choices.querySelectorAll('button').forEach(b=>b.disabled=false);}
  });
  option.dataset[isStatus?'status':'priority']=key;option.setAttribute('role','menuitemradio');option.setAttribute('aria-checked',String(selected));
  const icon=isStatus?$('span',statusIcons[key],'plan-state-menu-icon plan-state-bubble-icon'):priorityFlagIcon(key,'plan-priority-bubble-flag');icon.setAttribute('aria-hidden','true');if(isStatus)option.classList.add('plan-state-choice');
  const label=isStatus?(key==='deleted'?'Eliminar':statusNames[key]):priorities[key];option.append(icon,$('span',label),$('span',selected?'✓':'','plan-priority-bubble-check'));choices.append(option);
 }
 const bridge=$('span','','plan-priority-liquid-neck'),surface=$('span','','plan-priority-liquid-surface');bridge.setAttribute('aria-hidden','true');surface.setAttribute('aria-hidden','true');state.surface=surface;
 const lensId='plan-priority-lens-'+(++priorityLensSerial),lens=document.createElementNS('http://www.w3.org/2000/svg','svg');lens.setAttribute('aria-hidden','true');lens.setAttribute('width','0');lens.setAttribute('height','0');lens.style.cssText='position:absolute;width:0;height:0;pointer-events:none';
 lens.innerHTML='<defs><filter id="'+lensId+'" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".018 .027" numOctaves="1" seed="7" result="ripple"/><feDisplacementMap in="SourceGraphic" in2="ripple" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
 state.displacement=lens.querySelector('feDisplacementMap');panel.style.setProperty('--priority-lens-filter','url(#'+lensId+')');
 const travel=document.createElementNS('http://www.w3.org/2000/svg','svg');travel.setAttribute('class','plan-priority-travel-glass');travel.setAttribute('aria-hidden','true');
 travel.innerHTML='<defs><linearGradient id="'+lensId+'-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#333d49" stop-opacity=".54"/><stop offset=".46" stop-color="#151c25" stop-opacity=".60"/><stop offset="1" stop-color="#293542" stop-opacity=".55"/></linearGradient><linearGradient id="'+lensId+'-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".22" stop-color="#fff" stop-opacity=".12"/><stop offset=".52" stop-color="#fff" stop-opacity=".035"/><stop offset=".82" stop-color="#d7eaff" stop-opacity=".10"/><stop offset="1" stop-color="#e3efff" stop-opacity=".33"/></linearGradient></defs><path fill="url(#'+lensId+'-fill)" stroke="url(#'+lensId+'-light)" stroke-width=".95" stroke-linejoin="round"/>';
 state.travelShape=travel.querySelector('path');
 panel.append(bridge,surface,travel,choices,result,lens);const host=anchor.closest('dialog')||document.body;host.append(panel);
 if(typeof panel.showPopover==='function'){panel.setAttribute('popover','manual');try{panel.showPopover();}catch(_){panel.removeAttribute('popover');}}
 positionPriorityBubble();panel.style.visibility='visible';
 const first=choices.querySelector('[aria-checked="true"]')||choices.querySelector('button');first?.focus({preventScroll:true});
}
function editTaskPriority(t,anchor){showPriorityBubble(anchor,t.priority,key=>rpc('work_plan_priority',{p_id:t.id,p_priority:key,p_expected:t.revision}),true);}
document.addEventListener('pointerdown',e=>{const p=priorityBubble;if(p&&!p.panel.contains(e.target)&&!p.anchor.contains(e.target))closePriorityBubble(false);},true);
document.addEventListener('keydown',e=>{const p=priorityBubble;if(!p)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closePriorityBubble(true);return;}if(!p.panel.contains(e.target))return;const options=[...p.panel.querySelectorAll('[role=menuitemradio]:not(:disabled)')];if(!options.length)return;const index=options.indexOf(document.activeElement);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?options.length-1:(index+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;options[next].focus({preventScroll:true});}},true);
window.addEventListener('resize',positionPriorityBubble);window.addEventListener('scroll',positionPriorityBubble,true);

const repeats={none:'No se repite',daily:'Diariamente',weekly:'Semanalmente',monthly:'Mensualmente',monthly_last_weekday:'Último día de la semana del mes',yearly:'Anualmente',weekdays:'Lunes a viernes',workweek:'Lunes a sábado'};
function repeatWeekday(date){return date?new Intl.DateTimeFormat('es-CU',{timeZone:'UTC',weekday:'long'}).format(new Date(date+'T12:00:00Z')):'';}
function lastMatchingWeekday(date){const d=new Date(date+'T12:00:00Z'),last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0,12));last.setUTCDate(last.getUTCDate()-(last.getUTCDay()-d.getUTCDay()+7)%7);return last.toISOString().slice(0,10);}
function repeatRuleLabel(kind,interval=1,date=''){
 const day=repeatWeekday(date),n=Number(interval)||1,dom=date?Number(date.slice(8,10)):null;
 if(kind==='monthly_last_weekday')return (day?'Último '+day:'Último día elegido')+(n===1?' de cada mes':' cada '+n+' meses');
 if(kind==='daily')return n===1?'Todos los días':'Cada '+n+' días';
 if(kind==='weekly')return (n===1?'Cada semana':'Cada '+n+' semanas')+(day?' · '+day:'');
 if(kind==='monthly')return (n===1?'Cada mes':'Cada '+n+' meses')+(dom?' · día '+dom:'');
 if(kind==='yearly')return (n===1?'Cada año':'Cada '+n+' años')+(date?' · '+human(date,{day:'numeric',month:'short'}):'');
 return repeats[kind]||repeats.none;
}
function repeatAllowed(t){const p=data.people.find(x=>x.user_id===t.worker_id);return !!p&&canConfigureTask(p)&&!t.area_debt_id&&!t.bar_restock&&!t.equipment_incident_id&&(!t.repeat_kind||t.repeat_kind==='none'||(data.recurring||[]).some(x=>x.id===t.id));}
// Small calendar illustrations explain the repetition without changing the underlying rule.
function repeatGraphic(key,date){
 const visual=$('span','','plan-repeat-graphic');visual.setAttribute('aria-hidden','true');visual.dataset.kind=key;
 if(['daily','weekly','weekdays','workweek'].includes(key)){
  const weekday=date?(new Date(date+'T12:00:00Z').getUTCDay()+6)%7:-1;
  const days=$('span','','plan-repeat-week-strip');for(const [index,label] of ['L','M','X','J','V','S','D'].entries()){const cell=$('span',label,'plan-repeat-day');cell.dataset.on=String(key==='daily'||key==='weekly'&&index===weekday||key==='weekdays'&&index<5||key==='workweek'&&index<6);days.append(cell);}visual.append(days);
 }else if(['monthly','monthly_last_weekday','yearly'].includes(key)){
  const chosen=date&&key==='monthly_last_weekday'?lastMatchingWeekday(date):date,card=$('span','','plan-repeat-mini-date'),top=$('span','','plan-repeat-mini-date-top');top.append($('i'),$('i'));card.append(top,$('strong',chosen?String(Number(chosen.slice(8,10))):'–'));visual.append(card,$('span',key==='monthly_last_weekday'?'Este mes':key==='yearly'?(chosen?human(chosen,{month:'long'}):'Cada año'):'Cada mes','plan-repeat-graphic-caption'));
 }else{
  const paths={none:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',custom:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="17" r="2"/>'};const glyph=$('span','','plan-repeat-graphic-glyph');glyph.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[key]||paths.custom)+'</svg>';visual.append(glyph);
 }
 return visual;
}
function mountRepeatPicker(form,t,getDate,onDate,{requireRepeat=false}={}){
 let kind=t.repeat_kind||'none',interval=Number(t.repeat_interval)||1,until=t.repeat_until||'',dirty=false,reset=false,custom=interval!==1||!!until;
 const box=$('details','','plan-repeat-picker'),summary=$('summary'),icon=$('span','↻','plan-repeat-symbol'),copy=$('span','','plan-repeat-copy'),value=$('small'),chevron=$('span','⌄','plan-repeat-chevron');
 copy.append($('strong','Repetir'),value);summary.append(icon,copy,chevron);box.append(summary);
 const options=$('div','','plan-repeat-options'),note=$('p','','plan-repeat-note'),buttons=new Map();
 const choices=[...(requireRepeat?[]:[['none','No se repite']]),['daily','Diario'],['weekly','Semanal'],['monthly','Mensual'],['monthly_last_weekday','Último del mes'],['weekdays','Días laborables'],['workweek','Días laborables'],['yearly','Anual'],['custom','Personalizada']];
 function normalizeDate(){const date=getDate();if(kind==='monthly_last_weekday'&&date&&reset){const normalized=lastMatchingWeekday(date);if(normalized!==date)onDate(normalized);}}
 function pick(k){
  if(k==='custom'){openCustom();return;}
  kind=k;interval=1;until='';custom=false;dirty=reset=true;normalizeDate();draw();box.open=false;
 }
 function openCustom(){
  const originalDate=getDate();if(!originalDate)return;
  const {dialog,body}=taskDialog('Repetición personalizada','plan-repeat-custom-dialog');
  const preview=$('div','','plan-repeat-custom-preview'),previewIcon=$('span','↻','plan-repeat-symbol'),previewCopy=$('div'),sentence=$('strong'),previewDate=$('small'),previewGraphic=$('div','','plan-repeat-preview-graphic');previewCopy.append($('small','Tu tarea se repetirá'),sentence,previewDate,previewGraphic);preview.append(previewIcon,previewCopy);body.append(preview);
  const frequency=$('section','','plan-repeat-custom-section');frequency.append($('h3','Frecuencia'));
  const frequencyRow=$('div','','plan-repeat-frequency-row'),every=$('input'),unit=select([['daily','Días'],['weekly','Semanas'],['monthly','Meses'],['yearly','Años'],['weekdays','Lunes a viernes'],['workweek','Lunes a sábado']],kind==='monthly_last_weekday'?'monthly':kind==='none'?'weekly':kind);
  every.type='number';every.min=1;every.max=365;every.step=1;every.value=String(interval);
  field(frequencyRow,'Cada',every);field(frequencyRow,'Unidad',unit);frequency.append(frequencyRow);
  let monthlyMode=kind==='monthly_last_weekday'?'last':'day';const monthly=$('div','','plan-repeat-monthly-modes');const dayButton=btn('','plan-repeat-choice',()=>{monthlyMode='day';refresh()}),lastButton=btn('','plan-repeat-choice',()=>{monthlyMode='last';refresh()});monthly.append($('small','¿Qué día del mes?'),dayButton,lastButton);frequency.append(monthly);body.append(frequency);
  const dateSection=$('section','','plan-repeat-custom-section'),first=$('input');first.type='date';first.value=originalDate;first.min=t.original_week||t.week_start||today();first.required=true;dateSection.append($('h3','Primera ocurrencia'));field(dateSection,'Fecha de referencia',first);body.append(dateSection);
  const finish=$('section','','plan-repeat-custom-section');finish.append($('h3','¿Cuándo termina?'));const endChoices=$('div','','plan-repeat-ending-choices'),end=$('input');end.type='date';end.value=until;let limited=!!until;
  const indefinite=btn('Sin límite','plan-repeat-choice',()=>{limited=false;refresh()}),limitedButton=btn('Hasta una fecha','plan-repeat-choice',()=>{limited=true;refresh()});endChoices.append(indefinite,limitedButton);finish.append(endChoices);field(finish,'Última fecha',end);body.append(finish);
  const error=$('p','','plan-message');error.setAttribute('role','alert');const actions=$('div','','plan-repeat-custom-actions');
  function draftKind(){return unit.value==='monthly'&&monthlyMode==='last'?'monthly_last_weekday':unit.value;}
  function draftInterval(){return ['weekdays','workweek'].includes(unit.value)?1:Number(every.value);}
  function reanchors(){return reset||draftKind()!==kind||draftInterval()!==interval||first.value!==originalDate;}
  function effectiveDate(){return draftKind()==='monthly_last_weekday'&&first.value&&reanchors()?lastMatchingWeekday(first.value):first.value;}
  function refresh(){
   const d=first.value, effective=effectiveDate(),k=draftKind(),n=draftInterval(),anchor=reanchors()?effective:t.repeat_anchor||effective;
   every.disabled=['weekdays','workweek'].includes(unit.value);monthly.hidden=unit.value!=='monthly';
   dayButton.textContent=d?'Día '+Number(d.slice(8,10))+' de cada mes':'Día del mes';lastButton.textContent=d?'Último '+repeatWeekday(d)+' del mes':'Último día elegido del mes';
   dayButton.setAttribute('aria-pressed',String(monthlyMode==='day'));lastButton.setAttribute('aria-pressed',String(monthlyMode==='last'));
   indefinite.setAttribute('aria-pressed',String(!limited));limitedButton.setAttribute('aria-pressed',String(limited));end.parentElement.hidden=!limited;end.disabled=!limited;end.min=effective||'';
   sentence.textContent=repeatRuleLabel(k,n,anchor);previewGraphic.replaceChildren(repeatGraphic(k,anchor));previewDate.textContent=effective?'Primera fecha: '+human(effective,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Selecciona una fecha';error.textContent='';
  }
  unit.onchange=refresh;every.oninput=refresh;first.onchange=refresh;end.onchange=refresh;
  const apply=btn('Aplicar repetición','plan-primary',()=>{
   const k=draftKind(),n=draftInterval(),d=effectiveDate(),u=limited?end.value:'',changed=reanchors();
   if(!first.value||!first.validity.valid||!d){error.textContent='Selecciona una primera fecha válida.';return;}
   if(!Number.isInteger(n)||n<1||n>365){error.textContent='El intervalo debe estar entre 1 y 365.';return;}
   if(limited&&(!u||u<d)){error.textContent='La fecha final debe ser igual o posterior a la primera ocurrencia.';return;}
   dirty=dirty||k!==kind||n!==interval||u!==until||d!==originalDate;reset=changed;kind=k;interval=n;until=u;custom=true;
   if(d!==originalDate)onDate(d);dialog.close();draw();box.open=false;
  });
  actions.append(btn('Cancelar','plan-secondary',()=>dialog.close()),apply);body.append(error,actions);refresh();dialog.showModal();
 }
 for(const [key,label] of choices){
  const b=btn('','plan-repeat-option',()=>pick(key)),text=$('span','','plan-repeat-option-copy'),title=$('strong',label),hint=$('small'),mark=$('span',key==='custom'?'›':'✓','plan-repeat-check'),graphic=$('span','','plan-repeat-graphic-slot');
  text.append(title,hint);b.dataset.repeat=key;b.append(text,mark,graphic);if(key==='custom')b.setAttribute('aria-haspopup','dialog');buttons.set(key,{b,title,hint,mark,graphic});options.append(b);
 }
 function draw(){
  const date=getDate(),anchor=reset?date:t.repeat_anchor||date,day=repeatWeekday(date);
  value.textContent=repeatRuleLabel(kind,interval,anchor)+(until?' · Hasta '+human(until,{day:'numeric',month:'short',year:'numeric'}):'');summary.dataset.active=String(kind!=='none');
  note.textContent=!date?'Selecciona primero una fecha.':kind==='none'?'La tarea se realizará una sola vez.':'La repetición crea cada tarea por separado y conserva su historial.';
  for(const [key,{b,title,hint,mark,graphic}] of buttons){
   const active=custom?key==='custom':key===kind,cardDate=active&&!reset?anchor:date,cardDay=repeatWeekday(cardDate);b.disabled=!date&&key!=='none';b.setAttribute('aria-pressed',String(active));
   if(key==='monthly_last_weekday')title.textContent='Último del mes';
   hint.textContent=key==='daily'?'Todos los días':key==='weekly'&&cardDay?'Cada '+cardDay:key==='monthly'&&cardDate?'Día '+Number(cardDate.slice(8,10)):key==='monthly_last_weekday'&&cardDay?'Último '+cardDay:key==='yearly'&&cardDate?human(cardDate,{day:'numeric',month:'short'}):key==='weekdays'?'Lunes a viernes':key==='workweek'?'Lunes a sábado':key==='none'?'Una sola vez':key==='custom'?(custom?repeatRuleLabel(kind,interval,anchor):'Intervalo y fecha final'):'';
   hint.hidden=!hint.textContent;mark.textContent=key==='custom'?(active?'✓  ›':'›'):'✓';graphic.replaceChildren(repeatGraphic(key,cardDate));
  }
 }
 box.append(options,note);form.append(box);if(requireRepeat)box.open=true;draw();
 return {refresh:draw,read(){const date=getDate();if(kind!=='none'&&!date)throw Error('Selecciona una fecha para repetir la tarea o elige No se repite.');if(requireRepeat&&kind==='none')throw Error('Selecciona una repetición.');if(!Number.isInteger(interval)||interval<1||interval>365)throw Error('El intervalo debe estar entre 1 y 365.');const effective=kind==='monthly_last_weekday'&&reset&&date?lastMatchingWeekday(date):date;if(until&&effective&&until<effective)throw Error('La fecha final debe ser igual o posterior a la primera ocurrencia.');return {kind,interval:kind==='none'?1:interval,until:kind==='none'?null:until||null,dirty,reset,date:effective};}};
}
function recurringTasks(){return (data.recurring||[]).filter(selectedWorker);}
function openRecurringDetail(t,p){
 if(busy)return;
 const {dialog,body}=taskDialog('Tarea recurrente','plan-task-menu-dialog plan-recurring-unified-dialog');
 dialog.dataset.recurringView='1';renderTaskMenu(dialog,body,t,p);dialog.showModal();
}
function renderRecurringList(heading,group,box){
 if(data.people.some(p=>canCreateTask(p)&&(!person||p.user_id===person))){
  const bar=$('div','','plan-series-searchbar');
  box.replaceWith(bar);
  bar.append(box,btn('＋ Nueva recurrente','plan-primary',()=>editRecurring()));
 }
 const info=$('p','Cada serie tiene una sola tarea pendiente. Al completarla, el contador de frecuencias sin completar vuelve a cero.','plan-recurring-intro');
 info.hidden=true;info.id='plan-series-help';
 const help=btn('ⓘ','plan-series-help',()=>{info.hidden=!info.hidden;help.setAttribute('aria-expanded',String(!info.hidden));});
 help.setAttribute('aria-label','Cómo funcionan las tareas recurrentes');help.setAttribute('aria-controls',info.id);help.setAttribute('aria-expanded','false');
 heading.querySelector('.plan-muted').after(help);
 group.classList.add('plan-series-list');list.append(info,group);
}
function paintRecurringRows(group,rows,searching){
 group.replaceChildren();
 const day=today();
 for(const t of rows){const p=data.people.find(x=>x.user_id===t.worker_id);if(!p)continue;
  const row=btn('','plan-series-row',()=>openRecurringDetail(t,p)),icon=$('span','','plan-series-icon'),copy=$('span','','plan-series-title');
  row.setAttribute('aria-haspopup','dialog');
  icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m16 2 4 4-4 4M4 12V9a3 3 0 0 1 3-3h13M8 22l-4-4 4-4m12-2v3a3 3 0 0 1-3 3H4"/></svg>';
  copy.append($('strong',t.title));
  const rule=repeatRuleLabel(t.repeat_kind,t.repeat_interval,t.repeat_anchor||t.scheduled_on).replace(/^Cada semana · /,'Cada ').replace(' de cada mes',' del mes');
  const date=$('span','','plan-series-date'),scheduled=t.scheduled_on;
  const short=scheduled?human(scheduled,{day:'numeric',month:'short',...(scheduled.slice(0,4)!==day.slice(0,4)?{year:'numeric'}:{})}):'Sin fecha';
  date.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>';
  date.append(short);
  const details=[p.full_name,p.role_title,rule,scheduled?(scheduled<day?'Última ocurrencia: ':'Próxima ocurrencia: ')+human(scheduled,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):short,t.repeat_until?'Hasta '+human(t.repeat_until,{day:'numeric',month:'long',year:'numeric'}):''].filter(Boolean).join(' · ');
  row.title=details;row.setAttribute('aria-label','Abrir tarea recurrente: '+[...copy.children].map(el=>el.textContent).join(' · ')+' · '+details);
  row.append(icon,copy,$('span',rule,'plan-series-frequency'),date);group.append(row);
 }
 if(!rows.length)group.append($('p',searching?'No hay coincidencias en Recurrentes.':'Todavía no hay tareas recurrentes en este plan.','plan-drop-empty'));
}
function editRecurring(){
 const managers=data.people.filter(p=>canCreateTask(p)&&(!person||p.user_id===person));if(!managers.length)return;
 modal('Nueva tarea recurrente',(form,dialog)=>{dialog.classList.add('plan-recurring-editor');
  const worker=field(form,'Responsable',select(managers.map(p=>[p.user_id,p.full_name+' · '+p.role_title]),managers[0].user_id));if(managers.length===1){worker.disabled=true;worker.parentElement.hidden=managers[0].is_self;}
  const title=field(form,'Tarea',$('input'));title.required=true;title.maxLength=180;const description=field(form,'Indicaciones (opcional)',$('textarea'));description.maxLength=3000;
  const priority=priorityField(form,'normal'),date=field(form,'Primera ocurrencia',$('input'));date.type='date';date.required=true;date.min=today();date.value=today();
  const control=mountRepeatPicker(form,{repeat_kind:'weekly',repeat_interval:1},()=>date.value,d=>{date.value=d},{requireRepeat:true});date.onchange=()=>control.refresh();
  return ()=>{const r=control.read();return rpc('work_plan_create_recurring',{p_worker:worker.value,p_date:r.date,p_title:title.value,p_description:description.value,p_priority:priority.value,p_repeat:r.kind,p_interval:r.interval,p_until:r.until});};
 });
}

function editTaskDate(t,openRepeat=false,anchor=null,initialDate=workDaysByTask.get(t)||t.scheduled_on){
 modal('Cambiar fecha',(form,dialog)=>{dialog.classList.add('plan-date-dialog','plan-date-concept-c');
  const minimum=t.original_week||t.week_start,monthOf=date=>date.slice(0,7)+'-01',moveMonth=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,10);};
  let repeatControl=null;
  let chosen=initialDate||'',viewMonth=monthOf(chosen||week),request=0,items=[],loaded=false,recommendation=null,suggestionRequest=0,quickMode=chosen?'':'none',autoPending=false;
  if(viewMonth<monthOf(minimum))viewMonth=monthOf(minimum);
  const selection=$('span','','plan-date-selection'),header=$('div','','plan-date-calendar-head'),monthPicker=$('input'),grid=$('div','','plan-date-calendar plan-month-calendar'),dayList=$('details','','plan-date-day-list'),feedback=$('p','','plan-muted');
  monthPicker.type='month';monthPicker.min=minimum.slice(0,7);monthPicker.setAttribute('aria-label','Seleccionar mes');monthPicker.className='plan-month-picker';
  const previous=btn('‹','plan-icon',()=>{viewMonth=moveMonth(viewMonth,-1);void fetchMonth()}),next=btn('›','plan-icon',()=>{viewMonth=moveMonth(viewMonth,1);void fetchMonth()});
  previous.setAttribute('aria-label','Mes anterior');next.setAttribute('aria-label','Mes siguiente');header.append(previous,monthPicker,next);
  monthPicker.onchange=()=>{if(/^\d{4}-\d{2}$/.test(monthPicker.value)&&monthPicker.value>=minimum.slice(0,7)){viewMonth=monthPicker.value+'-01';void fetchMonth();}else monthPicker.value=viewMonth.slice(0,7);};
  const quick=$('div','','plan-date-quick'),suggestion=$('div','','plan-date-suggestion'),suggestionCopy=$('div'),suggestionTitle=$('strong','Planificación inteligente'),suggestionText=$('b','Buscando el mejor día…'),suggestionIcon=$('span','','plan-date-ai-icon');
  const useSuggestion=btn('','plan-date-suggestion-action',()=>{if(recommendation){quickMode='';chooseDate(recommendation.date)}});useSuggestion.setAttribute('aria-label','Elegir la fecha inteligente');useSuggestion.title='Elegir el día recomendado';suggestion.onclick=e=>{if(e.target!==useSuggestion&&!useSuggestion.contains(e.target)&&!useSuggestion.disabled)useSuggestion.click()};useSuggestion.append($('span','✦','plan-date-sparkles'));suggestionIcon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4"/></svg>';
  useSuggestion.disabled=true;suggestionCopy.append(suggestionTitle,suggestionText,$('small','Selecciona la mejor fecha disponible según tu carga de trabajo.'));suggestion.append(suggestionIcon,suggestionCopy,useSuggestion);
  const quickButtons=new Map();
  for(const [key,label] of [['none','Sin fecha'],['today','Hoy'],['tomorrow','Mañana'],['this','Esta semana'],['next','Próxima semana']]){
   const button=btn('','plan-date-shortcut',()=>{quickMode=key;if(key==='none'){suggestionRequest++;autoPending=false;chosen='';draw();if(!recommendation)void recommend('this',false);}else if(key==='today'||key==='tomorrow'){chooseDate(shift(today(),key==='today'?0:1));void recommend('this',false);}else void recommend(key,true);});
   const calendarIcon=$('span','','plan-date-shortcut-icon');calendarIcon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>';if(key==='none')calendarIcon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 6h6"/></svg>';button.append(calendarIcon,$('strong',label));quickButtons.set(key,button);quick.append(button);
  }
  quickButtons.get('today').disabled=today()<minimum;quickButtons.get('tomorrow').disabled=shift(today(),1)<minimum;
  const legend=$('div','','plan-date-legend');
  for(const [kind,label] of [['light','Baja (≤ 4)'],['medium','Media (5–6)'],['heavy','Alta (≥ 7)']]){const item=$('span',label);item.dataset.level=kind;legend.append(item);}
  const calendarPanel=$('section','','plan-date-calendar-panel');calendarPanel.append(header,grid);const legendPanel=$('div','','plan-date-legend-panel');legendPanel.append($('small','Carga de trabajo (tareas)'),legend);form.append(suggestion,$('h3','Agendar rápidamente','plan-date-quick-title'),quick,calendarPanel,legendPanel,selection,feedback,dayList);
  if(repeatAllowed(t)){repeatControl=mountRepeatPicker(form,t,()=>chosen,d=>{quickMode='';chooseDate(d)});if(openRepeat)form.querySelector('.plan-repeat-picker').open=true;}
  function chooseDate(date){
   if(date<minimum)return;chosen=date;
   if(viewMonth!==monthOf(date)){viewMonth=monthOf(date);void fetchMonth();}else draw();
  }
  async function recommend(mode,selectDay){
   autoPending=selectDay;const token=++suggestionRequest,weekStart=shift(monday(today()),mode==='next'?7:0);
   const days=Array.from({length:6},(_,i)=>shift(weekStart,i)).filter(date=>date>=today()&&date>=minimum);
   recommendation=null;useSuggestion.disabled=true;suggestionText.textContent='Consultando la carga de trabajo…';draw();
   if(!days.length){autoPending=false;suggestionText.textContent='No quedan días laborables disponibles en esta semana.';return;}
   try{
    const response=await rpc('work_plan_week',{p_from:weekStart,p_to:weekStart});
    if(token!==suggestionRequest)return;autoPending=false;
    const pending=(response.tasks||[]).filter(x=>x.worker_id===t.worker_id&&x.id!==t.id&&!['done','cancelled','deleted'].includes(x.status));
    const candidates=days.map(date=>({date,count:pending.filter(x=>x.scheduled_on===date).length}));
    candidates.sort((a,b)=>t.priority==='urgent'?a.date.localeCompare(b.date):a.count-b.count||a.date.localeCompare(b.date));
    recommendation=candidates[0];suggestionText.textContent=human(recommendation.date,{weekday:'long',day:'numeric',month:'short'})+(t.priority==='urgent'?' · Primera fecha laborable':' · Menor carga');
    useSuggestion.disabled=false;if(selectDay&&quickMode===mode)chooseDate(recommendation.date);else draw();
   }catch(e){if(token===suggestionRequest){autoPending=false;suggestionText.textContent='No se pudo calcular la sugerencia. Puedes elegir una fecha.';}}
  }
  function draw(){
   repeatControl?.refresh();selection.textContent=chosen?'Fecha: '+human(chosen,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Sin fecha asignada';
   for(const [key,button] of quickButtons)button.setAttribute('aria-pressed',String(key===quickMode));
   previous.disabled=viewMonth<=monthOf(minimum);monthPicker.value=viewMonth.slice(0,7);
   grid.replaceChildren();dayList.replaceChildren();
   for(const day of ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'])grid.append($('span',day,'plan-month-weekday'));
   const last=shift(moveMonth(viewMonth,1),-1),first=monday(viewMonth),end=shift(monday(last),6);
   for(let date=first;date<=end;date=shift(date,1)){
    const inMonth=date>=viewMonth&&date<=last,tasks=items.filter(x=>x.id!==t.id&&x.scheduled_on===date&&!['cancelled','deleted'].includes(x.status)),pending=tasks.filter(x=>x.status!=='done').length;
    if(!inMonth){grid.append($('span','','plan-month-empty'));continue;}
    const day=btn('','plan-date-cell',()=>{suggestionRequest++;autoPending=false;quickMode='';chooseDate(date);if(!recommendation)void recommend('this',false)});day.disabled=!loaded||date<minimum;day.setAttribute('aria-pressed',String(chosen===date));day.setAttribute('aria-label',human(date,{day:'numeric',month:'long'})+', '+pending+' pendientes, '+tasks.length+' tareas');day.dataset.today=String(date===today());day.dataset.load=String(pending);day.dataset.level=!loaded?'unknown':pending<=4?'light':pending<=6?'medium':'heavy';day.dataset.recommended=String(recommendation?.date===date);const number=$('span','','plan-date-number');number.append($('strong',human(date,{day:'numeric'})));if(recommendation?.date===date)number.append($('span','✦','plan-date-star'));day.append(number,$('span',loaded?String(pending):'…','plan-date-load'));grid.append(day);
   }
   if(loaded&&chosen&&chosen>=viewMonth&&chosen<=last){const tasks=items.filter(x=>x.id!==t.id&&x.scheduled_on===chosen&&!['cancelled','deleted'].includes(x.status));dayList.append($('summary','Tareas del '+human(chosen,{day:'numeric',month:'short'})+' · '+tasks.length));for(const item of tasks){const row=$('div','','plan-date-agenda-row');row.append($('span',item.title),$('small',labels[item.status]));dayList.append(row);}if(!tasks.length)dayList.replaceChildren();}
  }
  async function fetchMonth(){const token=++request;items=[];loaded=false;feedback.textContent='Consultando carga de trabajo…';draw();try{const response=await rpc('work_plan_week',{p_from:monday(viewMonth),p_to:monday(shift(moveMonth(viewMonth,1),-1))});if(token!==request)return;items=(response.tasks||[]).filter(x=>x.worker_id===t.worker_id);loaded=true;feedback.textContent='';draw();}catch(e){if(token!==request)return;feedback.textContent='No se pudo consultar la carga. '+e.message;}}
  void fetchMonth();void recommend('this',false);
  return ()=>{if(autoPending)throw Error('Espera a que termine el cálculo de la fecha.');if(!chosen&&quickMode!=='none')throw Error('Selecciona una fecha.');if(repeatControl){const r=repeatControl.read();if(r.dirty)return rpc('work_plan_set_date_repeat',{p_id:t.id,p_expected:t.revision,p_date:r.date||null,p_repeat:r.kind,p_interval:r.interval,p_until:r.until,p_reset:r.reset});}return rpc('work_plan_distribute',{p_id:t.id,p_week:chosen?monday(chosen):t.week_start,p_date:chosen||null,p_expected:t.revision});};
 },{liquidDateAnchor:anchor});
}
function taskCard(t,p,global=false){
 const backlog=global&&undatedTask(t);
 const card=$('article','','plan-board-card');card.dataset.priority=t.priority;card.dataset.status=t.status;
 const movable=(p.is_self||p.can_manage)&&!['done','cancelled','deleted'].includes(t.status)&&week>=(t.original_week||t.week_start||week);
 if(backlog){
  const row=inlineTask(t,true);
  if(movable)enableBoardDrag(row,row,t);
  return row;
 }
 const top=$('div','','plan-card-top');const directFinance=t.incident_action||taskOrigin(t)==='finance'&&(t.area_debt_id||t.equipment_incident_id);const toggle=btn('','plan-card-toggle',()=>{if(directFinance){openTaskMenu(t,p);return;}const open=details.hidden;details.hidden=!open;toggle.setAttribute('aria-expanded',String(open));chevron.textContent=open?'⌃':'⌄';});const summary=$('span','','plan-card-summary');summary.append($('span',t.title,'plan-card-title'));const tags=$('span','','plan-card-tags');tags.append($('span',priorities[t.priority],'plan-priority-tag'),$('span',labels[t.status],'plan-status-tag'));if(global&&t.scheduled_on)tags.append($('span',human(t.scheduled_on,{day:'numeric',month:'short'}),'plan-card-date'));if(t.start_time)tags.append($('span','◷ '+t.start_time.slice(0,5),'plan-card-date'));if(!person)tags.append($('span',p.full_name,'plan-card-date'));summary.append(tags);const chevron=$('span',directFinance?'›':'⌄','plan-card-chevron');toggle.append(taskOriginIcon(t),summary,chevron);if(directFinance)toggle.setAttribute('aria-haspopup','dialog');else toggle.setAttribute('aria-expanded','false');top.append(toggle);const details=$('div','','plan-card-details');details.hidden=true;card.append(top,details);if(!person)details.append($('small',p.full_name,'plan-muted'));if(global)details.append($('small',t.scheduled_on?human(t.scheduled_on,{day:'numeric',month:'short'}):'Semana del '+human(t.week_start,{day:'numeric',month:'short'}),'plan-muted'));if(t.start_time)details.append($('small','◷ '+t.start_time.slice(0,5)+(t.end_time?' – '+t.end_time.slice(0,5):''),'plan-muted'));if(t.repeat_kind&&t.repeat_kind!=='none')details.append($('small','↻ '+repeats[t.repeat_kind]+(t.repeat_interval>1?' · cada '+t.repeat_interval:''),'plan-muted'));appendMissed(details,t);if(t.reminder_minutes!=null)details.append($('small','🔔 '+(t.reminder_minutes===0?'A la hora de inicio':t.reminder_minutes+' min antes'),'plan-muted'));if(t.description)details.append($('p',t.description));if(t.progress_note)details.append($('p',t.progress_note,'plan-note'));
 if(movable){enableBoardDrag(card,top,t);
  const dates=[['','Por distribuir'],...Array.from({length:7},(_,i)=>{const day=shift(week,i);return [day,human(day,{weekday:'long',day:'numeric'})];})];const picker=select(dates,t.scheduled_on&&dates.some(([d])=>d===t.scheduled_on)?t.scheduled_on:'');picker.className='plan-date-picker';picker.setAttribute('aria-label','Distribuir '+t.title);picker.onchange=()=>void schedule(t,picker.value||null);details.append(picker);
 }
 if(!t.area_debt_id&&!['cancelled','deleted'].includes(t.status)){const actions=$('div','','plan-board-actions');if(t.status!=='done'){actions.append(btn(t.status==='in_progress'?'✓ Completar':'▶ En proceso','plan-board-action',()=>void setStatus(t,t.status==='in_progress'?'done':'in_progress')));if(t.status==='pending')actions.append(btn('✓ Completar','plan-board-action',()=>void setStatus(t,'done')));}actions.append(btn('Detalles','plan-board-action',()=>openTaskMenu(t,p)));if(canConfigureTask(p)&&t.status!=='done')actions.append(btn('◷ Horario y avisos','plan-board-action',()=>configure(t)));if(canEditTask(p,t))actions.append(btn('Editar','plan-board-action',()=>edit(t)));details.append(actions);}
 return card;
}
function enableBoardDrag(card,top,t){
  card.draggable=true;card.ondragstart=e=>{dragged=t.id;e.dataTransfer.setData('text/plain',t.id);e.dataTransfer.effectAllowed='move';card.classList.add('dragging');};card.ondragend=()=>{dragged=null;card.classList.remove('dragging');document.querySelectorAll('.drop-target').forEach(n=>n.classList.remove('drop-target'));};
  const grip=btn('⠿','plan-grip',()=>{});grip.setAttribute('aria-label','Arrastrar '+t.title);grip.title='Arrastra a otro día';top.prepend(grip);
  grip.onpointerdown=e=>{if(e.pointerType==='mouse'||busy)return;e.preventDefault();grip.setPointerCapture(e.pointerId);card.classList.add('dragging');};
  grip.onpointermove=e=>{if(!grip.hasPointerCapture(e.pointerId))return;document.querySelectorAll('.drop-target').forEach(n=>n.classList.remove('drop-target'));document.elementFromPoint(e.clientX,e.clientY)?.closest('.plan-lane')?.classList.add('drop-target');};
  grip.onpointerup=e=>{if(!grip.hasPointerCapture(e.pointerId))return;const lane=document.elementFromPoint(e.clientX,e.clientY)?.closest('.plan-lane');grip.releasePointerCapture(e.pointerId);card.classList.remove('dragging');document.querySelectorAll('.drop-target').forEach(n=>n.classList.remove('drop-target'));if(lane)void schedule(t,lane.dataset.day||null);};grip.onpointercancel=()=>{card.classList.remove('dragging');document.querySelectorAll('.drop-target').forEach(n=>n.classList.remove('drop-target'));};
}
async function mutate(action){if(busy)return;busy=true;message.textContent='Guardando…';try{await action();await load();}catch(e){await load();message.textContent=e.message;}finally{busy=false;}}
async function schedule(t,date){const targetWeek=date?monday(date):week;if(targetWeek===t.week_start&&(t.scheduled_on||null)===date)return;if(date&&date<(t.original_week||t.week_start)){message.textContent='Selecciona una fecha desde la semana original de la tarea.';return;}await mutate(async()=>{
 await rpc('work_plan_distribute',{p_id:t.id,p_week:targetWeek,p_date:date,p_expected:t.revision});
 if(section==='calendar'&&date){
  agenda.landed=date;
  agenda.taskId=null;agenda.notice='«'+t.title+'» asignada al '+human(date,{weekday:'long',day:'numeric',month:'short'})+'.';
  calendarAnchor=date;
 }
 });}
async function setStatus(t,status){await mutate(()=>rpc('work_plan_status',{p_id:t.id,p_status:status,p_note:t.progress_note||'',p_expected:t.revision}));}
const reportManagerRoles=['administrador','jefe_grafica','jefe_audiovisuales'];
const reportParents={administrador:'manager_general',jefe_grafica:'manager_general',jefe_audiovisuales:'manager_general',gestor_tecnico:'jefe_audiovisuales',gestor_operativo_audiovisual:'jefe_audiovisuales',gestor_comercial_grafica:'jefe_grafica'};
let peoplePopover=null;
function dropdownIcon(kind){
 const paths={chevron:'<path d="m9 5 7 7-7 7"/>',down:'<path d="m6 9 6 6 6-6"/>',plan:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h6"/>',team:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m6 9v-2a6 6 0 0 0-4-5.7"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',person:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>'};
 const node=$('span','','plan-report-icon');node.setAttribute('aria-hidden','true');node.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+paths[kind]+'</svg>';return node;
}
function personTab(p){
 const shell=$('div','','plan-person-tab'),main=personButton(p.is_self?'Mi plan':p.full_name,p.user_id,p),selected=data.people.find(x=>x.user_id===person);
 if(selected&&reportParents[selected.role_code]===p.role_code&&!window.CartelPlanTeam.directPeople(data).some(x=>x.user_id===person))shell.dataset.childSelected='true';
 const toggle=btn('','plan-person-dropdown-toggle',()=>togglePeoplePopover(p,shell,toggle));toggle.setAttribute('aria-label','Desplegar trabajadores de '+p.role_title);toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','plan-contracted-reports');toggle.title='Trabajadores contratados';toggle.append(dropdownIcon('down'));shell.append(main,toggle);return shell;
}
function closePeoplePopover(restoreFocus=false){
 if(!peoplePopover)return;const prev=peoplePopover;peoplePopover=null;
 prev.toggle.setAttribute('aria-expanded','false');prev.shell.classList.remove('plan-person-popover-open');prev.panel.remove();
 if(restoreFocus&&prev.toggle.isConnected)prev.toggle.focus({preventScroll:true});
}
function positionPeoplePopover(){
 if(!peoplePopover)return;
 const {panel,shell}=peoplePopover,rect=shell.getBoundingClientRect(),width=Math.min(365,window.innerWidth-20);
 const left=Math.max(10,Math.min(window.innerWidth-width-10,rect.left+(rect.width-width)/2));
 const below=window.innerHeight-rect.bottom-15,above=rect.top-15,flip=below<230&&above>below;
 panel.style.width=width+'px';panel.style.left=left+'px';panel.style.maxHeight=Math.max(145,flip?above:below)+'px';panel.style.setProperty('--report-arrow',Math.min(width-19,Math.max(19,rect.left+rect.width/2-left))+'px');
 panel.classList.toggle('plan-report-above',flip);panel.style.top=flip?'auto':Math.max(9,rect.bottom+9)+'px';panel.style.bottom=flip?Math.max(9,window.innerHeight-rect.top+9)+'px':'auto';
}
function chooseReportPerson(id){closePeoplePopover(false);person=id;selectedDay='';startFilter='this_week';render();}
async function togglePeoplePopover(p,shell,toggle){
 if(peoplePopover?.toggle===toggle){closePeoplePopover(true);return;}
 closePeoplePopover(false);
 const panel=$('section','','plan-reports-popover');panel.id='plan-contracted-reports';panel.setAttribute('role','region');panel.setAttribute('aria-label','Planes de '+p.role_title);
 const header=$('div','','plan-report-top'),plan=btn('','plan-report-own',()=>chooseReportPerson(p.user_id));plan.append(dropdownIcon('plan'),$('span','Ver plan de '+p.role_title),dropdownIcon('chevron'));header.append(plan);
 const rows=$('div','','plan-report-workers'),status=$('p','Consultando trabajadores…','plan-report-empty');status.setAttribute('role','status');rows.append(status);
 panel.append(header,rows);document.body.append(panel);peoplePopover={panel,shell,toggle};toggle.setAttribute('aria-expanded','true');shell.classList.add('plan-person-popover-open');positionPeoplePopover();
 try{
  const reports=await rpc('work_plan_contracted_reports',{p_manager:p.user_id});
  if(peoplePopover?.panel!==panel)return;
  const available=(Array.isArray(reports)?reports:[]).filter(w=>data.people.some(x=>x.user_id===w.user_id));
  const draw=()=>{rows.replaceChildren();
   if(!available.length){rows.append($('p','No hay trabajadores con plan vinculados a este cargo.','plan-report-empty'));return;}
   for(const w of available){const row=btn('','plan-report-worker',()=>chooseReportPerson(w.user_id)),avatar=$('span','','plan-report-avatar'),text=$('span','','plan-report-worker-copy');avatar.append(dropdownIcon('person'));row.dataset.role=w.role_code;row.setAttribute('aria-label','Ver plan de '+w.full_name);text.append($('strong',w.full_name),$('small',w.role_title));row.append(avatar,text,dropdownIcon('chevron'));rows.append(row);}
  };
  draw();positionPeoplePopover();
 }catch(e){if(peoplePopover?.panel===panel){status.textContent='No se pudieron consultar los trabajadores. Cierra y vuelve a abrir el menú.';}}
}
document.addEventListener('pointerdown',e=>{if(peoplePopover&&!peoplePopover.panel.contains(e.target)&&!peoplePopover.shell.contains(e.target))closePeoplePopover(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&peoplePopover){e.preventDefault();closePeoplePopover(true);}});
window.addEventListener('resize',positionPeoplePopover);window.addEventListener('scroll',positionPeoplePopover,true);
function personButton(label,id,p){
 const b=btn('','plan-person',()=>{if(person===id)return;person=id;selectedDay='';render()});b.setAttribute('aria-pressed',String(person===id));
 if(!people.classList.contains('plan-people-visual')){b.append($('strong',label));if(p)b.append($('small',p.role_title));return b;}
 const mark=$('span','','plan-person-mark');mark.setAttribute('aria-hidden','true');
 const icons={
  team:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m6 9v-2a6 6 0 0 0-4-5.7"/>',
  manager_general:'<path d="m3 7 4.5 5L12 4l4.5 8L21 7l-2 12H5L3 7zM5 22h14"/>',
  administrador:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v3h4v-3"/>',
  jefe_grafica:'<path d="m12 3 8 8-7 10-3-7-7-3 9-8zm0 0-2 11m3 7 7-10M6 18l-3 3"/>',
  jefe_audiovisuales:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  gestor_tecnico:'<path d="M14 6a5 5 0 0 0-6 6L3 17a2.8 2.8 0 0 0 4 4l5-5a5 5 0 0 0 6-6l-3 3-4-4 3-3z"/>',
  gestor_operativo_audiovisual:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 10h8m-8 4h8m-8 4h5"/>',
  gestor_comercial_grafica:'<path d="M4 10h16l-2 11H6L4 10zm3 0V7a5 5 0 0 1 10 0v3"/>',
  person:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'
 };
 mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(p?(icons[p.role_code]||icons.person):icons.team)+'</svg>';
 const copy=$('span','','plan-person-copy');
 copy.append($('strong',p?(p.role_title||label):label),$('small',p?p.full_name:'Vista general'));
 if(p?.is_self)b.setAttribute('aria-label','Mi plan: '+(p.role_title||label)+' · '+p.full_name);
 b.append(mark,copy);return b;
}
let draftOwner='';
async function load(){clearTimeout(resumeTimer);const token=++serial;if(section==='calendar')calendarReady=false;planLoadToken=token;
 root.setAttribute('aria-busy','true');
 const hint=planMounted?null:setTimeout(()=>{
  if(planMounted||token!==serial)return;
  const progress=$('progress');progress.setAttribute('aria-label','Cargando plan de trabajo');
  progress.style.cssText='display:block;width:100%;height:4px;accent-color:#ffda03';
  root.replaceChildren(progress);
 },450);
 try{const [next,auth]=await Promise.all([rpc('work_plan_global',{p_week:week}),client.auth?.getSession?.().catch(()=>null)]);if(token!==serial)return;data=next;draftOwner=auth?.data?.session?.user?.id||next.people.find(p=>p.is_self)?.user_id||'';if(section==='calendar'&&technicalPilot()){calendarReady=false;const {first,last}=calendarRange();const monthly=await rpc('work_plan_week',{p_from:monday(first),p_to:monday(last)});if(token!==serial)return;if(!Array.isArray(monthly?.tasks))throw Error('No se pudo consultar la carga del calendario.');
 calendarTasks=monthly.tasks;agenda.range={first,last};agenda.failed=false;calendarReady=true;}else{calendarTasks=[];calendarReady=false;}if(window.parent!==window)window.parent.postMessage({type:'work-plan-changed'},location.origin);if(person&&!data.people.some(p=>p.user_id===person))person='';if(!person&&data.people.length===1)person=data.people[0].user_id;const showUndated=initialPlanFilter&&startFilter==='undated'&&section==='start'&&!requestedTask&&!requestedNew&&(!technicalPilot()||(chiefPlan()&&!person));if(initialPlanFilter){initialPlanFilter=false;if(data.viewer_role==='gestor_operativo_audiovisual'&&!incoming.has('filter')&&section==='start'&&!tasksForKey('this_week').length){if(tasksForKey('undated').length)startFilter='undated';else if(tasksForKey('upcoming').length)startFilter='upcoming';}}message.textContent=data.people.length?'':'Tu cuenta no tiene planes asignados.';mountPlan();render();if(showUndated)openTaskList('undated','Por distribuir');await refreshOpenTaskMenus();if(token!==serial)return;if(requestedNew){requestedNew=false;if(data.people.some(canCreateTask))edit(null);}if(requestedTask){const task=[...(data.weekly_done||[]),...data.tasks,...calendarTasks,...(data.global||[])].find(t=>t.id===requestedTask),p=data.people.find(p=>p.user_id===task?.worker_id);requestedTask=null;if(task&&p)openTaskMenu(task,p);}}catch(e){
 if(token===serial){
  message.textContent=e.message||'No se pudo cargar el plan.';
  if(section==='calendar'&&sectionPopup?.dialog.open&&!calendarReady){agenda.failed=true;renderSectionPopup();}
  if(!planMounted){
   const retry=btn('Reintentar','plan-primary',()=>{retry.disabled=true;void load()});
   root.replaceChildren(message,retry);
  }
 }
 }finally{
  clearTimeout(hint);
  if(planLoadToken===token){planLoadToken=0;root.removeAttribute('aria-busy');}
 }
}
function field(form,label,n){const l=$('label',label);l.append(n);form.append(l);return n;}
function select(options,value){const s=$('select');for(const [v,t] of options){const o=$('option',t);o.value=v;s.append(o);}s.value=value;return s;}
function modal(title,setup,options={}){const dialog=$('dialog','','plan-dialog');dialog.setAttribute('aria-label',title);const head=$('header','','plan-dialog-head');head.append($('h2',title),btn('×','plan-icon',()=>{if(!busy)dialog.close()}));const form=$('form','','plan-form'),error=$('p','','plan-message');error.setAttribute('role','status');const submit=$('button','Guardar','plan-primary');submit.type='submit';const action=setup(form,dialog);
if(dialog.classList.contains('plan-create')){
 head.lastElementChild.setAttribute('aria-label','Cerrar');
 form.prepend(head);
 form.append(error,submit);
 dialog.append(form);
}else{
 form.append(error,submit);
 dialog.append(head,form);
}
document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;submit.disabled=true;error.textContent='Guardando…';try{await action();dialog.close();await load();}catch(e){error.textContent=e.message;}finally{busy=false;submit.disabled=false;}};if(options.liquidDateAnchor)openLiquidDateDialog(dialog,options.liquidDateAnchor);else dialog.showModal();}
// Full-sized date dialog: native modal semantics and original dimensions, with
// its own transparent SVG flight layer rather than the shared popup zoom.
function openLiquidDateDialog(dialog,anchor){
 const origin=anchor.getBoundingClientRect(),baseClose=dialog.close.bind(dialog);
 let raf=0,progress=0,closing=false,frames=null,overlay=null,path=null,group=null;
 dialog.classList.add('plan-date-liquid');
 const style=(name,value)=>dialog.style.setProperty(name,value,'important');
 for(const [name,value] of Object.entries({animation:'none',transition:'none',scale:'1',translate:'none',transform:'none',opacity:'1'}))style(name,value);
 function appearance(moving){
  dialog.toggleAttribute('data-date-motion',moving);
  style('background',moving?'transparent':'linear-gradient(145deg,rgba(51,61,73,.54),rgba(21,28,37,.60) 53%,rgba(41,53,66,.55))');
  style('backdrop-filter',moving?'none':'blur(5px) saturate(112%)');
  style('-webkit-backdrop-filter',moving?'none':'blur(5px) saturate(112%)');
  style('box-shadow',moving?'none':'inset 0 1px 1px rgba(255,255,255,.31),inset 0 -1px 1px rgba(223,237,255,.26),inset 0 5px 12px -8px rgba(255,255,255,.40),inset 0 -6px 13px -9px rgba(223,237,255,.34)');
  style('border-color',moving?'transparent':'#dbe7f32a');
 }
 const reduced=window.matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(reduced||typeof HTMLElement.prototype.showPopover!=='function'||origin.width<1){appearance(false);dialog.showModal();return;}
 appearance(true);dialog.style.visibility='hidden';dialog.showModal();
 const id='plan-date-flight-'+(++priorityLensSerial);
 overlay=$('div','','plan-date-flight');overlay.setAttribute('popover','manual');overlay.setAttribute('aria-hidden','true');
 for(const [name,value] of Object.entries({position:'fixed',inset:'0',margin:'0',width:'100vw',height:'100dvh','max-width':'none','max-height':'none',padding:'0',border:'0',outline:'0',background:'transparent','box-shadow':'none','backdrop-filter':'none','-webkit-backdrop-filter':'none',filter:'none',animation:'none',transition:'none',scale:'1',translate:'none',transform:'none',opacity:'1',overflow:'visible','pointer-events':'none'}))overlay.style.setProperty(name,value,'important');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','plan-date-flight-svg');
 svg.innerHTML='<defs><linearGradient id="'+id+'-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#333d49" stop-opacity=".54"/><stop offset=".46" stop-color="#151c25" stop-opacity=".60"/><stop offset="1" stop-color="#293542" stop-opacity=".55"/></linearGradient><linearGradient id="'+id+'-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".22" stop-color="#fff" stop-opacity=".12"/><stop offset=".52" stop-color="#fff" stop-opacity=".035"/><stop offset=".82" stop-color="#d7eaff" stop-opacity=".10"/><stop offset="1" stop-color="#e3efff" stop-opacity=".33"/></linearGradient></defs><g><path fill="url(#'+id+'-fill)" stroke="url(#'+id+'-light)" stroke-width=".95" stroke-linejoin="round"/></g>';
 group=svg.querySelector('g');path=svg.querySelector('path');overlay.append(svg);dialog.append(overlay);
 function updateFrames(){
  const r=dialog.getBoundingClientRect(),a=anchor.isConnected&&anchor.getClientRects().length?anchor.getBoundingClientRect():origin;
  const dx=r.left+r.width/2-(a.left+a.width/2),dy=r.top+r.height/2-(a.top+a.height/2);
  const direction=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
  frames=priorityTravelFrames(a,r.width,r.height,{left:r.left,top:r.top,direction,large:true,radius:18});
  group.setAttribute('transform','translate('+r.left+' '+r.top+')');
 }
 function paint(value){
  progress=value;let i=0;while(i<frames.length-2&&value>frames[i+1].offset)i++;
  const a=frames[i],b=frames[i+1],t=Math.max(0,Math.min(1,(value-a.offset)/(b.offset-a.offset)));
  path.setAttribute('d',priorityInterpolatePath(a.shape,b.shape,t));
 }
 function hideFlight(){if(overlay.matches(':popover-open'))overlay.hidePopover();}
 function finishClose(args){
  cancelAnimationFrame(raf);hideFlight();anchor.removeAttribute('data-priority-liquid-origin');
  // Bypass the shared native-dialog shrink, because this dialog already
  // completed its own reverse flight.
  style('display','none');baseClose(...args);
 }
 function animate(to,args=[]){
  cancelAnimationFrame(raf);const from=progress,duration=Math.max(90,(to===1?390:380)*Math.abs(to-from)),started=performance.now();
  function tick(now){
   if(!dialog.isConnected||!dialog.open)return;
   const t=Math.min(1,Math.max(0,(now-started)/duration)),e=to===0?t*t*(3-2*t):t<.55?t*.95:t*.95+.05*((t-.55)/.45);
   paint(from+(to-from)*e);
   if(t<1){raf=requestAnimationFrame(tick);return;}
   raf=0;if(to===0)finishClose(args);else{hideFlight();appearance(false);anchor.removeAttribute('data-priority-liquid-origin');dialog.querySelector('.plan-dialog-head button')?.focus({preventScroll:true});}
  }
  raf=requestAnimationFrame(tick);
 }
 updateFrames();paint(0);
 try{overlay.showPopover();}catch(_){overlay.remove();appearance(false);dialog.style.visibility='visible';return;}
 anchor.setAttribute('data-priority-liquid-origin','');dialog.style.visibility='visible';animate(1);
 dialog.close=function(...args){
  if(closing||!dialog.open)return;closing=true;cancelAnimationFrame(raf);
  updateFrames();paint(progress);appearance(true);anchor.setAttribute('data-priority-liquid-origin','');
  try{if(!overlay.matches(':popover-open'))overlay.showPopover();}catch(_){finishClose(args);return;}
  animate(0,args);
 };
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(!busy)dialog.close();});
 dialog.addEventListener('close',()=>{cancelAnimationFrame(raf);anchor.removeAttribute('data-priority-liquid-origin');hideFlight();},{once:true});
}
function enableTaskDictation(form,dialog,input,label){
 const container=$('div','','plan-dictation-field'),parent=input.parentElement;parent.insertBefore(container,input);container.append(input);
 const micIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg>';
 const stopIcon='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
 const microphone=btn('','plan-dictation-mic',()=>{
  if(busy||phase==='finishing')return;
  if(!recognition){if(!form.activeDictation)start();return;}
  clearInterval(timer);setPhase('finishing','Transcribiendo…');
  const session=recognition;
  watchdog=setTimeout(()=>{if(recognition===session){commit();try{session.abort();}catch{}}},6000);
  try{session.stop();}catch{commit();try{session.abort();}catch{}}
 });
 microphone.innerHTML=micIcon;microphone.setAttribute('aria-label','Dictar '+label);microphone.setAttribute('aria-pressed','false');container.append(microphone);
 const feedback=$('div','','plan-dictation-feedback'),wave=$('span','','plan-dictation-wave'),status=$('small','','plan-dictation-status'),clock=$('span','00:00','plan-dictation-clock');
 wave.setAttribute('aria-hidden','true');clock.setAttribute('aria-hidden','true');
 for(let i=0;i<12;i++){const bar=$('i');bar.style.setProperty('--wave-delay',(-i*0.11)+'s');bar.style.setProperty('--wave-height',(8+(i*7%15))+'px');wave.append(bar);}
 status.setAttribute('role','status');feedback.append(wave,status,clock);feedback.hidden=true;container.append(feedback);
 const notice=$('small','','plan-dictation-notice');notice.setAttribute('role','status');parent.append(notice);
 input.addEventListener('input',()=>{notice.textContent='';});
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 let recognition=null,base='',spoken='',timer=null,watchdog=null,started=0,phase='idle';
 function setPhase(next,message=''){
  phase=next;const active=next!=='idle';
  feedback.dataset.phase=next;feedback.hidden=!active;status.textContent=message;
  container.classList.toggle('is-dictating',active);
  microphone.setAttribute('aria-pressed',String(active));
  microphone.setAttribute('aria-label',active?'Detener dictado de '+label:'Dictar '+label);
  microphone.innerHTML=active?stopIcon:micIcon;
  input.readOnly=active;
  for(const button of form.querySelectorAll('.plan-dictation-mic,button[type=submit]')){
   if(button===microphone)continue;
   if(active&&!button.disabled){button.dataset.dictationLock='1';button.disabled=true;}
   if(!active&&button.dataset.dictationLock){delete button.dataset.dictationLock;button.disabled=false;}
  }
 }
 function updateClock(){const seconds=Math.floor((Date.now()-started)/1000);clock.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
 function finish(){
  recognition=null;clearInterval(timer);clearTimeout(watchdog);
  if(form.activeDictation===stop)form.activeDictation=null;
  setPhase('idle');
 }
 function commit(error=''){
  if(!recognition)return;
  finish();
  if(!spoken){notice.textContent=error||'No se detectó voz. Inténtalo de nuevo.';return;}
  const full=[base,spoken].filter(Boolean).join(' '),limit=input.maxLength>0?input.maxLength:3000;
  input.value=full.slice(0,limit);input.dispatchEvent(new Event('input',{bubbles:true}));
  input.scrollTop=input.scrollHeight;input.scrollLeft=input.scrollWidth;
  notice.textContent=full.length>limit?'Se alcanzó el límite de '+limit+' caracteres.':error?'Dictado interrumpido. Revisa el texto.':'';
 }
 function stop(){
  const session=recognition;if(!session)return;
  finish();try{session.abort();}catch{}
 }
 function start(){
  notice.textContent='';
  if(!Speech){notice.textContent='Usa el micrófono del teclado. Este navegador no admite dictado directo.';input.focus();return;}
  let session;
  try{session=new Speech();}catch{notice.textContent='No se pudo iniciar el micrófono.';return;}
  recognition=session;form.activeDictation=stop;
  input.blur();base=input.value.trimEnd();spoken='';clock.textContent='00:00';feedback.dataset.speech='false';
  setPhase('starting','Activando…');
  session.lang='es-CU';session.interimResults=true;session.continuous=true;session.maxAlternatives=1;
  session.onstart=()=>{if(session!==recognition||phase!=='starting')return;started=Date.now();updateClock();timer=setInterval(updateClock,1000);setPhase('listening','Escuchando');};
  session.onspeechstart=()=>{if(session===recognition)feedback.dataset.speech='true';};
  session.onspeechend=()=>{if(session===recognition)feedback.dataset.speech='false';};
  // Results may arrive after stop(). Keep them off the form until the session ends.
  session.onresult=e=>{
   if(session!==recognition)return;
   const text=Array.from(e.results,r=>r[0]?.transcript?.trim()).filter(Boolean).join(' ');
   if(text)spoken=text;
  };
  session.onerror=e=>{
   if(session!==recognition)return;
   commit(({'not-allowed':'Permite el acceso al micrófono.','service-not-allowed':'El dictado no está disponible en este navegador.','network':'No se pudo conectar al servicio de dictado.','no-speech':'No se detectó voz. Inténtalo de nuevo.','audio-capture':'No se encontró micrófono.'})[e.error]||'No se pudo transcribir. Inténtalo de nuevo.');
  };
  session.onend=()=>{if(session===recognition)commit();};
  try{session.start();}catch{finish();notice.textContent='No se pudo iniciar el micrófono.';}
 }
 dialog.addEventListener('close',stop);
 form.addEventListener('submit',e=>{if(recognition){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
}
function editTaskText(task){
 modal('Editar texto de la tarea',(form,dialog)=>{
  const title=field(form,'Tarea',$('textarea'));title.required=true;title.maxLength=180;title.rows=2;title.value=task.title;
  const description=field(form,'Indicaciones',$('textarea'));description.maxLength=3000;description.rows=5;description.value=task.description||'';
  enableTaskDictation(form,dialog,title,'tarea');enableTaskDictation(form,dialog,description,'indicaciones');
  return ()=>rpc('work_plan_edit_text',{p_id:task.id,p_title:title.value,p_description:description.value,p_expected:task.revision});
 });
}
// Optional reference photo: a single JPEG, compressed locally before the atomic create RPC.
async function prepareTaskReferencePhoto(file){
 if(!file||file.size>30*1024*1024||(file.type&&!file.type.startsWith('image/')))throw Error('Selecciona una imagen de hasta 30 MB.');
 const url=URL.createObjectURL(file);
 try{
  const image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('No se pudo abrir la imagen. Prueba con una fotografía JPG o PNG.'));im.src=url;});
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx||!image.naturalWidth||!image.naturalHeight)throw Error('No se pudo preparar la imagen.');
  for(const max of [1400,1150,900,650]){
   const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.86,.76,.66,.56]){const photo=canvas.toDataURL('image/jpeg',quality);if(photo.length<=280000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(photo))return photo;}
  }
  throw Error('La imagen es demasiado grande. Selecciona otra fotografía.');
 }finally{URL.revokeObjectURL(url);}
}
function mountTaskReferencePicker(form){
 const block=$('section','','wp-reference'),head=$('div','','wp-ref-head'),heading=$('h3','Foto de referencia'),controls=$('div','','wp-ref-pick'),frame=$('div','','wp-ref-frame'),status=$('small','','wp-ref-status');
 const canvas=$('canvas'),ctx=canvas.getContext('2d'),tools=$('div','','wp-ref-tools');
 canvas.setAttribute('aria-label','Foto de referencia. Activa Marcar para dibujar sobre la foto.');
 status.setAttribute('role','status');
 let generation=0,pending=Promise.resolve(),photo=null,problem=null,source=null,mode='circle',stroke=null,changing=false;
 const strokes=[];
 function icon(label,shape,action){
  const button=btn('','',()=>{if(!busy&&!stroke)action();});
  button.title=label;button.setAttribute('aria-label',label);
  button.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shape+'</svg>';
  return button;
 }
 const circle=icon('Círculo','<circle cx="12" cy="12" r="10"/>',()=>selectMode('circle'));
 const arrow=icon('Flecha','<path d="M4 20 20 4M10 4h10v10"/>',()=>selectMode('arrow'));
 const pen=icon('Dibujo libre','<path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4"/>',()=>selectMode('pen'));
 const undo=icon('Deshacer','<path d="M9 4 3 10l6 6M4 10h11a5 5 0 0 1 0 10h-2"/>',()=>{strokes.pop();redraw();sync();form.saveDraft?.();});
 const change=icon('Cambiar foto','<path d="M13 3H3v18h18V11M18 2v6m-3-3h6M3 18l6-6 4 4 3-3 5 5"/><circle cx="8" cy="8" r="1"/>',()=>{changing=!changing;sync();});
 const remove=btn('Quitar','wp-ref-remove',()=>{if(busy)return;generation++;pending=Promise.resolve();reset();form.saveDraft?.();});
 const backdrop=$('img');backdrop.alt='';backdrop.className='wp-ref-blur';
 function selectMode(next){mode=mode===next?'':next;changing=false;sync();}
 function sync(){
  frame.hidden=!source;controls.hidden=!!source&&!changing;remove.hidden=!(source||problem);pen.hidden=!source;
  undo.disabled=!strokes.length;
  canvas.classList.toggle('drawing',!!mode);
  for(const [button,key] of [[circle,'circle'],[arrow,'arrow'],[pen,'pen']])button.setAttribute('aria-pressed',String(mode===key));
  change.setAttribute('aria-expanded',String(changing));
  status.textContent=problem?problem.message:changing?'Elige una foto para sustituir la actual y sus marcas.':'';
 }
 function reset(){
  photo=source=problem=stroke=null;strokes.length=0;canvas.width=canvas.height=1;mode='circle';changing=false;
  backdrop.removeAttribute('src');tools.classList.remove('at-top');sync();
 }
 function point(e){
  const r=canvas.getBoundingClientRect();
  return [Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/r.width)),Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/r.height))];
 }
 function paint({kind,width,points}){
  const [x,y]=points[0],[u,v]=points[points.length-1],length=Math.hypot(u-x,v-y);
  ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle=ctx.fillStyle='#ffda03';ctx.lineWidth=width;
  ctx.beginPath();
  if(kind==='circle'){
   const r=Math.max(width*2,length<width?width*7:length/2);
   const cx=Math.max(r,Math.min(canvas.width-r,(x+u)/2)),cy=Math.max(r,Math.min(canvas.height-r,(y+v)/2));
   const size=Math.min(r,canvas.width/2,canvas.height/2);
   ctx.arc(Math.min(cx,canvas.width-size),Math.min(cy,canvas.height-size),Math.max(.1,size-width/2),0,Math.PI*2);
  }else if(kind==='arrow'){
   const angle=Math.atan2(v-y,u-x),head=Math.min(width*4.8,length*.45);
   ctx.moveTo(x,y);ctx.lineTo(u,v);
   for(const a of [angle-.63,angle+.63]){ctx.moveTo(u,v);ctx.lineTo(u-head*Math.cos(a),v-head*Math.sin(a));}
  }else{
   ctx.moveTo(x,y);
   for(let i=1;i<points.length-1;i++){
    const [a,b]=points[i],[c,d]=points[i+1];ctx.quadraticCurveTo(a,b,(a+c)/2,(b+d)/2);
   }
   ctx.lineTo(u,v);
  }
  ctx.stroke();
 }
 function redraw(){
  ctx.drawImage(source,0,0);
  for(const path of strokes)paint(path);
  if(stroke)paint(stroke);
 }
 canvas.onpointerdown=e=>{
  if(busy||!source||!mode||stroke||e.button!==0)return;
  e.preventDefault();canvas.setPointerCapture(e.pointerId);
  stroke={id:e.pointerId,kind:mode,width:4*canvas.width/canvas.getBoundingClientRect().width,points:[point(e)]};
  redraw();
 };
 function update(e){
  const p=point(e);
  if(stroke.kind==='pen')stroke.points.push(p);else stroke.points[1]=p;
 }
 canvas.onpointermove=e=>{if(stroke&&stroke.id===e.pointerId){update(e);redraw();}};
 canvas.onpointerup=e=>{
  if(!stroke||stroke.id!==e.pointerId)return;
  update(e);
  const [a,b]=stroke.points;
  if(stroke.kind!=='arrow'||Math.hypot(a[0]-b[0],a[1]-b[1])>stroke.width)strokes.push(stroke);
  stroke=null;redraw();sync();form.saveDraft?.();
 };
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(stroke&&stroke.id===e.pointerId){stroke=null;redraw();}};
 // Let the toolbar move out of the way without moving the photo.
 let drag=null;
 tools.addEventListener('pointerdown',e=>{drag={y:e.clientY,id:e.pointerId,moved:false};});
 tools.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||Math.abs(e.clientY-drag.y)<18)return;
  drag.moved=true;tools.classList.toggle('at-top',e.clientY<drag.y);
 });
 tools.addEventListener('click',e=>{if(drag?.moved&&e.detail){e.stopPropagation();e.preventDefault();}drag=null;},true);
 function pick(file){
  if(!file||busy)return;restoring=null;
  const token=++generation;problem=null;status.textContent='Preparando fotografía…';
  pending=(async()=>{
   try{
    const value=await prepareTaskReferencePhoto(file);
    if(token!==generation)return;
    const img=new Image();img.src=value;await img.decode();
    if(token!==generation)return;
    if(!ctx)throw Error('No se pudo abrir la foto.');
    reset();canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
    ctx.drawImage(img,0,0);source=img;photo=value;backdrop.src=value;
    sync();form.saveDraft?.();
   }catch(e){if(token===generation){if(!source)problem=e;sync();status.textContent=e.message;}}
  })();
 }
 for(const [label,path,capture] of [
  ['Tomar foto','<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>',true],
  ['Galería','<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',false]
 ]){
  const input=$('input');input.type='file';input.accept='image/*';input.hidden=true;
  if(capture)input.setAttribute('capture','environment');
  input.onchange=()=>{const file=input.files?.[0];input.value='';pick(file);};
  const button=btn('','',()=>{if(!busy)input.click();});
  button.innerHTML='<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">'+path+'</svg>';
  button.append($('span',label));controls.append(button);block.append(input);
 }
 head.append(heading,pen,remove);tools.append(circle,arrow,undo,change);frame.append(backdrop,canvas,tools);
 block.append(head,frame,status,controls);form.append(block);reset();
 let restoring=null;
 return {
  snapshot(){return restoring||(photo?{photo,strokes}:null);},
  clear(){generation++;pending=Promise.resolve();restoring=null;reset();},
  restore(saved){
   if(!saved?.photo?.startsWith('data:image/jpeg;base64,'))return;
   const token=++generation;restoring=saved;status.textContent='Recuperando foto…';
   pending=(async()=>{
    try{
     const img=new Image();img.src=saved.photo;await img.decode();
     if(token!==generation)return;
     canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;source=img;photo=saved.photo;backdrop.src=photo;
     for(const path of saved.strokes||[])strokes.push(path);
     redraw();sync();
    }catch{if(token===generation){reset();problem=Error('No se pudo recuperar la foto. Selecciónala otra vez o pulsa Quitar.');sync();}}
    finally{if(token===generation)restoring=null;}
   })();
  },
  async read(){
  await pending;if(problem)throw problem;
  if(stroke)throw Error('Termina la marca antes de guardar.');
  if(!strokes.length)return photo;
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw Error('No se pudieron guardar las marcas. Inténtalo de nuevo.');
  return prepareTaskReferencePhoto(blob);
 }};
}
function createWeekPicker(form,schedule,worker){
 const suggestion=$('div','','wp-suggest'),summary=$('div'),suggestedDay=$('strong'),reason=$('small');
 let recommended='';
 const accept=btn('Elegir','wp-accept',()=>{
  if(!recommended)return;
  if(recommended<today()){render();return;}
  choose(recommended);
 });
 summary.setAttribute('aria-live','polite');summary.append(suggestedDay,reason);
 suggestion.append(summary,accept);suggestion.hidden=true;
 function recommend(from,counts){
  const now=today();
  let lowest=Infinity,best;
  // In chronological order, keep the earliest date when loads tie.
  Array.from(row.children).forEach((cell,i)=>{
   const date=shift(from,i),count=counts.get(date)||0;
   if(date>=now&&count<lowest){lowest=count;recommended=date;best=cell;}
  });
  if(!best)return;
  best.classList.add('wp-recommended');
  best.setAttribute('aria-label',best.getAttribute('aria-label')+', día recomendado');
  const label=human(recommended,{weekday:'long',day:'numeric'});
  suggestedDay.textContent=label.charAt(0).toUpperCase()+label.slice(1);
  reason.textContent=lowest===0?'Sin tareas pendientes':lowest===1?'1 tarea activa':lowest+' tareas activas';
  accept.setAttribute('aria-label','Elegir '+human(recommended,{dateStyle:'full'}));
  suggestion.hidden=false;
 }
 const note=$('small','','wp-load-note');note.setAttribute('role','status');
 let revision=0;
 async function paintLoad(){
  const id=++revision,from=start,user=worker.value;
  recommended='';suggestion.hidden=true;
  note.textContent='Consultando carga…';
  try{
   const response=await rpc('work_plan_week',{p_from:from,p_to:from});
   if(id!==revision||panel.hidden||!Array.isArray(response?.tasks)){if(id===revision&&!panel.hidden)note.textContent='Carga no disponible';return;}
   const counts=new Map();
   for(const t of response.tasks){
    if(t.worker_id!==user||!['pending','in_progress'].includes(t.status)||!t.scheduled_on)continue;
    counts.set(t.scheduled_on,(counts.get(t.scheduled_on)||0)+1);
   }
   Array.from(row.children).forEach((cell,i)=>{
    const d=shift(from,i),n=counts.get(d)||0;
    const ring=cell.querySelector('b');
    ring.style.setProperty('--load-color',!n?'#52e3aa':n<=2?'#ffdf62':n<=4?'#ff9953':'#ff637b');
    ring.style.setProperty('--load-end',Math.min(n,6)*60+'deg');
    ring.dataset.count=n;
    cell.title=!n?'Libre':n+(n===1?' tarea':' tareas');
    cell.setAttribute('aria-label',human(d,{dateStyle:'full'})+', '+cell.title);
   });
   recommend(from,counts);
   note.textContent='Tareas activas';
   for(const [label,color] of [['0','#52e3aa'],['1–2','#ffdf62'],['3–4','#ff9953'],['5+','#ff637b']]){
    const key=$('span',label);key.style.color=color;note.append(key);
   }
  }catch{if(id===revision)note.textContent='Carga no disponible';}
 }
 worker.addEventListener('change',()=>{if(!panel.hidden)render();});
 const day={value:''},trigger=btn('','wp-date',toggle),caption=$('span','Por distribuir');
 trigger.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#ffda03" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 11h18"/></svg>';
 trigger.append(caption);trigger.setAttribute('aria-expanded','false');
 const panel=$('div','','wp-week'),bar=$('div','','wp-week-bar'),month=$('strong'),row=$('div','','wp-week-row');
 panel.hidden=true;panel.setAttribute('role','group');panel.setAttribute('aria-label','Fecha de la tarea');
 month.setAttribute('aria-live','polite');
 const back=btn('‹','',()=>moveWeek(-1)),next=btn('›','',()=>moveWeek(1));
 back.setAttribute('aria-label','Semana anterior');next.setAttribute('aria-label','Semana siguiente');
 const none=btn('Por distribuir','wp-none',()=>choose(''));
 bar.append(back,month,next);panel.append(bar,row,note,suggestion,none);schedule.append(trigger);schedule.after(panel);
 let start;
 function choose(date,restore=false){
  day.value=date;caption.textContent=date?human(date,{weekday:'short',day:'numeric',month:'short'}):'Por distribuir';
  trigger.setAttribute('aria-label','Fecha: '+(date?human(date,{dateStyle:'full'}):caption.textContent));close(!restore);if(!restore)form.saveDraft?.();
 }
 function close(focus=false){panel.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus({preventScroll:true});}
 function toggle(){
  if(!panel.hidden)return close();
  start=monday(day.value||today());panel.hidden=false;render();trigger.setAttribute('aria-expanded','true');
  panel.scrollIntoView({block:'nearest'});
 }
 function moveWeek(n){start=shift(start,n*7);render(n);}
 function render(direction=0){
  const end=shift(start,6),now=today(),label=d=>human(d,{month:'long',year:'numeric'});
  month.textContent=start.slice(0,7)===end.slice(0,7)?label(start):human(start,{month:'short',...(start.slice(0,4)!==end.slice(0,4)?{year:'numeric'}:{})})+' – '+label(end);
  row.replaceChildren();
  ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].forEach((name,i)=>{
   const d=shift(start,i),cell=btn('','wp-day',()=>choose(d));
   cell.append($('span',name),$('b',String(Number(d.slice(-2)))));
   cell.setAttribute('aria-label',human(d,{dateStyle:'full'}));cell.setAttribute('aria-pressed',String(d===day.value));
   if(d===now)cell.setAttribute('aria-current','date');
   row.append(cell);
  });
  void paintLoad();
  none.setAttribute('aria-pressed',String(!day.value));
  if(direction&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)row.animate?.([{transform:'translateX('+direction*24+'px)',opacity:.4},{transform:'none',opacity:1}],{duration:180,easing:'ease-out'});
 }
 let origin=null;
 panel.addEventListener('touchstart',e=>{origin=e.touches.length===1?e.touches[0]:null;},{passive:true});
 panel.addEventListener('touchcancel',()=>{origin=null;});
 panel.addEventListener('touchend',e=>{
  if(!origin)return;
  const t=e.changedTouches[0],dx=t.clientX-origin.clientX,dy=t.clientY-origin.clientY;origin=null;
  if(Math.abs(dx)<35||Math.abs(dx)<Math.abs(dy)*1.4)return;
  e.preventDefault();moveWeek(dx<0?1:-1);
 },{passive:false});
 form.addEventListener('click',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!trigger.contains(e.target))close();});
 form.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape'){e.preventDefault();close(true);}});
 day.restoreDate=d=>choose(d,true);
 return day;
}
function attachTaskDraft(form,dialog,worker,priority,day,title,description,reference){
 const row=$('div','','wp-draft'),note=$('small'),initialWorker=worker.value;
 const key='wp:new:v1:'+draftOwner+':'+(person||'team');
 let closed=false,dirty=false,previous='',failed=false;
 const discard=btn('Descartar','',()=>{
  if(busy||form.activeDictation)return;
  try{localStorage.removeItem(key);}catch{warn();return;}
  worker.value=initialWorker;title.value=description.value='';title.setCustomValidity('');description.setCustomValidity('');
  priority.restorePriority('normal');day.restoreDate('');reference.clear();
  previous='';dirty=false;failed=false;row.hidden=true;title.focus();
 });
 function warn(){failed=true;row.hidden=false;discard.hidden=true;note.textContent='No se pudo guardar el borrador en este navegador.';}
 row.append(note,discard);row.hidden=true;form.prepend(row);
 if(!draftOwner){warn();return;}
 function save(){
  if(closed)return;
  dirty=true;
  try{
   const record={worker:worker.value,title:title.value,description:description.value,priority:priority.value,date:day.value,image:reference.snapshot()};
   if(!record.title&&!record.description&&!record.date&&!record.image&&record.priority==='normal'&&record.worker===initialWorker){
    localStorage.removeItem(key);row.hidden=true;previous='';return;
   }
   const raw=JSON.stringify(record);
   if(raw!==previous){localStorage.setItem(key,raw);previous=raw;}
   if(failed){failed=false;row.hidden=true;}
  }catch{warn();}
 }
 try{
  previous=localStorage.getItem(key)||'';
  if(previous){
   const d=JSON.parse(previous);
   if(Array.from(worker.options).some(o=>o.value===d.worker)&&typeof d.title==='string'&&typeof d.description==='string'){
    worker.value=d.worker;title.value=d.title;description.value=d.description;
    if(Object.prototype.hasOwnProperty.call(priorities,d.priority))priority.restorePriority(d.priority);
    if(d.date&&/^\d{4}-\d{2}-\d{2}$/.test(d.date)&&Number.isFinite(Date.parse(d.date)))day.restoreDate(d.date);
    reference.restore(d.image);row.hidden=false;note.textContent='Borrador recuperado';
   }
  }
 }catch{warn();}
 form.saveDraft=save;
 for(const field of [title,description])field.addEventListener('input',save);
 worker.addEventListener('change',save);
 form.clearDraft=()=>{closed=true;try{if(localStorage.getItem(key)===previous)localStorage.removeItem(key);}catch{}};
 dialog.addEventListener('close',()=>{if(dirty&&!closed&&failed)save();closed=true;},{once:true});
}
function edit(task,initialDay=''){const managers=data.people.filter(p=>task?canEditTask(p,task)&&p.user_id===task.worker_id:canCreateTask(p));if(!managers.length)return;modal(task?'Editar tarea':'Nueva tarea',(form,dialog)=>{const worker=field(form,'Trabajador',select(managers.map(p=>[p.user_id,p.full_name+' · '+p.role_title]),task?.worker_id||(managers.some(p=>p.user_id===person)?person:managers[0].user_id)));worker.disabled=!!task||managers.length===1;if(managers.length===1&&managers[0].is_self)worker.parentElement.hidden=true;if(!task){dialog.classList.add('plan-create');form.classList.add('plan-create-form');}
const taskWeek=task?.week_start||week;const priority=priorityField(form,task?.priority||'normal');let day;if(task)day=field(form,'Distribución inicial',select([['','Por distribuir en la semana'],...Array.from({length:7},(_,i)=>{const d=shift(taskWeek,i);return [d,human(d,{weekday:'long',day:'numeric'})];})],task?.scheduled_on||''));const title=field(form,'Tarea',$('input'));title.required=true;title.maxLength=180;title.value=task?.title||'';const description=field(form,'Indicaciones',$('textarea'));description.maxLength=3000;description.value=task?.description||'';enableTaskDictation(form,dialog,title,'tarea');enableTaskDictation(form,dialog,description,'indicaciones');const reference=task?null:mountTaskReferencePicker(form);if(!task){
 for(const [input,name] of [[title,'Nombre de la tarea'],[description,'Indicaciones']]){
  input.required=true;input.placeholder=name;input.setAttribute('aria-label',name);
  const star=$('span','*','wp-required-star');star.setAttribute('aria-hidden','true');
  input.parentElement.append(star);
  const validate=()=>input.setCustomValidity(input.value.trim()?'':input===title?'Escribe o dicta el nombre de la tarea.':'Escribe o dicta las indicaciones.');
  input.addEventListener('input',validate);
  input.addEventListener('invalid',validate);
  const label=input.closest('label');label.firstChild.remove();form.insertBefore(label,priority.parentElement);
 }
 title.autofocus=true;
 const schedule=$('div','','plan-create-schedule');form.insertBefore(schedule,title.closest('label'));
 priority.parentElement.querySelector('.plan-priority-field-label').hidden=true;
 schedule.append(priority.parentElement);
 day=createWeekPicker(form,schedule,worker);
 if(initialDay)day.restoreDate(initialDay);
 attachTaskDraft(form,dialog,worker,priority,day,title,description,reference);
}
return async()=>{if(!task&&(!title.value.trim()||!description.value.trim())){const missing=title.value.trim()?description:title;missing.focus();throw Error(missing===title?'Falta el nombre de la tarea.':'Faltan las indicaciones.');}const args={p_worker:worker.value,p_week:!task&&day.value?monday(day.value):taskWeek,p_date:day.value||null,p_title:title.value,p_description:description.value,p_priority:priority.value};const photo=reference?await reference.read():null;if(!task){const id=await rpc('work_plan_create_configured',{...args,p_photo:photo,p_requirement:'any',p_budget:null});form.clearDraft?.();return id;}return rpc('work_plan_assign',{p_id:task?.id||null,...args,p_expected:task?.revision||null});};});}
function configure(task,onlySchedule=false){
 modal('Horario y recordatorios',form=>{
  form.append($('p',task.title,'plan-muted'));
  if(!task.scheduled_on)form.append($('p',onlySchedule?'Distribuye la tarea en un día para activar la alarma.':'Distribuye la tarea en un día para activar la repetición o la alarma.','plan-message'));
  const start=field(form,'◷ Hora de inicio',$('input'));start.type='time';start.value=(task.start_time||'').slice(0,5);
  const end=field(form,'◷ Hora de finalización',$('input'));end.type='time';end.value=(task.end_time||'').slice(0,5);
  const reminder=field(form,'🔔 Recordatorio',select([['','Ninguno'],['0','A la hora de inicio'],['5','5 minutos antes'],['10','10 minutos antes'],['15','15 minutos antes'],['30','30 minutos antes'],['60','1 hora antes'],['120','2 horas antes'],['1440','1 día antes']],task.reminder_minutes==null?'':String(task.reminder_minutes)));
  const repeat=field(form,'↻ Repetir',select(Object.entries(repeats),task.repeat_kind||'none'));
  const interval=field(form,'Cada (intervalo)',$('input'));interval.type='number';interval.min=1;interval.max=365;interval.step=1;interval.value=task.repeat_interval||1;
  const until=field(form,'Fin de repetición (opcional)',$('input'));until.type='date';until.value=task.repeat_until||'';if(task.scheduled_on)until.min=task.scheduled_on;
  const sync=()=>{const recurring=repeat.value!=='none';interval.parentElement.hidden=!['daily','weekly','monthly','monthly_last_weekday','yearly'].includes(repeat.value);until.parentElement.hidden=!recurring;reminder.disabled=!start.value||!task.scheduled_on;end.disabled=!start.value;if(!start.value){end.value='';reminder.value='';}if(!recurring)until.value='';};
  repeat.disabled=!task.scheduled_on||onlySchedule;start.onchange=repeat.onchange=sync;sync();
  if(onlySchedule){repeat.parentElement.hidden=interval.parentElement.hidden=until.parentElement.hidden=true;start.onchange=()=>{sync();interval.parentElement.hidden=until.parentElement.hidden=true;};}
  if(!onlySchedule)form.append($('small','Las repeticiones generan tareas independientes para conservar el historial. Los cambios se aplican a esta tarea y a las próximas que aún no se hayan generado.','plan-muted'));
  form.append(btn('Limpiar configuración','plan-secondary',()=>{start.value='';end.value='';reminder.value='';if(!onlySchedule){repeat.value='none';interval.value=1;until.value='';}start.onchange();}));
  return ()=>rpc('work_plan_configure',{p_id:task.id,p_expected:task.revision,p_start:start.value||null,p_end:end.value||null,p_reminder:reminder.value===''?null:Number(reminder.value),p_repeat:onlySchedule?(task.repeat_kind||'none'):repeat.value,p_interval:onlySchedule?(task.repeat_interval||1):interval.parentElement.hidden?1:Number(interval.value),p_until:onlySchedule?(task.repeat_until||null):until.value||null});
 });
}
function progress(task,p){modal('Actualizar tarea',form=>{const options=Object.entries(labels).filter(([key])=>task.bar_restock?['pending','in_progress','done'].includes(key):key!=='cancelled'||p.can_manage);const state=field(form,'Estado',select(options,task.status));const note=field(form,'Observación',$('textarea'));note.maxLength=2000;note.value=task.progress_note||'';return ()=>rpc('work_plan_status',{p_id:task.id,p_status:state.value,p_note:note.value,p_expected:task.revision});});}
let renderedDay=today();
setInterval(()=>{
 if(document.hidden||busy||document.querySelector('dialog[open]')||renderedDay===today())return;
 const day=today();
 if(week===monday(renderedDay))week=monday(day);
 renderedDay=day;void load();
},30000);
// Focus and visibilitychange usually arrive together when returning to the app.
let resumeTimer;
function resumePlan(){
 clearTimeout(resumeTimer);
 if(planLoadToken&&!planMounted)return;
 if(document.hidden||busy||document.querySelector('dialog[open]'))return;
 resumeTimer=setTimeout(()=>{
  if(document.hidden||busy||document.querySelector('dialog[open]'))return;
  const day=today();
  if(week===monday(renderedDay))week=monday(day);
  renderedDay=day;void load();
 },100);
}
window.addEventListener('focus',resumePlan);
document.addEventListener('visibilitychange',resumePlan);
window.addEventListener('online',resumePlan);
void load();
})();
