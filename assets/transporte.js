(function transport(){
  'use strict';
  const db = CartelLoad.createClient('https://jhumvctocphyiwhszeaz.supabase.co','sb_publishable_ZHV-5dlsjfamQpfUOsgumg_G-vN84Gn',{auth:{persistSession:true,autoRefreshToken:true,storage:localStorage}});
  const $ = id => document.getElementById(id);
  const popup = $('popup');
  const tabs = {resumen:'Resumen',pendientes:'Pendientes',accesorios:'Accesorios',asignacion:'Asignación',tecnica:'Ficha técnica',recepcion:'Recepción',documentos:'Documentos',inspecciones:'Inspecciones'};
  const states = ['Pendiente de revisión','Operativo','En taller','Detenido'];
  const paths = {
    expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
    tasks:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 13l3 3 5-5',
    truck:'M2 5h12v12H7m-4 0H2V5m12 4h4l4 5v3h-2m-4 0h-2M5 15a2 2 0 1 0 .001 4A2 2 0 0 0 5 15m13 0a2 2 0 1 0 .001 4A2 2 0 0 0 18 15',
    plus:'M12 5v14M5 12h14',close:'m6 6 12 12M6 18 18 6',back:'m14 6-6 6 6 6',next:'m10 6 6 6-6 6',
    edit:'M3 21l4-1L21 6l-3-3L4 17zM15 6l3 3',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    camera:'M3 7h4l2-3h6l2 3h4v13H3V7Zm9 2a4 4 0 1 0 .01 8A4 4 0 0 0 12 9',
    file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h5',
    calendar:'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',
    check:'m4 12 5 5L20 6',alert:'M12 3 2 21h20L12 3Zm0 6v5m0 3v.2',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    battery:'M2 7h17v10H2zM22 10v4M6 12h5M8.5 9.5v5M14 12h2',
    key:'M15 3a6 6 0 1 1-1.5 11.8L7 21H3v-4l6.4-6.4A6 6 0 0 1 15 3Zm2 5h.1',
    bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
    person:'M6 21v-2a6 6 0 0 1 12 0v2M12 3a4 4 0 1 0 .01 8A4 4 0 0 0 12 3',
    gauge:'M4 19a10 10 0 1 1 16 0H4Zm8-5 4-5M5 12h1M12 6v1M18 12h1',
    plate:'M2 6h20v12H2zM5 12h.1M8 12h8m3 0h.1',
    zoom:'M10 3a7 7 0 1 0 .01 14A7 7 0 0 0 10 3Zm5 12 6 6M7 10h6m-3-3v6'
  };
  let vehicles=[], current=null, photos=[], history=[], tab='resumen', epoch=0, userId=null, ended=false, saving=false;
  let photoRequest=0,heroIndex=0;
  const photoLoads=new WeakMap();
  function fullPhoto(item){
    if(photoLoads.has(item)) return photoLoads.get(item);
    const pending=get(db.from('transport_photos').select('image_data').eq('id',item.id).single())
      .then(data=>data.image_data).catch(error=>{photoLoads.delete(item);throw error;});
    photoLoads.set(item,pending);
    return pending;
  }
  const el=(tag,cls,value)=>{
    const node=document.createElement(tag);
    if(cls) node.className=cls;
    if(value!=null) node.textContent=value;
    return node;
  };
  function icon(name){
    const span=el('span','symbol');
    span.setAttribute('aria-hidden','true');
    span.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
    return span;
  }
  function button(label,handler,symbol,cls=''){
    const b=el('button',cls);
    b.type='button';
    if(symbol) b.append(icon(symbol));
    b.append(el('span',null,label));
    b.onclick=handler;
    return b;
  }
  function image(url,title){
    const img=el('img');
    img.alt=title;
    if(/^data:image\/(jpeg|png|webp);base64,/.test(url)) img.src=url;
    return img;
  }
  function notice(message,retry){
    const target=$('notice');
    target.hidden=!message;
    target.textContent=message||'';
    if(retry) target.append(button('Reintentar',retry));
  }
  function formatDate(iso){
    if(!iso) return 'Pendiente';
    return new Date(iso+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});
  }
  function today(){
    const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'});
    const parts=Object.fromEntries(fmt.formatToParts(new Date()).map(p=>[p.type,p.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }
  function status(v){
    return el('span','status tone'+states.indexOf(v.status),v.status);
  }
  function mileage(km){
    return km==null?'Por confirmar':Number(km).toLocaleString('es-ES')+' km';
  }
  function box(title,symbol){
    const card=el('section','box'), heading=el('h3');
    heading.append(icon(symbol),document.createTextNode(title));
    card.append(heading);
    return card;
  }
  function rows(entries){
    const dl=el('dl');
    for(const [label,value] of entries){
      const line=el('div');
      line.append(el('dt',null,label),el('dd',null,value||'Pendiente'));
      dl.append(line);
    }
    return dl;
  }
  function infoGroup(section,open=false){
    const card=el('details','box');
    card.open=open;
    card.append(el('summary',null,section.title),rows(section.rows));
    return card;
  }
  async function get(query){
    const {data,error}=await query;
    if(error) throw error;
    return data;
  }
  async function load(selected){
    if(ended) return;
    const version=++epoch;
    $('detail').hidden=$('list').hidden=$('tools').hidden=true;
    notice('Cargando vehículos…');
    try{
      const access=await get(db.rpc('transport_access'));
      if(version!==epoch) return;
      if(!access){clearSession('Esta sección requiere el perfil de Administrador.');return;}
      const records=await get(db.from('transport_vehicles').select('*').order('created_at'));
      if(version!==epoch) return;
      vehicles=records;
      $('tools').hidden=false;
      const found=vehicles.find(v=>v.id===selected);
      if(found) await showVehicle(found);
      else showFleet();
    }catch(error){
      if(version===epoch) notice('No se pudo cargar Transporte.',()=>load(selected));
    }
  }
  function showFleet(){
    epoch++;
    current=null;
    photos=[];history=[];
    $('detail').hidden=true;
    $('fleet').hidden=true;
    const list=$('list');
    list.hidden=false;
    list.replaceChildren();
    notice(vehicles.length?'':'Registra el primer vehículo para crear su ficha.');
    for(const v of vehicles){
      const b=el('article','fleet-card');
      const cover=v.cover?image(v.cover,v.name):icon('truck');
      const caption=el('div','fleet-caption');
      caption.append(el('h2',null,v.name),el('p',null,[v.category,v.year,v.plate].filter(Boolean).join(' · ')),status(v));
      const summary=el('div','fleet-summary'),pending=button('Pendientes',()=>showVehicle(v,'pendientes'),'alert','fleet-pending'),owner=el('div','fleet-owner');
      const open=button('',()=>showVehicle(v),null,'fleet-open');
      open.setAttribute('aria-label','Abrir ficha de '+v.name);
      owner.append(el('small',null,'Custodio'),el('strong',null,v.custodian||'Sin asignar'));
      summary.append(pending,owner);
      b.append(cover,caption,summary,open);
      list.append(b);
    }
    window.scrollTo(0,0);
  }
  async function showVehicle(v,section='resumen'){
    const version=++epoch;
    current=v;heroIndex=0;
    tab=section;photos=[];history=[];
    $('fleet').hidden=false;
    $('list').hidden=true;
    $('detail').hidden=false;
    notice();
    drawHero();
    $('tabs').replaceChildren();
    $('section').replaceChildren(el('p','subtle','Cargando ficha…'));
    window.scrollTo(0,0);
    try{
      const [media,entries]=await Promise.all([
        get(db.from('transport_photos').select('id,title,position,category,page,thumbnail').eq('vehicle_id',v.id).order('position')),
        get(db.from('transport_inspections').select('*').eq('vehicle_id',v.id).order('inspected_on',{ascending:false}).order('created_at',{ascending:false}))
      ]);
      if(version!==epoch) return;
      photos=media;history=entries;
      drawHero();
      $('tabs').replaceChildren(...Object.entries(tabs).map(([key,label])=>{
        const symbol={resumen:'grid',pendientes:'tasks',accesorios:'key',asignacion:'person',tecnica:'bolt',recepcion:'truck',documentos:'file',inspecciones:'check'}[key];
        const b=button(label,()=>switchTab(key),symbol);
        b.setAttribute('aria-label',label);
        b.append(el('span','compact',{resumen:'Resumen',pendientes:'Pendientes',accesorios:'Accesorios',asignacion:'Asignación',tecnica:'Técnica',recepcion:'Recepción',documentos:'Docs.',inspecciones:'Revisión'}[key]));
        b.dataset.tab=key;
        return b;
      }));
      switchTab(tab);
    }catch(error){
      if(version===epoch) notice('No se pudo completar la ficha.',()=>showVehicle(v,section));
    }
  }
  function drawHero(){
    const v=current;
    const visual=el('div','visual');
    const cover=el('button','cover');
    const available=photos.filter(p=>p.category!=='Documentos');

    const slides=v.cover?[{title:v.name,image:v.cover},...available]:available;
    const album=el('div','album'), strip=el('div','filmstrip');
    album.append(visual);
    visual.append(cover);
    if(slides.length){
      const thumbs=slides.map((item,index)=>{
        const thumb=el('button');
        thumb.type='button';
        thumb.setAttribute('aria-label','Mostrar '+item.title+' · '+(index+1)+' de '+slides.length);
        thumb.append(image(item.thumbnail||item.image,''));
        thumb.onclick=()=>select(index);
        strip.append(thumb);
        return thumb;
      });
      if(slides.length>1){
        const rail=el('div','photo-rail');
        rail.setAttribute('role','group');
        rail.setAttribute('aria-label','Miniaturas del vehículo');
        const move=(step,symbol,label)=>{
          const arrow=el('button','rail-arrow');
          arrow.type='button';
          arrow.setAttribute('aria-label',label);
          arrow.title=label;
          arrow.append(icon(symbol));
          arrow.onclick=()=>{
            const pitch=thumbs[1].offsetLeft-thumbs[0].offsetLeft;
            strip.scrollBy({left:step*pitch*Math.max(1,Math.floor(strip.clientWidth/pitch)-1)});
          };
          return arrow;
        };
        const prev=move(-1,'back','Miniaturas anteriores');
        const next=move(1,'next','Miniaturas siguientes');
        const sync=()=>{
          prev.disabled=strip.scrollLeft<=1;
          next.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
        };
        strip.onscroll=sync;
        rail.append(prev,strip,next);
        album.append(rail);
        if(typeof ResizeObserver!=='undefined'){
          const observer=new ResizeObserver(()=>{
            if(!strip.isConnected) return observer.disconnect();
            sync();
          });
          observer.observe(strip);
        }
      }
      const select=index=>{
        heroIndex=(index+slides.length)%slides.length;
        thumbs.forEach((thumb,i)=>thumb.setAttribute('aria-pressed',String(i===heroIndex)));
        const active=thumbs[heroIndex];
        if(strip.clientWidth){
          const left=active.offsetLeft, right=left+active.offsetWidth;
          if(left<strip.scrollLeft || right>strip.scrollLeft+strip.clientWidth)
            strip.scrollTo({left:left-(strip.clientWidth-active.offsetWidth)/2});
        }
        const item=slides[heroIndex];
        const img=image(item.image||item.thumbnail,item.title);
        cover.replaceChildren(img);
        cover.setAttribute('aria-label','Ampliar '+item.title+' · '+(heroIndex+1)+' de '+slides.length);
        if(!item.image) fullPhoto(item).then(src=>{
          if(img.isConnected&&!ended) img.src=src;
        }).catch(()=>{img.title='Vista previa · Toca para cargar la foto completa';});
      };
      select(heroIndex);
      cover.onclick=()=>viewPhotos(slides,heroIndex,null,select);
      const expand=el('button','expand-photo');
      expand.type='button';
      expand.setAttribute('aria-label','Ampliar fotografía');
      expand.append(icon('expand'));
      expand.onclick=cover.onclick;
      visual.append(expand);
      if(slides.length>1){
        for(const [step,symbol,label] of [[-1,'back','Foto anterior'],[1,'next','Foto siguiente']]){
          const arrow=el('button','hero-arrow hero-'+symbol);
          arrow.type='button';arrow.title=label;
          arrow.setAttribute('aria-label',label);
          arrow.append(icon(symbol));
          arrow.onclick=()=>select(heroIndex+step);
          visual.append(arrow);
        }
        visual.onkeydown=event=>{
          if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight') return;
          if(event.defaultPrevented) return;
          event.preventDefault();
          select(heroIndex+(event.key==='ArrowLeft'?-1:1));
        };
      }
    }else{
      cover.append(icon('truck'));cover.disabled=true;
    }
    if(available.length) visual.append(button(`${available.length} fotos`,()=>photoGrid(available,'Galería del vehículo'),'camera','see-all'));
    const text=el('div','overview'), heading=el('div','line');
    heading.append(status(v),button('Editar',()=>editVehicle(v),'edit','subtle-button'));
    text.append(heading,el('h2',null,v.name),el('p','type',[v.category,v.color,v.year].filter(Boolean).join(' · ')));
    const facts=el('div','facts');
    const latest=history.find(entry=>entry.mileage!=null);
    const km=latest?Math.max(v.mileage||0,latest.mileage):v.mileage;
    for(const [symbol,label,value] of [['plate','Matrícula',v.plate||'Pendiente'],['gauge','Kilometraje',mileage(km)],['person','Custodio',v.custodian||'Sin asignar'],['calendar','Entrega',formatDate(v.received_on)]]){
      const block=el('div'),title=el('small');
      title.append(icon(symbol),document.createTextNode(label));
      block.append(title,el('strong',null,value));
      facts.append(block);
    }
    text.append(facts);
    const highlights=v.dossier.highlights;
    if(highlights){
      const stats=el('div','stats');
      highlights.forEach(([label,value],i)=>{
        const item=el('div');
        item.append(icon(['battery','bolt','key'][i]),el('strong',null,value),el('small',null,label));
        stats.append(item);
      });
      album.append(stats);
    }
    $('hero').replaceChildren(album,text);
  }
  function switchTab(key){
    tab=key;
    for(const btn of $('tabs').children){
      btn.setAttribute('aria-pressed',String(btn.dataset.tab===key));
    }
    const page=$('section');
    page.replaceChildren();
    const dossier=current.dossier;
    const blocks=(dossier.sections||[]).filter(s=>
      (s.tab==='recepcion' && /accesorios/i.test(s.title)?'accesorios':s.tab)===key);
    if(key==='pendientes') pendingList(page);
    if(key==='accesorios') return accessories(page);
    if(key==='asignacion') assignment(page);
    if(key==='resumen') return overview(page);
    if(key==='tecnica' && dossier.batteries) batteryList(page,dossier.batteries);
    if(key==='documentos') documentList(page);
    if(key==='inspecciones') inspectionList(page);
    if(key==='recepcion' || key==='tecnica'){
      const groups=key==='recepcion'?['Desperfectos']:['Identificación','Exterior','Cabina','Carrocería y mecánica','Electricidad'];
      const links=el('div','pills');
      for(const group of groups){
        const list=photos.filter(p=>p.category===group);
        if(list.length) links.append(button(group,()=>photoGrid(list,group),'camera'));
      }
      if(links.childElementCount) page.append(links);
    }
    blocks.forEach((block,i)=>page.append(infoGroup(block,i===0&&key!=='inspecciones')));
    const field={tecnica:'technical',recepcion:'receipt',documentos:'documents'}[key];
    const additional=current.additional_info?.[field];
    if(additional){
      const card=box('Anotaciones de la ficha','file');
      card.append(el('p','note',additional));
      page.append(card);
    }
    if(!page.childElementCount) page.append(el('p','empty','Sin datos en esta sección. Puedes completar la ficha en Editar.'));
  }
  function pendingItems(v){
    return v.pending_items ?? (v.dossier.flags||[]).map(text=>({text,done:false}));
  }
  async function saveSection(v,patch){
    const saved=await get(db.from('transport_vehicles').update(patch)
      .eq('id',v.id).eq('updated_at',v.updated_at)
      .select('updated_at,pending_items,accessory_items,custodian,assigned_user_id,assigned_on').maybeSingle());
    if(!saved) invalid('La ficha cambió en otra sesión. Recarga la página para ver los últimos cambios.');
    Object.assign(v,saved);
    return ()=>{
      if(current!==v||ended) return;
      drawHero();
      switchTab(tab);
    };
  }
  const pendingCategories=['Garantía','Documentación','Reparación','Inversión','Carga','Mantenimiento','Seguridad','Otros'];
  const categoryFilters=new WeakMap();
  function pendingList(page){
    const v=current,items=pendingItems(v),panel=el('section','box pending-panel');
    const categoryOf=item=>item.category||(item.group==='Recomendaciones de inversión'?'Inversión':item.group==='Carga por confirmar'?'Carga':'Otros');
    const used=new Set(items.map(categoryOf));
    const choices=[...new Set([...pendingCategories,...used])];
    const active=categoryFilters.get(v)||new Set();
    categoryFilters.set(v,active);
    for(const key of active) if(!used.has(key)) active.delete(key);
    const add=button('Añadir pendiente',()=>{
      const form=editor('Nuevo pendiente','Añadir',async data=>{
        if(!data.text) invalid('Escribe el pendiente.');
        const category=data.category||'Otros';
        const refresh=await saveSection(v,{pending_items:[...items,{text:data.text,done:false,category}]});
        if(active.size) active.add(category);
        return refresh;
      });
      const input=field(form,'text','Descripción','',{area:true,wide:true,required:true});
      input.maxLength=600;
      field(form,'category','Categoría',active.size===1?[...active][0]:'Otros',{choices,required:true,wide:true});
      input.focus();
    },'plus','yellow');
    const head=el('div','line pending-head'),heading=el('h3');
    heading.append(icon('alert'),document.createTextNode('Pendientes'));
    head.append(heading,add);
    panel.append(head);
    if(!items.length) panel.append(el('p','note','Sin pendientes.'));
    const list=el('ul','task-list'),filters=el('div','category-filters');
    filters.setAttribute('role','group');
    filters.setAttribute('aria-label','Combinar categorías');
    const options=[];
    function filterRows(){
      for(const [key,chip] of options) chip.setAttribute('aria-pressed',String(key?active.has(key):!active.size));
      for(const row of list.children) row.hidden=!!active.size&&!active.has(row.dataset.category);
    }
    for(const key of ['',...choices.filter(c=>used.has(c))]){
      const chip=button(key||'Todas',()=>{
        if(!key) active.clear();
        else if(active.has(key)) active.delete(key);
        else active.add(key);
        filterRows();
      });
      chip.dataset.category=key;
      options.push([key,chip]);filters.append(chip);
    }
    if(items.length) panel.append(filters);
    items.map((item,index)=>({item,index})).sort((a,b)=>Number(a.item.done)-Number(b.item.done)).forEach(({item,index})=>{
      const row=el('li','pending-entry'),label=el('label','task-row'),check=el('input');
      const category=categoryOf(item),picker=el('select','category-picker');
      row.dataset.category=category;
      picker.setAttribute('aria-label','Categoría de '+item.text);
      for(const key of choices) picker.add(new Option(key,key));
      picker.value=category;
      check.type='checkbox';check.checked=item.done;
      const update=async patch=>{
        const controls=panel.querySelectorAll('input,button,select');
        for(const control of controls) control.disabled=true;
        try{
          const next=items.map((entry,i)=>i===index?{...entry,...patch}:entry);
          const refresh=await saveSection(v,{pending_items:next});
          if(patch.category&&active.size) active.add(patch.category);
          refresh();
        }catch(error){
          check.checked=item.done;picker.value=category;
          for(const control of controls) control.disabled=false;
          if(current===v&&!ended) notice(error.userMessage||'No se pudo actualizar el pendiente.',()=>load(v.id));
        }
      };
      check.onchange=()=>update({done:check.checked});
      picker.onchange=()=>update({category:picker.value});
      label.append(check,el('span',null,item.text));
      row.append(label,picker);list.append(row);
    });
    filterRows();
    panel.append(list);page.append(panel);
  }
  function accessories(page){
    const v=current,items=v.accessory_items||[],bar=el('div','line accessory-bar'),heading=el('h3');
    const mediaFor=item=>(item?.photo_ids||[]).map(id=>photos.find(p=>p.id===id&&p.category==='Accesorios')).filter(Boolean);
    const remove=index=>{
      if(saving||ended||current!==v) return;
      const item=items[index];
      const form=editor('Eliminar accesorio','Eliminar',async data=>{
        if(!data.reason) invalid('Escribe el motivo de la eliminación.');
        const saved=await get(db.rpc('transport_remove_accessory',{
          p_vehicle:v.id,p_version:v.updated_at,p_index:index,p_reason:data.reason
        }));
        v.updated_at=saved.updated_at;
        v.accessory_items=saved.accessory_items;
        return ()=>{
          if(current===v&&!ended) switchTab('accesorios');
        };
      });
      popup.classList.add('confirm-removal');
      form.append(el('strong','wide',item.quantity+' × '+item.name),el('p','wide removal-note','Se retirará del inventario de '+v.name+'. El motivo quedará registrado.'));
      const reason=field(form,'reason','Motivo de la eliminación','',{area:true,required:true,wide:true});
      reason.maxLength=1000;
      reason.focus();
    };
    const edit=index=>{
      const old=items[index], previous=old?.owner||'none';
      const form=editor(old?'Editar accesorio':'Nuevo accesorio','Guardar',async data=>{
        const amount=Number(data.quantity);
        if(!data.name||!Number.isSafeInteger(amount)||amount<1||amount>2147483647) invalid('Indica el accesorio y una cantidad entera mayor que cero.');
        const files=Array.from(upload.files||[]);
        if(files.length>5) invalid('Puedes añadir hasta cinco fotos por vez.');
        const additions=[];
        for(const file of files){
          const image=await coverData(file),thumbnail=await coverData(file,180);
          if(image.length>1600000||thumbnail.length>120000) invalid('La foto es demasiado grande. Prueba con otra imagen.');
          additions.push({image,thumbnail});
        }
        if(ended) return;
        const saved=await get(db.rpc('transport_save_accessory',{
          p_vehicle:v.id,p_version:v.updated_at,p_index:index,p_name:data.name,p_quantity:amount,
          p_note:data.note||null,p_owner:data.owner||previous,p_photos:additions
        }));
        v.updated_at=saved.updated_at;
        v.accessory_items=saved.accessory_items;
        return ()=>{
          if(current!==v||ended) return;
          photos.push(...saved.media);
          drawHero();switchTab('accesorios');
        };
      });
      field(form,'name','Nombre del accesorio',old?.name,{required:true});
      field(form,'quantity','Cantidad',old?.quantity??1,{type:'number',required:true}).min=1;
      field(form,'note','Descripción',old?.note,{wide:true,area:true}).maxLength=2000;
      const owner=field(form,'owner','Asignado a','',{choices:[],wide:true});
      owner.add(new Option('Sin asignar','none'));
      owner.add(new Option('Custodio del vehículo · '+(v.custodian||'Sin asignar'),'vehicle'));
      if(!['none','vehicle'].includes(previous)) owner.add(new Option(old.holder||'Usuario registrado',previous));
      owner.value=previous;
      get(db.rpc('transport_assignees')).then(users=>{
        if(!owner.isConnected)return;
        for(const user of users.sort((a,b)=>a.display_name.localeCompare(b.display_name,'es'))){
          if(user.user_id!==previous) owner.add(new Option([user.display_name,user.position_title].filter(Boolean).join(' · '),user.user_id));
        }
      }).catch(()=>{if(owner.isConnected) form.append(el('p','wide note','No se pudo cargar la lista de trabajadores. Puedes conservar la asignación actual.'));});
      const upload=field(form,'photo','Añadir fotos',null,{type:'file',wide:true});
      upload.accept='image/*';upload.multiple=true;
      const preview=el('div','wide accessory-preview');
      const drawPreview=()=>{
        preview.replaceChildren();
        for(const p of mediaFor(old)) preview.append(image(p.thumbnail,p.title));
      };
      drawPreview();form.append(preview);
      if(old) form.append(button('Eliminar accesorio',()=>remove(index),'trash','wide remove-accessory'));
      upload.onchange=()=>{
        drawPreview();
        for(const file of Array.from(upload.files).slice(0,5)){
          const img=el('img'),url=URL.createObjectURL(file);
          img.alt=file.name;img.onload=img.onerror=()=>URL.revokeObjectURL(url);
          img.src=url;preview.prepend(img);
        }
      };
    };
    heading.append(icon('key'),document.createTextNode('Accesorios'));
    bar.append(heading,button('Añadir accesorio',()=>edit(items.length),'plus','yellow'));
    page.append(bar);
    const list=el('div','accessory-list');
    items.forEach((item,i)=>{
      const row=el('article','accessory-row'),copy=el('div','accessory-copy'),media=mediaFor(item);
      const photo=el('button','accessory-photo');
      photo.type='button';
      photo.setAttribute('aria-label',(media.length?'Ver fotos de ':'Añadir foto a ')+item.name);
      if(media.length){
        photo.append(image(media[0].thumbnail,item.name));
        if(media.length>1)photo.append(el('span',null,'+'+(media.length-1)));
        photo.onclick=()=>viewPhotos(media,0);
      }else{
        photo.append(icon('camera'));photo.onclick=()=>edit(i);
      }
      copy.append(el('strong',null,item.name));
      if(item.note) copy.append(el('p','note',item.note));
      const qty=el('div','accessory-qty'),owner=el('div','accessory-owner');
      qty.append(el('small',null,'Cantidad'),el('strong',null,item.quantity));
      const person=item.owner==='vehicle'?v.custodian:item.holder;
      owner.append(el('small',null,item.owner==='vehicle'?'Custodio del vehículo':'Asignado a'),el('strong',null,person||'Sin asignar'));
      const pencil=el('button','accessory-pencil');
      pencil.type='button';
      pencil.append(icon('edit'));
      pencil.onclick=()=>edit(i);
      pencil.setAttribute('aria-label','Editar '+item.name);pencil.title='Editar '+item.name;
      row.append(photo,copy,qty,owner,pencil);list.append(row);
    });
    page.append(list);
  }
  function assignment(page){
    const v=current,panel=box('Asignación','person'),linked=!!v.assigned_user_id;
    panel.append(rows([['Usuario vinculado',linked?v.custodian:'Sin asignar'],['Fecha de entrega',linked?formatDate(v.assigned_on):'—']]));
    if(!linked&&v.custodian) panel.append(el('p','note','Custodio registrado sin vincular: '+v.custodian));
    const actions=el('div','pills task-head');
    const assign=button(linked?'Cambiar usuario':'Asignar usuario',async()=>{
      assign.disabled=true;
      try{
        const users=await get(db.rpc('transport_assignees'));
        if(current!==v||!assign.isConnected||ended) return;
        if(!users.length){panel.append(el('p','note','No hay trabajadores activos con cuenta habilitada.'));return;}
        const form=editor('Asignar vehículo','Confirmar asignación',async data=>{
          if(!data.assigned_user_id||!data.assigned_on) invalid('Selecciona un usuario y la fecha de entrega.');
          return saveSection(v,data);
        });
        const select=field(form,'assigned_user_id','Usuario de la plataforma','',{choices:[],wide:true,required:true});
        select.add(new Option('Selecciona un trabajador',''));
        for(const user of users.sort((a,b)=>a.display_name.localeCompare(b.display_name,'es')))
          select.add(new Option([user.display_name,user.position_title].filter(Boolean).join(' · '),user.user_id));
        const date=field(form,'assigned_on','Fecha de entrega',today(),{type:'date',required:true,wide:true});
        date.max=today();if(v.received_on)date.min=v.received_on;
        form.append(el('p','note wide','El vehículo aparecerá en Mi plaza del usuario seleccionado.'+(linked?' Se retirará del perfil de '+v.custodian+'.':'')));
      }catch(error){
        if(assign.isConnected) panel.append(el('p','note','No se pudo consultar el directorio. Vuelve a intentarlo.'));
      }finally{assign.disabled=false;}
    },'person','yellow');
    actions.append(assign);
    if(linked) actions.append(button('Retirar asignación',()=>{
      const form=editor('Retirar asignación','Retirar',()=>saveSection(v,{assigned_user_id:null,assigned_on:null}));
      form.append(el('p','wide','Se retirará '+v.name+' del perfil de '+v.custodian+'.'));
    },'close'));
    panel.append(actions);page.append(panel);
  }
  function overview(page){
    const v=current, data=v.dossier, grid=el('div','columns');
    const ids=box('Identificación','plate');
    ids.append(rows([['Chasis',v.chassis],['Motor',v.motor],['Última inspección',history.length?formatDate(history[0].inspected_on):'Sin registrar']]));
    if(v.notes){
      const notes=el('details','vehicle-notes');
      notes.append(el('summary',null,'Observaciones'),el('p','note',v.notes));
      ids.append(notes);
    }
    const owner=box('Recepción y custodia','person');
    const custody=(data.sections||[]).find(s=>s.tab==='resumen' && /custodia/i.test(s.title));
    const info=custody?.rows||[];
    const reception=info.find(([label])=>/recepción interna|recepción del vehículo/i.test(label));
    owner.append(rows([['Entrega del proveedor',formatDate(v.received_on)],reception||['Recepción interna','Sin registrar'],['Custodio',v.custodian||'Sin asignar']]));
    const extra=info.filter(row=>row!==reception);
    if(v.assigned_on) extra.push(['Entrega al trabajador',formatDate(v.assigned_on)]);
    if(extra.length){
      const more=el('details','vehicle-notes');
      more.append(el('summary',null,'Detalle de recepción'),rows(extra));
      owner.append(more);
    }
    grid.append(ids,owner);
    page.append(grid);
    const dates=box('Garantía y servicio','shield');
    if(data.dates?.length){
      const timeline=el('div','timeline');
      data.dates.forEach(([iso,label,period])=>{
        const cell=el('div');
        cell.append(el('strong',null,formatDate(iso)),el('span',null,[label,period].filter(Boolean).join(' · ')));
        timeline.append(cell);
      });
      const note=el('small','date-hint','Fechas por confirmar');
      note.title='Fechas de referencia calculadas desde la entrega. Confirmar la garantía y la cita con el proveedor.';
      dates.children[0].append(note);
      dates.append(timeline);
    }else dates.append(el('p','note','Sin fechas registradas.'));
    page.append(dates);
  }
  function batteryList(page,items){
    const panel=box('Banco de baterías','battery');
    panel.append(el('p','note','Cinco baterías fotografiadas. Cuatro series figuran en la orden de entrega.'));
    for(const [code,serial,order,index] of items){
      const row=el('button','battery');
      const pic=photos.find(p=>p.position===index);
      if(pic) row.append(image(pic.thumbnail,''));
      const center=el('div');
      center.append(el('strong',null,code),el('code',null,serial));
      row.append(center,el('span',order?'ok':'warning',order?'Registro '+order:'Falta en la orden'));
      row.onclick=()=>viewPhotos(photos.filter(p=>p.position>=14&&p.position<=19),index-14);
      panel.append(row);
    }
    page.append(panel);
  }
  function documentList(page){
    const data=current.dossier,docs=photos.filter(p=>p.category==='Documentos');
    if(data.pdf){
      const card=box('Expediente de recepción','file'),action=button('Descargar PDF',()=>downloadPdf(action,progress),'download','yellow');
      const progress=el('p','note');
      card.append(el('p','subtle',`${data.source} · ${data.pdf.pages} páginas · ${(data.pdf.bytes/1000000).toFixed(1)} MB`),action,progress);
      page.append(card);
    }
    if(docs.length){
      const panel=box('Anexos','file'),grid=el('div','docs');
      docs.forEach((doc,i)=>{
        const b=button(doc.title,()=>viewPhotos(docs,i),'file');
        b.append(el('small',null,'Pág. '+doc.page));
        grid.append(b);
      });
      panel.append(grid);
      page.append(panel);
    }
  }
  async function downloadPdf(button,progress){
    const vehicle=current,meta=vehicle.dossier.pdf,version=epoch;
    button.disabled=true;
    try{
      const parts=[];
      let total=0;
      while(total<meta.bytes){
        const rows=await get(db.from('transport_document_parts').select('part,content').eq('vehicle_id',vehicle.id).order('part').range(parts.length,parts.length+2));
        if(version!==epoch||!button.isConnected) return;
        if(!rows.length) throw Error();
        for(const row of rows){
          if(row.part!==parts.length) throw Error();
          const chunk=Uint8Array.from(atob(row.content),c=>c.charCodeAt(0));
          parts.push(chunk);
          total+=chunk.length;
        }
        progress.textContent=`Descargando… ${Math.floor(total/meta.bytes*100)} %`;
      }
      const pdf=new Blob(parts,{type:'application/pdf'});
      if(pdf.size!==meta.bytes) throw Error();
      const digest=await crypto.subtle.digest('SHA-256',await pdf.arrayBuffer());
      if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==meta.sha256) throw Error();
      if(version!==epoch||!button.isConnected) return;
      const a=el('a');
      a.href=URL.createObjectURL(pdf);a.download=meta.name;
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      progress.textContent='Descarga preparada.';
    }catch(error){progress.textContent='Descarga incompleta. Vuelve a intentarlo.';}
    finally{button.disabled=false;}
  }
  function modal(title,mode){
    photoRequest++;
    popup.className=mode;
    $('dialog-title').textContent=title;
    $('body').replaceChildren();
    $('body').scrollTop=0;
    $('foot').hidden=mode!=='form';
    $('form-error').hidden=true;
    if(!popup.open) popup.showModal();
    document.body.classList.add('modal-open');
  }
  function close(){
    if(saving) return;
    photoRequest++;
    popup.close();
    document.body.classList.remove('modal-open');
    $('body').replaceChildren();
  }
  function photoGrid(items,title){
    modal(title,'gallery');
    const groups=[...new Set(items.map(p=>p.category))];
    for(const category of groups){
      const grid=el('div','gallery-grid');
      if(groups.length>1) $('body').append(el('h3',null,category));
      items.forEach((p,i)=>{
        if(p.category!==category) return;
        const item=button(p.title,()=>viewPhotos(items,i,title));
        item.prepend(image(p.thumbnail,''));
        grid.append(item);
      });
      $('body').append(grid);
    }
  }
  async function viewPhotos(items,index,returnTitle,onSlide){
    if(!items.length) return;
    const slide=(index+items.length)%items.length;
    const item=items[slide];
    if(onSlide && slide!==heroIndex) onSlide(slide);
    modal(item.title,'viewer');
    const request=photoRequest;
    const frame=el('div','frame');
    const img=image(item.image||item.thumbnail,item.title);
    const zoom=button('Ampliar',()=>{
      const full=frame.classList.toggle('zoom');
      zoom.lastChild.textContent=full?'Ajustar':'Ampliar';
    },'zoom');
    img.onclick=()=>zoom.click();
    const info=el('div','view-buttons');
    frame.append(img);
    if(returnTitle) info.append(button('Galería',()=>photoGrid(items,returnTitle),'grid'));
    if(items.length>1){
      const prev=button('Anterior',()=>viewPhotos(items,slide-1,returnTitle,onSlide),'back','prev');
      const next=button('Siguiente',()=>viewPhotos(items,slide+1,returnTitle,onSlide),'next','next');
      info.append(prev,el('span',null,`${slide+1} / ${items.length}`),next);
    }
    info.append(zoom);
    $('body').append(frame,info);
    if(item.image) return;
    try{
      const src=await fullPhoto(item);
      if(request===photoRequest) img.src=src;
    }catch(error){
      if(request===photoRequest) info.append(button('Reintentar',()=>viewPhotos(items,slide,returnTitle,onSlide)));
    }
  }
  function field(form,name,label,value='',options={}){
    const wrap=el('label',options.wide?'wide':'');
    wrap.append(el('span',null,label));
    const input=el(options.choices?'select':options.area?'textarea':'input');
    input.name=name;
    if(options.choices){
      for(const item of options.choices) input.add(new Option(item,item));
    }else if(options.area) input.rows=3;
    else input.type=options.type||'text';
    if(value!=null && input.type!=='file') input.value=value;
    if(options.required) input.required=true;
    if(input.type==='number') input.min='0';
    if(input.type==='text') input.maxLength=options.max||100;
    wrap.append(input);form.append(wrap);
    return input;
  }
  function formError(message){
    $('form-error').hidden=false;
    $('form-error').textContent=message;
  }
  function editor(title,action,save){
    modal(title,'form');
    const form=el('form');
    form.id='editor';
    $('body').append(form);
    $('submit').textContent=action;
    form.onsubmit=async event=>{
      event.preventDefault();
      if(saving||ended) return;
      const data=Object.fromEntries(new FormData(form));
      for(const key in data) if(typeof data[key]==='string') data[key]=data[key].trim()||null;
      saving=true;$('submit').disabled=true;$('form-error').hidden=true;
      try{
        const done=await save(data);
        saving=false;
        if(!ended){close(); await done();}
      }catch(error){
        const message=error.code==='40001'?'La ficha cambió en otra sesión. Recarga la página antes de editar.':
          error.code==='23505'?'Ya existe esta ficha o esta inspección vinculada. Actualiza antes de volver a intentarlo.':
          error.code==='42501'?'Verifica tu acceso y la tarea seleccionada.':
          error.code==='23514'?'Revisa los campos obligatorios y las medidas.':
          error.userMessage||'No se pudo guardar. Revisa la conexión e inténtalo otra vez.';
        formError(message);
      }finally{saving=false;$('submit').disabled=false;}
    };
    return form;
  }
  function invalid(message){throw {userMessage:message};}
  async function coverData(file,limit=1000){
    const src=URL.createObjectURL(file);
    try{
      const img=new Image();
      img.src=src;
      await img.decode();
      const ratio=Math.min(1,limit/Math.max(img.width,img.height));
      const canvas=el('canvas');
      canvas.width=Math.round(img.width*ratio);
      canvas.height=Math.round(img.height*ratio);
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/jpeg',0.84);
    }catch(error){invalid('No se pudo abrir la foto. Prueba con un archivo JPG o PNG.');}
    finally{URL.revokeObjectURL(src);}
  }
  function editVehicle(vehicle){
    const v=vehicle||{}, id=v.id||crypto.randomUUID();
    const form=editor(vehicle?'Editar vehículo':'Nuevo vehículo','Guardar ficha',async data=>{
      if(!data.name||!data.category) invalid('Escribe el nombre y el tipo de vehículo.');
      const {photo,technical,receipt,documents,...record}=data;
      record.additional_info={technical,receipt,documents};
      if(photo?.size) record.cover=await coverData(photo);
      if(ended) return;
      const table=db.from('transport_vehicles');
      const query=vehicle?table.update(record).eq('id',id).eq('updated_at',v.updated_at):table.insert({id,...record});
      const saved=await get(query.select('id').maybeSingle());
      if(!saved) invalid('La ficha cambió en otra sesión. Vuelve a abrirla antes de editarla.');
      return ()=>load(id);
    });
    field(form,'name','Marca y modelo',v.name,{required:true});
    field(form,'category','Tipo de vehículo',v.category,{required:true,max:80});
    field(form,'status','Estado',v.status||states[0],{choices:states});
    field(form,'plate','Matrícula',v.plate);
    const year=field(form,'year','Año',v.year,{type:'number'});
    year.min='1900';year.max='2200';
    field(form,'color','Color',v.color);
    field(form,'chassis','Chasis',v.chassis);
    field(form,'motor','Motor',v.motor);
    if(v.assigned_user_id) form.append(el('p','note wide','Custodio: '+v.custodian+' · Modificar en Asignación'));
    else if(v.custodian) field(form,'custodian','Custodio sin vincular',v.custodian);
    field(form,'received_on','Entrega del proveedor',v.received_on,{type:'date'});
    field(form,'mileage','Kilometraje (km)',v.mileage,{type:'number'});
    field(form,'photo','Foto de portada',null,{type:'file'}).accept='image/*';
    field(form,'notes','Observaciones',v.notes,{area:true,wide:true});
    for(const [key,label] of Object.entries({technical:'Datos técnicos',receipt:'Recepción y accesorios',documents:'Documentación y garantía'})){
      field(form,key,label,v.additional_info?.[key],{area:true,wide:true});
    }
  }
  function inspectionList(page){
    const heading=el('div','line inspection-title');
    heading.append(el('h2',null,'Día de la Técnica'),button('Nueva inspección',addInspection,'plus','yellow'));
    page.append(heading);
    if(!history.length) page.append(el('p','empty','Sin inspecciones registradas para este vehículo.'));
    history.forEach((entry,i)=>{
      const details=el('details','box');
      details.open=i===0;
      const summary=el('summary',null,`${formatDate(entry.inspected_on)} · ${entry.responsible}`);
      details.append(summary);
      const data=[];
      if(entry.mileage!=null) data.push(['Kilometraje',mileage(entry.mileage)]);
      if(entry.range_km!=null) data.push(['Autonomía',mileage(entry.range_km)]);
      if(entry.task_id) data.push(['Plan de trabajo',entry.task_title||'Tarea vinculada']);
      for(const [test,result] of Object.entries(entry.checks)) data.push([test,result]);
      if(entry.findings) data.push(['Hallazgos',entry.findings]);
      if(entry.actions) data.push(['Acciones y seguimiento',entry.actions]);
      details.append(rows(data));page.append(details);
    });
  }
  function addInspection(){
    const v=current,id=crypto.randomUUID();
    const checks=['Gomas y presión','Dirección y frenos','Luces y claxon','Baterías y carga','Cableado y conexiones','Suspensión y transmisión','Estructura y cierres','Accesorios y documentos'];
    if(v.dossier.batteries) checks.push('Extensor y nivel de aceite');
    const form=editor('Día de la Técnica','Registrar inspección',async data=>{
      const review={};
      checks.forEach((title,i)=>{review[title]=data['item'+i];delete data['item'+i];});
      if(!data.responsible) invalid('Indica quién realizó la inspección.');
      if(!Object.values(review).some(value=>['Bien','Incidencia'].includes(value))) invalid('Registra al menos una comprobación realizada.');
      if(Object.values(review).includes('Incidencia')&&!data.findings) invalid('Describe las incidencias detectadas.');
      await get(db.from('transport_inspections').insert({...data,id,vehicle_id:v.id,checks:review}));
      return ()=>showVehicle(v,'inspecciones');
    });
    const date=field(form,'inspected_on','Fecha',today(),{type:'date',required:true});
    date.max=today();if(v.received_on) date.min=v.received_on;
    field(form,'responsible','Responsable','',{required:true});
    field(form,'mileage','Kilometraje (km)',null,{type:'number'});
    field(form,'range_km','Autonomía (km)',null,{type:'number'});
    const task=field(form,'task_id','Tarea del plan de trabajo (opcional)',null,{choices:[],wide:true});
    let sequence=0;
    date.onchange=async ()=>{
      const request=++sequence;
      const day=date.value;
      task.replaceChildren(new Option('Sin vincular',''));
      if(!day||!date.validity.valid) return;
      task.disabled=true;
      try{
        const result=await get(db.rpc('work_plan_list',{p_from:day,p_to:day}));
        if(request!==sequence||!task.isConnected) return;
        const tasks=result.tasks.filter(t=>['pending','in_progress','done'].includes(t.status)&&t.scheduled_on===day);
        for(const record of tasks) task.add(new Option(record.title,record.id));
        if(!tasks.length) task.options[0].text='Sin tareas disponibles en esta fecha';
      }catch(error){
        if(request===sequence) task.options[0].text='Plan sin conexión · Guardar sin vincular';
      }finally{if(request===sequence) task.disabled=false;}
    };
    date.onchange();
    form.append(el('h3','wide','Comprobaciones'));
    checks.forEach((title,i)=>{
      const select=field(form,'item'+i,title,'Sin revisar',{choices:['Sin revisar','Bien','Incidencia','No aplica'],wide:true});
      select.parentElement.classList.add('checkpoint');
      select.onchange=()=>select.dataset.value=select.value;
    });
    field(form,'findings','Hallazgos','',{area:true,wide:true});
    field(form,'actions','Acciones y seguimiento','',{area:true,wide:true});
  }
  function clearSession(message){
    ended=true;epoch++;saving=false;close();
    current=null;vehicles=[];history=[];photos=[];
    for(const id of ['list','section','hero','tabs']) $(id).replaceChildren();
    $('tools').hidden=$('detail').hidden=$('list').hidden=true;
    notice(message);
  }
  for(const id of ['fleet','add']){
    $(id).setAttribute('aria-label',$(id).textContent);
    $(id).title=$(id).textContent;
  }
  $('close').append(icon('close'));
  $('mark').append(icon('truck'));
  $('add').prepend(icon('plus'));
  $('fleet').prepend(icon('grid'));
  $('fleet').onclick=showFleet;
  $('add').onclick=()=>editVehicle();
  $('close').onclick=$('cancel').onclick=close;
  popup.oncancel=event=>{event.preventDefault();close();};
  popup.onkeydown=event=>{
    if(!popup.classList.contains('viewer')) return;
    if(event.key==='ArrowLeft') popup.querySelector('.prev')?.click();
    if(event.key==='ArrowRight') popup.querySelector('.next')?.click();
  };
  db.auth.onAuthStateChange((event,session)=>{
    const next=session?.user?.id;
    if(event==='SIGNED_OUT'||(userId&&next&&next!==userId)) clearSession('Sesión terminada.');
    else if(next) userId=next;
  });
  load();
})();

