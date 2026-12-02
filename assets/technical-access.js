(()=>{'use strict';
const client=CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
const $=id=>document.getElementById(id),form=$('form'),field=name=>form.elements.namedItem(name);
const fields=['title','area','icon','credential_kind','username','credential','url'];
let rows=[],editing=null,allowed=false,busy=false,generation=0,userId=null;
const icons={spreadsheet:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 9v12"/>',alarm:'<path d="M4 18h16l-2-3v-4a6 6 0 0 0-12 0v4zM9 21h6M2 5l3 2m17-2-3 2M12 1v3"/>',computer:'<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 22h8m-4-4v4"/>',wifi:'<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="20" r="1"/>',cloud:'<path d="M7 18a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8z"/>',key:'<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-5-5 3-3m-6 0 3-3"/>',general:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2"/>'};
const n=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const b=(text,cls,fn)=>{const el=n('button',text,cls);el.type='button';el.onclick=fn;return el;};
const normalized=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const iconLabels={spreadsheet:'Hoja de cálculo',alarm:'Alarma',computer:'Ordenador',wifi:'Red / Wi-Fi',cloud:'Nube',key:'Llave',general:'General'};
const pickerIds=['filter','area-edit','icon','kind'];
let customArea=false;
function pickerIcon(code){const span=n('span',null,'picker-icon');span.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[code]||icons.general)+'</svg>';return span;}
function pickerLabel(item){const label=n('span',null,'picker-label');if(item.icon)label.append(pickerIcon(item.icon));label.append(n('span',item.label));return label;}
function drawPicker(id,items,selected,onPick){
 const picker=$(id+'-picker'),value=$(id+'-value'),options=$(id+'-options');
 const current=items.find(item=>item.value===selected)||items[0];value.replaceChildren(pickerLabel(current));
 options.replaceChildren();
 for(const item of items){
  const chosen=item.value===selected;const option=b('','picker-option',()=>{onPick(item);picker.open=false;picker.querySelector('summary').focus();});
  option.setAttribute('aria-pressed',String(chosen));option.append(pickerLabel(item),n('span',chosen?'✓':'','picker-check'));options.append(option);
 }
}
function drawIcon(){drawPicker('icon',Object.entries(iconLabels).map(([value,label])=>({value,label,icon:value})),field('icon').value,item=>{field('icon').value=item.value;drawIcon();});}
function drawKind(){const choices=[{value:'password',label:'Contraseña',icon:'general'},{value:'code',label:'Código de acceso',icon:'key'}];drawPicker('kind',choices,field('credential_kind').value,item=>{field('credential_kind').value=item.value;drawKind();});$('credential-label').textContent=field('credential_kind').value==='code'?'Código de acceso':'Contraseña';}
function drawEditorArea(){
 const areas=[...new Set(['Audiovisuales',...rows.map(r=>r.area),...(!customArea&&field('area').value?[field('area').value]:[])])];
 const choices=areas.map(label=>({value:'area:'+label,label}));choices.push({value:'new',label:'＋ Nueva área'});
 drawPicker('area-edit',choices,customArea?'new':'area:'+field('area').value,item=>{customArea=item.value==='new';if(!customArea){field('area').value=item.label;$('custom-area').value='';}else{$('custom-area').value='';field('area').value='';}drawEditorArea();if(customArea)setTimeout(()=>$('custom-area').focus(),0);});
 $('custom-area-wrap').hidden=!customArea;$('custom-area').disabled=!customArea;$('custom-area').required=customArea;
}
function drawFilter(){const choices=[{value:'',label:'Todas las áreas'},...[...new Set(rows.map(r=>r.area))].map(label=>({value:label,label}))];drawPicker('filter',choices,$('area').value,item=>{$('area').value=item.value;drawFilter();render();});}
for(const id of pickerIds)$(id+'-picker').addEventListener('toggle',()=>{if($(id+'-picker').open)for(const other of pickerIds)if(other!==id)$(other+'-picker').open=false;});
document.addEventListener('click',event=>{for(const id of pickerIds){const picker=$(id+'-picker');if(!picker.contains(event.target))picker.open=false;}});
document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;const open=pickerIds.map(id=>$(id+'-picker')).find(p=>p.open);if(open){event.preventDefault();event.stopPropagation();open.open=false;open.querySelector('summary').focus();}},true);
function safeLink(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}}
async function rpc(name,args={}){const {data,error}=await client.rpc(name,args);if(error)throw error;return data;}
function clear(){generation++;rows=[];editing=null;allowed=false;userId=null;$('cards').replaceChildren();form.reset();$('editor').close();$('directory').hidden=true;$('new').hidden=true;}
function copyRow(label,value){const row=n('div',null,'credential-row'),box=n('div',null,'credential-value');box.append(n('code',value||'—'));if(value){const button=b('▢','copy',async()=>{try{await navigator.clipboard.writeText(value);button.textContent='✓';setTimeout(()=>button.textContent='▢',1000);}catch{$('status').textContent='No se pudo copiar. Selecciona el valor para copiarlo.';}});button.setAttribute('aria-label','Copiar '+label);box.append(button);}row.append(n('span',label),box);return row;}
function card(row){const el=n('article',null,'card'),head=n('div',null,'card-head'),icon=n('span',null,'card-icon');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[row.icon]||icons.general)+'</svg>';const text=n('div',null,'identity');text.append(n('h3',row.title),n('small','Área: '+row.area));head.append(icon,text,b('✎ Editar','',()=>openEditor(row)));el.append(head,copyRow('Usuario',row.username),copyRow(row.credential_kind==='code'?'Código de acceso':'Contraseña',row.credential));const actions=n('div',null,'card-actions'),url=safeLink(row.url);if(url){const a=n('a','Acceder ↗','action primary');a.href=url;a.target='_blank';a.rel='noopener noreferrer';actions.append(a);}else actions.append(n('small','Sin enlace registrado'));el.append(actions);return el;}
function render(){if(!allowed)return;const search=normalized($('search').value),area=$('area').value;const shown=rows.filter(r=>(!area||r.area===area)&&normalized(r.title+' '+r.area).includes(search));$('cards').replaceChildren(...(shown.length?shown.map(card):[n('p','No hay accesos en esta selección.','empty')]));}
async function load(){const gen=++generation;try{const result=await client.auth.getUser();if(gen!==generation)return;const user=result.data.user;if(!user){clear();$('status').textContent='Inicia sesión para consultar los accesos.';return;}const data=await rpc('technical_access_list');if(gen!==generation)return;userId=user.id;rows=data||[];allowed=true;const area=$('area').value,areas=[...new Set(rows.map(r=>r.area))];$('area').replaceChildren(new Option('Todas las áreas',''),...areas.map(v=>new Option(v,v)));$('area').value=areas.includes(area)?area:'';drawFilter();$('new').hidden=false;$('directory').hidden=false;$('status').textContent='';render();}catch{if(gen===generation){clear();$('status').textContent='No tienes acceso a este directorio o no se pudo cargar.';}}}
function openEditor(row){if(!allowed||busy)return;editing=row||null;form.reset();for(const key of fields)field(key).value=row?.[key]??({area:'Audiovisuales',icon:'general',credential_kind:'password'}[key]||'');customArea=false;$('custom-area').value='';for(const id of pickerIds)$(id+'-picker').open=false;drawEditorArea();drawIcon();drawKind();$('editor-title').textContent=row?'Editar acceso':'Nuevo acceso';$('form-status').textContent='';$('editor').showModal();$('editor').querySelector('.editor-body').scrollTop=0;}
function closeEditor(){if(!busy){form.reset();editing=null;$('editor').close();}}
$('new').onclick=()=>openEditor(null);$('close').onclick=$('cancel').onclick=closeEditor;$('editor').addEventListener('cancel',e=>{e.preventDefault();closeEditor();});
$('search').oninput=$('area').onchange=render;$('refresh').onclick=()=>{if(!busy)void load();};
form.onsubmit=async event=>{event.preventDefault();if(!allowed||busy)return;const data=Object.fromEntries(fields.map(key=>[key,field(key).value]));data.title=data.title.trim();data.area=(customArea?$('custom-area').value:data.area).trim();data.url=data.url.trim();if(!data.title||!data.area||data.url&&!safeLink(data.url)){$('form-status').textContent='Completa nombre, área y un enlace válido (si corresponde).';return;}if(editing)data.updated_at=editing.updated_at;busy=true;$('save').disabled=true;const gen=generation;try{await rpc('technical_access_save',{p_id:editing?.id||null,p_data:data});if(gen!==generation)return;form.reset();editing=null;$('editor').close();await load();}catch{if(gen===generation)$('form-status').textContent='No se pudo guardar. Actualiza la lista y vuelve a intentarlo.';}finally{busy=false;$('save').disabled=false;}};
client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(userId&&session?.user?.id!==userId)){clear();$('status').textContent='Inicia sesión para consultar los accesos.';}});
window.addEventListener('pagehide',clear);window.addEventListener('pageshow',e=>{if(e.persisted)void load();});
void load();
})();