(()=>{'use strict';
const root=document.getElementById('my-role-main');
const client=CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const btn=(text,cls,action)=>{const node=el('button',text,cls);node.type='button';node.onclick=action;return node;};
const valid=value=>value!=null&&String(value).trim()!=='';
const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const sections=[
 {key:'functions',title:'Funciones y responsabilidades',icon:'▤',photo:'equipment-category-1.webp',description:'Tu aportación al equipo y responsabilidades'},
 {key:'conditions',title:'Condiciones de trabajo',icon:'◷',photo:'protocol-studio-warehouse.webp',description:'Horario, modalidad y condiciones de tu plaza'},
 {key:'policies',title:'Normas y políticas',icon:'✓',photo:'equipment-category-0.webp',description:'Lineamientos generales y específicos'},
 {key:'discipline',title:'Régimen disciplinario',icon:'⚖',photo:'equipment-category-7.webp',description:'Disposiciones que regulan la conducta laboral'},
 {key:'institutional',title:'Información institucional',icon:'◆',photo:'protocol-studio-warehouse.webp',description:'Identidad y estructura del estudio'}
];
let profiles=[],documents=[],selected=null,modal=null;
function docsFor(profile,category){
 const keys={'Normas y políticas':'policy_ids','Régimen disciplinario':'discipline_ids','Información institucional':'institutional_info_ids'};
 return documents.filter(d=>d.category===category&&(d.scope==='El Cartel Studio'||(profile[keys[category]]||[]).includes(d.id)));
}
function ownDocs(profile){return documents.filter(d=>String(d.id).startsWith(profile.id+':'));}
function details(profile){return [['Plaza',profile.title],['Área',profile.area],['Superior directo',profile.direct_manager],['Días laborables',profile.work_days],['Horario',profile.schedule],['Modalidad',profile.modality],['Tipo de vínculo',profile.employment_type],['Ubicación',profile.location],['Remuneración de la plaza',[profile.compensation,profile.currency].filter(valid).join(' ')],['Frecuencia de pago',profile.payment_frequency],['Forma de pago',profile.payment_method],['Capacitación',profile.training_period],['Período de prueba',profile.trial_period],['Disponibilidad adicional',profile.extra_availability_required?profile.extra_availability_details||'Requerida':null]].filter(([,value])=>valid(value));}
function detailGrid(rows){const grid=el('div','','role-detail-grid');for(const [label,value] of rows){const box=el('div','','role-detail-fact');box.append(el('small',label),el('strong',value));grid.append(box);}return grid;}
function textSection(parent,title,text){if(!valid(text))return;const section=el('section','','role-doc-block');section.append(el('h3',title),el('p',text));parent.append(section);}
function docList(parent,docs,full=false){
 if(!docs.length){parent.append(el('p','No hay documentos asignados a esta sección.','role-muted'));return;}
 for(const doc of docs){if(full){textSection(parent,doc.title,doc.body);continue;}const item=btn('','role-document',()=>doc.category==='Protocolos'?openProtocols(doc.id):CartelKnowledge.openDocument(doc,client));const copy=el('span');copy.append(el('strong',doc.title),el('small',doc.scope));item.append(el('span','▤','role-document-icon'),copy,el('span','›','role-chevron'));parent.append(item);}
}
function fillSection(body,key,profile,full=false){
 const own=ownDocs(profile);
 if(key==='functions'){textSection(body,'Objetivo de la plaza',profile.description);textSection(body,'Funciones y responsabilidades',profile.functions);for(const doc of own.filter(d=>d.category==='Funciones y rutinas'&&/:custom:/.test(d.id)))textSection(body,doc.title,doc.body);}
 if(key==='conditions')body.append(detailGrid(details(profile)));
 if(key==='policies')docList(body,docsFor(profile,'Normas y políticas'),full);
 if(key==='discipline')docList(body,docsFor(profile,'Régimen disciplinario'),full);
 if(key==='institutional')docList(body,docsFor(profile,'Información institucional'),full);
}
function openSection(key){
 if(!selected)return;
 if(!modal){modal=el('dialog','','knowledge-dialog role-section-dialog');document.body.append(modal);}
 modal.replaceChildren();const header=el('header','','knowledge-dialog-head'),label=key==='all'?'Contenido completo de mi plaza':sections.find(s=>s.key===key).title;
 header.append(el('strong',label),btn('×','knowledge-close',()=>modal.close()));const body=el('div','','knowledge-document role-section-body');
 if(key==='all'){for(const section of sections){body.append(el('h2',section.title));fillSection(body,section.key,selected,true);}const protocols=CartelKnowledge.operationalDocs(ownDocs(selected));body.append(el('h2','Protocolos operativos'));docList(body,protocols);}
 else fillSection(body,key,selected);
 modal.setAttribute('aria-label',label);modal.append(header,body);modal.showModal();
}
function openProtocols(docId){
 const roleId=selected?.id;const url='/protocolos.html?'+(roleId?'role='+encodeURIComponent(roleId):'')+(docId?'&doc='+encodeURIComponent(docId):'');
 if(window.parent!==window)window.parent.postMessage({type:'cartel-open-role-protocols',doc:docId||null,role:roleId||null},location.origin);
 else location.href=url;
}
function render(profile){
 selected=profile;root.replaceChildren();
 const top=el('div','','role-topline');top.append(el('span','EL CARTEL STUDIO · RECURSOS HUMANOS','role-kicker'));
 if(profiles.length>1){const picker=el('select');picker.setAttribute('aria-label','Seleccionar plaza');for(const p of profiles){const o=el('option',p.title+' · '+(p.area||''));o.value=p.id;picker.append(o);}picker.value=profile.id;picker.onchange=()=>render(profiles.find(p=>p.id===picker.value));top.append(picker);}
 root.append(top);
 const hero=el('header','','role-hero'+(norm(profile.title).includes('tecnico')?' role-hero-technical':'')),copy=el('div','','role-hero-copy');
 copy.append(el('span','Mi plaza','role-hero-kicker'),el('h1',profile.title),el('p',profile.area||''),el('p',profile.description||'','role-description'));
 const identity=el('div','','role-identity');if(profile.direct_manager){identity.append(el('span','♙','role-identity-icon'));const supervisor=el('div');supervisor.append(el('small','Superior directo'),el('strong',profile.direct_manager));identity.append(supervisor);}copy.append(identity);hero.append(copy);root.append(hero);
 const info=el('div','','role-condition-grid');
 for(const [label,value,subtitle,icon,color] of [['Jornada',profile.work_days,profile.schedule,'▦','#258bd0'],['Modalidad',profile.modality,'','⌖','#1b9978'],['Tipo de vínculo',profile.employment_type,'','▣','#8863cb'],['Forma de pago',profile.payment_frequency,profile.payment_method,'◉','#c58235'],['Ubicación',profile.location,'','⌖','#5f7f99']]){
  if(!valid(value)&&!valid(subtitle))continue;const card=btn('','role-condition',()=>openSection('conditions'));card.style.setProperty('--condition',color);const box=el('div');box.append(el('small',label),el('strong',value||'—'));if(valid(subtitle))box.append(el('span',subtitle));card.append(el('span',icon,'role-condition-icon'),box);info.append(card);
 }
 root.append(info);showVehicles();
 const days=norm(profile.work_days);
 if(/lunes a (viernes|sabado|domingo)/.test(days)){
  const week=el('section','','role-week');week.append(el('h2','Mi jornada semanal'));const grid=el('div','','role-week-grid');const count=days.includes('domingo')?7:days.includes('sabado')?6:5;
  ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].forEach((day,i)=>{const node=el('div','','role-week-day'+(i<count?' working':''));node.append(el('strong',day),el('small',i<count?'Laborable':'Descanso'));grid.append(node);});week.append(grid);if(valid(profile.schedule))week.append(el('p',profile.schedule,'role-muted'));root.append(week);
 }
 const cards=el('div','','role-module-grid');
 for(const s of sections){const card=btn('','role-module',()=>openSection(s.key));card.style.setProperty('--role-photo',norm(profile.area).includes('audiovisual')?'url("/assets/'+s.photo+'")':'linear-gradient(135deg,#355b73,#244358)');const text=el('div','','role-module-copy');text.append(el('span',s.icon,'role-module-icon'),el('strong',s.title),el('small',s.description));card.append(text,el('span','›','role-module-arrow'));cards.append(card);}
 root.append(cards);
 const actions=el('div','','role-actions'),protocolCount=CartelKnowledge.operationalDocs(ownDocs(profile)).length;
 actions.append(btn('Ver contenido completo ›','role-primary',()=>openSection('all')),btn('Protocolos operativos · '+protocolCount+' ›','role-secondary',()=>openProtocols()));root.append(actions);
 if(profile.updated_at)root.append(el('p','Contenido de la plaza actualizado · '+new Date(profile.updated_at).toLocaleDateString('es-CU'),'role-updated'));
}
function showVehicles(){
 const panel=el('section','','role-week');
 panel.hidden=true;
 root.append(panel);
 client.rpc('transport_my_vehicles').then(({data,error})=>{
  if(error||!data?.length||!panel.isConnected)return;
  panel.append(el('h2','Transporte asignado'));
  for(const v of data){
   const since=new Date(v.assigned_on+'T12:00:00').toLocaleDateString('es-CU');
   panel.append(el('strong',v.vehicle_name),el('p',[v.vehicle_category,v.vehicle_plate,'Desde el '+since].filter(Boolean).join(' · '),'role-muted'));
  }
  panel.hidden=false;
 },()=>{});
}
async function init(){
 root.replaceChildren(el('p','Cargando el contenido de tu plaza…','knowledge-status'));
 try{
  const [profileResult,library]=await Promise.all([client.rpc('staff_my_role_profile'),CartelKnowledge.getLibrary(client)]);
  if(profileResult.error)throw profileResult.error;profiles=Array.isArray(profileResult.data)?profileResult.data:[];documents=library.documents||[];
  if(!profiles.length){root.replaceChildren(el('p','Tu cuenta todavía no tiene una plaza asignada.','knowledge-empty'));showVehicles();return;}
  const docId=new URLSearchParams(location.search).get('doc'),doc=documents.find(x=>x.id===docId);const docRole=doc?profiles.find(p=>String(doc.id).startsWith(p.id+':')):null;const initial=docRole||profiles.find(p=>norm(p.title)==='gestor tecnico')||profiles[0];
  render(initial);if(doc&&doc.category!=='Protocolos')CartelKnowledge.openDocument(doc,client);
 }catch(e){root.replaceChildren(el('p','No se pudo consultar el contenido de tu plaza.','knowledge-empty'),btn('Reintentar','role-primary',init));}
}
init();
})();
