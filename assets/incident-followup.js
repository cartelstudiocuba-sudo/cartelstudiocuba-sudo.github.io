(()=>{'use strict';
// Shared incidence UI, independent of the inventory page and its navigation.
function create(env){
 const {dialog,form,$,rpc,item,showDialog,closeEditor,getEpoch,setReturn,getTaskId,taskIncidentMode,incidentDialog,viewerHost=document.body}=env;
 const values=()=>Object.fromEntries(new FormData(form).entries());
const n=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const b=(text,cls,fn)=>{const el=n('button',text,cls);el.type='button';el.onclick=fn;return el;};
const money=v=>new Intl.NumberFormat('es-CU',{style:'currency',currency:'USD',currencyDisplay:'code'}).format(v);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const safePhoto=s=>typeof s==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const hasPhoto=p=>safePhoto(p?.photo)||p?.has_photo===true;
function heading(title){return n('h2',title,'heading')}
function badge(text,cls=''){return n('span',text,'badge '+cls);}
function photo(p,small=false,lazy=false,full=false){if(env.photo)return env.photo(p,small,lazy,full);if(hasPhoto(p)){const image=n('img',null,small?'device-photo':'');image.decoding='async';if(lazy)image.loading='lazy';image.alt=p.name||'';if(safePhoto(p.photo))image.src=p.photo;else if(p?.has_photo){const name=full?'equipment_photos':'equipment_thumbnails';const read=()=>rpc(name,{p_ids:[p.id]}).then(rows=>{const src=rows?.[0]?.photo;if(safePhoto(src))image.src=src;});image._equipmentLoad=read;void read().catch(()=>{});}return image;}const empty=n('span','▧');empty.title='Sin fotografía registrada';empty.setAttribute('aria-label','Sin fotografía registrada');return empty;}
function facts(rows){const root=n('div',null,'facts');for(const [label,value] of rows){const el=n('div');el.append(n('small',label),n('strong',String(value??'—')));root.append(el);}return root;}
function table(headers,rows){const wrap=n('div',null,'table-wrap'),t=n('table'),head=n('thead'),tr=n('tr');for(const h of headers)tr.append(n('th',h));head.append(tr);const body=n('tbody');for(const row of rows){const line=n('tr');for(const val of row){const td=n('td');if(val instanceof Node)td.append(val);else td.textContent=String(val??'—');line.append(td);}body.append(line);}t.append(head,body);wrap.append(t);return wrap;}
function select(options,value,fn){const el=n('select');for(const [key,label] of options)el.append(new Option(label,key));el.value=value;el.onchange=()=>fn(el.value);return el;}
function field(root,label,name,value='',type='text',opts={}){const wrap=n('label',label,opts.wide?'wide':'');let input;if(opts.options){input=n('select');for(const [v,t] of opts.options)input.append(new Option(t,v));}else if(type==='textarea'){input=n('textarea');input.rows=3;}else{input=n('input');input.type=type;}input.name=name;input.value=String(value??'');if(opts.required)input.required=true;if(opts.min!=null)input.min=opts.min;if(opts.step!=null)input.step=opts.step;if(opts.max!=null)input.max=opts.max;if(opts.readonly)input.readOnly=true;wrap.append(input);root.append(wrap);return input;}
function recordIcon(kind){
  const paths={
    'chevron-right':'<path d="m9 5 7 7-7 7"/>',
    'clipboard':'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="2" width="6" height="5" rx="1"/><path d="M8 11h8M8 15h6"/>',
    'ruler':'<path d="m3 16 13-13 5 5L8 21zM7 12l3 3M11 8l3 3M15 4l3 3"/>',
    'pulse':'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
    'refresh':'<path d="M20 9a8 8 0 0 0-14-4L3 8m0-5v5h5m-4 7a8 8 0 0 0 14 4l3-3m0 5v-5h-5"/>',
    'calendar':'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4M17 3v4"/>',
    'folder':'<path d="M3 6h7l2 3h9v11H3z"/>',
    company:'<path d="M2 21h20M5 20V3h10v17M15 9h5v11M8 7h.5M11 7h.5M8 11h.5M11 11h.5M8 15h.5M11 15h.5M9 21v-3h2v3"/>',
    message:'<path d="M4 4h16v13H9l-5 4zM8 9h8M8 13h5"/>',
    'person':'<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3z"/>',
    'pause':'<circle cx="12" cy="12" r="9"/><path d="M10 8v8M14 8v8"/>',
    'info':'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    'arrow-left':'<path d="M20 12H4m6-6-6 6 6 6"/>',
    'arrow-right':'<path d="M4 12h16m-6-6 6 6-6 6"/>',
    'shield-check':'<path d="M12 3 20 6v6c0 4-3 7-8 10-5-3-8-6-8-10V6zM8 12l3 3 5-6"/>',
    check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    eraser:'<path d="M4 16l11-12 6 6-10 11H9zM8 12l6 6M10 21h11"/>',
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
function appendEquipmentZoomTrigger(picture,p){
 if(env.appendEquipmentZoomTrigger)return env.appendEquipmentZoomTrigger(picture,p);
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
 stage.tabIndex=0;stage.setAttribute('aria-label','Fotografía ampliable. Usa más y menos para cambiar el zoom.');image.draggable=false;stage.append(image);preview.append(head,stage,toolbar,hint);viewerHost.append(preview);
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
function incidentEvidenceInput(root,list,multiple=true,onChange){
 const wrap=n('section',null,'wide incident-evidence-picker'),title=n('strong','Evidencias fotográficas (opcional)'),gallery=n('input'),camera=n('input'),feedback=n('p','','muted'),actions=n('div',null,'incident-evidence-actions'),preview=n('div',null,'incident-evidence-grid');
 for(const input of [gallery,camera]){input.type='file';input.accept='image/*';input.hidden=true;}gallery.multiple=multiple;camera.setAttribute('capture','environment');gallery.setAttribute('aria-label','Seleccionar fotografías de evidencia');camera.setAttribute('aria-label','Tomar fotografía de evidencia');feedback.setAttribute('role','status');
 const limit=multiple?evidenceUploadLimit:1;
 const selectPhoto=b('Galería','',()=>gallery.click()),takePhoto=b('Tomar foto','',()=>camera.click());selectPhoto.prepend(recordIcon('gallery'));takePhoto.prepend(recordIcon('camera'));actions.append(selectPhoto,takePhoto);
 const header=n('div',null,'incident-evidence-header'),counter=n('span',null,'incident-evidence-count');header.append(title,counter);
 wrap.append(header,preview,actions,gallery,camera,feedback);root.append(wrap);
 function render(){onChange?.();preview.replaceChildren();counter.textContent=list.length+' de '+limit;preview.classList.toggle('is-empty',!list.length);if(!list.length){const empty=n('div',null,'incident-evidence-empty');empty.append(recordIcon('gallery'),n('span','Sin fotografías'));preview.append(empty);}for(const [index,f] of list.entries()){const card=n('div',null,'incident-evidence-card'),image=n('img'),remove=b('×','incident-evidence-remove',()=>{list.splice(index,1);render();feedback.textContent=summary();});image.src=f.content;image.alt=f.filename;remove.setAttribute('aria-label','Quitar foto '+(index+1));remove.disabled=pendingIncidentEvidence.has(list);card.append(image,remove);preview.append(card);}selectPhoto.disabled=takePhoto.disabled=pendingIncidentEvidence.has(list)||list.length>=limit;}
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

const incidentOutcomes={active:[['reviewed','Revisado y funcional'],['repaired','Reparado y funcional'],['cosmetic','Funcional con afectación estética'],['limitations','Funcional con limitaciones temporales'],['preventive','Pendiente de reparación preventiva'],['economic','Pendiente de reposición de su valor'],['accessory','Pendiente de reposición de un accesorio']],inactive:[['diagnosis','Pendiente de diagnóstico técnico'],['repair','Pendiente de reparación'],['repairing','En proceso de reparación'],['spare','Pendiente de adquisición de repuesto'],['replacement','Pendiente de reposición del equipo'],['economic','Pendiente de reposición de su valor'],['retirement','Pendiente de aprobación de baja'],['retired','Baja definitiva']]};
const incidentNoFollow=new Set(['reviewed','repaired','cosmetic','retired']);
const incidentEconomicNames={approval:'Pendiente de aprobación del Jefe de Área',pending:'Por cobrar · Jefe de Área',partial:'Cobro parcial · Jefe de Área',destination_pending:'Pagado · Pendiente de destino',paid:'Finalizado',exempt:'Exonerado',rejected:'Rechazado'};
const obligationNames=Object.fromEntries([...incidentOutcomes.active,...incidentOutcomes.inactive]);
const isObOpen=o=>!['resolved','paid','exempt','rejected'].includes(o.status);
const overdueOb=o=>isObOpen(o)&&o.status!=='destination_pending'&&!!o.due_on&&o.due_on<today();
const currencyAmount=(v,c)=>Number(v||0).toLocaleString('es-CU',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+c;
const obBalance=o=>['exempt','rejected'].includes(o.status)?0:Math.max(0,Number(o.amount)-Number(o.recovered||0));
const economicDestinations={keep:'Mantener en inventario',retire:'Baja · recepción por Manager General',deliver:'Baja · entrega a quien pagó'};
const economicMethods={cash:'Efectivo',transfer:'Transferencia',card:'Tarjeta',other:'Otro',unspecified:'No especificado'};
const incidentNames={detected:'Detectada',review:'En revisión',repair:'En reparación',resolved:'Resuelta'};
const localDay=date=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(date));
function incidentHero(i,equipment=null,full=false){
 const p=equipment||item(i.item_id),preview=n('section',null,'wide incident-workflow-hero'),picture=n('div',null,'incident-workflow-photo'),copy=n('div',null,'equipment-move-copy');
 picture.append(photo(p,false,false,full));copy.append(n('strong',p?.name||'Equipo'),n('small',p?.code||'—'),badge(i.archived_at?'Archivada':i.workflow_version===2&&i.status==='repair'?'En seguimiento':incidentNames[i.status]||i.status,'equipment-incident-badge '+i.status));preview.append(picture,copy);return preview;
}
function economicBadge(o){const el=n('span',(o.status==='destination_pending'&&Number(o.area_collected||0)>Number(o.area_handover?.amount||0)?'Pendiente de entrega económica':incidentEconomicNames[o.status]||o.status),'incident-economic-status');el.dataset.state=o.status;return el;}
function economicBalances(o){const metrics=n('div',null,'incident-economic-balance');for(const [label,value,cls] of [['Total',o.amount,'total'],['Pagado',o.recovered,'paid'],['Saldo del trabajador',obBalance(o),'pending']]){const cell=n('span',null,'economic-balance-'+cls);cell.append(n('small',label),n('strong',currencyAmount(value,o.currency)));metrics.append(cell);}return metrics;}
function economicProgress(o){const wrap=n('span',null,'incident-economic-progress'),percent=Math.min(100,Number(o.amount)>0?Math.round(Number(o.recovered||0)*100/Number(o.amount)):0),progress=n('progress');progress.max=100;progress.value=percent;progress.setAttribute('aria-label','Recuperación '+percent+'%');wrap.append(progress,n('small',percent+'%'));return wrap;}
const validEvidence=f=>!!f&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f.content||'');
function incidentEvidenceThumbnail(f,files=[f],index=0){
 const label=({registration:'Incidencia',payment:'Pago',destination:'Destino'}[f.purpose]||f.purpose||'Evidencia'),trigger=b('','incident-evidence-open',()=>openIncidentEvidence(files,index,trigger));trigger.setAttribute('aria-label','Ampliar fotografía '+(index+1)+' de '+files.length+' · '+label);
 const image=n('img');image.src=f.content;image.alt=f.filename||label;image.className='incident-evidence-thumb';trigger.append(image,n('small',label));return trigger;
}
function renderEvidenceGallery(root,files){
 const valid=(Array.isArray(files)?files:[]).filter(validEvidence),count=valid.length;
 if(!count)return 0;
 // Balanced rows: up to five photos per row, always filling the available width.
 const columns=Math.ceil(count/Math.ceil(count/5));
 for(let start=0;start<count;start+=columns){
  const row=n('div',null,'incident-evidence-row'),items=valid.slice(start,start+columns);
  row.style.setProperty('--evidence-columns',String(items.length));
  items.forEach((f,index)=>row.append(incidentEvidenceThumbnail(f,valid,start+index)));root.append(row);
 }
 return count;
}
function openIncidentEvidence(files,index,trigger){
 const gallery=files.filter(validEvidence);if(!gallery.length)return;
 let current=Math.min(Math.max(index,0),gallery.length-1);
 const viewer=n('dialog',null,'equipment-photo-preview incident-evidence-viewer'),head=n('div',null,'equipment-photo-preview-head'),close=b('×','',()=>viewer.close()),title=n('strong'),counter=n('small',null,'incident-evidence-counter'),image=n('img');
 const stage=n('div',null,'equipment-zoom-stage incident-evidence-stage'),prev=b('‹','incident-evidence-arrow previous',()=>navigate(-1)),next=b('›','incident-evidence-arrow next',()=>navigate(1));
 prev.setAttribute('aria-label','Fotografía anterior');next.setAttribute('aria-label','Fotografía siguiente');prev.hidden=next.hidden=gallery.length===1;
 const foot=n('div',null,'incident-evidence-viewer-actions'),zoom=n('div',null,'incident-evidence-zoom-controls'),minus=b('−','',()=>zoomTo(scale-.5)),plus=b('+','',()=>zoomTo(scale+.5)),reset=b('100%','',()=>zoomTo(1)),download=n('a','Descargar fotografía','primary action');
 minus.setAttribute('aria-label','Alejar fotografía');plus.setAttribute('aria-label','Acercar fotografía');reset.setAttribute('aria-label','Restablecer zoom');reset.setAttribute('aria-live','polite');
 viewer.setAttribute('aria-label','Galería de evidencias fotográficas');close.setAttribute('aria-label','Cerrar fotografía');counter.setAttribute('aria-live','polite');
 head.append(title,counter,close);stage.tabIndex=0;stage.setAttribute('aria-label','Fotografía ampliable. Flechas izquierda y derecha para cambiar de foto; más y menos para ampliar.');image.draggable=false;stage.append(image,prev,next);zoom.append(minus,reset,plus);foot.append(zoom,b('Cerrar','',()=>viewer.close()),download);viewer.append(head,stage,foot);viewerHost.append(viewer);
 let scale=1,x=0,y=0,fitWidth=0,fitHeight=0,moved=false,pinch=null,dragOrigin=null;const pointers=new Map();
 function paint(){
  const maxX=Math.max(0,(fitWidth*scale-stage.clientWidth)/2),maxY=Math.max(0,(fitHeight*scale-stage.clientHeight)/2);
  x=Math.min(maxX,Math.max(-maxX,x));y=Math.min(maxY,Math.max(-maxY,y));image.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+scale+')';stage.classList.toggle('zoomed',scale>1);
  reset.textContent=Math.round(scale*100)+'%';minus.disabled=scale<=1;plus.disabled=scale>=5;
 }
 function fit(){const width=stage.clientWidth,height=stage.clientHeight,ratio=(image.naturalWidth||1)/(image.naturalHeight||1);fitWidth=Math.min(width,height*ratio);fitHeight=fitWidth/ratio;image.style.width=fitWidth+'px';image.style.height=fitHeight+'px';paint();}
 function zoomTo(target,clientX,clientY){const value=Math.min(5,Math.max(1,target)),rect=stage.getBoundingClientRect(),px=Number.isFinite(clientX)?clientX-rect.left-rect.width/2:0,py=Number.isFinite(clientY)?clientY-rect.top-rect.height/2:0,factor=value/scale;x=px-(px-x)*factor;y=py-(py-y)*factor;scale=value;if(scale===1)x=y=0;paint();}
 function show(){const file=gallery[current];scale=1;x=y=0;pointers.clear();pinch=null;dragOrigin=null;moved=false;title.textContent=file.filename||'Evidencia fotográfica';counter.textContent=(current+1)+' / '+gallery.length;image.alt=file.filename||'Evidencia fotográfica';image.src=file.content;download.href=file.content;download.download=file.filename||'evidencia.jpg';prev.disabled=current===0;next.disabled=current===gallery.length-1;fit();}
 function navigate(direction){const target=current+direction;if(target<0||target>=gallery.length)return;current=target;show();}
 function twoPointers(){const [a,b]=[...pointers.values()];return {distance:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
 stage.addEventListener('pointerdown',e=>{if(e.target.closest?.('button')||e.pointerType==='mouse'&&e.button!==0)return;stage.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){moved=false;dragOrigin={x:e.clientX,y:e.clientY};}else if(pointers.size===2){pinch=twoPointers();moved=true;}});
 stage.addEventListener('pointermove',e=>{const old=pointers.get(e.pointerId);if(!old)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const value=twoPointers();if(pinch?.distance>0&&value.distance>0){x+=value.x-pinch.x;y+=value.y-pinch.y;zoomTo(scale*value.distance/pinch.distance,value.x,value.y);}pinch=value;moved=true;return;}if(pointers.size!==1||!dragOrigin)return;if(Math.hypot(e.clientX-dragOrigin.x,e.clientY-dragOrigin.y)>5)moved=true;if(moved&&scale>1){x+=e.clientX-old.x;y+=e.clientY-old.y;paint();}});
 function release(e,cancelled=false){if(!pointers.has(e.pointerId))return;const single=pointers.size===1;pointers.delete(e.pointerId);pinch=null;if(single&&!moved&&!cancelled)zoomTo(scale===1?2.5:1,e.clientX,e.clientY);if(!pointers.size){moved=false;dragOrigin=null;}else{moved=true;dragOrigin=[...pointers.values()][0];}}
 stage.addEventListener('pointerup',e=>release(e));stage.addEventListener('pointercancel',e=>release(e,true));
 stage.addEventListener('wheel',e=>{e.preventDefault();zoomTo(scale*(e.deltaY<0?1.2:1/1.2),e.clientX,e.clientY);},{passive:false});
 viewer.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();navigate(e.key==='ArrowLeft'?-1:1);}else if(['+','=','-','0'].includes(e.key)){e.preventDefault();zoomTo(e.key==='0'?1:e.key==='-'?scale-.5:scale+.5);}else if(e.target===stage&&['Enter',' '].includes(e.key)){e.preventDefault();zoomTo(scale===1?2.5:1);}else if(e.target===stage&&scale>1&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();y+=e.key==='ArrowUp'?40:-40;paint();}});
 const resize=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;resize?.observe(stage);image.addEventListener('load',fit);
 viewer.addEventListener('close',()=>{resize?.disconnect();viewer.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true});},{once:true});viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close();});viewer.showModal();show();stage.focus({preventScroll:true});
}
// Compact native disclosures: the chevron rotates, keyboard interaction remains native.
function economicDisclosure(title,icon,subtitle,content){
 const details=n('details',null,'incident-economic-more economic-accordion'),summary=n('summary',null,'economic-accordion-summary'),glyph=n('span',null,'economic-accordion-icon'),copy=n('span',null,'economic-accordion-copy'),arrow=n('span',null,'economic-accordion-arrow');
 glyph.append(recordIcon(icon));copy.append(n('strong',title),n('small',subtitle));arrow.append(recordIcon('chevron-right'));summary.append(glyph,copy,arrow);const body=n('div',null,'economic-accordion-body');body.append(...content);details.append(summary,body);return {details,body};
}
function economicDate(value){const day=String(value||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(day)?day.split('-').reverse().join('/'):(value||'—');}
function economicInfoRows(rows){const list=n('dl',null,'economic-info-list');for(const [icon,label,value] of rows){const row=n('div',null,'economic-info-row'),key=n('dt'),val=n('dd',String(value??'—'));key.append(recordIcon(icon),n('span',label));row.append(key,val);list.append(row);}return list;}
function economicTextBlock(icon,title,text){const section=n('section',null,'economic-text-block'),head=n('h4');head.append(recordIcon(icon),n('span',title));section.append(head,n('p',text||'—'));return section;}
function economicHistory(i){
 const list=n('div',null,'economic-history-list'),names={evaluation_reset:'Evaluación anulada',destination_reset:'Propuesta anulada',area_handover:'Entrega económica firmada',registered:'Registro',approve:'Aprobación',payment:'Pago',destination:'Entrega física registrada',destination_propose:'Destino propuesto',destination_approve:'Baja autorizada',destination_reject:'Destino rechazado',area_handover:'Recepción del efectivo',reject:'Rechazo',exempt:'Exoneración',note:'Seguimiento',resolve:'Resolución',update:'Actualización'};
 for(const h of i.history||[]){const row=n('article',null,'economic-history-event'),dot=n('span',null,'economic-history-dot'),copy=n('div',null,'economic-history-copy');dot.append(recordIcon(h.action==='payment'?'value':h.action==='destination'||h.action==='approve'?'check':'clock'));copy.append(n('strong',names[h.action]||h.action||'Actualización'),n('small',economicDate(h.at)+' · '+(h.actor_name||'Usuario')));if(h.note)copy.append(n('p',h.note));row.append(dot,copy);list.append(row);}if(!list.children.length)list.append(n('p','Sin actualizaciones registradas.','muted'));return list;
}
function chooseEconomicDestination(i,o,direct=false){
 let selected=null;const op=crypto.randomUUID();
 const root=showDialog('Definir destino del equipo',async()=>{
  const note=values().note?.trim();
  if(!selected||!note)throw Error('Selecciona el destino e indica el motivo.');
  await rpc('incident_v2_change',{p_incident:i.id,p_data:{action:'destination_propose',obligation_id:o.id,operation_id:op,destination:selected,note,evidence:[]}});
  return 'destination_propose';
 });
 dialog.classList.add('equipment-incident-dialog','incident-workflow-dialog','incident-economic-dialog');
 if(!direct)setReturn({incidentId:i.id,economicId:o.id});
 const equipment=item(i.item_id),hero=incidentHero(i,equipment,true);
 appendEquipmentZoomTrigger(hero.querySelector('.incident-workflow-photo'),equipment);
 root.append(hero);
 if(o.destination_plan?.stage==='rejected'){
  const old=o.destination_plan,notice=n('section',null,'wide destination-task');
  notice.append(n('strong','Propuesta rechazada por '+(old.authorised_name||'el Jefe de Área')),n('p',old.authorisation_note),n('small','Destino anterior · '+(old.kind==='deliver'?o.payer:'Manager General')));
  root.append(notice);
 }
 const picker=n('section',null,'economic-destination-picker'),intro=n('div',null,'economic-picker-intro');
 intro.append(n('h3','¿Qué se hará con el equipo?'));
 const choices=n('div',null,'economic-picker-choices');choices.setAttribute('role','group');choices.setAttribute('aria-label','Destino del equipo');
 const save=$('save');
 function sync(){save.disabled=!selected||!note.value.trim();}
 for(const [key,title,recipient,icon] of [['retire','Dar de baja','Recibe el Manager General','retire'],['deliver','Entregar al pagador','Recibe '+(o.payer||'quien pagó'),'transfer']]){
  const tile=b('','economic-picker-option',()=>{
   selected=key;
   for(const child of choices.children)child.setAttribute('aria-pressed',String(child===tile));
   note.disabled=false;note.placeholder='Explica brevemente el motivo…';sync();
  });
  tile.dataset.tone=key;tile.setAttribute('aria-pressed','false');
  const glyph=n('span',null,'economic-picker-icon'),copy=n('span',null,'economic-picker-copy'),check=n('span',null,'economic-picker-radio');
  glyph.append(recordIcon(icon));copy.append(n('strong',title),n('small',recipient));check.append(recordIcon('check'));tile.append(glyph,copy,check);choices.append(tile);
 }
 const notice=n('div',null,'economic-picker-notice');
 notice.append(recordIcon('shield-check'),n('span','El Jefe de Área autoriza la propuesta. La baja se registra al confirmar la entrega física.'));
 picker.append(intro,choices,notice);root.append(picker);
 const note=field(root,'Motivo de la baja','note','','textarea',{wide:true,required:true});
 note.disabled=true;note.placeholder='Selecciona un destino para escribir';note.rows=2;note.maxLength=2000;note.oninput=sync;
 save.textContent='Enviar a autorización';$('cancel').textContent='Volver';sync();root.scrollTop=0;
}
function signaturePad(root,retirementReceipt=false,receipt){
  const wrap=n('section',null,'wide incident-disposition-sign'),canvas=n('canvas'),clear=b('Limpiar firma','',()=>{ctx.fillStyle='#fff';ctx.fillRect(0,0,640,220);ink=false;receipt?.change(false);});canvas.width=640;canvas.height=220;canvas.setAttribute('aria-label','Firma manuscrita del receptor');const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,640,220);ctx.strokeStyle='#172635';ctx.lineWidth=3;ctx.lineCap='round';let drawing=false,ink=false,last=null;
  function position(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*640/r.width,(e.clientY-r.top)*220/r.height];}
  canvas.onpointerdown=e=>{if(e.button!==0&&e.pointerType==='mouse')return;drawing=true;last=position(e);canvas.setPointerCapture?.(e.pointerId);};
  canvas.onpointermove=e=>{if(!drawing)return;const next=position(e);if(next[0]!==last[0]||next[1]!==last[1]){ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(...next);ctx.stroke();if(!ink)receipt?.change(true);ink=true;}last=next;};
  canvas.onpointerup=canvas.onpointercancel=()=>{drawing=false;};
  if(retirementReceipt){const header=n('header',null,'retirement-receipt-sign-head'),title=n('strong','Firma de quien recibe'),stage=n('div',null,'retirement-receipt-canvas'),notice=n('aside',null,'wide retirement-receipt-notice');clear.prepend(recordIcon('retire'));header.append(title,clear);stage.append(canvas);wrap.append(header,stage);root.append(wrap);notice.append(recordIcon('warning'),n('span','La confirmación firmada ejecuta la baja definitiva del inventario.'));root.append(notice);}
  else if(receipt){
   const hint=n('div','Firma de '+receipt.name,'receipt-hint');
   hint.prepend(recordIcon('pencil'));clear.setAttribute('aria-label','Limpiar firma');
   clear.title='Limpiar firma';clear.replaceChildren(recordIcon('eraser'));
   wrap.append(canvas,hint,clear);root.append(wrap);
  }else{wrap.append(n('strong','Firma de quien recibe'),canvas,clear);root.append(wrap);}
  return ()=>ink?canvas.toDataURL('image/png'):null;
}
function economicMenus(root,i,o,epoch){
 const accord=economicDisclosure('Acuerdo y pagos','clipboard',(o.payments||[]).length+' '+((o.payments||[]).length===1?'pago registrado':'pagos registrados')+' · '+(o.payer||'Sin responsable'),[economicPanel(o,true)]);
 const incident=economicDisclosure('Información de la incidencia','info','Problema, medida y datos del equipo',[economicInfoRows([['calendar','Fecha de detección',economicDate(i.detected_on)],['folder','Proyecto',i.project||'—'],['person','Responsable de la incidencia',i.responsible],['pulse','Estado operativo',i.operational_state==='active'?'Activo':'Inactivo']]),economicTextBlock('warning','Problema detectado',i.problem),economicTextBlock('tool','Medida adoptada',i.solution)]);
 const history=economicDisclosure('Historial de seguimiento','clock',(i.history||[]).length+' '+((i.history||[]).length===1?'actualización':'actualizaciones'),[economicHistory(i)]);
 root.append(accord.details,incident.details,history.details);
 const evidence=n('section',null,'incident-economic-evidence'),receiptBox=n('section',null,'incident-economic-evidence');incident.body.append(evidence);if(o.destination?.receipt_signed||o.destination?.proof_type==='photo'){root.append(receiptBox);receiptBox.append(heading(o.destination.proof_type==='photo'?'Fotografía de la entrega':'Constancia firmada de baja'));}
 void rpc('incident_v2_evidence',{p_incident:i.id}).then(files=>{if(epoch!==getEpoch()||!files.some(validEvidence))return;const signatures=files.filter(f=>f.purpose==='destination_receipt'||f.purpose==='destination_photo'),photos=files.filter(f=>!signatures.includes(f));if(signatures.length&&receiptBox.isConnected)renderEvidenceGallery(receiptBox,signatures);if(photos.length){evidence.append(heading('Evidencias'));renderEvidenceGallery(evidence,photos);}}).catch(()=>{if(epoch===getEpoch())evidence.append(n('small','No se pudieron cargar las evidencias.'));});
}
function reviewReferences(root,i,o,delivery=false){
 const tools=n('span',null,'review-tools'),sheet=n('dialog',null,'review-sheet');
 tools.setAttribute('role','group');tools.setAttribute('aria-label','Consultar antecedentes');
 $('dialog-title').append(tools);
 const heading=n('h3','Antecedentes'),content=n('div',null,'review-sheet-content');
 const back=b(delivery?'Volver a la entrega':'Volver a la solicitud','review-back',()=>sheet.close());
 sheet.setAttribute('aria-label',delivery?'Antecedentes de la entrega':'Antecedentes de la solicitud');
 sheet.append(heading,content,back);root.append(sheet);
 let entries;
 const links=[['clipboard','Acuerdo y pagos'],['info','Información de la incidencia'],['clock','Historial de seguimiento']];
 for(const [index,[key,label]] of links.entries()){
  const button=b('','review-access',()=>{
   if($('save').disabled||sheet.open)return;
   if(!entries){
    economicMenus(content,i,o,getEpoch());
    entries=[...content.querySelectorAll(':scope > details')];
   }
   entries.forEach((entry,j)=>{entry.open=j===index;});
   sheet.showModal();
   content.scrollTop=entries[index].offsetTop-entries[0].offsetTop;
  });
  button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-haspopup','dialog');
  button.append(recordIcon(key));tools.append(button);
 }
}
function destinationTask(i,o,review){
 const plan=o.destination_plan,worker=plan.kind==='deliver',op=crypto.randomUUID(),photos=[];
 let reject=false,method='signature',signature,reason;
 const root=showDialog(review?'Solicitud de baja':worker?'Entrega al trabajador':'Recepción del equipo',async()=>{
  const data={action:review?(reject?'destination_reject':'destination_approve'):'destination',operation_id:op,obligation_id:o.id,proposal_at:plan.proposed_at,note:'',evidence:[]};
  if(review){
   if(reject){
    data.note=reason.value.trim();
    if(!data.note)throw Error('Explica el motivo del rechazo.');
   }
  }else{
   data.destination=plan.kind;
   if(worker)data.recipient=o.payer;
   if(method==='photo'){
    if(pendingIncidentEvidence.has(photos)||!photos.length)throw Error('Añade una fotografía de la entrega y espera a que se cargue.');
    data.proof_type='photo';data.photo=photos[0].content;
   }else{
    data.signature=signature();
    if(!data.signature)throw Error('Falta la firma de quien recibe el equipo.');
   }
  }
  await rpc('incident_v2_change',{p_incident:i.id,p_data:data});
  if(!review)return 'physical_delivery';
 });
 dialog.classList.add('equipment-incident-dialog','incident-workflow-dialog','incident-economic-dialog');
 const hero=incidentHero(i),panel=n('section',null,'wide destination-task'),save=$('save');
 appendEquipmentZoomTrigger(hero.querySelector('.incident-workflow-photo'),item(i.item_id));
 root.append(hero,panel);
 $('cancel').textContent=taskIncidentMode?'Volver a la tarea':env.requestMode?'Volver a Solicitudes':'Volver';
 if(review){
  panel.classList.add('compact-review');
  const lead=n('p');
  if(plan.proposed_name)lead.append(n('strong',plan.proposed_name),', Gestor Técnico, ');
  else lead.append('El Gestor Técnico ');
  lead.append('solicita la baja de este equipo. Estos son los dos destinos posibles.');
  const payer=String(o.payer||'').trim(),parts=payer.match(/^(.+?)\s+\(([^()]+)\)$/);
  const name=parts?.[1]||payer||'Trabajador',role=parts?.[2]||'Quien pagó la reposición';
  const options=n('div',null,'review-destinations');
  for(const [kind,icon,title,description] of [
   ['retire','company','Empresa','Recibe el Manager General'],
   ['deliver','person',name,role]
  ]){
   const proposed=kind===plan.kind,card=n('div',null,'review-destination');
   card.dataset.proposed=String(proposed);
   const top=n('div',null,'review-card-top'),status=n('span',proposed?'Propuesta':'Alternativa');
   if(proposed)status.prepend(recordIcon('check'));
   top.append(recordIcon(icon),status);
   card.append(top,n('strong',title),n('small',description));
   options.append(card);
  }
  const reasonCopy=n('div',null,'destination-reason'),copy=n('div');
  copy.append(n('strong','Motivo'),n('span',plan.note||'Sin motivo registrado'));
  reasonCopy.append(recordIcon('message'),copy);
  panel.append(lead,options,reasonCopy);
  reviewReferences(root,i,o);
  const box=n('div',null,'review-note');box.hidden=true;root.append(box);
  const prompt='¿Autoriza la baja y la entrega '+(worker?(payer?'a '+name:'al trabajador'):'al Manager General')+'?';
  const question=n('h3',prompt,'review-question');
  root.append(question);
  reason=field(box,'Motivo del rechazo','note','','textarea',{wide:true});
  reason.placeholder='Indique al Gestor Técnico qué debe corregir.';reason.maxLength=2000;
  const group=n('div',null,'incident-workflow-actions destination-secondary');
  const toggle=b('Rechazar','',()=>{
   if(save.disabled)return;
   reject=!reject;box.hidden=!reject;reason.required=reject;
   toggle.textContent=reject?'Cancelar rechazo':'Rechazar';
   question.textContent=reject?'La propuesta volverá al Gestor Técnico.':prompt;
   save.textContent=reject?'Confirmar rechazo':'Autorizar baja';
   if(!reject)save.prepend(recordIcon('check'));
   $('form-error').textContent='';
   if(reject)reason.focus();
  });
  group.append(toggle);save.before(group);save.textContent='Autorizar baja';
  save.prepend(recordIcon('check'));
  $('cancel').prepend(recordIcon('arrow-left'));
 }else if(worker){
  const payer=String(o.payer||'').trim(),parts=payer.match(/^(.+?)\s+\(([^()]+)\)$/);
  const name=parts?.[1]||payer||'Trabajador',recipient=n('div',null,'ticket-recipient');
  recipient.append(recordIcon('person'),n('small','Recibe'),n('strong',name));
  if(parts)recipient.append(n('small',parts[2]));
  hero.append(recipient);
  panel.classList.add('delivery-ticket');
  panel.append(hero);
  reviewReferences(root,i,o,true);
  const selector=n('div',null,'ticket-method'),pad=n('div',null,'ticket-pad'),picture=n('div');
  const menu=n('div',null,'proof-menu'),trigger=b('','proof-trigger',()=>toggle(menu.hidden));
  menu.hidden=true;menu.id='proof-methods';menu.setAttribute('role','menu');menu.setAttribute('aria-label','Constancia');
  trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-controls',menu.id);
  const choices=[];
  let outside;
  function toggle(open){
   outside?.abort();menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open));
   if(!open)return;
   outside=new AbortController();
   document.addEventListener('pointerdown',e=>{
    if(!e.composedPath().includes(selector))toggle(false);
   },{capture:true,signal:outside.signal});
   choices.find(btn=>btn.dataset.method===method).focus({preventScroll:true});
  }
  for(const [value,label,icon] of [['signature','Firma','pencil'],['photo','Fotografía','camera']]){
   const option=b(label,'proof-option',()=>{choose(value);trigger.focus({preventScroll:true});});
   option.dataset.method=value;option.setAttribute('role','menuitemradio');
   option.prepend(recordIcon(icon));option.append(recordIcon('check'));menu.append(option);choices.push(option);
  }
  selector.append(n('strong','Constancia'),trigger,menu);
  selector.onkeydown=e=>{
   if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopPropagation();toggle(false);trigger.focus();}
   if(['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault();
    if(menu.hidden)toggle(true);else choices.find(btn=>btn!==e.target).focus();
   }
  };
  selector.onfocusout=e=>{if(e.relatedTarget&&!selector.contains(e.relatedTarget))toggle(false);};
  panel.append(selector,pad,picture);
  const notice=n('small','Al confirmar, se dará de baja una unidad del inventario.','ticket-notice');
  root.append(notice);save.textContent='Confirmar entrega';save.prepend(recordIcon('check'));
  let signed=false;
  function sync(){
   if(!panel.isConnected||$('cancel').disabled)return;
   save.disabled=method==='signature'?!signed:pendingIncidentEvidence.has(photos)||!photos.length;
  }
  function choose(value){
   toggle(false);method=value;
   choices.forEach(btn=>btn.setAttribute('aria-checked',String(btn.dataset.method===method)));
   const label=method==='signature'?'Firma':'Fotografía';
   trigger.replaceChildren(recordIcon(method==='signature'?'pencil':'camera'),label,recordIcon('chevron-right'));
   trigger.setAttribute('aria-label','Constancia, '+label);
   pad.hidden=method!=='signature';picture.hidden=!pad.hidden;
   $('form-error').textContent='';sync();
  };
  signature=signaturePad(pad,false,{name,change(value){signed=value;pad.classList.toggle('signed',value);sync();}});
  incidentEvidenceInput(picture,photos,false,sync);
  picture.querySelector('strong').textContent='Fotografía de la entrega';
  choose('signature');
 }else{
  panel.append(n('h3','Confirme la recepción del equipo'),n('p','Firme solo cuando haya recibido el equipo.'),
   n('small','Al confirmar, se dará de baja una unidad del inventario.'));
  signature=signaturePad(panel);save.textContent='Confirmar recepción';
  economicMenus(root,i,o,getEpoch());
 }
}
async function economicDetail(i,o,checked){
 const plan=o.destination_plan;
 if(o.status==='destination_pending'&&!o.destination&&plan&&Number(o.area_collected||0)<=Number(o.area_handover?.amount||0)){
  const start=getEpoch();
  try{checked=checked||await rpc('incident_v2_caps');}catch{}
  if(start!==getEpoch())return;
  if(plan.stage==='proposed'&&checked?.destination_chief)return destinationTask(i,o,true);
  if(plan.stage==='approved'&&(plan.kind==='deliver'?checked?.manage:checked?.destination_manager))return destinationTask(i,o,false);
  if(plan.stage==='rejected'&&checked?.manage&&taskIncidentMode)return chooseEconomicDestination(i,o,true);
 }

 const root=showDialog('Seguimiento de reposición económica',null);dialog.classList.add('equipment-incident-dialog','incident-workflow-dialog','incident-economic-dialog');const epoch=getEpoch(),p=item(i.item_id),hero=incidentHero(i);appendEquipmentZoomTrigger(hero.querySelector('.incident-workflow-photo'),p);root.append(hero,economicBadge(o));
 const custody=Math.max(0,Number(o.area_collected||0)-Number(o.area_handover?.amount||0));
 root.append(economicBalances(o),economicProgress(o));
 const actions=n('section',null,'incident-economic-stage-actions economic-final-step');
 const work=n('div',null,'incident-disposition-workflow economic-branch-route');
 actions.append(n('h3','Seguimiento de la reposición económica'),work);
 const events=(i.history||[]).filter(h=>!h.obligation_id||h.obligation_id===o.id);
 const event=key=>events.findLast(h=>h.action===key);
 const stamp=v=>!v?'':String(v).includes('T')?new Date(v).toLocaleString('es-CU',{timeZone:'America/Havana',dateStyle:'short',timeStyle:'short'}):economicDate(v);
 const info=(h,...extra)=>[stamp(h?.at||h?.date),h?.actor_name,...extra].filter(Boolean).join(' · ');
 const amount=v=>currencyAmount(v,o.currency);
 function step(title,detail,done=true){
  const branch=n('div',null,'economic-branch-node'),tile=n('div',null,'incident-disposition-milestone economic-branch-tile'),copy=n('div',null,'economic-branch-copy');
  tile.dataset.state=done?'done':'active';
  if(!done)tile.setAttribute('aria-current','step');
  const arrow=done?n('span',null,'economic-branch-arrow'):b('','economic-branch-arrow',()=>{});
  if(!done){arrow.disabled=true;arrow.setAttribute('aria-label','Paso actual');}
  arrow.append(recordIcon(done?'check':'clock'));
  copy.append(n('strong',title),n('small',detail),n('span',done?'Completado':'Paso actual','economic-branch-status'));
  tile.append(recordIcon(done?'check':'clock'),copy,arrow);branch.append(tile);work.append(branch);
  return {tile,arrow};
 }
 function timeline(){
  const declaration=events.findLast(h=>h.action==='add'&&h.obligation_id===o.id)||event('registered');
  step('Reposición económica declarada',info(declaration,o.payer,amount(o.amount)));
  if(o.status==='rejected')return step('Reposición rechazada',info(event('reject'),o.rejection?.note));
  if(o.status==='approval')return step('Aprobar reposición económica','Jefe de Área',false);
  if(event('approve')||['pending','partial','destination_pending','paid'].includes(o.status))step('Reposición económica aprobada',info(event('approve'),amount(o.amount)));
  const payments=o.payments||[];
  for(const payment of payments){
   const last=payment===payments.at(-1)&&Number(o.recovered)>=Number(o.amount);
   step(last?'Pago completado · '+amount(o.recovered):'Abono · '+amount(payment.amount),info(payment,last&&payments.length>1?'Última cuota '+amount(payment.amount):'',payment.source==='area_chief'?'Constancia firmada por '+o.payer:''));
  }
  if(o.status==='exempt')return step('Responsabilidad exonerada',info(event('exempt')));
  if(['pending','partial'].includes(o.status))return step('Cobrar '+amount(obBalance(o)),info(null,'Jefe de Área',custody?'En custodia '+amount(custody):''),false);
  if(!payments.length&&Number(o.recovered)>0)step('Pago completado · '+amount(o.recovered),info(event('payment')));
  if(custody>0)return step('Entrega económica al Manager General','En custodia del Jefe de Área · '+amount(custody)+' · Pendiente de constancia firmada',false);
  const receipt=o.area_handover;
  if(receipt)step('Entrega económica al Manager General',info(receipt,receipt.receiver_name?'Recibió '+receipt.receiver_name:'',amount(receipt.amount),'Constancia firmada · cierre económico'));
  const plan=o.destination_plan||o.destination?.authorisation;
  if(plan&&plan.stage!=='rejected'){
   step('Destino definido',info({at:plan.proposed_at,actor_name:plan.proposed_name},economicDestinations[plan.kind]));
   if(plan.stage==='proposed'&&!o.destination)return step('Autorizar baja','Jefe de Área',false);
   if(plan.stage==='approved')step('Baja autorizada',info({at:plan.authorised_at,actor_name:plan.authorised_name}));
  }
  if(o.destination)return step('Destino ejecutado',info(o.destination,o.destination.recipient,o.destination.proof_type==='photo'?'Entrega con fotografía':o.destination.receipt_signed?'Constancia firmada':''));
  if(o.status==='paid')return step('Reposición finalizada',info(event('destination')));
  return plan?.stage==='approved'?step('Registrar entrega física',plan.kind==='retire'?'Manager General':o.payer,false):step('Definir destino del equipo','Gestor Técnico',false);
 }
 const destination=timeline();
 economicMenus(root,i,o,epoch);
 root.append(actions);
 const footer=n('div',null,'wide incident-workflow-actions economic-detail-footer');footer.append(b(taskIncidentMode?'Volver a la tarea':'Cerrar','',closeEditor));form.querySelector('footer').append(footer);$('cancel').hidden=true;
 const primaryLabels={approval:'Aprobar reposición',pending:'Registrar pago',partial:'Registrar pago',destination_pending:null};
 let primary=null;if(primaryLabels[o.status]){primary=b(primaryLabels[o.status],'primary',()=>{});primary.disabled=true;primary.title='Comprobando permisos…';footer.append(primary);}
 let caps={};try{caps=checked||await rpc('incident_v2_caps')||{};}catch{if(epoch===getEpoch())actions.append(n('p','No se pudieron consultar los permisos. Cierra y vuelve a abrir esta reposición.'));}if(epoch!==getEpoch())return;
 function enable(fn){if(!primary)return;primary.disabled=false;primary.title='';primary.onclick=fn;}
 function unavailable(message){actions.append(n('p',message,'incident-economic-permission'));if(primary){primary.remove();primary=null;}}
 if(o.status==='approval'){if(caps.economic_approve||caps.approve){enable(()=>incidentV2Action(i,o,'approve'));if(env.getObligationId?.())actions.append(b('Rechazar reposición','',()=>incidentV2Action(i,o,'reject')));if(caps.approve&&custody===0)actions.append(b('Exonerar responsabilidad','',()=>incidentV2Action(i,o,'exempt')));}else unavailable('Pendiente de aprobación del Jefe de Área Audiovisual. Desde este perfil no puedes aprobarla.');}
 if(['pending','partial'].includes(o.status)){if(caps.finance)enable(()=>incidentV2Action(i,o,'payment'));else unavailable('El Jefe de Área registra los cobros firmados en Deudas del área. Finanzas puede registrar los pagos que reciba directamente.');if(caps.approve&&custody===0)actions.append(b('Exonerar responsabilidad','',()=>incidentV2Action(i,o,'exempt')));}
 if(o.status==='destination_pending'&&custody===0){
  const plan=o.destination_plan,finished=o.destination;
  function main(label,fn){const btn=b(label,'primary incident-disposition-primary',fn);footer.append(btn);const arrow=destination.arrow;arrow.classList.add('economic-branch-action');arrow.disabled=false;arrow.onclick=fn;arrow.setAttribute('aria-label',label);arrow.title=label;destination.tile.classList.add('economic-branch-actionable');}
  if(finished){actions.append(n('p','El equipo ya causó baja. '+(custody>0?'Solo falta la recepción firmada del dinero.':'Proceso terminado.')));}
  else if(!plan||plan.stage==='rejected'){
   if(plan?.stage==='rejected')actions.append(n('p','Propuesta rechazada: '+(plan.authorisation_note||'—'),'incident-economic-permission'));
   if(caps.manage)main('Definir destino',()=>chooseEconomicDestination(i,o));
  }else if(plan.stage==='proposed'){
   actions.append(n('p',economicDestinations[plan.kind]+' · '+plan.note));
   if(caps.destination_chief)return destinationTask(i,o,true);
   else actions.append(n('p','El Jefe de Área debe autorizar la baja antes de que se retire la unidad.'));
  }else if(plan.stage==='approved'){
   actions.append(n('p',economicDestinations[plan.kind]+' · '+plan.note));
   if(plan.kind==='retire'&&caps.destination_manager||plan.kind==='deliver'&&caps.manage)return destinationTask(i,o,false);
   else actions.append(n('p',plan.kind==='retire'?'El Manager General debe recibir físicamente el producto y firmar.':'El Gestor Técnico registra la entrega al trabajador con firma o fotografía.'));
  }
 }


}
function compactEconomicPanel(o){
 const wrap=n('div',null,'economic-agreement-body');
 wrap.append(economicInfoRows([['person','Responsable del pago',o.payer||'—'],['value','Valor del equipo',currencyAmount(o.equipment_value||0,o.currency)],['calendar','Fecha límite',economicDate(o.due_on)],['tool','Seguimiento','Gestor Técnico'],['warning','Prioridad',({normal:'Normal',high:'Alta',urgent:'Urgente',low:'Baja'})[o.priority]||o.priority||'Normal'],['pulse','Estado',o.status==='destination_pending'?(Number(o.area_collected||0)>Number(o.area_handover?.amount||0)?'Pendiente de entrega económica':'Saldo pagado · destino pendiente'):(incidentEconomicNames[o.status]||o.status)+(overdueOb(o)?' · Vencido':'')]]));
 if(o.description)wrap.append(economicTextBlock('clipboard','Acuerdo de reposición',o.description));
 if(o.notes)wrap.append(economicTextBlock('detail','Observaciones',o.notes));if(o.rejection)wrap.append(economicTextBlock('warning','Motivo del rechazo',o.rejection.note));
 const paymentSection=n('section',null,'economic-payment-section'),title=n('h4');title.append(recordIcon('value'),n('span','Historial de pagos'),n('span',String((o.payments||[]).length),'economic-payment-count'));paymentSection.append(title);
 const timeline=n('div',null,'economic-history-list economic-payment-list');for(const p of [...(o.payments||[])].sort((a,b)=>String(a.at||a.date).localeCompare(String(b.at||b.date)))){const event=n('article',null,'economic-history-event'),dot=n('span',null,'economic-history-dot'),copy=n('div',null,'economic-history-copy'),headline=n('div',null,'economic-payment-head');dot.append(recordIcon('check'));headline.append(n('strong',p.source==='area_chief'?'Cobro del área':'Pago registrado'),n('strong',currencyAmount(p.amount,p.currency||o.currency),'economic-payment-amount'));copy.append(headline,n('small',economicDate(p.date)+' · '+(p.actor_name||'—')+(p.source==='area_chief'?' · Jefe de Área':'')));if(p.note)copy.append(n('p',p.note));event.append(dot,copy);timeline.append(event);}
 if(!timeline.children.length)timeline.append(n('p','Todavía no se han registrado pagos.','muted'));paymentSection.append(timeline);wrap.append(paymentSection);
 if(o.destination)wrap.append(economicTextBlock('retire','Destino del equipo',economicDestinations[o.destination.kind]||o.destination.kind),economicInfoRows([['calendar','Fecha',economicDate(o.destination.date)],['person','Recibe',o.destination.recipient||'—'],['shield-check','Autorizado por',o.destination.authorisation?.authorised_name||'—'],['check','Confirmado por',o.destination.actor_name||'—'],['clipboard','Constancia',o.destination.proof_type==='photo'?'Fotografía de la entrega':o.destination.receipt_signed?'Firmada · ver evidencias':'—'],['detail','Observaciones',o.destination.note||'—']]));
 return wrap;
}
function economicPanel(o,compact=false,fold=null){
 if(compact)return compactEconomicPanel(o);
 const wrap=n('section',null,'wide incident-economic-panel'),percent=Number(o.amount)>0?Math.round(Number(o.recovered||0)*100/Number(o.amount)):0,progress=n('progress');progress.max=100;progress.value=percent;progress.setAttribute('aria-label','Recuperación '+percent+'%');
 if(!fold)wrap.append(n('h3','Reposición económica'));
 wrap.append(facts([['Responsable del pago',o.payer],...(!compact?[['Valor a recuperar',currencyAmount(o.amount,o.currency)],['Recuperado',currencyAmount(o.recovered,o.currency)],['Saldo pendiente',currencyAmount(obBalance(o),o.currency)]]:[]),['Valor del equipo',currencyAmount(o.equipment_value||0,o.currency)],['Fecha límite',o.due_on],['Seguimiento', ['pending','partial'].includes(o.status)?'Gestor Técnico · Cobro a cargo del Jefe de Área':'Gestor Técnico'],['Prioridad',({normal:'Normal',high:'Alta',urgent:'Urgente',low:'Baja'})[o.priority]||o.priority||'Normal'],['Estado',economicBadge(o).textContent+(overdueOb(o)?' · Vencido':'')]]));if(!compact)wrap.append(progress,n('small',percent+' % recuperado'));
 const agreement=fold?n('div',null,'route-economic-copy'):wrap;
 if(o.description)agreement.append(...(fold?[]:[n('h4','Acuerdo de reposición')]),n('p',o.description,'wide'));
 if(o.notes)agreement.append(n('h4','Observaciones'),n('p',o.notes,'wide'));if(o.rejection)agreement.append(n('h4','Motivo del rechazo'),n('p',o.rejection.note,'wide'));
 if(fold&&agreement.childElementCount)wrap.append(fold('clipboard','Acuerdo de reposición',agreement));
 const payments=fold?n('div'):wrap;
 if(!fold)wrap.append(n('h4','Historial de pagos'));
 if(o.payments?.length){const timeline=n('div',null,'incident-economic-payment-timeline');for(const p of [...o.payments].sort((a,b)=>String(a.at||a.date).localeCompare(String(b.at||b.date)))){const row=n('div',null,'incident-economic-payment-row');row.append(recordIcon('check'),n('span',p.date),n('span',p.source==='area_chief'?'Cobro del área':'Pago registrado'),n('span',(p.actor_name||'—')+(p.source==='area_chief'?' · Jefe de Área':'')+(p.note?' · '+p.note:'')),n('strong',currencyAmount(p.amount,p.currency)));timeline.append(row);}payments.append(timeline);}else payments.append(n('p','Todavía no se han registrado pagos.','muted'));
 if(fold)wrap.append(fold('value','Historial de pagos',payments,n('small',String(o.payments?.length||0))));
 if(o.destination){
  const destination=facts([['Decisión',economicDestinations[o.destination.kind]||o.destination.kind],['Fecha',o.destination.date],['Recibe',o.destination.recipient||'—'],['Autorizado por',o.destination.authorisation?.authorised_name||'—'],['Confirmado por',o.destination.actor_name||'—'],['Constancia',o.destination.proof_type==='photo'?'Fotografía de la entrega':o.destination.receipt_signed?'Firmada · ver evidencias':'—'],['Observaciones',o.destination.note||'—']]);
  if(fold)wrap.append(fold('check','Destino del equipo',destination));
  else wrap.append(n('h4','Destino del equipo'),destination);
 }
 return wrap;
}
async function incidentV2Detail(i,initialCaps){
 const root=showDialog('Seguimiento de incidencia',null);dialog.classList.add('equipment-incident-dialog','incident-workflow-dialog','incident-control-dialog');
 const epoch=getEpoch(),p=item(i.item_id),hero=incidentHero(i,p),heroCopy=hero.querySelector('.equipment-move-copy');appendEquipmentZoomTrigger(hero.querySelector('.incident-workflow-photo'),p);
 const operational=badge(i.operational_state==='active'?'Equipo activo':'Equipo inactivo','incident-control-operational');operational.dataset.active=String(i.operational_state==='active');const chips=n('div',null,'incident-control-chips');chips.append(heroCopy.querySelector('.equipment-incident-badge'),operational);heroCopy.append(chips,n('small','Valor del equipo · '+money(p?.unit_value||0),'incident-control-value'));root.append(hero);
 const list=i.obligations||[],open=list.filter(isObOpen),requestedTask=getTaskId();
 const requestedObligation=env.getObligationId?.()||new URLSearchParams(globalThis.location?.search||'').get('obligation');
 let selected=(requestedTask&&list.find(o=>o.task_id===requestedTask))||(requestedObligation&&open.find(o=>o.id===requestedObligation))||open[0]||list[0],caps={},planTasks=[];
 const metrics=n('section',null,'incident-control-metrics'),assigned=n('strong','—'),planning=n('small','Consultar Plan de Trabajo','incident-control-planning');
 function metric(icon,label,value){const box=n('div',null,'incident-control-metric'),copy=n('div');copy.append(n('small',label),typeof value==='string'?n('strong',value):value);box.append(recordIcon(icon),copy);metrics.append(box);return copy;}
 metric('calendar','Detección',i.detected_on||'—');metric('person','Responsable',i.responsible||'Sin asignar');metric('folder','Proyecto',i.project||'Sin asignar');metric('clipboard','Asignado',assigned).append(planning);root.append(metrics);
 const actionCard=n('section',null,'incident-control-action'),actionHeader=n('header',null,'incident-control-action-heading');actionHeader.append(recordIcon('tool'),n('h3','Acción actual'));actionCard.append(actionHeader);
 function infoRow(icon,label,value){const row=n('div',null,'incident-control-info-row'),copy=n('div');copy.append(n('small',label),n('p',value||'—'));row.append(recordIcon(icon),copy);return row;}
 const route=n('div',null,'incident-control-route');route.setAttribute('aria-label','Ruta de seguimiento');
 const events=Array.isArray(i.history)?i.history:[];
 const postRegistration=events.filter(h=>h&&h.action&&!['registered','legacy'].includes(h.action));
 const eventNames={retirement_handover_reset:'Entrega preliminar revertida',retirement_reject:'Baja rechazada',retirement_authorise:'Baja autorizada',retirement_handover:'Entrega registrada',retirement_receive:'Recepción firmada · Baja definitiva',registered:'Registro de incidencia',note:'Avance registrado',resolve:'Resolución registrada',update:'Avance registrado',approve:'Aprobación',payment:'Pago registrado',destination:'Destino confirmado',exempt:'Exoneración',reject:'Rechazo',archive:'Archivo',add:'Acción añadida'};
 const eventIcons={retirement_reject:'warning',retirement_authorise:'shield-check',retirement_handover:'transfer',retirement_receive:'check',note:'detail',update:'pulse',resolve:'check',approve:'shield-check',payment:'value',destination:'transfer',exempt:'shield-check',reject:'warning',archive:'folder',add:'clipboard'};
 const obligationIcons={diagnosis:'search',repair:'tool',repairing:'tool',preventive:'tool',accessory:'stock',spare:'stock',replacement:'stock',economic:'value',retirement:'retire',limitations:'warning'};
 function routeNode(icon,content,kind='context'){
  const node=n('div',null,'incident-route-node'),marker=n('span',null,'incident-route-marker'),branch=n('div',null,'incident-route-node-content');
  node.dataset.kind=kind;marker.append(recordIcon(icon));branch.append(content);node.append(marker,branch);return node;
 }
 function contextNode(icon,label,value){const card=n('div',null,'incident-route-card');card.append(n('small',label),n('p',value||'—'));return routeNode(icon,card);}
 const obligations=n('div',null,'incident-control-obligations'),updates=n('div',null,'incident-route-updates');
 route.append(contextNode('warning','Problema',i.problem),contextNode('tool','Medida',i.solution),obligations,updates);actionCard.append(route);
 const routeUpdates=postRegistration.filter(h=>!list.some(o=>o.kind==='retirement'&&o.id===h.obligation_id&&((h.action==='retirement_authorise'&&['approved','handed_over','received'].includes(o.retirement_stage))||(['retirement_handover','retirement_receive'].includes(h.action)&&o.retirement_stage==='received'&&o.resolution?.receipt_signed))));
 for(const [index,h] of routeUpdates.entries()){
  const card=n('article',null,'incident-route-card incident-route-event'),head=n('div',null,'incident-route-event-heading'),latest=index===routeUpdates.length-1;
  head.append(n('strong',eventNames[h.action]||'Actualización'));
  if(latest)head.append(n('span','Última actualización','incident-route-latest-label'));
  card.append(head);
  const date=new Date(h.at),when=Number.isFinite(date.getTime())?localDay(h.at)+' · '+new Intl.DateTimeFormat('es-CU',{timeZone:'America/Havana',hour:'2-digit',minute:'2-digit'}).format(date):'';
  const linked=list.find(o=>o.id===h.obligation_id),meta=[when,h.actor_name||'Usuario',list.length>1&&linked?(obligationNames[linked.kind]||linked.kind):''].filter(Boolean).join(' · ');
  if(meta)card.append(n('small',meta,'incident-route-event-meta'));
  if(h.note)card.append(n('p',h.note));
  const node=routeNode(eventIcons[h.action]||'clock',card,['resolve','approve','exempt','destination'].includes(h.action)?'resolved':'event');node.dataset.eventAction=h.action;node.dataset.latest=String(latest);updates.append(node);
 }
 function updateRouteTail(){const nodes=[...route.querySelectorAll('.incident-route-node')];nodes.forEach(node=>delete node.dataset.last);if(nodes.length)nodes.at(-1).dataset.last='true';}
 const evidenceCount=n('small','Consultando…'),evidenceBox=n('div',null,'incident-control-evidence-grid');
 function accordion(icon,label,content,aside=null){const el=n('details',null,'incident-control-accordion'),summary=n('summary');summary.append(recordIcon(icon),n('strong',label));if(aside)summary.append(aside);summary.append(recordIcon('chevron-right'));el.append(summary,content);return el;}
 root.append(accordion('gallery','Evidencias fotográficas',evidenceBox,evidenceCount));
 const timeline=n('div',null,'incident-workflow-timeline');
 for(const h of [...events].reverse()){const row=n('article',null,'incident-workflow-event'),eventLabel=({retirement_handover_reset:'Entrega preliminar revertida',retirement_reject:'Baja rechazada',retirement_authorise:'Baja autorizada',retirement_handover:'Entrega registrada',retirement_receive:'Recepción firmada · Baja definitiva',registered:'Registro de incidencia',note:'Seguimiento',resolve:'Resolución',update:'Avance registrado',approve:'Aprobación',payment:'Pago',destination:'Destino confirmado',exempt:'Exoneración',reject:'Rechazo',archive:'Archivo'}[h.action]||h.action||'Actualización');row.append(n('strong',localDay(h.at)+' · '+eventLabel),n('p',h.actor_name||'Usuario'));if(h.note)row.append(n('p',h.note));timeline.append(row);}
 if(!events.length)timeline.append(n('p','Sin actualizaciones registradas.','muted'));root.append(accordion('clock','Historial de actividad',timeline,n('small',events.length+' registros')));root.append(actionCard);
 const footer=n('div',null,'wide incident-workflow-actions incident-control-footer');form.querySelector('footer').append(footer);$('cancel').hidden=true;
 function drawActions(){
  const back=b(taskIncidentMode?'Volver a la tarea':'Volver','incident-control-back',closeEditor);back.prepend(recordIcon('arrow-left'));footer.replaceChildren(back);
  const o=selected;
  if(i.archived_at||taskIncidentMode&&o&&!isObOpen(o))return;
  if(o&&isObOpen(o)){
   if(o.kind==='economic'){
    if((caps.economic_approve||caps.approve)&&o.status==='approval')footer.append(b('Aprobar reposición','primary',()=>incidentV2Action(i,o,'approve')));
    if(caps.approve&&o.status!=='destination_pending')footer.append(b('Exonerar','',()=>incidentV2Action(i,o,'exempt')));
    if(o.status==='destination_pending')footer.append(b('Seguimiento económico','primary',()=>void economicDetail(i,o)));
    if(caps.finance&&['pending','partial'].includes(o.status))footer.append(b('Registrar pago','primary',()=>incidentV2Action(i,o,'payment')));
   }else if(o.kind==='retirement'){
    const stage=o.retirement_stage||'requested';
    if(stage==='requested'&&caps.retirement_approve){footer.append(b('Rechazar baja','incident-control-reject',()=>incidentV2Action(i,o,'retirement_reject')),b('Autorizar baja','primary',()=>env.authoriseRetirement?env.authoriseRetirement(i,o):incidentV2Action(i,o,'retirement_authorise')));}
    if(stage==='approved'&&caps.retirement_deliver)footer.append(b('Registrar entrega','primary',()=>incidentV2Action(i,o,'retirement_handover',caps.retirement_recipient||'')));
    if(stage==='handed_over'&&caps.destination_manager)footer.append(b('Confirmar recepción y firmar','primary',()=>incidentV2Action(i,o,'retirement_receive',caps.retirement_recipient||'')));
   }else{
    if(caps.manage)footer.append(b('Registrar avance','incident-control-advance',()=>incidentV2Action(i,o,'update')));
    if(caps.manage)footer.append(b('Registrar resolución','primary',()=>incidentV2Action(i,o,'resolve')));
   }
  }else if(i.status==='detected'&&caps.manage&&p&&incidentDialog){footer.append(b('Evaluar incidencia','primary',()=>incidentDialog(p,i)));}
  else if(i.status!=='resolved'&&caps.manage){footer.append(b('Registrar avance','incident-control-advance',()=>incidentV2Action(i,null,'note')));}
  else if(i.status==='resolved'&&caps.manage){footer.append(b('Archivar','',()=>incidentV2Action(i,null,'archive')));}
 }
 function drawPlanning(){assigned.textContent=selected?.followup_responsible||'Gestor Técnico';const task=planTasks.find(t=>t.id===selected?.task_id);planning.textContent=task?(task.scheduled_on||'Por distribuir'):'Consultar Plan de Trabajo';}
 function economicRoutePanel(o){
  const body=economicPanel(o,false,accordion);
  if(list.length===1&&updates.childElementCount)body.append(accordion('clock','Actualizaciones',updates,n('small',String(updates.childElementCount))));
  const panel=n('details',null,'incident-control-accordion route-economic'),summary=n('summary');
  summary.append(n('strong','Reposición económica'),n('small',currencyAmount(o.amount,o.currency)),economicBadge(o),recordIcon('chevron-right'));
  panel.append(summary,body);
  return panel;
 }
 function drawObligations(){
  obligations.replaceChildren();
  if(!list.length){obligations.append(contextNode('check','Estado resultante',obligationNames[i.resulting_state]||i.resulting_state),n('p','Sin acciones de seguimiento registradas.','muted'));updateRouteTail();return;}
  if(open.length>1&&!taskIncidentMode&&!env.getObligationId?.()){const picker=n('label','Seleccionar acción de seguimiento','incident-control-selector');picker.append(select(open.map(o=>[o.id,obligationNames[o.kind]||o.kind]),selected?.id||'',v=>{selected=open.find(o=>o.id===v);drawObligations();drawPlanning();drawActions();}));obligations.append(picker);}
  for(const o of (taskIncidentMode&&requestedTask&&selected?[selected]:list)){const panel=o.kind==='economic'?economicRoutePanel(o):n('section',null,'incident-control-obligation');panel.dataset.selected=String(o===selected);if(o.kind!=='economic'){
   const title=n('div',null,'incident-control-obligation-title');title.append(n('strong',o.kind==='retirement'?'Solicitud de baja':obligationNames[o.kind]||o.kind),badge(isObOpen(o)?'Pendiente':'Resuelta','incident-control-obligation-state'));panel.append(title);if(o.kind==='retirement'){const stage=o.retirement_stage||(isObOpen(o)?'requested':'received'),steps=[['requested','Pendiente de autorización','Jefe de Área'],['approved','Pendiente de entrega física y firma','Gestor Técnico → Manager General'],['received','Baja definitiva','Inventario actualizado']],current=Math.max(0,steps.findIndex(x=>x[0]===(stage==='handed_over'?'approved':stage))),route=n('div',null,'retirement-followup-steps');for(const [index,[key,label,who]] of steps.entries()){const row=n('div',null,'retirement-followup-step');row.dataset.phase=index<current||stage==='received'?'done':index===current?'current':'future';row.append(recordIcon(index<current||stage==='received'?'check':index===2?'retire':index===1?'transfer':'shield-check'),n('div',null,'retirement-followup-copy'),recordIcon('chevron-right'));const stepCopy=row.children[1];
   if(key==='requested'&&row.dataset.phase==='done'){
    const auth=o.retirement_authorisation||[...events].reverse().find(h=>h.action==='retirement_authorise'&&h.obligation_id===o.id)||{};
    const date=new Date(auth.at),when=Number.isFinite(date.getTime())?localDay(auth.at)+' · '+new Intl.DateTimeFormat('es-CU',{timeZone:'America/Havana',hour:'2-digit',minute:'2-digit'}).format(date):'';
    stepCopy.append(n('strong','Baja autorizada'),n('small',[when,auth.actor_name||'Jefe de Área'].filter(Boolean).join(' · '),'retirement-step-auth-meta'));if(auth.note)stepCopy.append(n('small',auth.note,'retirement-step-auth-note'));
   }else if(key==='approved'&&row.dataset.phase==='done'&&o.resolution?.receipt_signed){
    const receipt=o.retirement_handover||o.resolution,date=new Date(receipt.at||o.resolution.at),when=Number.isFinite(date.getTime())?localDay(receipt.at||o.resolution.at)+' · '+new Intl.DateTimeFormat('es-CU',{timeZone:'America/Havana',hour:'2-digit',minute:'2-digit'}).format(date):'';
    stepCopy.append(n('strong','Entrega realizada'),n('small',[when,receipt.actor_name].filter(Boolean).join(' · '),'retirement-step-auth-meta'),n('small','Recibido por: '+[o.resolution.recipient,o.resolution.recipient_role].filter(Boolean).join(' · '),'retirement-step-auth-note'),n('small','Recepción firmada','retirement-step-auth-note'));
   }else if(key==='received'&&row.dataset.phase==='done'){
    stepCopy.append(n('strong','Baja definitiva'),n('small',[o.resolution?.date,'Inventario actualizado'].filter(Boolean).join(' · '),'retirement-step-auth-meta'));
   }else stepCopy.append(n('strong',key==='approved'&&row.dataset.phase==='done'?'Entrega realizada':label),n('small',who));route.append(row);}panel.append(route);}
   if(o.description&&o.description!==(obligationNames[o.kind]||o.kind))panel.append(infoRow('check','Tarea',o.description));
  }
  const node=routeNode(obligationIcons[o.kind]||'clipboard',panel,isObOpen(o)?'pending':'resolved');
  if(o.kind!=='economic'){
   // Latest advance is already represented by its immutable history event.
   const notes=Object.hasOwn(o,'initial_notes')?o.initial_notes:(postRegistration.some(h=>h.action==='update'&&h.obligation_id===o.id&&h.note===o.notes)?'':o.notes);
   if(notes){const observation=n('div',null,'incident-route-observation'),copy=n('div',null,'incident-route-card');copy.append(n('small','Observaciones'),n('p',notes));observation.append(recordIcon('detail'),copy);node.querySelector('.incident-route-node-content').append(observation);}
  }
  obligations.append(node);}
  updateRouteTail();
 }
 drawPlanning();drawObligations();drawActions();
 try{caps=initialCaps||await rpc('incident_v2_caps')||{};}catch(e){if(epoch===getEpoch())actionCard.append(n('p','No se pudieron consultar los permisos de seguimiento.','muted'));}if(epoch!==getEpoch())return;drawActions();
 void rpc('incident_v2_evidence',{p_incident:i.id}).then(files=>{if(epoch!==getEpoch())return;const count=renderEvidenceGallery(evidenceBox,files);evidenceCount.textContent=count+' '+(count===1?'foto':'fotos');if(!count)evidenceBox.append(n('p','No hay evidencias registradas.','muted'));}).catch(()=>{if(epoch===getEpoch()){evidenceCount.textContent='No disponibles';evidenceBox.append(n('small','No se pudieron cargar las evidencias.'));}});
 if(env.planTasks){planTasks=env.planTasks();drawPlanning();}else if(list.some(o=>o.task_id)){const monday=new Date(today()+'T12:00:00Z');monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);void rpc('work_plan_global',{p_week:monday.toISOString().slice(0,10)}).then(plan=>{if(epoch!==getEpoch())return;planTasks=[...(plan?.global||[]),...(plan?.tasks||[])];drawPlanning();}).catch(()=>{});}
}
function incidentV2Action(i,o,action,destination=null){
 const labels={retirement_reject:'Rechazar baja',retirement_authorise:'Autorizar baja',retirement_handover:'Confirmar entrega y baja',retirement_receive:'Confirmar entrega y baja',destination:'Confirmar recepción física',destination_propose:'Proponer destino del equipo',destination_approve:'Autorizar baja',destination_reject:'Rechazar propuesta',payment:'Registrar pago',approve:'Aprobar responsabilidad económica',reject:'Rechazar reposición',exempt:'Exonerar responsabilidad',resolve:'Registrar resolución',update:'Registrar avance',note:'Registrar avance',archive:'Archivar incidencia',add:'Añadir obligación'},op=crypto.randomUUID(),evidence=[];let receiptSignature=null;
 const root=showDialog(labels[action],async()=>{if(pendingIncidentEvidence.has(evidence))throw Error('Espera a que se compriman las fotografías.');const payload=values();if(action==='destination_propose')payload.destination=destination;if(['destination_approve','destination_reject'].includes(action))payload.proposal_at=o.destination_plan?.proposed_at;if(action==='destination'){payload.destination=destination;if(destination==='deliver')payload.recipient=o.payer;if(!receiptSignature?.())throw Error('El receptor debe firmar antes de guardar.');payload.signature=receiptSignature();}if(['retirement_handover','retirement_receive'].includes(action)){if(!String(payload.recipient||'').trim())throw Error('Indica el nombre de quien recibe el equipo.');if(!String(payload.recipient_role||'').trim())throw Error('Indica el cargo de quien recibe el equipo.');if(!receiptSignature?.())throw Error('El receptor debe firmar antes de guardar.');payload.signature=receiptSignature();}if(action==='resolve'){payload.operational_state=o.kind==='retirement'?'inactive':'active';payload.resulting_state=o.kind==='retirement'?'retired':payload.resulting_state;}await rpc('incident_v2_change',{p_incident:i.id,p_data:{...payload,evidence,action,obligation_id:o?.id,operation_id:op}});if(retirementReceipt||action==='destination')return 'physical_delivery';});
 dialog.classList.add('equipment-incident-dialog','incident-workflow-dialog');setReturn({incidentId:i.id,...(o?.kind==='economic'?{economicId:o.id}:{})});const actionHero=incidentHero(i);root.append(actionHero);
 if(action==='add'){
 const kind=field(root,'Acción pendiente','kind','diagnosis','text',{options:[...new Map([...incidentOutcomes.inactive,...incidentOutcomes.active].filter(([k])=>!incidentNoFollow.has(k)&&!['repairing','replacement'].includes(k))).entries()]});
 const extra=n('div',null,'wide');root.append(extra);function draw(){extra.replaceChildren();if(kind.value==='economic'){field(extra,'Responsable del pago','payer',i.responsible,'text',{required:true});field(extra,'Importe a recuperar','amount','','number',{min:.01,step:.01,required:true});field(extra,'Moneda','currency','USD','text',{options:[['USD','USD'],['CUP','CUP'],['EUR','EUR']]});field(extra,'Fecha límite','due_on',today(),'date',{required:true});field(extra,'Prioridad','priority','normal','text',{options:[['normal','Normal'],['high','Alta'],['urgent','Urgente'],['low','Baja']]});}else{field(extra,'Responsable del seguimiento','followup_responsible','Gestor Técnico');field(extra,'Estado operativo','operational_state',i.operational_state,'text',{options:[['active','Activo'],['inactive','Inactivo']]});}}kind.onchange=draw;draw();
 }
 if(action==='payment'){root.append(facts([['Saldo pendiente',currencyAmount(obBalance(o),o.currency)]]));field(root,'Importe recibido','amount','','number',{required:true,min:.01,max:obBalance(o),step:.01});field(root,'Moneda','currency',o.currency,'text',{options:[[o.currency,o.currency]]});field(root,'Fecha del pago','date',today(),'date',{required:true});field(root,'Método de pago','method','cash','text',{required:true,options:Object.entries(economicMethods).filter(([k])=>k!=='unspecified')});}
 if(action==='resolve'){
  const work=field(root,'Trabajo realizado','note','','textarea',{wide:true,required:true});work.placeholder='Describe el trabajo realizado…';work.rows=3;work.parentElement.classList.add('incident-resolution-work');
  const strip=n('section',null,'wide incident-resolution-technical');strip.setAttribute('aria-label','Datos de la resolución');
  function control(icon,label,name,value,type,opts,kind){
   const input=field(strip,label,name,value,type,opts),cell=input.parentElement,caption=n('span',label,'incident-resolution-caption'),copy=n('span',null,'incident-resolution-copy'),mark=recordIcon(icon);
   cell.className='incident-resolution-control';cell.dataset.kind=kind;mark.classList.add('incident-resolution-icon');copy.append(caption,input);cell.replaceChildren(mark,copy);return {input,cell,mark};
  }
  control('calendar','Fecha de resolución','date',today(),'date',{required:true},'date');
  control('value','Costo en USD','cost','0','number',{min:0,step:.01},'cost');
  const statusIcons={reviewed:'shield-check',repaired:'check',cosmetic:'warning',retired:'retire'};
  if(o.kind!=='retirement'){
   const status=control('check','Estado resultante','resulting_state','repaired','text',{options:incidentOutcomes.active.filter(([k])=>incidentNoFollow.has(k))},'status');
   status.input.required=true;
   // Keep the real select as the submitted field, but use an accessible styled listbox.
   const cell=n('div',null,status.cell.className);cell.dataset.kind='status';cell.append(...status.cell.childNodes);status.cell.replaceWith(cell);status.cell=cell;
   const copy=cell.querySelector('.incident-resolution-copy');status.input.hidden=true;status.input.tabIndex=-1;status.input.setAttribute('aria-hidden','true');
   const trigger=b('','incident-resolution-status-trigger',()=>{if(menuOpen)closeMenu(true);else openMenu();}),selectedLabel=n('span',null,'incident-resolution-selected-label'),chevron=recordIcon('chevron-right');
   trigger.append(selectedLabel,chevron);trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
   const menu=n('div',null,'incident-resolution-status-menu'),menuId='resolution-status-'+op;menu.id=menuId;menu.hidden=true;menu.setAttribute('role','listbox');menu.setAttribute('aria-label','Estado resultante');trigger.setAttribute('aria-controls',menuId);
   const canPopover=typeof menu.showPopover==='function'&&typeof menu.hidePopover==='function';if(canPopover)menu.setAttribute('popover','manual');
   copy.append(trigger);cell.append(menu);
   const options=[...status.input.options].map(option=>{
    const choice=b('','incident-resolution-option',()=>choose(option.value));choice.dataset.state=option.value;choice.setAttribute('role','option');choice.tabIndex=-1;
    const icon=recordIcon(statusIcons[option.value]||'info'),mark=recordIcon('check');icon.classList.add('incident-resolution-option-icon');mark.classList.add('incident-resolution-option-check');
    choice.append(icon,n('span',option.textContent),mark);menu.append(choice);return choice;
   });
   let menuOpen=false,usingTopLayer=false,listenerController=null;
   function drawStatus(){
    const state=status.input.value,icon=recordIcon(statusIcons[state]||'info');icon.classList.add('incident-resolution-icon');cell.firstChild.replaceWith(icon);cell.dataset.state=state;
    selectedLabel.textContent=status.input.selectedOptions[0]?.textContent||'';trigger.setAttribute('aria-label','Estado resultante: '+selectedLabel.textContent);trigger.title=selectedLabel.textContent;
    options.forEach(choice=>choice.setAttribute('aria-selected',String(choice.dataset.state===state)));
   }
   function place(){
    if(!usingTopLayer||!menuOpen)return;
    const rect=trigger.getBoundingClientRect(),bounds=dialog.getBoundingClientRect(),viewportWidth=document.documentElement.clientWidth||window.innerWidth,viewportHeight=document.documentElement.clientHeight||window.innerHeight;
    const leftEdge=Math.max(8,bounds.left+8),rightEdge=Math.min(viewportWidth-8,bounds.right-8),width=Math.min(Math.max(rect.width,320),Math.max(120,rightEdge-leftEdge));menu.style.width=width+'px';
    const spaceBelow=viewportHeight-rect.bottom-12,spaceAbove=rect.top-12,above=spaceBelow<menu.scrollHeight&&spaceAbove>spaceBelow,available=Math.max(100,above?spaceAbove:spaceBelow);
    menu.style.maxHeight=Math.min(260,available)+'px';menu.style.left=Math.max(leftEdge,Math.min(rect.right-width,rightEdge-width))+'px';
    menu.style.top=(above?Math.max(8,rect.top-menu.offsetHeight-6):rect.bottom+6)+'px';
   }
   function closeMenu(focus=false){
    if(!menuOpen)return;menuOpen=false;listenerController?.abort();listenerController=null;
    if(usingTopLayer){try{menu.hidePopover();}catch{}}
    usingTopLayer=false;menu.hidden=true;menu.classList.remove('is-open','is-floating');trigger.setAttribute('aria-expanded','false');if(focus&&trigger.isConnected)trigger.focus();
   }
   function openMenu(){
    if(menuOpen)return;menuOpen=true;menu.hidden=false;menu.classList.add('is-open');trigger.setAttribute('aria-expanded','true');
    if(canPopover){try{menu.showPopover();usingTopLayer=true;menu.classList.add('is-floating');}catch{menu.removeAttribute('popover');}}
    place();listenerController=new AbortController();const opts={signal:listenerController.signal};
    document.addEventListener('pointerdown',e=>{if(!e.composedPath().includes(cell)&&!e.composedPath().includes(menu))closeMenu();},{...opts,capture:true});
    window.addEventListener('resize',place,opts);root.addEventListener('scroll',place,opts);dialog.addEventListener('close',()=>closeMenu(),opts);
    (options.find(x=>x.dataset.state===status.input.value)||options[0])?.focus({preventScroll:true});
   }
   function choose(value){status.input.value=value;status.input.dispatchEvent(new Event('change',{bubbles:true}));closeMenu(true);}
   function keys(e){
    if(e.key==='Escape'&&menuOpen){e.preventDefault();e.stopPropagation();closeMenu(true);return;}
    if(e.key==='Tab'&&menuOpen){closeMenu(true);return;}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();if(!menuOpen){openMenu();return;}
    const active=options.findIndex(x=>x===e.target),next=e.key==='Home'?0:e.key==='End'?options.length-1:(Math.max(0,active)+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;options[next]?.focus({preventScroll:true});
   }
   trigger.addEventListener('keydown',keys);menu.addEventListener('keydown',keys);
   status.input.addEventListener('change',drawStatus);drawStatus();
  }else{
   const cell=n('div',null,'incident-resolution-control'),copy=n('span',null,'incident-resolution-copy'),icon=recordIcon('retire');cell.dataset.kind='status';cell.dataset.state='retired';icon.classList.add('incident-resolution-icon');copy.append(n('span','Estado resultante','incident-resolution-caption'),n('strong','Baja definitiva','incident-resolution-fixed'));cell.append(icon,copy);strip.append(cell);
  }
  root.append(strip);
 }

 if(action==='destination_propose'){root.append(n('h3',economicDestinations[destination]),n('p','No se retirará ninguna unidad todavía. El Jefe de Área debe autorizar el destino y el receptor debe firmar la entrega física.','wide'));}
 if(['destination_approve','destination_reject'].includes(action)){root.append(n('h3',economicDestinations[o.destination_plan?.kind]),facts([['Propuesto por',o.destination_plan?.proposed_name],['Motivo',o.destination_plan?.note],['Persona que recibe',o.destination_plan?.kind==='deliver'?o.payer:'Manager General']]),n('p','La aprobación no descuenta existencias. La baja se registra al confirmar la recepción física firmada.','wide'));}
 if(action==='retirement_reject')root.append(n('p','Explica por qué rechazas la solicitud. El Gestor Técnico recibirá el motivo para reevaluar la incidencia.','wide'));
 if(action==='retirement_authorise')root.append(n('p','Autoriza la solicitud. El equipo permanece en inventario hasta la recepción firmada por el Manager General.','wide'));
 const retirementReceipt=['retirement_handover','retirement_receive'].includes(action);
 if(action==='destination'||retirementReceipt){
  if(retirementReceipt){
   dialog.classList.add('incident-retirement-receipt-dialog');
   const status=actionHero.querySelector('.equipment-incident-badge');if(status){status.className='badge equipment-incident-badge retirement-receipt-approved';status.replaceChildren(recordIcon('check'),n('span','Baja autorizada'));}
   const guidance=n('section',null,'wide retirement-receipt-guidance'),guidanceCopy=n('div');guidanceCopy.append(n('strong','Entrega presencial del equipo'),n('p','La entrega física debe realizarse al Manager General, cuyo nombre figura por defecto. Si recibe otra persona, deberá estar autorizada por el Manager General o tener un rango superior. En ese caso, edita el nombre y el cargo del receptor, quien deberá firmar para dejar constancia de la recepción.'));guidance.append(recordIcon('transfer'),guidanceCopy);root.append(guidance);
   const identity=n('section',null,'wide retirement-receipt-identity');
   function editableIdentity(label,key,value){
    const input=field(identity,label,key,value,'text',{required:true,readonly:true}),cell=input.parentElement;
    cell.classList.add('retirement-receipt-editable');input.maxLength=200;
    const editor=b('','retirement-receipt-pencil',()=>{input.readOnly=false;input.focus();input.select();});editor.append(recordIcon('pencil'));editor.title='Editar '+label.toLowerCase();editor.setAttribute('aria-label',editor.title);cell.append(editor);
    input.addEventListener('blur',()=>{if(input.value.trim())input.readOnly=true;});
    input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}});
    input.addEventListener('input',()=>{if(ink)clear.click();});
   }
   editableIdentity('Nombre','recipient',destination||'');editableIdentity('Cargo','recipient_role','Manager General');root.append(identity);
  }else root.append(n('h3',economicDestinations[destination]),facts([['Autorizado por',o.destination_plan?.authorised_name],['Receptor',destination==='deliver'?o.payer:'Manager General']]),n('p','Firma únicamente cuando hayas recibido físicamente el producto. Se dará de baja una unidad del inventario y se conservará la constancia.','wide'));
  receiptSignature=signaturePad(root,retirementReceipt);
 }

 if(action==='approve'){root.append(n('p','Confirma el responsable material y el importe. Después podrás registrar los pagos recibidos según tus permisos.','wide'),economicPanel(o));}
 const isAdvance=action==='update'||action==='note';
 if(isAdvance)field(root,'Actualización de seguimiento','note','','textarea',{wide:true,required:true});
 if(['payment','resolve','note','update','destination'].includes(action))incidentEvidenceInput(root,evidence);
 if(!isAdvance&&action!=='resolve'&&!retirementReceipt)field(root,action==='add'?'Descripción de la obligación':['reject','destination_reject','retirement_reject'].includes(action)?'Motivo del rechazo':action==='destination_propose'||action==='retirement_authorise'?'Motivo de baja':'Observaciones','note','','textarea',{wide:true,required:['reject','exempt','add','destination_propose','destination_reject','retirement_authorise','retirement_reject'].includes(action)});
 $('save').textContent=labels[action];if(o?.kind==='economic'||retirementReceipt)$('cancel').textContent='Volver';
}

 return {incidentV2Detail,economicDetail,incidentV2Action,economicBadge,economicBalances,economicProgress,economicPanel,incidentEvidenceThumbnail};
}
// Mount only the shared form in the existing task modal. No iframe, inventory
// shell, new auth client, dashboard render or inventory-wide snapshot.
function mountTask(host,options){
 const {rpc,task,request,onReturn,onChanged,onBusy=()=>{},onTitle=()=>{}}=options;
 const shadow=host.attachShadow({mode:'open'}),sheet=document.createElement('link');
 sheet.rel='stylesheet';sheet.href='/assets/equipment.css?v=304-desplegable';
 const styled=new Promise((resolve,reject)=>{sheet.onload=resolve;sheet.onerror=()=>reject(Error('No se pudo cargar el diseño del seguimiento.'));});
 // Attach stylesheet within the component so inventory CSS never escapes into the plan.
 const style=document.createElement('style');style.textContent=`
 :host{display:flex;flex:1;min-height:0;min-width:0;color-scheme:dark;--eq-background:#0d1217;--eq-deep:#10161d;--eq-input:#17212b;--eq-panel:#141c25;--eq-raised:#202a35;--eq-hover:#26313c;--eq-control:#303c48;--eq-line:#34414d;--eq-edge:#53616c;--eq-subtle:#87929d;--eq-muted:#aab4c0;--eq-light:#d7dde4;--eq-ink:#f4f6fa;--y:#ffda03;--bg:var(--eq-background);--muted:var(--eq-muted);--line:var(--eq-line);--ink:var(--eq-ink);font:14px/1.4 system-ui,sans-serif;color:var(--ink)}
 :host(.destination-active) dialog#editor[open]:has(.economic-destination-picker){max-height:calc(100dvh - 36px)!important;flex:0 1 auto;box-sizing:border-box}
 dialog#editor[open]{position:relative!important;inset:auto!important;margin:0!important;width:100%!important;max-width:none!important;height:auto!important;max-height:100%!important;min-height:0;flex:1;display:flex;flex-direction:column;box-shadow:none!important;border:0!important;padding:12px!important;background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
 #editor[hidden]{display:none!important}
 #editor #form{flex:1;min-height:0}#editor #fields{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
 #editor .dialog-head{flex:none}#editor footer{flex:none;margin-bottom:0}
 #editor #form-error:empty{display:none}#editor #form-error:not(:empty){padding:7px;color:#ffaaaa;font-size:12px}
 #editor #close{min-width:40px;min-height:36px}
 @media(max-width:420px){dialog#editor[open]{padding:8px!important}#editor .dialog-head h2{font-size:15px}}
 `;
 const editor=document.createElement('dialog');editor.id='editor';editor.setAttribute('open','');editor.setAttribute('role','presentation');editor.hidden=true;
 editor.innerHTML='<div class="dialog-head"><h2 id="dialog-title"></h2><button type="button" id="close" aria-label="Volver">×</button></div><form id="form"><div id="fields"></div><p id="form-error" role="alert"></p><footer><button type="button" id="cancel">Volver</button><button type="submit" class="primary" id="save">Guardar</button></footer></form>';
 shadow.append(sheet,style,editor);
 const $=id=>shadow.getElementById(id),form=$('form');
 let epoch=0,disposed=false,busy=false,action=null,returnTo=null,snapshot=null,stylesReady=false;
 const active=()=>!disposed&&host.isConnected;
 function showDialog(title,submit){
  epoch++;action=submit;returnTo=null;
  host.classList.toggle('compact-disposition',['Solicitud de baja','Entrega al trabajador','Recepción del equipo','Definir destino del equipo'].includes(title));
  host.classList.toggle('delivery-active',title==='Entrega al trabajador');
  host.classList.toggle('destination-active',title==='Definir destino del equipo');editor.className='';$('dialog-title').textContent=title;onTitle(title);
  $('fields').replaceChildren();$('form-error').textContent='';form.querySelector('.incident-workflow-actions')?.remove();
  $('cancel').textContent='Volver';$('cancel').hidden=false;$('save').textContent='Guardar';$('save').hidden=!submit;$('save').disabled=false;
  $('fields').scrollTop=0;return $('fields');
 }
 function closeEditor(){
  if(busy||disposed)return;
  if(returnTo){const target=returnTo;returnTo=null;void showSnapshot(target.economicId);return;}
  onReturn();
 }
 const renderer=create({dialog:editor,form,$,rpc,item:id=>snapshot?.equipment?.id===id?snapshot.equipment:null,showDialog,closeEditor,getEpoch:()=>epoch,setReturn:v=>{returnTo=v;},getTaskId:()=>task?.id,getObligationId:()=>request?.obligationId||task?.incident_action_key,authoriseRetirement:request?((i,o)=>{if(busy)return;action=()=>rpc('incident_v2_change',{p_incident:i.id,p_data:{action:'retirement_authorise',obligation_id:o.id,operation_id:crypto.randomUUID(),note:'Autorización confirmada desde Solicitudes.'}});form.requestSubmit();}):null,requestMode:!!request,taskIncidentMode:!request,viewerHost:shadow,planTasks:()=>task?[task]:[]});
 function read(){return request?rpc('incident_retirement_review',{p_incident:request.incidentId,p_obligation:request.obligationId}):rpc('incident_task_followup',{p_incident:task.equipment_incident_id,p_task:task.id});}
 async function showSnapshot(economicId,initialCaps){
  if(!active()||!snapshot)return;
  const i=snapshot.incident,linked=request?.obligationId||task?.incident_action_key;
  const o=i.obligations?.find(o=>linked?o.id===linked:o.task_id===task?.id);
  if(!o)throw Error('El seguimiento ya no está vinculado a esta tarea.');
  if(o.kind==='economic')await renderer.economicDetail(i,o,initialCaps);else await renderer.incidentV2Detail(i,initialCaps);
 }
 $('close').onclick=$('cancel').onclick=closeEditor;
 editor.addEventListener('cancel',e=>{e.preventDefault();closeEditor();});
 form.onsubmit=async e=>{
  e.preventDefault();if(!action||busy||!active())return;
  busy=true;onBusy(true);const save=$('save'),original=save.textContent;save.disabled=true;save.textContent='Guardando…';$('close').disabled=$('cancel').disabled=true;$('form-error').textContent='';
  let committed=false;
  try{
   const result=await action();committed=true;action=null;onChanged();if(request)return;
   // Handing off a proposal or completing delivery ends the task, even for reused technical tasks.
   if(result==='destination_propose'||result==='physical_delivery'){queueMicrotask(()=>onReturn(result));return;}
   if(task?.incident_action){queueMicrotask(onReturn);return;}
   snapshot=await read();if(active())await showSnapshot();
  }catch(error){
   if(!active())return;
   if(committed){
    // The mutation has succeeded; do not allow another submission by accident.
    showDialog('Seguimiento guardado',null);const msg=$('fields'),p=document.createElement('p'),retry=document.createElement('button');
    p.textContent='Los cambios se guardaron. No se pudo actualizar el seguimiento.';retry.type='button';retry.textContent='Actualizar seguimiento';retry.onclick=async()=>{retry.disabled=true;try{snapshot=await read();await showSnapshot();}catch{retry.disabled=false;}};msg.append(p,retry);
    $('cancel').textContent='Volver a la tarea';
   }else{$('form-error').textContent=error?.message||'No se pudo guardar.';save.textContent=original;}
  }finally{busy=false;onBusy(false);save.disabled=false;$('close').disabled=$('cancel').disabled=false;}
 };
 async function start(){
  // Start permission lookup with the incident read. Never reuse it after a change.
  const review=request||task?.incident_action==='destination_approve'||task?.incident_action==='physical_receive';
  const permissions=review?Promise.resolve().then(()=>rpc('incident_v2_caps')).catch(()=>null):null;
  const [next,initialCaps]=await Promise.all([read(),permissions,styled.then(()=>{stylesReady=true;})]);
  if(!active())return;
  snapshot=next;if(!snapshot?.incident||!snapshot?.equipment)throw Error('No se encontró el seguimiento de esta tarea.');
  await showSnapshot(null,initialCaps);if(active()&&stylesReady)editor.hidden=false;
 }
 return {start,back:closeEditor,dispose(){disposed=true;epoch++;for(const viewer of shadow.querySelectorAll('dialog[open]'))if(viewer!==editor)viewer.close();},get busy(){return busy;}};
}

window.CartelIncidentFollowup={create,mountTask,mountRequest:mountTask};
})();
