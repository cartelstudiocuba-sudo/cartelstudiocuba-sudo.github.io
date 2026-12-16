(()=>{'use strict';
function createController({root=document,client:providedClient=null,debtId=null,incidentTask=null,onTechnical=null,onChanged=null,onClosed=null}={}){
const taskMode=!!(debtId||incidentTask),$=id=>root.querySelector('#'+id),api=window.CartelRequestsCenter,client=providedClient||CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
let rows=[],filter='active',busy=false,loaded=false,canCollect=false,canHandover=false,selected=null,saving=false,autoOpened=false;
let requested=debtId||new URLSearchParams(location.search).get('debt');const fromPlan=!taskMode&&new URLSearchParams(location.search).get('from')==='plan';
const el=(tag,t,c)=>{const x=document.createElement(tag);if(t!=null)x.textContent=t;if(c)x.className=c;return x;};
const statuses={approval:'Pendiente de aprobación',pending:'Pendiente de pago',partial:'Pago parcial',destination_pending:'Liquidada · destino del equipo pendiente',paid:'Liquidada',exempt:'Exonerada',rejected:'Rechazada',resolved:'Cerrada'};
const collecting=r=>['pending','partial'].includes(r.status),custody=r=>Math.max(0,Number(r.cash_in_custody)||0),handover=r=>r.status==='destination_pending'&&custody(r)>0;
const closed=r=>['destination_pending','paid','exempt','rejected','resolved'].includes(r.status)&&!handover(r);
const balance=r=>collecting(r)?Math.max(0,Math.round((Number(r.amount)-Number(r.paid))*100)/100):0;
const status=r=>handover(r)?'Cobro completo · pendiente de entrega':statuses[r.status]||r.status;
const money=(n,c)=>new Intl.NumberFormat('es-CU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)||0)+' '+c;
const date=s=>s?String(s).slice(0,10).split('-').reverse().join('/'):'Sin fecha';
const button=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;};
async function rpc(name,args={}){const {data,error}=await client.rpc(name,args);if(error)throw error;return data;}
function figures(r){const box=el('div',null,'debt-money');for(const [label,value] of [['Importe',r.amount],['Cobrado',r.paid],[r.status==='approval'?'Por aprobar':handover(r)?'Por entregar':'Por cobrar',r.status==='approval'?r.amount:handover(r)?custody(r):balance(r)]]){const tile=el('div');tile.append(el('small',label),el('strong',money(value,r.currency)));box.append(tile);}return box;}
function progress(r){const p=el('div',null,'debt-progress'),bar=el('span');bar.style.width=Math.max(0,Math.min(100,Number(r.paid)/Number(r.amount)*100||0))+'%';p.append(bar);return p;}
function stages(r){const box=el('div',null,'debt-stages'),current=r.status==='approval'?0:collecting(r)?1:handover(r)?2:3;for(const [i,label] of ['Aprobación','Cobro','Entrega','Liquidada'].entries()){const active=i===current,done=i<current;const step=el('div',null,'debt-stage');step.dataset.state=done?'done':active?'active':'future';step.append(el('span',done?'✓':String(i+1),'debt-stage-dot'),el('small',label));box.append(step);}if(['exempt','rejected'].includes(r.status))box.hidden=true;return box;}
function header(r){const h=el('div',null,'debt-head'),image=el('span',null,'debt-icon'),copy=el('div');if(r.photo){const img=el('img');img.src=r.photo;img.alt='';image.append(img);}else image.append(api.icon('economic'));copy.append(el('small',r.code+' · '+r.area),el('h3',r.title),el('span',status(r),'debt-chip'));h.append(image,copy);return h;}
// Executive follow-up (option D). Scope to the first detail screen; the signature form stays unchanged.
const executiveIcons={
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 collect:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9h1m10 6h1"/>',
 delivery:'<path d="m12 3 9 5-9 5-9-5 9-5zM3 8v9l9 5 9-5V8M12 13v9"/>',
 user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
 amount:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 4 16 4 16 0V5M4 11v6c0 4 16 4 16 0v-6"/>',
 wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M21 10h-6a3 3 0 0 0 0 6h6M15 13h1"/>',
 receipt:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3zM8 8h8M8 12h8M8 16h5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
 pen:'<path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 6zM12 21h9"/>',
 history:'<path d="M5 3h10l4 4v14H5zM15 3v5h4M8 12h8M8 16h8"/>',
 trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>'
};
function debtIcon(key){const icon=el('span',null,'debt-executive-icon');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+executiveIcons[key]+'</svg>';return icon;}
function debtValue(r){return r.status==='approval'?['Por aprobar',r.amount]:handover(r)?['Por entregar',custody(r)]:collecting(r)?['Por cobrar',balance(r)]:['Saldo pendiente',0];}
function executiveHero(r){const hero=el('section',null,'debt-executive-hero');hero.dataset.state=closed(r)?'closed':handover(r)?'handover':'active';const product=header(r),metric=el('div',null,'debt-executive-balance'),[label,value]=debtValue(r);metric.append(el('small',label),el('strong',money(value,r.currency)));hero.append(product,metric);return hero;}
function executiveStages(r){const box=el('nav',null,'debt-executive-ribbon');box.setAttribute('aria-label','Etapas del seguimiento');if(['exempt','rejected'].includes(r.status)){box.hidden=true;return box;}const current=r.status==='approval'?0:collecting(r)?1:handover(r)?2:3;for(const [i,label,key] of [[0,'Aprobación','check'],[1,'Cobro','collect'],[2,'Entrega','delivery'],[3,'Liquidada','check']]){const step=el('div',null,'debt-executive-step');step.dataset.index=String(i);step.dataset.state=i<current||closed(r)&&i===3?'done':i===current?'active':'future';if(i===current)step.setAttribute('aria-current','step');step.append(debtIcon(step.dataset.state==='done'?'check':key),el('span',label));box.append(step);}return box;}
function executiveFacts(r){const box=el('section',null,'debt-executive-facts'),person=el('div',null,'debt-executive-panel'),amounts=el('div',null,'debt-executive-panel debt-executive-amounts');for(const [key,label,value] of [['user','Responsable del pago',r.payer||'Sin responsable'],['calendar','Fecha límite',date(r.due)]]){const row=el('div',null,'debt-fact-row'),copy=el('div');copy.append(el('small',label),el('strong',value));row.append(debtIcon(key),copy);person.append(row);}const [label,value]=debtValue(r);for(const [key,title,n,cls] of [['amount','Importe',r.amount,''],['wallet','Cobrado',r.paid,'debt-amount-paid'],['receipt',label,value,'debt-amount-current']]){const row=el('div',null,'debt-amount-row '+cls);row.append(debtIcon(key),el('span',title),el('strong',money(n,r.currency)));amounts.append(row);}box.append(person,amounts);return box;}
function executiveDisclosure(title,key){const box=el('details',null,'debt-detail-section debt-executive-disclosure'),summary=el('summary');summary.append(debtIcon(key),el('span',title),el('span','⌄','debt-disclosure-chevron'));box.append(summary);return box;}
function section(title,value){const box=el('section',null,'debt-detail-section');box.append(el('h3',title),el('p',value||'—'));return box;}
function footer(label,fn){const a=$('debt-action');a.hidden=!label;a.textContent=label||'';a.onclick=fn||null;a.disabled=false;}
function lock(value){saving=value;for(const b of $('detail').querySelectorAll('button'))b.disabled=value;}
function returnButton(){ $('back-plan').hidden=!fromPlan;$('back-plan').onclick=()=>{location.href='/plan-trabajo.html?embedded=1';};}
// The signature belongs to the original operation, not to the collector displayed in the timeline.
function signatureControl(entry,box){
 const action=button('',async()=>{
  action.disabled=true;
  try{
   if(!box.hidden){box.hidden=true;action.setAttribute('aria-expanded','false');label.textContent='Ver firma';return;}
   const src=await rpc('area_debt_signature',{p_operation:entry.id});
   if(typeof src!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(src))throw Error('Firma no disponible');
   const img=el('img');img.src=src;img.alt='Firma de '+(entry.signer||'quien entregó');
   box.replaceChildren(el('strong',(entry.stage==='collect'?'Firma del trabajador: ':'Firma de recepción: ')+(entry.signer||'Firmante')),img);
   box.hidden=false;action.setAttribute('aria-expanded','true');label.textContent='Ocultar firma';
  }catch(e){box.replaceChildren(el('small',e.message||'No se pudo consultar la firma.'));box.hidden=false;action.setAttribute('aria-expanded','true');label.textContent='Ocultar firma';}
  finally{action.disabled=false;}
 },'debt-timeline-sign');
 const label=el('span','Ver firma');action.append(debtIcon('pen'),label);action.setAttribute('aria-expanded','false');action.title='Firma de '+(entry.signer||'firmante')+' · '+date(entry.at);return action;
}
function paymentTimeline(r){
 const list=el('ol',null,'debt-timeline'),evidence=new Map((r.evidence||[]).map(e=>[e.id,e]));
 const payments=(r.payments||[]).map((p,i)=>({p,i,ev:evidence.get(p.id)})).sort((a,b)=>{
  const day=String(a.p.date||'').localeCompare(String(b.p.date||''));
  if(day)return day;
  const atA=Date.parse(a.ev?.at||a.p.at||''),atB=Date.parse(b.ev?.at||b.p.at||'');
  return Number.isFinite(atA)&&Number.isFinite(atB)&&atA!==atB?atA-atB:a.i-b.i;
 });
 const receipt=(r.evidence||[]).find(e=>e.stage==='handover');
 function add(p,ev,isReceipt=false){
  const item=el('li',null,'debt-timeline-item'),node=el('span',null,'debt-timeline-node'),line=el('div',null,'debt-timeline-row'),actor=el('span',null,'debt-timeline-actor');
  node.append(debtIcon('check'));item.append(node,line);
  const isChief=p.source==='area_chief',name=p.actor_name||ev?.actor||'Sin identificar',role=isReceipt?'Manager General':isChief?'Jefe de Área':'';
  actor.append(debtIcon('user'),el('span',name),...(role&&name!==role?[el('span','· '+role,'debt-timeline-role')]:[]));actor.title=name+(role&&name!==role?' · '+role:'');
  const source=el('span',isReceipt?'Recepción del Manager General':isChief?'Cobro del área':'Pago registrado','debt-timeline-source');source.title=source.textContent;
  const when=el('time',date(p.date||ev?.at),'debt-timeline-date');
  const at=ev?.at||(isReceipt?r.handover?.at:p.at);
  if(at&&Number.isFinite(Date.parse(at))){
   when.setAttribute('datetime',at);
   when.append(el('span',' · '+new Date(at).toLocaleTimeString('es-CU',{timeZone:'America/Havana',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})));
  }
  line.append(when,source,actor);
  if(ev){const box=el('div',null,'debt-timeline-evidence');box.hidden=true;line.append(signatureControl(ev,box));item.append(box);}
  else line.append(el('span',r.task_readonly&&p.source==='area_chief'?'Constancia no disponible en este perfil':'Sin firma','debt-timeline-no-sign'));
  line.append(el('strong',money(p.amount,r.currency),'debt-timeline-amount'));
  if(isReceipt&&r.handover?.receiver_name&&r.handover.actor_name){
   const sender=el('small',null,'debt-timeline-sender');
   sender.append(debtIcon('user'),el('span','Entregó '+r.handover.actor_name));
   line.append(sender);
  }
  list.append(item);
 }
 for(const {p,ev} of payments)add(p,ev);
 if(receipt)add({date:r.handover?.date,amount:receipt.amount??r.handover?.amount,actor_name:r.handover?.receiver_name||receipt.signer||r.handover?.actor_name},receipt,true);
 return list;
}
// The technical task has its own responsibility at every economic stage.
function technicalDebtGuidance(r){
 if(handover(r))return 'El trabajador ya liquidó el saldo. El Jefe de Área tiene que entregar el efectivo y el Manager General confirmar la recepción mediante su firma. Concilia con el Jefe de Área que esa entrega se complete y continúa el seguimiento del destino del equipo para cerrar la reposición.';
 if(collecting(r))return 'En esta fase, únicamente el Jefe de Área está autorizado a realizar y registrar los cobros, y tiene asignada esa tarea. Como Gestor Técnico, debes conciliar con él el cobro pendiente y dar seguimiento hasta la liquidación del saldo. De que se complete ese cobro depende que puedas finalizar tu tarea y avanzar hacia el cierre definitivo de la reposición económica.';
 if(r.status==='approval')return 'El Jefe de Área debe aprobar el compromiso económico antes de iniciar los cobros. Coordina con él y da seguimiento a la aprobación para poder avanzar con tu tarea.';
 if(r.status==='destination_pending')return 'El saldo del trabajador está liquidado. Continúa con el seguimiento técnico y define el destino del equipo según corresponda para cerrar definitivamente la reposición.';
 if(r.status==='rejected')return 'La reposición económica fue rechazada. Consulta la decisión registrada y coordina con el Jefe de Área si corresponde una nueva medida técnica.';
 if(r.status==='exempt')return 'La responsabilidad económica fue exonerada. Comprueba que el seguimiento técnico esté resuelto para finalizar la incidencia.';
 return 'El compromiso económico está cerrado. Consulta las constancias y verifica que no queden acciones técnicas pendientes.';
}
function open(r){selected=r.id;$('detail').dataset.view='executive';const body=$('detail-body');body.replaceChildren(executiveHero(r),executiveStages(r),executiveFacts(r));$('detail').querySelector('h2').textContent='Seguimiento de deuda';$('close-footer').textContent=taskMode?'Volver al plan':'Cerrar';$('close-footer').onclick=()=>$('detail').close();returnButton();
 const technicalNote=!!(incidentTask&&r.task_readonly);const panel=el('section',null,'debt-current debt-executive-current');panel.append(el('h3',handover(r)?'Entrega al Manager General':collecting(r)?'Cobro al trabajador':r.status==='approval'?'Pendiente de aprobación':closed(r)?'Compromiso liquidado':'Seguimiento'));
 panel.append(el('p',technicalNote?technicalDebtGuidance(r):handover(r)?(canHandover?'Entrega el efectivo y solicita al Manager General que firme en este dispositivo.':'El efectivo está en custodia del área. El Manager General firma en el dispositivo del Jefe de Área.'):collecting(r)?(canCollect?'Cada cobro requiere la firma del trabajador. Al completar el saldo se habilita la entrega al Manager General.':'Consulta el saldo y el historial de cobros. El responsable autorizado registra los pagos.'):r.status==='approval'?'Primero se debe aprobar el compromiso económico.':r.status==='destination_pending'?'El compromiso económico ha finalizado. La decisión sobre el destino del equipo se mantiene en Incidencias.':'Consulta las constancias y los pagos registrados.'));
 if(custody(r)>0)panel.append(el('strong','En custodia del área: '+money(custody(r),r.currency),'debt-custody'));
 if(r.handover)panel.append(el('strong','Recibido por '+(r.handover.receiver_name||r.handover.actor_name||'Manager General')+' · '+money(r.handover.amount,r.currency),'debt-received'));
 if(!technicalNote)body.append(panel);
 const history=executiveDisclosure('Cobros y constancias','history');history.open=true;const count=(r.payments||[]).length;const summary=history.querySelector('summary');summary.insertBefore(el('span',count+' '+(count===1?'cobro':'cobros'),'debt-timeline-count'),summary.lastChild);const timeline=paymentTimeline(r);if(timeline.children.length){const scroll=el('div',null,'debt-timeline-scroll');scroll.append(timeline);history.append(scroll);}if(!count)history.append(el('p','Sin cobros registrados','debt-history-empty'));body.append(history);
 const info=executiveDisclosure('Información de la incidencia','info');info.append(section('Responsable del pago',r.payer),section('Fecha de detección y fecha límite',date(r.date)+' · '+date(r.due)),section('Proyecto',r.project),section('Problema detectado',r.problem),section('Medida adoptada',r.solution),section('Acuerdo de reposición',r.agreement));body.append(info);if(technicalNote){const icon=el('span',null,'debt-technical-alert-icon');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.2 5.1 3.3 24a2 2 0 0 0 1.7 3h22a2 2 0 0 0 1.7-3L17.8 5.1a2.1 2.1 0 0 0-3.6 0Z"/><path d="M16 12v7m0 4h.01"/></svg>';const copy=el('div',null,'debt-technical-alert-copy');copy.append(...panel.childNodes);panel.classList.add('debt-technical-alert');panel.append(icon,copy);body.append(panel);}
 footer(collecting(r)&&canCollect?'＋ Registrar cobro':handover(r)&&canHandover?'Registrar entrega':incidentTask&&onTechnical&&r.status==='destination_pending'?'Seguimiento técnico':null,()=>{if(collecting(r)&&canCollect||handover(r)&&canHandover)sign(r,handover(r)?'handover':'collect');else if(incidentTask&&onTechnical&&r.status==='destination_pending'){const d=$('detail');d.addEventListener('close',onTechnical,{once:true});d.close();}});if(!$('detail').open)$('detail').showModal();
}
// Payment option A: a compact summary, editable amount, projected balance and horizontal signature.
function sign(r,stage){
 $('detail').dataset.view='signature';
 const body=$('detail-body'),isCollect=stage==='collect',max=isCollect?balance(r):custody(r);
 $('detail').dataset.signStage=stage;
 $('detail').querySelector('h2').textContent=isCollect?'Registrar cobro':'Registrar entrega';$('back-plan').hidden=true;$('close-footer').textContent='Volver';$('close-footer').onclick=()=>open(r);
 const top=el('section',null,'debt-payment-top'),product=header(r),copy=product.lastChild,payer=el('div',null,'debt-payment-payer');payer.append(debtIcon('user'),el('span','Pagador: '+(r.payer||'Sin responsable')));copy.append(payer);top.append(product,executiveStages(r));body.replaceChildren(top);
 const form=el('section',null,'debt-sign-form debt-payment-form'),stats=el('div',null,'debt-payment-stats');
 for(const [key,title,value,kind] of [['amount','Deuda total',r.amount,'total'],['check','Cobrado',r.paid,'paid'],['calendar',isCollect?'Pendiente':'Por entregar',max,'pending']]){
  const tile=el('div',null,'debt-payment-stat'),info=el('div');tile.dataset.kind=kind;info.append(el('small',title),el('strong',money(value,r.currency)));tile.append(debtIcon(key),info);stats.append(tile);
 }
 form.append(stats);
 const amount=el('input');amount.id='debt-amount';amount.type='number';amount.inputMode='decimal';amount.step='0.01';amount.min='0.01';amount.max=String(max);amount.value=max.toFixed(2);amount.readOnly=!isCollect;amount.setAttribute('aria-label',isCollect?'Cobrar ahora':'Importe recibido');
 const row=el('div',null,'debt-payment-entry'),modes=el('div',null,'debt-payment-modes'),modeGroup=el('div',null,'debt-payment-mode-group');modeGroup.setAttribute('role','group');modeGroup.setAttribute('aria-label','Modalidad de pago');
 let partialAmount='',mode='full',amountCents=Math.round(max*100);
 const partial=button('Pago parcial',()=>chooseMode('partial'),'debt-payment-mode'),full=button('Pagar saldo completo',()=>chooseMode('full'),'debt-payment-mode');modeGroup.append(partial,full);
 if(isCollect){const hint=el('small',null,'debt-payment-hint');hint.append(debtIcon('info'),el('span','Puedes cobrar en varias entregas.'));modes.append(modeGroup,hint);row.append(modes);}
 else{const hint=el('div',null,'debt-payment-hint');hint.append(debtIcon('info'),el('span','Entrega íntegra del efectivo cobrado.'));modes.append(hint);row.append(modes);}
 const amountBlock=el('div',null,'debt-payment-amount-block'),label=el('label',isCollect?'Cobrar ahora':'Importe recibido');label.htmlFor=amount.id;const field=el('div',null,'debt-payment-amount-field');field.append(amount,el('span',r.currency));const minus=button('−',()=>stepAmount(-1),'debt-payment-step'),plus=button('+',()=>stepAmount(1),'debt-payment-step');minus.setAttribute('aria-label','Reducir importe en 1 '+r.currency);plus.setAttribute('aria-label','Aumentar importe en 1 '+r.currency);minus.title='Reducir 1 '+r.currency;plus.title='Aumentar 1 '+r.currency;
 if(isCollect){const stepper=el('div',null,'debt-payment-stepper');stepper.append(minus,field,plus);amountBlock.append(label,stepper);}else amountBlock.append(label,field);row.append(amountBlock);
 const projected=el('div',null,'debt-payment-projected'),remainingLabel=el('small',isCollect?'Quedará pendiente':'Quedará por entregar'),remaining=el('strong',money(0,r.currency));projected.setAttribute('aria-live','polite');projected.append(remainingLabel,remaining);row.append(projected);form.append(row);
 const amountError=el('p','','debt-payment-error');amountError.setAttribute('role','status');amountError.hidden=true;form.append(amountError);
 const signature=el('section',null,'debt-payment-signature'),instruction=el('p',isCollect?(r.payer||'El trabajador')+' debe firmar al entregar este importe, como constancia del pago recibido.':(r.receiverName||'Manager General')+' · Firma al recibir '+money(max,r.currency)+' del Jefe de Área. Esta firma deja constancia de la entrega.','debt-payment-sign-instruction');
 const signatureRow=el('div',null,'debt-payment-sign-row'),signatureTitle=el('div',null,'debt-payment-sign-title');signatureTitle.append(el('strong',isCollect?'Firma del trabajador':'Firma del Manager General'),el('small','Con el dedo o el ratón.'));const pad=el('div',null,'debt-payment-pad'),canvas=el('canvas');
 canvas.width=640;canvas.height=220;canvas.setAttribute('aria-label',isCollect?'Área de firma manuscrita del trabajador':'Área de firma manuscrita del Manager General');canvas.tabIndex=0;pad.append(canvas,el('span',null,'debt-payment-sign-baseline'));const ctx=canvas.getContext('2d');let ink=false,drawing=false,last=null,attempt=null;
 function reset(){if(attempt)return;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ink=false;validate();}
 const position=e=>{const q=canvas.getBoundingClientRect();return{x:(e.clientX-q.left)*canvas.width/q.width,y:(e.clientY-q.top)*canvas.height/q.height};};
 canvas.addEventListener('pointerdown',e=>{if(saving||attempt||e.button>0||!validAmount())return;drawing=true;last=position(e);canvas.setPointerCapture?.(e.pointerId);e.preventDefault();});
 canvas.addEventListener('pointermove',e=>{if(!drawing||!last||saving||attempt)return;const p=position(e);if(Math.hypot(p.x-last.x,p.y-last.y)<1)return;ctx.strokeStyle='#17212d';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();last=p;ink=true;validate();e.preventDefault();});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{drawing=false;last=null;});
 const clear=button('Limpiar firma',()=>{reset();msg.textContent='';},'debt-payment-clear');clear.prepend(debtIcon('trash'));
 signatureRow.append(signatureTitle,pad,clear);signature.append(instruction,signatureRow);form.append(signature);const msg=el('p','','debt-message');msg.setAttribute('role','status');form.append(msg);body.append(form);
 const action=$('debt-action');footer(isCollect?'Registrar cobro firmado':'Registrar entrega firmada',async()=>{
  if(saving||!ink||(!attempt&&!validAmount()))return;
  if(!attempt)attempt={p_incident:r.incident_id,p_obligation:r.id,p_operation:crypto.randomUUID(),p_stage:stage,p_amount:Number(amount.value),p_signature:canvas.toDataURL('image/png')};
  lock(true);amount.disabled=true;msg.textContent='Guardando constancia…';
  try{await rpc('area_debt_record',attempt);await refresh();attempt=null;const fresh=rows.find(x=>x.id===r.id);if(fresh)open(fresh);else $('detail').close();if(onChanged)void Promise.resolve().then(onChanged).catch(()=>{});}
  catch(e){msg.textContent=(e.message||'No se pudo confirmar la operación.')+' · Reintenta el mismo envío para evitar duplicados.';action.textContent='Reintentar envío';}
  finally{lock(false);amount.disabled=!!attempt;clear.disabled=!!attempt;partial.disabled=full.disabled=!!attempt;if($('detail').dataset.view==='signature')validate();}
 });
 function validAmount(){const n=Number(amount.value),cents=Math.round(n*100);return amount.value!==''&&Number.isFinite(n)&&cents>0&&cents<=Math.round(max*100)&&Math.abs(n*100-cents)<=1e-6;}
 function validate(){
  const valid=validAmount(),cents=Math.round(Number(amount.value)*100);
  remaining.textContent=valid?money((Math.round(max*100)-cents)/100,r.currency):'—';
  projected.dataset.zero=String(valid&&cents===Math.round(max*100));
  partial.setAttribute('aria-pressed',String(mode==='partial'));full.setAttribute('aria-pressed',String(mode==='full'));
  amountError.hidden=valid||amount.value==='';amountError.textContent=valid||amount.value===''?'':'Introduce un importe de 0,01 a '+money(max,r.currency)+' con un máximo de dos decimales.';
  amount.setAttribute('aria-invalid',String(!valid&&amount.value!==''));
  minus.disabled=!isCollect||saving||!!attempt||amount.value===''||!Number.isFinite(cents)||cents<=1;
  plus.disabled=!isCollect||saving||!!attempt||cents>=Math.round(max*100);
  action.disabled=saving||!ink||(!attempt&&!valid);
 }
 function amountChanged(){
  if(attempt)return;
  const n=Number(amount.value),cents=validAmount()?Math.round(n*100):null;
  if(isCollect){mode=cents===Math.round(max*100)?'full':'partial';if(mode==='partial'&&cents!==null)partialAmount=amount.value;}
  if(ink&&cents!==amountCents){reset();msg.textContent='El importe cambió. El trabajador debe volver a firmar.';}
  amountCents=cents;validate();
 }
 function stepAmount(direction){
  if(!isCollect||saving||attempt)return;
  const limit=Math.round(max*100);if(limit<1)return;
  const raw=Number(amount.value),cents=Number.isFinite(raw)?Math.max(0,Math.min(limit,Math.round(raw*100))):0;
  amount.value=(Math.max(1,Math.min(limit,cents+direction*100))/100).toFixed(2);
  amountChanged();
 }
 function chooseMode(next){
  if(!isCollect||attempt||saving)return;
  if(next==='full'){if(mode==='partial'&&validAmount())partialAmount=amount.value;amount.value=max.toFixed(2);}
  else if(mode!=='partial'){amount.value=partialAmount&&Number(partialAmount)<max?partialAmount:'';}
  amountChanged();if(next==='partial')amount.focus();
 }
 amount.addEventListener('input',amountChanged);reset();
}

function render(){const totals=$('totals');totals.replaceChildren();for(const cur of new Set(rows.map(r=>r.currency))){const subset=rows.filter(r=>r.currency===cur),b=el('div',null,'debt-total');for(const [title,value,cls] of [['Por cobrar',subset.reduce((s,r)=>s+balance(r),0),'collect'],['En custodia del área',subset.reduce((s,r)=>s+custody(r),0),'handover'],['Cobrado',subset.reduce((s,r)=>s+Number(r.paid||0),0),'paid'],['Por aprobar',subset.filter(r=>r.status==='approval').reduce((s,r)=>s+Number(r.amount),0),'approval']]){const tile=el('div',null,'debt-stat');tile.dataset.kind=cls;tile.append(el('small',title+' · '+cur),el('strong',money(value,cur)));b.append(tile);}totals.append(b);}
 const q=$('search').value.trim().toLocaleLowerCase('es'),list=rows.filter(r=>(filter==='all'||filter==='active'&&(collecting(r)||handover(r)||r.status==='approval')||filter==='handover'&&handover(r)||filter==='approval'&&r.status==='approval'||filter==='closed'&&closed(r))&&[r.title,r.code,r.payer,r.project,r.area].join(' ').toLocaleLowerCase('es').includes(q));$('cards').replaceChildren(...list.map(r=>{const b=el('button',null,'debt-card');b.type='button';b.dataset.stage=handover(r)?'handover':collecting(r)?'collect':r.status;b.append(header(r),el('small','Reposición económica · '+(r.payer||'Sin responsable')),stages(r),figures(r),progress(r),el('small',handover(r)?'Pendiente de entrega al Manager General ›':'Fecha límite: '+date(r.due)+' · Ver detalle ›'));b.onclick=()=>open(r);return b;}));$('status').textContent=list.length?list.length+' '+(list.length===1?'registro':'registros')+' · Reposiciones económicas':'No hay deudas en esta vista.';
}
function taskLoading(text,retry=false){
 const body=$('detail-body');$('detail').dataset.view='executive';$('detail').querySelector('h2').textContent='Seguimiento de deuda';body.replaceChildren(el('p',text,'debt-task-loading'));footer(null);$('close-footer').textContent='Volver al plan';$('close-footer').onclick=()=>$('detail').close();if(retry)body.append(button('Reintentar',()=>void refresh(),'debt-primary'));if(!$('detail').open)$('detail').showModal();
}
function patchTaskPhoto(row){
 if(!row?.photo||selected!==row.id||!$('detail').open||!root.isConnected)return;
 const picture=$('detail-body').querySelector('.debt-head .debt-icon');
 if(picture&&!picture.querySelector('img')){const image=el('img');image.src=row.photo;image.alt='';picture.replaceChildren(image);}
}
async function refresh(){
 if(busy){if(saving)throw Error('La consulta todavía está en curso. Reintenta el mismo envío.');return;}
 busy=true;if(!taskMode)$('refresh').disabled=true;
 try{
  let data;
  if(incidentTask){
   // The technical task is already authorized by the incident follow-up RPC.
   // Prefer the unmodified Finance row and real role permissions wherever available.
   const [snapResult,debtResult]=await Promise.allSettled([rpc('incident_task_followup',{p_incident:incidentTask.equipment_incident_id,p_task:incidentTask.id}),rpc('area_debts')]);
   if(snapResult.status!=='fulfilled')throw snapResult.reason;
   const snap=snapResult.value,i=snap?.incident,p=snap?.equipment,o=i?.obligations?.find(x=>x.task_id===incidentTask.id&&x.kind==='economic');
   if(!o||!p)throw Error('No se encontró la reposición económica vinculada.');
   requested=o.id;
   if(debtResult.status==='fulfilled'&&debtResult.value?.rows?.some(r=>r.id===requested))data=debtResult.value;
   else{
    // A technical profile may consult its incident but cannot collect/receive money.
    // Use only fields returned by that existing authorized RPC; never expose signatures or grant finance actions.
    if(debtResult.status==='rejected'&&debtResult.reason?.code!=='42501')throw debtResult.reason;
    data={areas:['Audiovisual'],can_collect:false,can_receive:false,rows:[{id:o.id,item_id:p.id,incident_id:i.id,title:p.name,code:p.code,area:'Audiovisual',payer:o.payer,currency:o.currency,amount:o.amount,paid:o.recovered||0,status:o.status,cash_in_custody:Math.max(0,Number(o.area_collected||0)-Number(o.area_handover?.amount||0)),handover:o.area_handover,date:i.detected_on,due:o.due_on,project:i.project,problem:i.problem,solution:i.solution,agreement:o.description,evidence:[],payments:o.payments||[],task_readonly:true}]};
   }
  }else data=await rpc('area_debts');
  if(taskMode&&!root.isConnected)return;
  rows=(data.rows||[]).filter(r=>!taskMode||r.id===requested).map(r=>({...r,itemId:r.item_id,receiverName:data.receiver_name}));
  canCollect=data.can_collect===true;canHandover=data.can_handover===true;loaded=true;
  if(!taskMode){$('areas').textContent='Seguimiento de compromisos económicos · '+data.areas.join(' / ');render();}
  if(requested&&!autoOpened){const row=rows.find(r=>r.id===requested);if(row){autoOpened=true;open(row);}else if(taskMode)taskLoading('La deuda solicitada no está disponible en este perfil.',true);else{autoOpened=true;$('status').textContent='La deuda solicitada no está disponible en este perfil.';}}
  const current=rows;void api.loadThumbnails(client,current).then(()=>{if(rows!==current)return;if(taskMode)patchTaskPhoto(current[0]);else render();}).catch(()=>{});
 }catch(e){
  if(taskMode){if(!root.isConnected)return;if(!saving)taskLoading('No se pudo consultar la deuda. Comprueba tu acceso y vuelve a intentarlo.',true);}
  else{if(!loaded){rows=[];$('cards').replaceChildren();$('totals').replaceChildren();}$('status').textContent='No se pudieron consultar las deudas. Comprueba tu acceso o pulsa Actualizar.';}
  if(saving)throw e;
 }finally{busy=false;if(!taskMode)$('refresh').disabled=false;}
}
$('close').onclick=$('close-footer').onclick=()=>{if(!saving)$('detail').close();};
$('detail').addEventListener('cancel',e=>{if(saving)e.preventDefault();});
if(taskMode){
 $('detail').addEventListener('close',()=>{root.remove();onClosed?.();},{once:true});
 taskLoading('Cargando seguimiento de deuda…');
}else{
 $('filters').addEventListener('click',e=>{const b=e.target.closest('button[data-filter]');if(!b)return;filter=b.dataset.filter;for(const x of $('filters').querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));if(loaded)render();});$('search').oninput=()=>{if(loaded)render();};$('refresh').onclick=()=>void refresh();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!saving)void refresh();});
}
void refresh();
}
let taskHost=null;
function openTask({debtId,incidentTask,client,onChanged,onClosed,onTechnical}){
 if(!debtId&&!incidentTask?.equipment_incident_id)return false;
 if(taskHost?.isConnected){taskHost.querySelector('dialog')?.focus();return true;}
 const host=document.createElement('div');host.className='area-debts debt-task-host';
 host.innerHTML='<dialog id="detail" aria-label="Seguimiento de deuda"><header><span class="debt-executive-brand" aria-hidden="true"><b>EL CARTEL</b><small>STUDIO</small></span><h2>Seguimiento de deuda</h2><button type="button" id="close" aria-label="Cerrar">×</button></header><div id="detail-body"></div><footer><button type="button" id="back-plan" hidden>Volver al plan</button><button type="button" id="close-footer">Volver al plan</button><button type="button" id="debt-action" class="debt-primary" hidden></button></footer></dialog>';
 document.body.append(host);taskHost=host;
 createController({root:host,client,debtId,incidentTask,onTechnical,onChanged,onClosed:()=>{if(taskHost===host)taskHost=null;onClosed?.();}});
 return true;
}
window.CartelAreaDebts={openTask};
if(document.body.classList.contains('area-debts')&&document.getElementById('detail'))createController();
})();

