(() => {
'use strict';
const client=CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
const $=id=>document.getElementById(id);
const fields=['name','service','category','mobile','landline','address','notes'];
let rows=[],editing=null,view='cards',allowed=false,busy=false;
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const normalize=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const icons=window.CartelSupplierIcons;
const baseCategories=[['Todos','general','gold'],['Electrónica','electronics','blue'],['Cámaras y ópticas','camera','purple'],['Trípodes','tripod','cyan'],['Mecánica y transporte','tricycle','orange'],['Efectos de humo','smoke','green']];
let activeCategory='',selectedIcon='general';
function pictogram(code){
 const item=icons.find(i=>i.code===code)||icons.find(i=>i.code==='general');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 for(const [tag,attrs] of item.paths){const element=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))element.setAttribute(k,v);svg.append(element);}
 return svg;
}
function avatar(code){const n=node('span',null,'avatar');n.append(pictogram(code));return n;}
function categoryOf(row){return row.category||'Otros servicios';}
function categoryList(){const defaults=baseCategories.slice(1).map(x=>x[0]);return [...defaults,...new Set(rows.map(categoryOf).filter(c=>!defaults.includes(c)))];}
function categoryButtons(){
 const list=[baseCategories[0],...categoryList().map(label=>baseCategories.slice(1).find(x=>x[0]===label)||[label,rows.find(row=>categoryOf(row)===label)?.icon_code||'general','slate'])];
 const root=$('categories');root.replaceChildren();
 for(const [index,[label,icon,color]] of list.entries()){const key=index===0?'':label;const button=node('button',null,'category-button '+color);button.type='button';button.dataset.category=key;button.setAttribute('aria-pressed',String(key===activeCategory));const count=key?rows.filter(row=>categoryOf(row)===key).length:rows.length;button.append(node('span',label,'category-label'),node('strong',String(count)),pictogram(icon));button.onclick=()=>{activeCategory=key;$('service').value='';for(const tile of root.children)tile.setAttribute('aria-pressed',String(tile.dataset.category===key));render();};root.append(button);}
}
function drawIcons(){
 const selected=icons.find(i=>i.code===selectedIcon)||icons.at(-1);
 $('selected-icon').replaceChildren(avatar(selected.code),node('span','Seleccionado: '+selected.label));
 const query=normalize($('icon-search').value),grid=$('icon-grid');grid.replaceChildren();
 for(const item of icons.filter(i=>normalize(i.label).includes(query))){const b=node('button',null,'icon-option');b.type='button';b.setAttribute('aria-pressed',String(item.code===selectedIcon));b.append(pictogram(item.code),node('span',item.label));b.onclick=()=>{selectedIcon=item.code;drawIcons();};grid.append(b);}
 if(!grid.children.length)grid.append(node('p','No se encontraron iconos.'));
}
document.querySelector('.hero-icon').replaceChildren(pictogram('tools'));
function phone(value){if(!value)return node('span','—');const cleaned=value.replace(/[^\d+]/g,'');if(!cleaned)return node('span',value);const a=node('a',value,'phone');a.href='tel:'+(cleaned.length===8?'+53'+cleaned:cleaned);return a;}
function editButton(row){const b=node('button','✎ Editar');b.type='button';b.addEventListener('click',()=>openEditor(row));return b;}
function displayCard(row){const card=node('article',null,'card'),head=node('div',null,'name'),identity=node('div');identity.append(node('strong',row.name),node('p',row.service,'service'));head.append(avatar(row.icon_code),identity);const details=node('div',null,'details');for(const [label,value] of [['Celular',phone(row.mobile)],['Fijo',phone(row.landline)],['Dirección',node('div',row.address||'—')]]){const line=node('div');line.append(node('span',label),value);details.append(line);}const actions=node('div',null,'actions');actions.append(editButton(row));card.append(head,details,node('p',row.notes||'Sin observaciones','notes'),actions);return card;}
function displayTable(items){const wrap=node('div',null,'table-scroll'),table=node('table'),thead=node('thead'),tr=node('tr');for(const title of ['Proveedor','Tipo de servicio','Celular','Fijo','Dirección','Observaciones','Acciones'])tr.append(node('th',title));thead.append(tr);const tbody=node('tbody');for(const row of items){const line=node('tr');for(const value of [(()=>{const n=node('div',null,'table-name');n.append(avatar(row.icon_code),node('span',row.name));return n;})(),node('span',row.service),phone(row.mobile),phone(row.landline),node('span',row.address||'—'),node('span',row.notes||'—'),editButton(row)]){const cell=node('td');cell.append(value);line.append(cell);}tbody.append(line);}table.append(thead,tbody);wrap.append(table);return wrap;}
function render(){const query=normalize($('search').value),service=$('service').value;const visible=rows.filter(row=>(!activeCategory||categoryOf(row)===activeCategory)&&(!service||row.service===service)&&normalize(fields.map(key=>row[key]).join(' ')).includes(query));$('status').textContent=visible.length+' de '+rows.length+' proveedores';const result=$('results');result.replaceChildren();if(!visible.length){result.append(node('p','No hay proveedores que coincidan con la búsqueda.'));return;}if(view==='table'){result.append(displayTable(visible));return;}const grid=node('div',null,'grid');for(const row of visible)grid.append(displayCard(row));result.append(grid);}
const customChoice='new';
function fillEditorChoice(key,values,selected){
 const select=$('editor-'+key), choices=[...new Set([...values,...(selected?[selected]:[])])];
 select.replaceChildren(new Option('Seleccionar…',''),...choices.map(value=>new Option(value,'existing:'+value)),new Option(key==='service'?'＋ Agregar nuevo tipo de servicio':'＋ Agregar nueva categoría',customChoice));
 select.value=selected?'existing:'+selected:'';
 $('custom-'+key).value='';
 syncCustomChoice(key);
}
function syncCustomChoice(key){
 const custom=$('editor-'+key).value===customChoice;
 const input=$('custom-'+key);
 $('custom-'+key+'-wrap').hidden=!custom;
 input.required=custom;input.disabled=!custom;
}
function editorChoice(key){
 const value=$('editor-'+key).value;
 return value===customChoice?$('custom-'+key).value.trim():value.startsWith('existing:')?value.slice(9).trim():'';
}
for(const key of ['service','category'])$('editor-'+key).addEventListener('change',()=>{syncCustomChoice(key);if($('editor-'+key).value===customChoice)$('custom-'+key).focus();});
async function load(){const {data,error}=await client.from('audiovisual_suppliers').select('*').order('name');if(error)throw error;rows=data||[];const serviceList=[...new Set(rows.map(row=>row.service))].sort((a,b)=>a.localeCompare(b,'es'));const selected=$('service').value;$('service').replaceChildren(new Option('Todos los servicios',''),...serviceList.map(s=>new Option(s,s)));if(serviceList.includes(selected))$('service').value=selected;if(activeCategory&&!categoryList().includes(activeCategory))activeCategory='';categoryButtons();render();}
function openEditor(row){if(!allowed||busy)return;editing=row||null;$('form').reset();for(const key of fields.filter(key=>key!=='service'&&key!=='category'))$('form').elements[key].value=row?.[key]||'';fillEditorChoice('service',[...new Set(rows.map(r=>r.service))].sort((a,b)=>a.localeCompare(b,'es')),row?.service||'');fillEditorChoice('category',[...categoryList(),'Otros servicios'],row?.category||activeCategory||'');selectedIcon=row?.icon_code||'general';$('icon-search').value='';drawIcons();$('dialog-title').textContent=row?'Editar proveedor':'Nuevo proveedor';$('form-error').textContent='';$('editor').showModal();}
function closeEditor(){if(!busy)$('editor').close();}
$('close').onclick=$('cancel').onclick=closeEditor;
$('editor').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('add').onclick=()=>openEditor(null);$('icon-search').addEventListener('input',drawIcons);
$('search').addEventListener('input',render);$('service').addEventListener('change',render);
for(const key of ['cards','table'])$(key).onclick=()=>{view=key;for(const mode of ['cards','table'])$(mode).setAttribute('aria-pressed',String(mode===view));render();};
$('form').addEventListener('submit',async e=>{e.preventDefault();if(busy||!allowed)return;const payload=Object.fromEntries(fields.map(key=>[key,key==='service'||key==='category'?editorChoice(key):$('form').elements[key].value.trim()]));payload.icon_code=selectedIcon;if(!payload.name||!payload.service||!payload.category){$('form-error').textContent='Indica el nombre, el tipo de servicio y la categoría.';return;}busy=true;$('save').disabled=$('close').disabled=$('cancel').disabled=true;$('form-error').textContent='';try{const request=editing?client.from('audiovisual_suppliers').update(payload).eq('id',editing.id).eq('updated_at',editing.updated_at):client.from('audiovisual_suppliers').insert(payload);const {data,error}=await request.select('id');if(error)throw error;if(!data?.length){await load();throw new Error('La ficha cambió. Cierra y vuelve a abrirla para editar los datos actuales.');}$('editor').close();try{await load();}catch{$('status').textContent='Guardado. Actualiza la página para consultar los cambios.';}}catch(err){$('form-error').textContent=err.message||'No se pudo guardar el proveedor.';}finally{busy=false;$('save').disabled=$('close').disabled=$('cancel').disabled=false;}});
(async()=>{try{const {data,error}=await client.rpc('audiovisual_suppliers_access');if(error||data!==true){$('status').textContent='No tienes acceso a este directorio.';return;}allowed=true;await load();$('add').disabled=false;}catch{$('status').textContent='No se pudo cargar el directorio. Actualiza la página para reintentar.';}})();
})();