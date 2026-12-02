window.CartelCashClosure={mount({client,trigger}){
 const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
 const btn=(text,fn,cls='secondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
 const rpc=async(name,args={})=>{const r=await client.rpc(name,args);if(r.error)throw Error(r.error.message);return r.data;};
 const iso=d=>d.toISOString().slice(0,10);
 const dateText=d=>d?new Intl.DateTimeFormat('es-CU',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')):'Sin fecha';
 const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const monday=d=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()-((t.getUTCDay()+6)%7));return t;};
 const money=(v,c)=>new Intl.NumberFormat('es-CU',{style:'currency',currency:c,currencyDisplay:'code'}).format(Number(v));
 const source={excel:'Histórico Excel',manual:'Movimiento manual',budget:'Solicitud de presupuesto',bar:'Cuadre de nevera',transfer:'Traspaso entre fondos',inventory_order_transfer:'Reposición de insumos por pedido',ceo_dispatch:'Cuadre con CEO'};
 const statusLabel={already:'Realizado previamente',executed:'Realizado durante el cuadre',pending:'Pendiente',previous:'Conciliado anteriormente'};
 const steps=['Período','Movimientos','Conciliar','Ejecutar pendientes','Cerrar cuadre'];
 const dialog=el('dialog','','cash-dialog'),heading=el('header','','cash-header'),title=el('h2','Cuadre de caja'),close=btn('×',()=>{if(!busy&&(!dirty||confirm('¿Cerrar sin guardar los cambios del cuadre?')))dialog.close();},'close');const branding=el('div','','cash-heading-copy');branding.append(el('small','EL CARTEL STUDIO · FINANZAS'),title);heading.append(branding,close);
 const progress=el('div','','cash-progress'),body=el('section','','cash-body'),foot=el('footer','','cash-footer'),message=el('p','','cash-message');message.setAttribute('role','status');dialog.append(heading,progress,body,message,foot);document.body.append(dialog);
 let step=0,mode='week',start='',end='',week='',rows=[],states=new Map(),busy=false,dirty=false,requestId=null,report=null,view='wizard',fundFilter='';
 function setWeek(value){const d=monday(value);week=iso(d);start=week;d.setUTCDate(d.getUTCDate()+6);end=iso(d);}
 function reset(){fundFilter='';step=0;mode='week';setWeek(today());rows=[];states=new Map();dirty=false;requestId=crypto.randomUUID();report=null;view='wizard';draw();}
 const state=r=>r.settled?'previous':states.get(r.id)||'pending';
 const pending=()=>rows.filter(r=>state(r)==='pending');
 function syncRow(r,status){const peers=r.transfer_ref?rows.filter(x=>!x.settled&&x.source===r.source&&x.transfer_ref===r.transfer_ref&&x.currency===r.currency):[r];for(const x of peers)if(!x.settled)states.set(x.id,status);dirty=true;}
 function groups(list){const map=new Map();for(const r of list){if(!map.has(r.fund_label))map.set(r.fund_label,[]);map.get(r.fund_label).push(r);}return map;}
 function totals(list){const box=el('div','','cash-totals');for(const currency of ['USD','CUP']){const subset=list.filter(r=>r.currency===currency);let incoming=0,outgoing=0;for(const r of subset){const a=Number(r.amount);if(a>0)incoming+=a;else outgoing-=a;}const card=el('div','','cash-total');card.append(el('strong',currency),el('span','Ingresos '+money(incoming,currency)),el('span','Retiros '+money(outgoing,currency)),el('b','Neto '+money(incoming-outgoing,currency)));box.append(card);}return box;}
 function rowCard(r,interactive,stage){const row=el('article','','cash-row'),copy=el('div','','cash-copy');copy.append(el('strong',r.concept),el('small',[dateText(r.occurred_on),source[r.source]||'Movimiento registrado',r.area,r.requester?'Solicitó: '+r.requester:null,r.carried?'Pendiente de otro período':null].filter(Boolean).join(' · ')));if(r.transfer_ref){const peers=rows.filter(x=>x.id!==r.id&&x.source===r.source&&x.transfer_ref===r.transfer_ref&&x.currency===r.currency);if(peers.length)copy.append(el('small','Contrapartida: '+[...new Set(peers.map(x=>x.fund_label))].join(', ')));else if(r.origin)copy.append(el('small','Origen: '+(r.origin==='project'?'Proyecto':r.origin==='fixed'?'Gastos fijos':'Fondo registrado')));}
 const amount=el('strong',(Number(r.amount)>0?'+':'')+money(r.amount,r.currency),'cash-amount '+(Number(r.amount)<0?'negative':'positive'));const fundTag=el('small',r.fund_label,'cash-fund-tag');copy.append(fundTag);row.append(copy,amount);
 if(interactive&&!r.settled){const label=el('label','','cash-check'),input=el('input');input.type='checkbox';input.checked=stage===2?state(r)==='already':state(r)==='executed';input.onchange=()=>{syncRow(r,input.checked?(stage===2?'already':'executed'):'pending');draw();};label.append(input,el('span',stage===2?'Ya realizado':'Efectuado ahora'));row.prepend(label);row.classList.add('cash-row-checkable');if(input.checked)row.classList.add('cash-row-checked');}else row.append(el('small',statusLabel[state(r)]||'Pendiente','cash-badge '+(state(r)==='pending'?'pending':'done')));return row;}
 function list(list,interactive=false,stage=0){
 const container=el('div','','cash-groups'),filters=el('div','','cash-filters');filters.append(el('span','Filtrar por fondo','cash-filter-label'));
 const funds=groups(list);if(fundFilter&&!funds.has(fundFilter))fundFilter='';
 for(const [name,count] of [['',list.length],...[...funds].map(([name,entries])=>[name,entries.length])]){
  const b=btn((name||'Todos')+' ('+count+')',()=>{fundFilter=name;draw();},'cash-filter');b.setAttribute('aria-pressed',String(fundFilter===name));filters.append(b);
 }
 container.append(filters);const visible=fundFilter?funds.get(fundFilter)||[]:list;
 if(!visible.length)container.append(el('p','No hay movimientos en esta sección.','cash-empty'));
 for(const [fund,items] of groups(visible)){const section=el('section','','cash-fund'),head=el('div','','cash-fund-head');head.append(el('h3',fund),el('small',items.length+' movimientos'));section.append(head,totals(items));for(const r of items)section.append(rowCard(r,interactive,stage));container.append(section);}
 return container;
 }
 function summary(){const grid=el('div','','cash-summary');for(const [label,num,cls] of [['Movimientos',rows.length,''],['Conciliados',rows.length-pending().length,'good'],['Pendientes',pending().length,'warn']]){const card=el('div','','cash-stat '+cls),icon=el('span',cls==='good'?'✓':cls==='warn'?'◷':'☷','cash-stat-icon'),copy=el('div','','cash-stat-copy');copy.append(el('strong',String(num)),el('small',label));card.append(icon,copy);grid.append(card);}return grid;}
 function dateField(label,value,change){const l=el('label',label),input=el('input');input.type='date';input.value=value;input.onchange=()=>change(input.value);l.append(input);return l;}
 async function load(){if(!start||!end||start>end){message.textContent='Selecciona un rango válido.';return;}await perform(async()=>{rows=await rpc('treasury_cash_preview',{p_start:start,p_end:end});states=new Map();fundFilter='';dirty=false;step=1;draw();});}
 async function perform(fn){if(busy)return;busy=true;message.textContent='Procesando…';for(const b of foot.querySelectorAll('button'))b.disabled=true;try{await fn();message.textContent='';}catch(e){message.textContent=e.message||'No se pudo completar.';}finally{busy=false;for(const b of foot.querySelectorAll('button'))b.disabled=false;}}
 function draw(){progress.replaceChildren();body.replaceChildren();foot.replaceChildren();message.textContent='';title.textContent=view==='history'?'Historial de cuadres':view==='report'?'Cuadre archivado':'Cuadre de caja';
 if(view==='report'){renderReport(body,report);foot.append(btn('Historial',history),btn('Imprimir reporte',()=>printReport(report),'primary'));return;}
 if(view==='history'){body.append(el('p','Consultando cuadres…'));foot.append(btn('Nuevo cuadre',reset,'primary'));return;}
 steps.forEach((s,i)=>{const n=el('div','','cash-step'+(i===step?' active':i<step?' done':''));n.append(el('b',i<step?'✓':['▦','☷','✓','⇄','✓'][i]),el('span',s));progress.append(n);});
 if(step===0){
 const intro=el('div','','cash-period-intro'),icon=el('span','▦','cash-period-icon'),copy=el('div');copy.append(el('h3','Selecciona el período'),el('p','Elige las fechas de los movimientos que vas a conciliar.'));intro.append(icon,copy);body.append(intro);
 const layout=el('div','','cash-period-layout'),left=el('section','','cash-period-panel'),right=el('section','','cash-period-panel');
 left.append(el('h4','¿Cómo deseas definirlo?'));const modes=el('div','','cash-mode-options');
 for(const [key,glyph,label,desc] of [['week','▦','Por semana','Semana completa · lunes a domingo'],['date','◷','Por fecha','Selecciona un rango personalizado']]){
  const option=btn('',()=>{mode=key;if(key==='week')setWeek(today());draw();},'cash-mode-card');option.setAttribute('aria-pressed',String(mode===key));
  const top=el('div','','cash-mode-top');top.append(el('span',glyph,'cash-mode-icon'),el('span',mode===key?'✓':'○','cash-mode-state'));
  option.append(top,el('strong',label),el('small',desc));modes.append(option);
 }
 left.append(modes);right.append(el('h4','Período seleccionado'));
 const range=el('div','','cash-period-range');range.append(el('span','▦','cash-range-icon'),el('strong',dateText(start)+' — '+dateText(end)));right.append(range);
 if(mode==='week'){
  const nav=el('div','','cash-week-nav');const shift=delta=>{const d=new Date(week+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta*7);setWeek(iso(d));draw();};
  nav.append(btn('‹',()=>shift(-1),'cash-week-arrow'),dateField('Elegir semana',week,v=>{if(v){setWeek(v);draw();}}),btn('›',()=>shift(1),'cash-week-arrow'));right.append(nav);
  const calendar=el('div','','cash-week-grid');for(let i=0;i<7;i++){const d=new Date(week+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+i);const tile=el('div','','cash-week-day');if(iso(d)===today())tile.classList.add('today');tile.append(el('small',['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][i]),el('strong',String(d.getUTCDate())),el('small',new Intl.DateTimeFormat('es-CU',{month:'short',timeZone:'UTC'}).format(d)));calendar.append(tile);}right.append(calendar,btn('Esta semana',()=>{setWeek(today());draw();},'cash-this-week'));
 }else{const fields=el('div','','cash-dates');const updateRange=()=>{range.querySelector('strong').textContent=(start?dateText(start):'Sin fecha')+' — '+(end?dateText(end):'Sin fecha');};fields.append(dateField('Desde',start,v=>{start=v;updateRange();}),dateField('Hasta',end,v=>{end=v;updateRange();}));right.append(fields);}
 layout.append(left,right);body.append(layout);foot.append(el('span','Paso 1 de 5 · Período','cash-footer-step'),btn('◷ Historial de cuadres',history),btn('Consultar movimientos ›',load,'primary'));return;
 }
 body.append(el('p',dateText(start)+' — '+dateText(end),'cash-range'),summary());
 if(step===1){body.append(el('h3','Movimientos por fondo'),list(rows));}
 if(step===2){body.append(el('h3','Marca los movimientos que ya realizaste'),list(rows.filter(r=>!r.settled),true,2));}
 if(step===3){body.append(el('h3','Operaciones pendientes de ejecutar'),el('p','Marca cada operación después de entregar o recibir el efectivo. Las contrapartidas del mismo traspaso se marcan juntas.','cash-hint'),list(rows.filter(r=>!r.settled&&state(r)!=='already'),true,3));}
 if(step===4){body.append(el('h3','Revisión final'),el('p','Los pendientes se conservarán para el próximo cuadre.'),list(rows));}
 foot.append(el('span','Paso '+(step+1)+' de 5 · '+steps[step],'cash-footer-step'),btn('‹ Anterior',()=>{step--;fundFilter='';draw();}));if(step<4)foot.append(btn('Continuar ›',()=>{step++;fundFilter='';draw();},'primary'));else foot.append(btn('Guardar y cerrar cuadre',save,'primary'));
 }
 async function save(){if(!confirm('¿Archivar este cuadre con '+pending().length+' movimientos pendientes?'))return;await perform(async()=>{report=await rpc('treasury_cash_close',{p_id:requestId,p_start:start,p_end:end,p_rows:rows.map(r=>({id:r.id,version:r.version,status:state(r)}))});dirty=false;view='report';draw();});}
 async function history(){if(dirty&&!confirm('¿Salir del cuadre sin guardar?'))return;dirty=false;view='history';draw();await perform(async()=>{const records=await rpc('treasury_cash_history');body.replaceChildren();if(!records.length)body.append(el('p','Todavía no hay cuadres archivados.'));for(const r of records){const b=btn(dateText(r.start_on)+' — '+dateText(r.end_on)+' · '+r.rows.length+' movimientos',()=>{report=r;view='report';draw();},'cash-history-card');body.append(b);}});}
 function renderReport(target,r){target.append(el('h2','El Cartel Studio · Cuadre de caja'),el('p',dateText(r.start_on)+' — '+dateText(r.end_on)),el('p','Archivado: '+new Date(r.created_at).toLocaleString('es-CU',{timeZone:'America/Havana'})),el('p','Referencia: '+r.id),el('p','Conciliados: '+r.rows.filter(x=>x.status!=='pending').length+' · Pendientes: '+r.rows.filter(x=>x.status==='pending').length));
 for(const [fund,items] of groups(r.rows)){const section=el('section','','cash-report-fund');section.append(el('h3',fund),totals(items));for(const entry of items){const line=el('div','','cash-report-line');line.append(el('strong',entry.concept),el('span',[dateText(entry.occurred_on),entry.requester,source[entry.source]||'Movimiento registrado',money(entry.amount,entry.currency),entry.previous?'Conciliado anteriormente':statusLabel[entry.status]].filter(Boolean).join(' · ')));section.append(line);}target.append(section);}target.append(el('p','Firma del responsable: __________________________'));
 }
 function printReport(r){const w=window.open('','_blank');if(!w){message.textContent='Permite la ventana emergente para imprimir.';return;}w.document.title='Cuadre de caja';const style=w.document.createElement('style');style.textContent='body{font:12px Arial;color:#111;margin:20px}h2{font-size:20px}h3{border-bottom:1px solid #888;margin-top:18px}.cash-report-line{display:grid;gap:4px;padding:7px 0;border-bottom:1px solid #ddd;break-inside:avoid}.cash-totals{display:flex;gap:20px}.cash-total{display:grid;gap:3px}.cash-report-fund{break-inside:auto}@page{margin:12mm}';w.document.head.append(style);const page=el('main');renderReport(page,r);w.document.body.append(w.document.importNode(page,true));w.focus();w.print();}
 trigger.onclick=()=>{reset();dialog.showModal();};dialog.addEventListener('cancel',e=>{if(busy||(dirty&&!confirm('¿Cerrar sin guardar los cambios?')))e.preventDefault();});
}};