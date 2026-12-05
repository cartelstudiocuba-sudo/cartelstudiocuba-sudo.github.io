(()=>{'use strict';
const client=CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
const $=id=>document.getElementById(id),form=$('form'),field=name=>form.elements.namedItem(name);
const fields=['title','icon','color','credential_kind','username','credential','url'];
let rows=[],editing=null,allowed=false,busy=false,generation=0,userId=null;
const icons={spreadsheet:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 9v12"/>',alarm:'<path d="M4 18h16l-2-3v-4a6 6 0 0 0-12 0v4zM9 21h6M2 5l3 2m17-2-3 2M12 1v3"/>',computer:'<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 22h8m-4-4v4"/>',wifi:'<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="20" r="1"/>',cloud:'<path d="M7 18a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8z"/>',key:'<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-5-5 3-3m-6 0 3-3"/>',general:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2"/>'};
const n=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const b=(text,cls,fn)=>{const el=n('button',text,cls);el.type='button';el.onclick=fn;return el;};
const normalized=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const iconLabels={spreadsheet:'Hoja de cálculo',alarm:'Alarma',computer:'Ordenador',wifi:'Red / Wi-Fi',cloud:'Nube',key:'Llave',general:'General',...{"mail":"Correo electrónico","web":"Sitio web","folder":"Carpeta","database":"Base de datos","server":"Servidor","shield":"Seguridad","document":"Documento","social":"Red social","code":"Código","qr":"Código QR"}};
Object.assign(icons,{"mail":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"m3 7 9 6 9-6\"/>","web":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3a15 15 0 0 1 0 18m0-18a15 15 0 0 0 0 18\"/>","folder":"<path d=\"M3 7h7l2 2h9v12H3z\"/>","database":"<ellipse cx=\"12\" cy=\"5\" rx=\"8\" ry=\"3\"/><path d=\"M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0\"/>","server":"<rect x=\"3\" y=\"3\" width=\"18\" height=\"7\" rx=\"2\"/><rect x=\"3\" y=\"14\" width=\"18\" height=\"7\" rx=\"2\"/><path d=\"M7 6h1m-1 11h1\"/>","shield":"<path d=\"M12 2 3 6v6c0 5 5 8 9 10 4-2 9-5 9-10V6zM8 12l3 3 5-6\"/>","document":"<path d=\"M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h6\"/>","social":"<circle cx=\"12\" cy=\"5\" r=\"3\"/><circle cx=\"5\" cy=\"18\" r=\"3\"/><circle cx=\"19\" cy=\"18\" r=\"3\"/><path d=\"m11 8-5 7m7-7 5 7M8 18h8\"/>","code":"<path d=\"m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18\"/>","qr":"<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\"/><path d=\"M14 14h3v3h4v4h-3m-4-1v1\"/>"});
for(const item of window.CartelSupplierIcons||[]){if(!iconLabels[item.code]){iconLabels[item.code]=item.label;icons[item.code]=item.paths.map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('');}}
const kindLabels={"password":"Contraseña","code":"Código de acceso","pin":"PIN","account":"Cuenta / usuario","email":"Correo electrónico","license":"Licencia / activación","token":"Token de acceso","link":"Enlace de acceso","other":"Otra credencial"},colorLabels={"yellow":"Amarillo","blue":"Azul","green":"Verde","purple":"Morado","orange":"Naranja","pink":"Rosa","red":"Rojo","cyan":"Turquesa","white":"Blanco","slate":"Gris"};
const kindIcons={password:'general',code:'key',pin:'qr',account:'computer',email:'mail',license:'document',token:'shield',link:'web',other:'general'};
const pickerIds=['icon','color','kind'];
function pickerIcon(code,color='yellow'){const span=n('span',null,'picker-icon');span.dataset.color=color;span.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[code]||icons.general)+'</svg>';return span;}
function pickerLabel(item){const label=n('span',null,'picker-label');if(item.swatch){const swatch=n('span',null,'color-swatch');swatch.dataset.color=item.swatch;label.append(swatch);}if(item.icon)label.append(pickerIcon(item.icon,item.color));label.append(n('span',item.label));return label;}
function drawPicker(id,items,selected,onPick,query=''){
 const picker=$(id+'-picker'),value=$(id+'-value'),options=$(id+'-options');
 const current=items.find(item=>item.value===selected)||items[0];value.replaceChildren(pickerLabel(current));
 options.replaceChildren();
 const visible=items.filter(item=>normalized(item.label).includes(normalized(query)));
 for(const item of visible){
  const chosen=item.value===selected;const option=b('','picker-option',()=>{onPick(item);picker.open=false;picker.querySelector('summary').focus();});
  option.setAttribute('aria-pressed',String(chosen));option.append(pickerLabel(item),n('span',chosen?'✓':'','picker-check'));options.append(option);
 }
 if(!visible.length)options.append(n('p','No hay iconos que coincidan.','empty'));
}
function drawIcon(){drawPicker('icon',Object.entries(iconLabels).map(([value,label])=>({value,label,icon:value,color:field('color').value})),field('icon').value,item=>{field('icon').value=item.value;$('icon-search').value='';drawIcon();},$('icon-search').value);}
function drawColor(){drawPicker('color',Object.entries(colorLabels).map(([value,label])=>({value,label,swatch:value})),field('color').value,item=>{field('color').value=item.value;drawColor();drawIcon();});}
function drawKind(){const choices=Object.entries(kindLabels).map(([value,label])=>({value,label,icon:kindIcons[value]}));drawPicker('kind',choices,field('credential_kind').value,item=>{field('credential_kind').value=item.value;drawKind();});$('credential-label').textContent=kindLabels[field('credential_kind').value]||'Credencial';}
$('icon-search').addEventListener('input',drawIcon);
for(const id of pickerIds)$(id+'-picker').addEventListener('toggle',()=>{if($(id+'-picker').open)for(const other of pickerIds)if(other!==id)$(other+'-picker').open=false;});
document.addEventListener('click',event=>{for(const id of pickerIds){const picker=$(id+'-picker');if(!picker.contains(event.target))picker.open=false;}});
document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;const open=pickerIds.map(id=>$(id+'-picker')).find(p=>p.open);if(open){event.preventDefault();event.stopPropagation();open.open=false;open.querySelector('summary').focus();}},true);
function safeLink(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}}
async function rpc(name,args={}){const {data,error}=await client.rpc(name,args);if(error)throw error;return data;}
function clear(){generation++;rows=[];editing=null;allowed=false;userId=null;$('cards').replaceChildren();form.reset();resetDetail();$('editor').close();$('directory').hidden=true;$('new').hidden=true;}
function copyRow(label,value){const row=n('div',null,'credential-row'),box=n('div',null,'credential-value');box.append(n('code',value||'—'));if(value){const button=b('▢','copy',async()=>{try{await navigator.clipboard.writeText(value);button.textContent='✓';setTimeout(()=>button.textContent='▢',1000);}catch{$('status').textContent='No se pudo copiar. Selecciona el valor para copiarlo.';}});button.setAttribute('aria-label','Copiar '+label);box.append(button);}row.append(n('span',label),box);return row;}
function card(row){
  const el=b('','card',()=>openDetail(row));
  const icon=pickerIcon(row.icon,row.color);
  icon.className='card-icon';
  const identity=n('span',null,'identity');
  identity.append(n('strong',row.title),n('small','Área: '+row.area));
  el.append(icon,identity);
  return el;
}
function resetDetail(){
  $('access-detail').replaceChildren();
  $('access-detail').hidden=$('detail-footer').hidden=true;
  $('edit-body').hidden=$('edit-footer').hidden=false;
}
function openDetail(row){
  if(!allowed||busy)return;
  editing=row;
  form.reset();
  resetDetail();
  $('edit-body').hidden=$('edit-footer').hidden=true;
  const detail=$('access-detail');
  detail.hidden=$('detail-footer').hidden=false;
  $('editor-title').textContent=row.title;
  const section=n('section',null,'editor-section access-information');
  const identity=n('div',null,'card-head');
  const icon=pickerIcon(row.icon,row.color);
  icon.className='card-icon';
  identity.append(icon,n('strong','Área: '+row.area));
  section.append(identity,copyRow('Usuario',row.username),copyRow(kindLabels[row.credential_kind]||'Credencial',row.credential));
  const actions=n('div',null,'card-actions'),url=safeLink(row.url);
  if(url){
    const link=n('a','Acceder ↗','action primary');
    link.href=url;link.target='_blank';link.rel='noopener noreferrer';
    actions.append(link);
  }else actions.append(n('small','Sin enlace registrado'));
  section.append(actions);
  detail.append(section);
  if(!$('editor').open)$('editor').showModal();
  detail.scrollTop=0;
}
function render(){if(!allowed)return;const search=normalized($('search').value);const shown=rows.filter(r=>normalized(r.title+' '+r.area).includes(search));$('cards').replaceChildren(...(shown.length?shown.map(card):[n('p','No hay accesos en esta selección.','empty')]));}
async function load(){const gen=++generation;try{const result=await client.auth.getUser();if(gen!==generation)return;const user=result.data.user;if(!user){clear();$('status').textContent='Inicia sesión para consultar los accesos.';return;}const data=await rpc('technical_access_list');if(gen!==generation)return;userId=user.id;rows=data||[];allowed=true;$('new').hidden=false;$('directory').hidden=false;$('status').textContent='';render();}catch{if(gen===generation){clear();$('status').textContent='No tienes acceso a este directorio o no se pudo cargar.';}}}
function openEditor(row){if(!allowed||busy)return;editing=row||null;resetDetail();form.reset();for(const key of fields)field(key).value=row?.[key]??({icon:'general',color:'yellow',credential_kind:'password'}[key]||'');$('icon-search').value='';for(const id of pickerIds)$(id+'-picker').open=false;drawIcon();drawColor();drawKind();$('editor-title').textContent=row?'Editar acceso':'Nuevo acceso';$('form-status').textContent='';if(!$('editor').open)$('editor').showModal();$('edit-body').scrollTop=0;field('title').focus();}
function closeEditor(){if(!busy){form.reset();resetDetail();editing=null;$('editor').close();}}
$('new').onclick=()=>openEditor(null);$('detail-edit').onclick=()=>openEditor(editing);$('detail-close').onclick=$('close').onclick=closeEditor;$('cancel').onclick=()=>editing?openDetail(editing):closeEditor();$('editor').addEventListener('cancel',e=>{e.preventDefault();closeEditor();});
$('search').oninput=render;$('refresh').onclick=()=>{if(!busy)void load();};
form.onsubmit=async event=>{event.preventDefault();if(!allowed||busy||$('edit-body').hidden)return;const data=Object.fromEntries(fields.map(key=>[key,field(key).value]));data.title=data.title.trim();data.area='Audiovisuales';data.url=data.url.trim();if(!data.title||!data.area||data.url&&!safeLink(data.url)){$('form-status').textContent='Completa nombre, área y un enlace válido (si corresponde).';return;}if(editing)data.updated_at=editing.updated_at;busy=true;$('save').disabled=true;const gen=generation;try{await rpc('technical_access_save',{p_id:editing?.id||null,p_data:data});if(gen!==generation)return;form.reset();editing=null;$('editor').close();await load();}catch{if(gen===generation)$('form-status').textContent='No se pudo guardar. Actualiza la lista y vuelve a intentarlo.';}finally{busy=false;$('save').disabled=false;}};
client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(userId&&session?.user?.id!==userId)){clear();$('status').textContent='Inicia sesión para consultar los accesos.';}});
window.addEventListener('pagehide',clear);window.addEventListener('pageshow',e=>{if(e.persisted)void load();});
void load();
})();