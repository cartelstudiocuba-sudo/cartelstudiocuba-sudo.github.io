(()=>{'use strict';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,cls,fn)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const norm=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const stop=new Set('que como cual cuales hay puedo donde cuando debo hacer para por los las del una uno con sobre quiero dime necesito me mi de el la se un y en a al es son o lo tu sus'.split(' '));
const tokens=text=>[...new Set(norm(text).match(/[a-z0-9]+/g)||[])].filter(w=>w.length>2&&!stop.has(w));
const terms=text=>tokens(text).flatMap(w=>[w,...({abrir:['apertura'],apertura:['abrir'],cerrar:['cierre'],cierre:['cerrar'],presupuestos:['presupuesto'],compra:['presupuesto','insumos'],dinero:['efectivo','presupuesto'],uniforme:['vestimenta'],responsabilidades:['funciones'],diarias:['diaria','rutina'],diario:['diaria','rutina'],solicitar:['solicitud'],solicito:['solicitud'],pedir:['solicitud','pedido']}[w]||[])]);
const find=(docs,q)=>{const words=terms(q);if(!words.length)return [];return docs.map(d=>{const t=norm(d.title),b=norm(d.body),score=words.reduce((s,w)=>s+(t.includes(w)?5:0)+(b.includes(w)?1:0),0);return {d,score};}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.d);};
const date=value=>value?new Intl.DateTimeFormat('es-CU',{dateStyle:'medium'}).format(new Date(value)):'';
async function getLibrary(client){const {data,error}=await client.rpc('staff_protocol_library');if(error)throw error;return data||{documents:[],roles:[]};}
const symbols={'Protocolos':'▤','Funciones y rutinas':'◷','Normas y políticas':'✓','Régimen disciplinario':'⚖','Información institucional':'◆'};
const energyProtocolId='4d7f95c1-7b3a-4dce-9e61-47b1e553a502';
const isEnergyProtocol=doc=>String(doc.id||'').endsWith(':protocol:'+energyProtocolId);
const isIceProtocol=doc=>String(doc.id||'').endsWith(':protocol:c29bb0e4-3ac5-4c3d-91ea-121a9938b2a1');
const isTrikeProtocol=doc=>String(doc.id||'').endsWith(':protocol:d27cf8bd-511c-48ab-bf41-7eef11f1a800');
const isAmbienceProtocol=doc=>String(doc.id||'').endsWith(':protocol:aa77d8c8-5acb-4be4-8d93-68b10fc15a55');
const isBarProtocol=doc=>String(doc.id||'').endsWith(':protocol:6b86cd3a-2ae4-4746-9140-c6a9a5f73910');
const isLightingProtocol=doc=>String(doc.id||'').endsWith(':protocol:bdfc865c-8ac2-4fd5-96e4-40d9d7c90e20');
const isPhotoWarehouseProtocol=doc=>String(doc.id||'').endsWith(':protocol:d12e7a74-14db-4efa-a0b6-4934a6d0ab81');
const operationalProtocols={"fe802c52-c7bf-4952-960b-29e2642d3cc4":{"art":"media-proxy"},"3cc6adae-5c6c-4055-8741-f86a11339484":{"art":"media-ingest"},"4f3eeb2d-d9d2-4774-9d63-a11d48fd8b4b":{"art":"maintenance-plan"},"994415bc-0c68-42d3-abff-f6b80c9573e4":{"art":"external-tech"},"b521a1c8-6ec1-4dbe-a297-c0c273542930":{"art":"project-equipment"},"764b513f-1d27-4cea-8a0a-9129dc804e32":{"art":"inventory-entry"},"3e5c1d87-9a6a-4d43-b6ed-37d7fd0ae2d4":{"art":"work-folders"},"c18f17b6-92ed-4dad-90f7-6c8a2ad11322":{"art":"monthly-routine"},"31d197af-6bb4-4d47-89e1-bc4abe4b506b":{"art":"weekly-routine"},"78fc51ab-29d1-4bb7-8d32-9e9ad093c85b":{"art":"daily-routine"},"2f8325ec-ff4c-4ef1-9e02-174884c97df2":{"art":"audit"},"8eb9c9f1-f6ec-49d3-95d5-c4e49e1b7ea8":{"art":"coffee-guide"},"aa2d3588-6f88-4d7c-a117-4b1e79f91890":{"art":"cleaning"},"d3d50c96-0a58-4c1e-971d-870d32a37d59":{"art":"budget-guide","guide":[["/inventario-presupuesto.html","Finanzas","Solicitud de presupuesto","Nueva solicitud"],["/inventario-presupuesto.html","Tipo de gasto","Prioridad","Justificación","Continuar"],["/inventario-presupuesto.html","Artículos","Cantidad y precio unitario","USD / CUP","Resumen"],["/inventario-presupuesto.html","Confirmar","Enviar solicitud"],["/inventario-presupuesto.html","En revisión · Jefe de Área","En trámite · Manager General","Aprobada / No aprobada"],["/inventario-presupuesto.html","Todas las solicitudes","Buscar","Detalle de solicitud"]]},"c2d7e1f4-f48f-4fb6-9ee8-8c2b7df094c3":{"art":"stock-guide","guide":[null,null,["/nevera-audiovisual.html","Resumen","Control de abastecimiento","Productos para reponer"],["/nevera-audiovisual.html","Existencias","Sin existencias","Stock bajo","En stock"],["/inventario-presupuesto.html","Nueva solicitud","Abastecimiento de nevera","Catálogo","Enviar solicitud"],["/nevera-audiovisual.html","Carta menú","Consultar versión vigente"]]},"f19dc908-c9fa-4076-a35d-62dd369c5821":{"art":"plan-guide","guide":[["/plan-trabajo.html","Plan de trabajo","Organizar mi semana"],["/plan-trabajo.html","Avance semanal","Para esta semana","Atrasadas","Por distribuir","Completadas semana"],["/plan-trabajo.html","Nueva tarea","Prioridad","Distribución inicial","Tarea e indicaciones"],["/plan-trabajo.html","Calendario","Mes / Semana / Lista","Global de tareas","Asignar fecha"],["/plan-trabajo.html","Detalle de tarea","Estado y observación","Completar tarea","Historial"],["/plan-trabajo.html","Avance semanal","Revisar resultados","Organizar mi semana"]]},"a893cd71-a69e-443c-a3a9-db345a8be690":{"art":"incidents"}};
const protocolScreenSteps={"stock-guide":[[],[[],["carta"]],[["resumen"],["reposicion"]],[["existencias"],["existencias"]],[["reposicion","presupuesto"],["nueva","tipo","catalogo","articulos","confirmar","presupuesto"],["existencias"]],[["carta"],["resumen","carta"]]],"budget-guide":[[["inicio","presupuesto","nueva"],["presupuesto"]],[["nueva","tipo"],["tipo"]],[["articulos"],["catalogo","articulos"],["articulos"]],[["confirmar"],["confirmar","presupuesto"]],[["presupuesto"],["presupuesto"],["presupuesto"]],[["presupuesto"],["presupuesto"]]],"plan-guide":[[["plan"],["plan"],["calendario","prioridad"]],[["inicio","plan"],["plan"],["plan"]],[["tarea"],["detalle","prioridad"],["horario"]],[["calendario"],["calendario","fecha"],["horario","calendario"]],[["estado","detalle"],["fecha","detalle"],["historial"]],[["plan"],["plan","historial"],["calendario","historial"]]]};
const screenCaptions={"inicio":"Inicio del Gestor Técnico · accesos rápidos","resumen":"Resumen · control de abastecimiento","reposicion":"Productos para reponer · agotados y stock bajo","existencias":"Existencias · cantidades disponibles y mínimos","carta":"Carta menú · productos y presentación vigente","presupuesto":"Solicitudes de presupuesto · estados y buscador","nueva":"Nueva solicitud · tipo de gasto","tipo":"Ejemplo · abastecimiento de nevera, prioridad y justificación","catalogo":"Buscar y seleccionar un producto del catálogo","articulos":"Ejemplo · cantidad, precio, moneda y resumen","confirmar":"Ejemplo sin enviar · revisar y enviar al Jefe de Área","plan":"Plan de trabajo · métricas y filtros","calendario":"Calendario mensual · Global de tareas","historial":"Historial · movimientos y filtros","prioridad":"Cambiar prioridad · banderas","fecha":"Cambiar fecha · sugerencia y calendario","estado":"Cambiar estado · opciones disponibles","tarea":"Nueva tarea · prioridad, distribución e indicaciones","detalle":"Detalle de tarea · opciones de edición","horario":"Horario, alarma y repetición"};
function operationalProtocol(doc){return operationalProtocols[String(doc.id||'').split(':protocol:').pop()]||null;}
function openEnergyDocument(doc,client){
 const operational=operationalProtocol(doc);
 const maintenancePlan=operational?.art==='maintenance-plan';
 const ice=isIceProtocol(doc),trike=isTrikeProtocol(doc),ambience=isAmbienceProtocol(doc),bar=isBarProtocol(doc),lighting=isLightingProtocol(doc),photoWarehouse=isPhotoWarehouseProtocol(doc);
 const chunks=doc.body.split(/\n\s*\n/),steps=[];
 for(const line of doc.body.split('\n')){
  const match=line.match(/^\d+\.\s+(\d+)\s*\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|\s*(.*)$/);
  if(match)steps.push({chapter:Number(match[1]),name:match[2].trim(),title:match[3].trim(),body:match[4].trim()});
 }
 if(!steps.length)return false;
 const lastChapter=Math.max(...steps.map(step=>step.chapter));
 steps.push({chapter:lastChapter+1,name:'Criterio de cierre',title:'Criterio de cierre',body:chunks[chunks.length-1].replace(/^Criterio de cierre:\s*/,''),kind:'closure'});
 if(operational?.art==='coffee-guide'||(!ambience&&!bar&&!lighting&&!photoWarehouse&&!operational))steps.push({chapter:lastChapter+2,name:'Documentación de referencia',title:'Documentación de referencia',body:operational?.art==='coffee-guide'?'Consulta la ficha del equipo y el manual correspondiente a la placa de identificación antes de descalcificar.':'Consulta los manuales del fabricante y las recomendaciones de seguridad.',kind:'sources'});
 const chapters=[...new Map(steps.map(step=>[step.chapter,step.name])).entries()];
 const modal=el('dialog','','knowledge-dialog energy-dialog'+(ice?' ice-dialog':trike?' trike-dialog':ambience?' ambience-dialog':bar?' bar-dialog':lighting?' lighting-dialog':photoWarehouse?' photo-warehouse-dialog':operational?' '+operational.art+'-dialog':''));modal.setAttribute('aria-label',doc.title);
 const head=el('header','','energy-head');const close=button('× Cerrar','energy-close',()=>modal.close());head.append(close,el('h2',doc.title),el('span',doc.scope,'energy-role'));
 const scroll=el('div','','energy-scroll'),hero=el('section','','energy-hero'),heroText=el('div','','energy-hero-copy');
 heroText.append(el('span',ice||ambience||bar||lighting||photoWarehouse||operational?'Protocolo operativo':trike?'Gestión y mantenimiento':'En revisión técnica','energy-review'),el('h3','Objetivo'),el('p',chunks[0].replace(/^VERSIÓN EN REVISIÓN TÉCNICA\.\s*/,'')));const cover=el('div','','energy-photo');cover.dataset.chapter='1';cover.setAttribute('aria-hidden','true');hero.append(heroText,cover);
 const layout=el('div','','energy-layout'),sidebar=el('nav','','energy-chapters');sidebar.setAttribute('aria-label','Capítulos del protocolo');
 const main=el('section','','energy-step'),photo=el('div','','energy-photo');photo.setAttribute('aria-hidden','true');
 const photoCaption=el('small','Imagen ilustrativa','energy-caption'),counter=el('p','','energy-counter'),title=el('h3'),description=el(maintenancePlan?'div':'p','','energy-instruction'),stepButtons=el('div','','energy-step-buttons'),progress=el('progress');progress.max=steps.length;progress.setAttribute('aria-label','Avance de lectura');
 const nav=el('div','','energy-nav'),prev=button('‹ Anterior','energy-prev',()=>choose(index-1)),next=button('Siguiente ›','energy-next',()=>choose(index+1));nav.append(prev,next);
 const guide=el('section','','energy-module-guide');guide.hidden=true;main.append(photo,photoCaption,guide,counter,title,description,stepButtons,progress,nav);if(maintenancePlan){main.prepend(stepButtons);stepButtons.classList.add('maintenance-navigation');heroText.append(el('strong','5 jornadas · 50 fichas de trabajo','maintenance-summary'));}layout.append(sidebar,main);
 const toolsPanel=el('div','','ingest-tools');
 if(['media-ingest','media-proxy'].includes(operational?.art)){
  const template=el('a','↓ Descargar nota de recepción');
  template.href='/assets/00_RECEPCION_DE_TOMAS.txt?v=2';template.download='00_RECEPCION_DE_TOMAS.txt';
  const sibling=el('a',operational.art==='media-proxy'?'Ver recepción de tomas ↗':'Ver generación de proxies ↗');
  sibling.href=operational.art==='media-proxy'?'/protocolos.html?doc=9d4be617-e612-40de-8f72-77e6f3836030%3Aprotocol%3A3cc6adae-5c6c-4055-8741-f86a11339484':'/protocolos.html?doc=9d4be617-e612-40de-8f72-77e6f3836030%3Aprotocol%3Afe802c52-c7bf-4952-960b-29e2642d3cc4';
  heroText.append(template,sibling);description.after(toolsPanel);
 }
 const sources=el('div','','energy-reference-links');
 for(const [label,url] of (operational?.art==='coffee-guide'?[['De’Longhi · asistencia ECP3120 (referencia de familia)','https://www.delonghi.com/en-us/s/ECP3120'],['De’Longhi · asistencia ECP3420 (referencia de familia)','https://www.delonghi.com/en-us/s/ECP3420'],['Guía de uso y descalcificación de la familia ECP','https://support.delonghi.com/en/manual-espresso-maker-ecp3630-ecp3420-ecp3220']]:ambience||bar||lighting||photoWarehouse||operational?[]:trike?[['Ficha comercial del VEDCA C800 · referencia no oficial','https://www.revolico.com/item/triciclo-vedca-c800-58629743'],['Seguridad de carga de baterías · CPSC','https://www.cpsc.gov/node/65775'],['Uso de cargadores compatibles · CPSC','https://www.cpsc.gov/Newsroom/News-Releases/2024/CPSC-Urges-Consumers-to-Not-Buy-or-Use-Universal-Chargers-with-Micromobility-Products-Due-to-Fire-Hazard'],['Presión y revisión de neumáticos · NHTSA','https://www.nhtsa.gov/vehicle-safety/tires']]:ice?[['Ficha de la máquina Simzlife','https://simzlife.com/products/simzlife-ice-maker-countertop-9-cubes-ready-in-6-mins-26lbs-in-24hrs-self-cleaning-ice-machine-with-ice-scoop-and-basket-2-sizes-of-bullet-ice-for-home-kitchen-office-bar-party-1'],['Producto de referencia · Walmart','https://www.walmart.com/ip/17777267759'],['Manipulación higiénica del hielo · FDA','https://www.fda.gov/food/buy-store-serve-safe-food/fda-regulates-safety-packaged-ice']]:[['Manual Westinghouse iGen2200 / iGen2500','https://cdn.westinghouseoutdoorpower.com/owners_manuals/iGen2200_2500_manual_web.pdf'],['Guía rápida del fabricante','https://cdn.westinghouseoutdoorpower.com/quick_start/iGen2200_2500_quick_start.pdf'],['Seguridad de generadores portátiles · CPSC','https://www.cpsc.gov/Safety-Education/Safety-Guides/Carbon-Monoxide-Home/Generators-and-Engine-Driven-Tools'],['Limpieza de módulos fotovoltaicos · Jinko Solar','https://jinkosolar.us/wp-content/uploads/2024/06/202406-UL-61730-Installation-Manual-G5-G6.pdf#page=21'],['Mantenimiento y limpieza · Canadian Solar','https://www.canadiansolar.com/na/customer/customersupport/'],['Manual de módulos fotovoltaicos · Trina Solar','https://static.trinasolar.com/sites/default/files/Trina_Solar_166_Series_User_Manual_EN_DE08M%28II%29_2021B_EN_20210930.pdf#page=26'],['Prevención de caídas en instalaciones solares · OSHA','https://www.osha.gov/green-jobs/solar/falls']])){const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';sources.append(a);}
 description.after(sources);scroll.append(hero,layout);modal.append(head,scroll);document.body.append(modal);modal.addEventListener('close',()=>modal.remove());
 let index=0; const screenCache=new Map();
 function renderScreens(keys,route,currentIndex){
  guide.hidden=false; guide.replaceChildren();
  guide.append(el('small','Capturas reales · Gestor Técnico · 30 nov 2026'));
  const figures=el('div','','energy-screen-gallery');
  const link=el('a','Abrir módulo ↗');link.href=route?.[0]||'/nevera-audiovisual.html';link.target='_blank';link.rel='noopener noreferrer';
  const status=el('p','Cargando capturas…','energy-screen-status');guide.append(figures,status,link);
  async function load(){
   try{
    const missing=[...new Set(keys)].filter(k=>!screenCache.has(k));
    if(missing.length){const {data,error}=await client.rpc('staff_protocol_screens',{p_doc:doc.id,p_keys:missing});if(error)throw error;for(const row of data||[])screenCache.set(row.key,row.image_base64);}
    if(index!==currentIndex||!modal.isConnected)return;
    status.hidden=true;
    const slides=[];
    for(const key of keys){
     const encoded=screenCache.get(key);if(!encoded){status.hidden=false;status.textContent='Algunas capturas no están disponibles. Abre el módulo para consultar la vista.';continue;}
     const figure=el('figure','','energy-screen-figure'),img=el('img');img.src='data:image/jpeg;base64,'+encoded;img.alt=screenCaptions[key];img.loading='lazy';figure.append(img,el('figcaption',screenCaptions[key]));slides.push(figure);
    }
    if(slides.length){let current=0;const controls=el('div','','energy-screen-controls');const label=el('span');const back=button('‹','energy-step-button',()=>show(current-1));const forward=button('›','energy-step-button',()=>show(current+1));back.setAttribute('aria-label','Captura anterior');forward.setAttribute('aria-label','Captura siguiente');controls.append(back,label,forward);function show(n){if(n<0||n>=slides.length)return;current=n;figures.replaceChildren(slides[n]);if(slides.length>1)figures.append(controls);label.textContent=(n+1)+' de '+slides.length+' capturas';back.disabled=n===0;forward.disabled=n===slides.length-1;}show(0);}
   }catch(e){if(index!==currentIndex||!modal.isConnected)return;status.textContent='No se pudieron cargar las capturas. ';status.append(button('Reintentar','energy-step-button',()=>renderScreens(keys,route,currentIndex)));}
  }
  void load();
 }
 function renderWorkFolders(chapter){
  const root='Gestor de Recursos Técnicos';
  const admin='Administrativas';
  const views={
   1:{path:[root,'Plantillas'],files:['Acta de entrega de equipamiento','Reporte – Día de la Técnica','Reporte de incidencias','Reporte diario de movimientos de almacén','Reporte Semanal Gestor Técnico','Documentos de términos']},
   2:{path:[root,admin,'Modelos de inventario por Wacal']},
   3:{path:[root,'Reportes de movimientos almacén']},
   4:{path:[root,admin],folders:['Excels Administrativos','Fotos de equipamiento','Modelos de inventario por Wacal','Recursos Humanos']},
   5:{path:[root,admin,'Recursos Humanos']},
   6:{path:[root],folders:[admin,'Plantillas','Reportes de movimientos almacén'],files:['Control Gestor de Recursos Técnicos (salva)@cartelstudiocuba','Icono Perfil de Whatsapp - Gestor Técnico','Inventario arte','Inventario equipamiento audiovisual@cartelstudiocuba','Wallpaper CartelStudio']}
  };
  const view=views[chapter];if(!view)return false;
  guide.hidden=false;guide.append(el('small','Estructura del servidor · referencia visual'));
  const path=el('div','','work-folder-path');for(const [n,name] of view.path.entries()){if(n)path.append(el('span','›'));path.append(el('strong',name));}guide.append(path);
  const list=el('ul','','work-folder-list');
  for(const [icon,names] of [['📁',view.folders||[]],['📄',view.files||[]]])for(const name of names){const row=el('li');const symbol=el('span',icon);symbol.setAttribute('aria-hidden','true');row.append(symbol,el('span',name));list.append(row);}
  if(list.children.length)guide.append(list);
  return true;
 }
 function renderInventoryEntryGuide(chapter){
  if(chapter!==3&&chapter!==4)return false;
  guide.hidden=false;
  if(chapter===3){
   guide.append(el('small','Ruta de archivo · ejemplo ilustrativo'));
   const path=el('div','','work-folder-path');
   for(const [n,name] of ['Gestor de Recursos Técnicos','Administrativas','Fotos de equipamiento','Fotografía','Kit cámara'].entries()){if(n)path.append(el('span','›'));path.append(el('strong',name));}
   const list=el('ul','','work-folder-list');
   for(const name of ['Cuerpo de cámara.jpg','Objetivo.jpg','Cargador.jpg','Cable de alimentación.jpg']){const row=el('li');row.append(el('span','📄'),el('span',name));list.append(row);}
   guide.append(path,list);
  }else{
   guide.append(el('small','Excel de inventario · ejemplo ilustrativo'));
   const frame=el('div','','inventory-entry-table-wrap'),table=el('table','','inventory-entry-table');
   const head=el('thead'),header=el('tr');for(const label of ['Kit','Producto','Cantidad','Maleta/Pack','Submaleta','Guacal','Estante','Ubicación','Valor unitario USD','Foto'])header.append(el('th',label));head.append(header);
   const body=el('tbody');
   for(const values of [['Kit cámara','Cuerpo de cámara','1','A','—','—','Ejemplo','Ejemplo','—','Cuerpo de cámara.jpg'],['Kit cámara','Objetivo','1','A','—','—','Ejemplo','Ejemplo','—','Objetivo.jpg'],['Kit cámara','Cargador','1','A','—','—','Ejemplo','Ejemplo','—','Cargador.jpg']]){const row=el('tr');for(const value of values)row.append(el('td',value));body.append(row);}
   table.append(head,body);frame.append(table);guide.append(frame);
  }
  return true;
 }
 function choose(i){
  if(i<0||i>=steps.length)return;index=i;const step=steps[i],chapterSteps=steps.filter(s=>s.chapter===step.chapter),position=chapterSteps.indexOf(step);
  const route=operational?.guide?.[step.chapter-1],keys=protocolScreenSteps[operational?.art]?.[step.chapter-1]?.[position]||[];guide.hidden=!route;guide.replaceChildren();const folderGuide=step.kind!=='closure'&&((operational?.art==='work-folders'&&renderWorkFolders(step.chapter))||(operational?.art==='inventory-entry'&&renderInventoryEntryGuide(step.chapter)));if(!folderGuide&&keys.length&&client){renderScreens(keys,route,i);}else if(!folderGuide&&route){const [url,...labels]=route;guide.append(el('small','Recorrido del módulo · guía de navegación'));const flow=el('div','','energy-module-flow');labels.forEach((label,n)=>{if(n)flow.append(el('i','›'));flow.append(el('span',label));});const link=el('a','Abrir módulo ↗');link.href=url;link.target='_blank';link.rel='noopener noreferrer';guide.append(flow,link);}if(['media-ingest','media-proxy'].includes(operational?.art)){
    toolsPanel.replaceChildren();
    const isProxy=operational.art==='media-proxy';
    if(step.chapter===(isProxy?3:4)){
     for(const name of ['00_CONTROL','01_CAMARA_A','02_CAMARA_B','03_CAMARA_C','04_AUDIO','05_BTS','06_OTROS','07_PROXY','08_PROYECTO_PREMIERE'])toolsPanel.append(el('div','📁 '+name));
    }
    if(step.chapter===9&&position===1){
     const msg=el('textarea');msg.rows=9;msg.setAttribute('aria-label','Aviso para el Gestor Operativo y el editor');
     msg.value=isProxy?['🟢 PROYECTO DE PREMIERE LISTO PARA EDITAR','Proyecto · [artista y título]','Grabación · [fecha y jornada]','Proxies · [cantidad y GB o no requiere]','Originales · [ruta compartida]','07_PROXY · [ruta]','08_PROYECTO_PREMIERE · [ruta completa al .prproj]','Verificación · [resultado e incidencias]','Confirmen apertura, reproducción y alternancia con los originales.','Gestor Técnico · El Cartel Studio'].join('\n'):['ORIGINALES DISPONIBLES','Estado de proxies · [pendiente / en proceso / disponible / no requiere]','Proyecto · [artista y título]','Grabación · [fecha y jornada]','Volumen · [GB]','Video · [clips] | Audio · [archivos]','Descarga y respaldo verificados.','Revisión · [alcance y resultado]','Ruta compartida · [ruta de red]','Confirmen acceso y reproducción desde edición.','Gestor Técnico · El Cartel Studio'].join('\n');
     const copy=button('Copiar aviso','',async()=>{try{await navigator.clipboard.writeText(msg.value);copy.textContent='Aviso copiado'}catch{msg.focus();msg.select();copy.textContent='Selecciona Copiar'}});
     toolsPanel.append(msg,copy);
    }
  }
  photo.dataset.chapter=String(step.chapter);photo.dataset.position=String(position);if(maintenancePlan)photo.dataset.category=step.title.split(' · ')[0];photo.dataset.kind=step.kind||'step';photo.dataset.art=protocolArt(doc);photo.hidden=photoCaption.hidden=step.kind==='sources'||Boolean(route)||Boolean(keys.length)||Boolean(folderGuide);sources.hidden=step.kind!=='sources';counter.textContent='Capítulo '+step.chapter+' · Paso '+(position+1)+' de '+chapterSteps.length+' · '+(i+1)+'/'+steps.length;
  title.textContent=step.title;if(maintenancePlan&&step.kind!=='closure'){description.replaceChildren();const bullets=el('ul','','maintenance-checklist');for(const item of step.body.split(' • ')){const row=el('li');row.append(el('span','✓','maintenance-check-icon'),el('span',item));bullets.append(row);}description.append(bullets);}else description.textContent=step.body;progress.value=i+1;prev.disabled=i===0;next.disabled=i===steps.length-1;
  sidebar.replaceChildren();for(const [num,name] of chapters){const b=button('','energy-chapter',()=>choose(steps.findIndex(s=>s.chapter===num)));b.setAttribute('aria-current',num===step.chapter?'step':'false');b.append(el('span',String(num).padStart(2,'0')),el('strong',name));sidebar.append(b);}
  stepButtons.replaceChildren();
  if(maintenancePlan&&step.kind!=='closure'){
   const category=step.title.split(' · ')[0],grouped=new Map();
   for(const item of chapterSteps){const name=item.title.split(' · ')[0];if(!grouped.has(name))grouped.set(name,[]);grouped.get(name).push(item);}
   const categoryLabel=el('label','Categoría','maintenance-select-label'),categorySelect=el('select');
   for(const [name,items] of grouped){const option=el('option',name+' · '+items.length+' ficha'+(items.length===1?'':'s'));option.value=name;categorySelect.append(option);}
   categorySelect.value=category;categorySelect.onchange=()=>choose(steps.indexOf(grouped.get(categorySelect.value)[0]));categoryLabel.append(categorySelect);
   const stepLabel=el('label','Ficha de trabajo','maintenance-select-label'),stepSelect=el('select');
   for(const item of grouped.get(category)){const option=el('option',item.title.split(' · ').slice(1).join(' · ')||item.title);option.value=String(steps.indexOf(item));stepSelect.append(option);}
   stepSelect.value=String(i);stepSelect.onchange=()=>choose(Number(stepSelect.value));stepLabel.append(stepSelect);stepButtons.append(categoryLabel,stepLabel);
  }else if(!maintenancePlan){for(const [n,item] of chapterSteps.entries()){const b=button(String(n+1),'energy-step-button',()=>choose(steps.indexOf(item)));b.setAttribute('aria-label','Paso '+(n+1)+': '+item.title);b.setAttribute('aria-current',item===step?'step':'false');stepButtons.append(b);}}
  stepButtons.hidden=maintenancePlan&&step.kind==='closure';
 }
 choose(0);modal.showModal();return true;
}
function openDocument(doc,client){if((isEnergyProtocol(doc)||isIceProtocol(doc)||isTrikeProtocol(doc)||isAmbienceProtocol(doc)||isBarProtocol(doc)||isLightingProtocol(doc)||isPhotoWarehouseProtocol(doc)||operationalProtocol(doc))&&openEnergyDocument(doc,client))return;const modal=el('dialog','','knowledge-dialog');modal.setAttribute('aria-label',doc.title);const head=el('header','','knowledge-dialog-head');head.append(el('div',doc.category,'knowledge-eyebrow'),button('×','knowledge-close',()=>modal.close()));const body=el('div','','knowledge-document');body.append(el('h2',doc.title),el('p',doc.scope+' · '+date(doc.updated_at),'knowledge-meta'),el('p',doc.body,'knowledge-full-text'));modal.append(head,body);document.body.append(modal);modal.addEventListener('close',()=>modal.remove());modal.showModal();}
function protocolArt(doc){const operational=operationalProtocol(doc);if(operational)return operational.art;if(isPhotoWarehouseProtocol(doc))return 'photo-warehouse';if(isLightingProtocol(doc))return 'lighting';if(isBarProtocol(doc))return 'bar';if(isAmbienceProtocol(doc))return 'ambience';if(isTrikeProtocol(doc))return 'trike';if(isIceProtocol(doc))return 'ice';if(isEnergyProtocol(doc))return 'energy';const title=norm(doc.title);if(/apertura|cierre|instalacion|acceso|sede/.test(title))return 'operation';if(/almacen|insumo|inventario|equipamiento|material|proveedor/.test(title))return 'warehouse';if(/uniforme|imagen|presencia|vestimenta/.test(title))return 'uniform';if(/inciden|mantenim|reparaci|seguridad|emergencia|contingencia/.test(title))return 'incident';if(/video|foto|rodaje|produccion|proyecto|cliente|agenda/.test(title))return 'studio';return 'routine';}
function protocolGroup(doc){
 const title=norm(doc.title);
 if(/incidencia|respaldo energetico/.test(title))return 'Incidencias y energía';
 if(/rutina|plan de trabajo|carpetas de trabajo/.test(title))return 'Rutinas de trabajo';
 if(/bar|nevera|cafetera|hielo|atencion al cliente/.test(title))return 'Atención al cliente y bar';
 if(/mantenimiento|reparacion|tecnicos externos|limpieza/.test(title))return 'Mantenimiento y reparaciones';
 if(/archivos proxy|descarga y respaldo|proyecto|sesiones de fotos|triciclo|luces|presupuesto/.test(title))return 'Proyectos y logística';
 if(/inventario|auditoria|equipamiento|medios/.test(title))return 'Inventario y equipamiento';
 return 'Otros protocolos';
}
const protocolGroups=[['Todos','▦','#ffda03'],['Rutinas de trabajo','◷','#edbd3a'],['Inventario y equipamiento','▣','#55aaff'],['Mantenimiento y reparaciones','⚒','#49d8a7'],['Proyectos y logística','⇄','#a58cf9'],['Atención al cliente y bar','☕','#f1a35c'],['Incidencias y energía','⚠','#f47f9a'],['Otros protocolos','▤','#9aacbf']];
function operationalDocs(documents){
 const docs=documents.filter(d=>d.category==='Protocolos');
 const structured=new Set(docs.filter(d=>!String(d.id).endsWith(':legacy')).map(d=>d.scope));
 return docs.filter(d=>!String(d.id).endsWith(':legacy')||!structured.has(d.scope));
}
async function mountLibrary(client,root){
 const state=el('p','Cargando tu biblioteca…','knowledge-status');root.append(state);
 try{
  const directId=new URLSearchParams(location.search).get('protocol');
  if(directId){
   const data=await getLibrary(client),doc=operationalDocs(data.documents||[]).find(d=>String(d.id||'').endsWith(':protocol:'+directId));
   if(!doc){state.textContent='Este protocolo no está disponible para tu plaza.';return;}
   root.replaceChildren();
   openDocument(doc,client);
   const modal=document.querySelector('dialog.knowledge-dialog[open]');
   if(modal)modal.addEventListener('close',()=>{if(window.parent!==window)window.parent.postMessage({type:'cartel-direct-protocol-close'},location.origin);else root.append(button('Volver al protocolo','knowledge-filter',()=>{root.replaceChildren();void mountLibrary(client,root);}));},{once:true});
   return;
  }
  const [data,directoryResult]=await Promise.all([getLibrary(client),client.rpc('staff_protocol_directory')]);
  const directory=Array.isArray(directoryResult.data)?directoryResult.data:[],params=new URLSearchParams(location.search),requestedRole=params.get('role'),selectedRole=directory.find(r=>r.role_id===requestedRole);
  const docs=operationalDocs(data.documents||[]).filter(d=>!requestedRole||(selectedRole&&String(d.id).startsWith(selectedRole.role_id+':')));root.replaceChildren();
  const hero=el('header','','knowledge-hero');const heroText=el('div');heroText.append(el('small','EL CARTEL STUDIO'),el('h1','Protocolos'),el('p',requestedRole?(selectedRole?.title||'Plaza no disponible'):(directory.length===1?directory[0].title:'Biblioteca de trabajo')));hero.append(heroText,el('span','▤','knowledge-hero-icon'));root.append(hero);
  const search=el('input');search.type='search';search.placeholder='Buscar protocolo…';search.setAttribute('aria-label','Buscar en protocolos');const searchBox=el('div','','knowledge-search');searchBox.append(el('span','⌕'),search);root.append(searchBox);
  let category='Todos';const categories=el('div','','knowledge-categories'),sections=el('div','','knowledge-sections');root.append(categories,sections);
  for(const [name,icon,color] of protocolGroups){const count=docs.filter(d=>name==='Todos'||protocolGroup(d)===name).length;if(!count&&name!=='Todos')continue;const b=button('','knowledge-category protocol-category',()=>{category=name;draw()});b.dataset.category=name;b.style.setProperty('--protocol-color',color);b.append(el('span',icon,'knowledge-category-icon'),el('strong',name),el('small',String(count)));categories.append(b);}
  const thumbnailCache=new Map();
 function loadThumbnail(doc,art){
  const key=({ 'budget-guide':'nueva','plan-guide':'plan' })[art.dataset.art];
  if(!key)return;
  if(!thumbnailCache.has(doc.id))thumbnailCache.set(doc.id,client.rpc('staff_protocol_screens',{p_doc:doc.id,p_keys:[key]}).then(({data,error})=>{if(error)throw error;return data?.find(row=>row.key===key)?.image_base64||'';}).catch(()=>{thumbnailCache.delete(doc.id);return '';}));
  void thumbnailCache.get(doc.id).then(encoded=>{if(!encoded)return;const img=el('img');img.alt='';img.onload=()=>{art.classList.add('knowledge-screen-thumbnail');art.replaceChildren(img);};img.src='data:image/jpeg;base64,'+encoded;});
 }
 function visualCard(d){const card=button('','knowledge-visual-card',()=>openDocument(d,client));const art=el('span','','knowledge-art');art.dataset.art=protocolArt(d);art.setAttribute('aria-hidden','true');const content=el('div','','knowledge-card-content');content.append(el('small',protocolGroup(d),'knowledge-card-category'),el('h3',d.title),el('p',d.body.slice(0,115)+(d.body.length>115?'…':'')));const footer=el('div','','knowledge-card-footer');footer.append(el('span',d.scope),el('span','Ver protocolo ›'));content.append(footer);card.append(art,content);loadThumbnail(d,art);return card;}
  function policyCard(d){const card=button('','knowledge-policy-card',()=>openDocument(d,client));const copy=el('div');copy.append(el('strong',d.title),el('small',d.scope));card.append(el('span',symbols[d.category]||'✓','knowledge-policy-icon'),copy,el('span','›','knowledge-arrow'));return card;}
  function section(title,rows,compact=false){if(!rows.length)return;const block=el('section','','knowledge-section'+(compact?' knowledge-policy-section':''));const heading=el('div','','knowledge-section-heading');heading.append(el('h2',title),el('small',rows.length===1?'1 documento':rows.length+' documentos'));const grid=el('div','',compact?'knowledge-policy-grid':'knowledge-visual-grid');for(const d of rows)grid.append(compact?policyCard(d):visualCard(d));block.append(heading,grid);sections.append(block);}
  function draw(){const q=search.value.trim();const results=(q?find(docs,q):docs).filter(d=>category==='Todos'||protocolGroup(d)===category);for(const b of categories.children)b.setAttribute('aria-pressed',String(b.dataset.category===category));sections.replaceChildren();section(category==='Todos'?'Protocolos operativos':category,results);if(!results.length)sections.append(el('p','No encontramos protocolos para esta búsqueda.','knowledge-empty'));}
  search.addEventListener('input',draw);draw();const selected=docs.find(d=>d.id===params.get('doc'));if(selected)openDocument(selected,client);
 }catch(e){state.textContent='No se pudo cargar la biblioteca. ';state.append(button('Reintentar','knowledge-filter',()=>{root.replaceChildren();void mountLibrary(client,root);}));}
}
function authorizedLinks(){return [...document.querySelectorAll('.nav a[href]')].filter(a=>{const href=a.getAttribute('href');if(!href?.startsWith('/')||href.startsWith('/protocolos.html')||a.hasAttribute('data-soon'))return false;for(let n=a;n&&n!==document.querySelector('.nav');n=n.parentElement)if(n.hidden||n.style.display==='none')return false;return true;});}
function excerpt(doc,q){const words=terms(q);const paragraphs=doc.body.split(/\n+/).filter(Boolean);const ranked=paragraphs.map((p,i)=>({p,i,score:words.filter(w=>norm(p).includes(w)).length})).sort((a,b)=>b.score-a.score);return ranked.slice(0,Math.min(3,ranked.length)).sort((a,b)=>a.i-b.i).map(x=>x.p).join('\n').slice(0,1100);}
function mountVoiceInput({panel,form,question,submit,ask}){
 const voice=button('','assistant-mic',()=>{});
 voice.setAttribute('aria-label','Mantén pulsado para hablar');
 voice.title='Mantén pulsado para hablar';
 voice.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg>';
 const status=el('p','','assistant-voice-status');status.setAttribute('role','status');status.hidden=true;form.before(status);form.insertBefore(voice,submit);
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 let session=null,held=false;
 function message(text){status.textContent=text;status.hidden=!text;}
 function paint(active){voice.classList.toggle('is-recording',active);voice.setAttribute('aria-pressed',String(active));}
 function fallback(){message('El dictado del navegador no está disponible. Usa el micrófono de tu teclado o escribe tu pregunta.');question.focus();}
 function complete(current){if(session!==current)return;clearTimeout(current.timeout);session=null;held=false;paint(false);voice.disabled=false;
  if(current.cancelled||!panel.open)return;
  const text=(current.final+current.interim).trim().slice(0,500);
  if(current.failed){message(current.failed);if(text)question.value=text;return;}
  if(!text){message('No pude escuchar la pregunta. Mantén pulsado el micrófono e inténtalo de nuevo.');return;}
  message('');question.value=text;void ask(text,{voice:true});
 }
 function stop(cancel=false){const current=session;if(!current)return;held=false;paint(false);current.cancelled=cancel;current.released=true;
  if(cancel){clearTimeout(current.timeout);session=null;voice.disabled=false;try{current.recognition.abort();}catch{}message('');return;}
  if(current.ended){complete(current);return;}
  message('Transcribiendo…');voice.disabled=true;
  if(current.started){try{current.recognition.stop();}catch{complete(current);}}
  current.timeout=setTimeout(()=>{if(session===current){try{current.recognition.abort();}catch{}complete(current);}},8000);
 }
 function start(){if(session||submit.disabled||!panel.open)return;if(!Speech){fallback();return;}
  const recognition=new Speech();const current={recognition,started:false,ended:false,released:false,cancelled:false,final:'',interim:'',failed:'',timeout:null};session=current;held=true;paint(true);message('Escuchando… suelta para enviar.');
  recognition.lang='es-CU';recognition.interimResults=true;recognition.continuous=true;recognition.maxAlternatives=1;
  recognition.onstart=()=>{if(session!==current)return;current.started=true;if(current.released)try{recognition.stop();}catch{complete(current);}};
  recognition.onresult=event=>{if(session!==current)return;let final='',interim='';for(let i=0;i<event.results.length;i++){const result=event.results[i],part=result[0]?.transcript||'';if(result.isFinal)final+=' '+part;else interim+=' '+part;}current.final=final;current.interim=interim;question.value=(final+interim).trim().slice(0,500);};
  recognition.onerror=event=>{if(session!==current||current.cancelled)return;current.failed=({ 'not-allowed':'Permite el acceso al micrófono en tu navegador.', 'service-not-allowed':'El dictado no está disponible. Usa el micrófono del teclado.', 'audio-capture':'No se encontró un micrófono disponible.', 'network':'El dictado necesita conexión. Inténtalo otra vez.', 'no-speech':'No pude escuchar la pregunta. Inténtalo de nuevo.'})[event.error]||'No se pudo transcribir la pregunta.';current.released=true;complete(current);};
  recognition.onend=()=>{clearTimeout(current.timeout);if(session!==current)return;current.ended=true;if(current.released)complete(current);else{paint(false);message('Suelta el micrófono para enviar.');}};
  try{recognition.start();}catch{current.cancelled=true;complete(current);fallback();}
 }
 voice.addEventListener('pointerdown',event=>{if(event.button!==0||!event.isPrimary)return;event.preventDefault();try{voice.setPointerCapture(event.pointerId);}catch{}start();});
 voice.addEventListener('pointerup',event=>{if(!event.isPrimary)return;event.preventDefault();if(held)stop();});
 voice.addEventListener('pointercancel',()=>stop(true));
 voice.addEventListener('lostpointercapture',()=>{if(held)stop(true);});
 voice.addEventListener('contextmenu',event=>event.preventDefault());
 voice.addEventListener('keydown',event=>{if(![' ','Enter'].includes(event.key))return;event.preventDefault();if(!event.repeat&&!held)start();});
 voice.addEventListener('keyup',event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();if(held)stop();}});
 voice.onclick=event=>{if(event.detail!==0)return;if(held)stop();else if(!session){start();if(held)message('Escuchando… pulsa de nuevo para enviar.');}};
 panel.addEventListener('close',()=>stop(true));
 window.addEventListener('blur',()=>{if(held&&session?.started)stop(true);});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true);});
 form.addEventListener('submit',()=>{if(session)stop(true);},true);
 question.addEventListener('input',()=>{if(!session)message('');});
}
function makeAssistantMovable(launch){
 const storageKey='cartel.assistant.position.v1';
 let position=null,gesture=null,suppressClick=false,releaseAnimation=null;
 const margin=8,compactSize=50;
 function clamp(x,y,width=compactSize,height=compactSize){
  return {x:Math.max(margin,Math.min(x,Math.max(margin,window.innerWidth-width-margin))),y:Math.max(margin,Math.min(y,Math.max(margin,window.innerHeight-height-margin)))};
 }
 function fit(){
  if(!position)return;
  const visible=clamp(position.x,position.y,launch.offsetWidth||compactSize,launch.offsetHeight||compactSize);
  launch.classList.add('assistant-positioned');
  launch.style.left=visible.x+'px';launch.style.top=visible.y+'px';launch.style.right='auto';launch.style.bottom='auto';
 }
 function place(x,y){position=clamp(x,y);fit();}
 function edgePosition(x,y,edge){
  const side=edge==='left'||edge==='right'?edge:x+compactSize/2<window.innerWidth/2?'left':'right';
  return {...clamp(side==='left'?margin:window.innerWidth-compactSize-margin,y),edge:side};
 }
 function dock(animate){
  if(!position)return;
  const previous={...position};
  position=edgePosition(position.x,position.y,position.edge);
  fit();save();
  if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches||typeof launch.animate!=='function')return;
  const distance=Math.abs(previous.x-position.x);
  releaseAnimation=launch.animate([
   {left:previous.x+'px',transform:'scale(1.12)',opacity:.95},
   {left:position.x+'px',transform:'scale(.96)',opacity:.65,offset:.85},
   {left:position.x+'px',transform:'scale(1)',opacity:.65}
  ],{duration:Math.min(520,Math.max(280,distance*.8)),easing:'cubic-bezier(.2,.82,.25,1)'});
  const current=releaseAnimation;
  current.finished.then(()=>{if(releaseAnimation===current)releaseAnimation=null;},()=>{});
 }
 function save(){if(position)try{localStorage.setItem(storageKey,JSON.stringify(position))}catch{}}
 try{const stored=JSON.parse(localStorage.getItem(storageKey)||'null');if(stored&&Number.isFinite(stored.x)&&Number.isFinite(stored.y)){position=edgePosition(stored.x,stored.y,stored.edge);fit();}}catch{}
 launch.addEventListener('pointerdown',event=>{
  if(event.isPrimary===false||event.button!==0||gesture)return;
  suppressClick=false;
  const interrupted=!!releaseAnimation;
  if(releaseAnimation){
   const style=getComputedStyle(launch),left=parseFloat(style.left),top=parseFloat(style.top);
   releaseAnimation.cancel();releaseAnimation=null;
   if(Number.isFinite(left)&&Number.isFinite(top))place(left,top);
  }
  const rect=launch.getBoundingClientRect();
  gesture={id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top,moved:false,interrupted};
  launch.classList.add('assistant-engaged');
  try{launch.setPointerCapture(event.pointerId)}catch{}
 });
 window.addEventListener('pointermove',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  if(!gesture.moved&&Math.hypot(dx,dy)<2)return;
  gesture.moved=true;launch.classList.add('assistant-dragging');
  place(gesture.left+dx,gesture.top+dy);
  if(event.cancelable)event.preventDefault();
 },{passive:false});
 function finish(event){
  if(!gesture||gesture.id!==event.pointerId)return;
  const {moved,interrupted}=gesture;
  gesture=null;
  launch.classList.remove('assistant-engaged','assistant-dragging');
  if(moved){
   suppressClick=true;dock(true);
  }else if(interrupted)dock(false);
 }
 window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);launch.addEventListener('lostpointercapture',finish);
 launch.addEventListener('contextmenu',event=>event.preventDefault());
 launch.addEventListener('keydown',()=>{suppressClick=false;});
 launch.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}},true);
 window.addEventListener('resize',()=>{if(position){if(gesture)place(position.x,position.y);else dock(false);}});
 if(typeof ResizeObserver==='function')new ResizeObserver(fit).observe(launch);
}
function assistantPopupMotion(launch,panel){
 let motion=null,closing=false;
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||typeof panel.animate!=='function';
 function origin(){
  const button=launch.getBoundingClientRect(),star=launch.querySelector('.assistant-star').getBoundingClientRect();
  const size=Math.min(button.width,button.height);
  return {left:star.left+star.width/2-size/2,top:star.top+star.height/2-size/2,width:size,height:size};
 }
 function transform(from,to){
  return 'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+from.width/to.width+','+from.height/to.height+')';
 }
 function positionPanel(anchor){
  const margin=12,gap=8;
  const width=panel.offsetWidth,height=panel.offsetHeight;
  const leftSide=anchor.left+anchor.width/2<window.innerWidth/2;
  const beside=leftSide?anchor.left+anchor.width+gap:anchor.left-width-gap;
  const x=Math.max(margin,Math.min(beside,window.innerWidth-width-margin));
  const y=Math.max(margin,Math.min(anchor.top+(anchor.height-height)/2,window.innerHeight-height-margin));
  panel.style.left=x+'px';panel.style.top=y+'px';panel.style.right='auto';panel.style.bottom='auto';
 }
 function open(){
  if(panel.open)return;
  const from=origin();
  launch.classList.add('assistant-panel-open');
  panel.showModal();
  positionPanel(from);
  if(reduced())return;
  const to=panel.getBoundingClientRect();
  if(!to.width||!to.height)return;
  motion=panel.animate([
   {transform:transform(from,to),borderRadius:'50%',opacity:.55},
   {transform:'none',borderRadius:'20px',opacity:1}
  ],{duration:420,easing:'cubic-bezier(.2,.82,.22,1)',fill:'both'});
  const current=motion;
  current.finished.then(()=>{if(motion===current){current.cancel();motion=null;positionPanel(origin());}},()=>{});
 }
 function close(after){
  if(!panel.open||closing)return;
  closing=true;
  const from=panel.getBoundingClientRect();
  motion?.cancel();motion=null;
  const to=panel.getBoundingClientRect();
  const finish=()=>{panel.close();after?.();};
  if(reduced()||!to.width||!to.height){finish();return;}
  panel.classList.add('assistant-closing');
  motion=panel.animate([
   {transform:transform(from,to),borderRadius:'20px',opacity:1},
   {transform:transform(origin(),to),borderRadius:'50%',opacity:.35}
  ],{duration:160,easing:'cubic-bezier(.4,0,.8,.5)',fill:'both'});
  motion.finished.then(finish,()=>{if(panel.open)finish();});
 }
 window.addEventListener('resize',()=>{if(panel.open&&!closing&&!motion)positionPanel(origin());});
 panel.addEventListener('cancel',event=>{event.preventDefault();close();});
 panel.addEventListener('close',()=>{
  motion?.cancel();motion=null;closing=false;
  panel.classList.remove('assistant-closing');
  launch.classList.remove('assistant-panel-open');
 });
 return {open,close};
}
function mountAssistant(client,openModule){if(document.getElementById('cartel-assistant-launch'))return;const launch=button('','cartel-assistant-launch',()=>{if(!panel.open){popup.open();if(matchMedia('(pointer: fine)').matches)question.focus();}});launch.id='cartel-assistant-launch';launch.setAttribute('aria-label','Pregúntame lo que quieras');launch.append(el('span','✦','assistant-star'),el('span','Pregúntame','assistant-launch-label'));
const panel=el('dialog','','cartel-assistant');panel.setAttribute('aria-label','Asistente Cartel');const head=el('header','','assistant-head');const branding=el('div');branding.append(el('strong','Asistente Cartel'));head.append(el('span','✦','assistant-star'),branding,button('×','knowledge-close',()=>popup.close()));const log=el('div','','assistant-log');log.setAttribute('role','log');const welcome=el('section','','assistant-welcome');welcome.append(el('h3','¿En qué puedo ayudarte?'),el('p','Puedo orientarte en funciones del sistema, protocolos y solicitudes del estudio.'));const quick=el('div','','assistant-quick');log.append(welcome,quick);const form=el('form','','assistant-form'),question=el('input');question.type='text';question.placeholder='Escribe tu pregunta';question.maxLength=500;question.required=true;question.setAttribute('aria-label','Pregunta');const submit=el('button','','assistant-send');submit.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 9-18 9 4-9zM7 12h14"/></svg>';submit.type='submit';submit.setAttribute('aria-label','Enviar pregunta');form.append(question,submit);panel.append(head,log,form);document.body.append(launch,panel);makeAssistantMovable(launch);const popup=assistantPopupMotion(launch,panel);
function navigate(path){popup.close(()=>openModule(path));}
let previousQuestion='';
async function connectedAnswer(q,reply){
 if(!client.functions?.invoke)return false;
 try{
  const {data,error}=await client.functions.invoke('cartel-assistant',{body:{question:q,previousQuestion}});
  if(error||typeof data?.answer!=='string'||!data.answer.trim())return false;
  if(typeof data.contextQuestion==='string')previousQuestion=data.contextQuestion;
  reply.replaceChildren(el('p',data.answer));
  for(const item of Array.isArray(data.sources)?data.sources:[]){
   try{
    const url=new URL(item.route,location.origin);
    if(url.origin!==location.origin||!['/protocolos.html','/mi-plaza.html','/inventario-presupuesto.html','/equipamiento.html','/plan-trabajo.html'].includes(url.pathname))continue;
    const card=el('section','','assistant-source');card.append(el('h4',String(item.label||'Consultar módulo')),button('Abrir fuente ›','assistant-source-link',()=>navigate(url.pathname+url.search)));reply.append(card);
   }catch{}
  }
  if(data.mode==='chatgpt'){
   const link=el('a','Continuar en ChatGPT ↗','assistant-source-link');
   link.href='https://chatgpt.com/plugins/plugin_asdk_app_6b13954667708191a63ebbf4048b6b06';
   link.target='_blank';link.rel='noopener noreferrer';reply.append(link);
  }
  if(data.mode!=='conversacion'&&data.mode!=='chatgpt')reply.append(el('small',data.mode==='ia'?'Respuesta con IA · fuentes de la plataforma':'Consulta de la plataforma','assistant-response-mode'));
  return true;
 }catch{return false;}
}
async function ask(input,{voice=false}={}){if(submit.disabled)return;const q=input.trim();if(!q)return;log.append(el('div',q,'assistant-question'));question.value='';submit.disabled=true;const reply=el('div','','assistant-answer');const dots=el('span','','assistant-typing');dots.setAttribute('role','status');dots.setAttribute('aria-label','El asistente está escribiendo');for(let i=0;i<3;i++)dots.append(el('span','',''));reply.append(dots);log.append(reply);log.scrollTop=log.scrollHeight;try{if(await connectedAnswer(q,reply))return;const data=await getLibrary(client);const matches=find(data.documents||[],q).slice(0,3);const links=authorizedLinks();const relevant=find(links.map(a=>({title:a.textContent.trim(),body:'',link:a})),q).slice(0,2);reply.replaceChildren();if(matches.length){reply.append(el('strong','Encontré información relacionada:'));for(const doc of matches){const block=el('section','','assistant-source');block.append(el('h4',doc.title),el('p',excerpt(doc,q)),button('Leer documento completo ›','assistant-source-link',()=>navigate((doc.category==='Protocolos'?'/protocolos.html':'/mi-plaza.html')+'?doc='+encodeURIComponent(doc.id))));reply.append(block);}}else reply.append(el('p','No encontré una respuesta directa en los documentos disponibles para tu plaza.'));for(const {link} of relevant)reply.append(button('Abrir '+link.textContent.trim()+' ›','assistant-source-link',()=>popup.close(()=>link.click())));if(!matches.length&&!relevant.length)reply.append(el('small','Prueba con una palabra clave o consulta tu biblioteca de protocolos.'));}catch(e){reply.textContent='No pude consultar tu información. Inténtalo nuevamente.';}finally{submit.disabled=false;log.scrollTop=log.scrollHeight;if(!voice&&panel.open)question.focus();}}
mountVoiceInput({panel,form,question,submit,ask});
form.onsubmit=e=>{e.preventDefault();void ask(question.value);};for(const [label,q,path] of [
 ['Mis funciones','¿Cuáles son mis funciones?','M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5'],
 ['Protocolos','¿Qué normas debo cumplir?','M12 6C9 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 2zM12 6v15'],
 ['Solicitar presupuesto','¿Cómo solicito un presupuesto?','M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h6']
]){
 const card=button('','assistant-chip',()=>void ask(q));
 card.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>';
 card.append(el('span',label));quick.append(card);
}
panel.addEventListener('close',()=>launch.focus());
}
window.CartelKnowledge={mountLibrary,mountAssistant,getLibrary,openDocument,operationalDocs};
})();
