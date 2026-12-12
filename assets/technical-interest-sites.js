(()=>{'use strict';
const client=CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
const $=id=>document.getElementById(id),form=$('form'),dialog=$('editor'),field=name=>form.elements.namedItem(name);
const n=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const paths={cartel:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',shopping:'<path d="M3 5h2l2 11h12l2-8H6M9 20h.01M18 20h.01"/>',support:'<path d="M14 6a5 5 0 0 0-6 6l-5 5a2 2 0 0 0 3 3l5-5a5 5 0 0 0 6-6l-3 3-3-3z"/>',tools:'<path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1"/><circle cx="12" cy="12" r="3"/>'};
Object.assign(paths,{facebook:'<path d="M14 21v-8h3l.5-4H14V7c0-1 .5-2 2-2h2V2h-3c-4 0-5 2-5 5v2H7v4h3v8"/>',youtube:'<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>',chat:'<path d="M20 11a8 8 0 0 1-8 8H8l-5 3v-6a8 8 0 0 1 0-5 8 8 0 0 1 17 0z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',camera:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="m7 6 2-3h6l2 3"/><circle cx="12" cy="13" r="4"/>',cloud:'<path d="M7 18a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8z"/>',map:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>'});
const categories={cartel:'El Cartel Studio',shopping:'Compras y proveedores',support:'Soporte técnico',tools:'Herramientas y recursos'};
function icon(key,cls){const x=n('span',null,cls);x.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[key]+'</svg>';return x;}
const brandDomains={'instagram.com':'instagram','facebook.com':'facebook','youtube.com':'youtube','revolico.com':'revolico','bhphotovideo.com':'bh','amazon.com':'amazon','reddigitalcinema.com':'red','blackmagicdesign.com':'blackmagic','dji.com':'dji','sony.com':'sony','ifixit.com':'ifixit','chatgpt.com':'chatgpt','openai.com':'chatgpt','claude.ai':'claude','dropbox.com':'dropbox','maps.google.com':'maps'};
const categoryDescriptions={cartel:'Redes y presencia del estudio',shopping:'Equipos, accesorios y suministros',support:'Manuales, documentación y reparación',tools:'Productividad y recursos de trabajo'};
function brandIcon(site,url){
 let host='';try{host=new URL(url).hostname.replace(/^www\./,'');}catch{}
 const brandKey=Object.keys(brandDomains).find(domain=>host===domain||host.endsWith('.'+domain)),brand=window.CartelInterestBrands?.[brandDomains[brandKey]];
 if(!brand)return icon(site.category,'site-icon');
 const tile=n('span',null,'site-icon brand-icon'),image=n('img');image.src=brand.src;image.alt='';image.setAttribute('aria-hidden','true');tile.style.background=brand.background;tile.dataset.brand=brandDomains[brandKey];tile.append(image);return tile;
}
function arrowIcon(){const e=n('span',null,'open-arrow');e.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4 10 14M10 5H5v14h14v-5"/></svg>';return e;}
let rows=[],current='all',editing=null,busy=false,epoch=0,allowed=false,userId=null;
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function safeUrl(s){try{const url=new URL(s);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null}}
async function rpc(name,args={}){const {data,error}=await client.rpc(name,args);if(error)throw Error(error.message);return data;}
function draw(){if(!allowed)return;const query=norm($('search').value.trim()),matched=rows.filter(s=>norm([s.title,s.description,s.url,categories[s.category]].join(' ')).includes(query));$('filters').replaceChildren();for(const [key,label] of [['all','Todos'],...Object.entries(categories)]){const b=n('button',null,key);b.type='button';b.setAttribute('aria-pressed',String(current===key));b.append(n('span',label),n('span',String(matched.filter(s=>key==='all'||s.category===key).length),'count'));b.onclick=()=>{current=key;draw();};$('filters').append(b);}
const groups=$('groups');groups.replaceChildren();groups.dataset.filtered=String(current!=='all');let count=0;
for(const [key,label] of Object.entries(categories)){
 if(current!=='all'&&current!==key)continue;const items=matched.filter(s=>s.category===key);
 if(!items.length&&query)continue;count+=items.length;
 const section=n('section',null,'site-group '+key),head=n('div',null,'group-head'),headCopy=n('div',null,'group-copy'),cards=n('div',null,'cards');
 headCopy.append(n('h2',label),n('p',categoryDescriptions[key]));head.append(icon(key,'group-icon'),headCopy,n('small',String(items.length),'group-count'));
 for(const site of items){
  const url=safeUrl(site.url),card=n('article',null,'site-card'),copy=n('div',null,'site-copy'),launch=n(url?'a':'div',null,url?'open site-launch':'site-launch'),edit=n('button','✎','edit');
  card.title=site.description||site.title;copy.append(n('h3',site.title),n('small',url?new URL(url).hostname.replace(/^www\./,''):'Dirección no válida'));
  launch.append(brandIcon(site,url),copy);if(url){launch.href=url;launch.target='_blank';launch.rel='noopener noreferrer';launch.setAttribute('aria-label','Abrir '+site.title);launch.append(arrowIcon());}
  edit.type='button';edit.setAttribute('aria-label','Editar '+site.title);edit.title='Editar sitio';edit.onclick=()=>openEditor(site);card.append(launch,edit);cards.append(card);
 }
 if(!items.length)cards.append(n('p','Sin sitios guardados','empty-panel'));
 section.append(head,cards);groups.append(section);
}
if(!count&&query)groups.append(n('p','No hay sitios que coincidan con la búsqueda.','empty'));
}

async function load(){const token=++epoch;$('status').textContent='Cargando sitios…';try{const list=await rpc('technical_interest_sites_list');if(token!==epoch)return;rows=Array.isArray(list)?list:[];allowed=true;$('directory').hidden=false;$('site-tools').hidden=false;$('add').hidden=false;$('status').textContent='';draw();}catch(error){if(token!==epoch)return;allowed=false;rows=[];$('directory').hidden=true;$('site-tools').hidden=true;$('add').hidden=true;$('groups').replaceChildren();$('status').textContent=error.message||'No se pudieron cargar los sitios.';}}
function openEditor(site=null){if(!allowed||busy)return;editing=site;form.reset();$('editor-title').textContent=site?'Editar sitio':'Nuevo sitio';field('title').value=site?.title||'';field('url').value=site?.url||'';field('category').value=site?.category||(current==='all'?'tools':current);field('description').value=site?.description||'';$('archive').hidden=!site;$('form-error').textContent='';dialog.showModal();field('title').focus();}
function close(){if(!busy){dialog.close();editing=null;}}
async function mutate(name,args){if(busy)return;busy=true;$('save').disabled=$('archive').disabled=true;$('form-error').textContent='Guardando…';try{await rpc(name,args);dialog.close();editing=null;await load();}catch(error){$('form-error').textContent=/duplicate key|active_url/i.test(error.message)?'Este sitio ya está guardado.':error.message;}finally{busy=false;$('save').disabled=$('archive').disabled=false;}}
form.onsubmit=e=>{e.preventDefault();if(!allowed||busy)return;const url=safeUrl(field('url').value.trim());if(!url){$('form-error').textContent='Escribe una dirección HTTPS válida, sin credenciales.';return;}void mutate('technical_interest_sites_save',{p_id:editing?.id||null,p_title:field('title').value.trim(),p_url:url,p_category:field('category').value,p_description:field('description').value.trim(),p_expected:editing?.updated_at||null});};
$('archive').onclick=()=>{if(editing&&confirm('¿Quitar «'+editing.title+'» de los sitios de interés?'))void mutate('technical_interest_sites_archive',{p_id:editing.id,p_expected:editing.updated_at});};
$('close').onclick=$('cancel').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();});$('add').onclick=()=>openEditor();$('refresh').onclick=()=>void load();$('search').oninput=draw;
client.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id;if(event==='SIGNED_OUT'||userId&&next&&next!==userId){epoch++;rows=[];allowed=false;editing=null;dialog.close();form.reset();$('groups').replaceChildren();$('directory').hidden=$('site-tools').hidden=$('add').hidden=true;$('status').textContent='Sesión terminada.';}else if(next)userId=next;});
void load();
})();
