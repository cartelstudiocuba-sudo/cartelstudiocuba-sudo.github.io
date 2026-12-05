(() => {
 const app=document.querySelector('.app'),sidebar=app?.querySelector(':scope > aside'),nav=sidebar?.querySelector('.nav');
 if(!sidebar||!nav)return;
 const desktop=matchMedia('(min-width:901px)');
 const toggle=document.createElement('button');
 toggle.type='button';toggle.className='desktop-rail-toggle';toggle.setAttribute('aria-label','Expandir menú');
 toggle.setAttribute('aria-expanded','false');
 toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
 sidebar.insertBefore(toggle,nav);
 let timer;
 const delay=5000;
 function schedule(){
  clearTimeout(timer);
  if(desktop.matches&&app.classList.contains('desktop-rail-expanded'))timer=setTimeout(collapse,delay);
 }
 function expand(){
  if(!desktop.matches)return;
  app.classList.add('desktop-rail-expanded');toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Comprimir menú');schedule();
 }
 function collapse(){
  clearTimeout(timer);
  if(!app.classList.contains('desktop-rail-expanded'))return;
  if(sidebar.contains(document.activeElement)&&document.activeElement.closest('.submenu'))toggle.focus({preventScroll:true});
  if(typeof closeMenus==='function')closeMenus();
  app.classList.remove('desktop-rail-expanded');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Expandir menú');
 }
 function sync(){
  if(desktop.matches)app.classList.add('desktop-rail');
  else{collapse();app.classList.remove('desktop-rail');}
 }
 const sectionIcons={
  inicio:'M3 10l9-7 9 7v10h-7v-6h-4v6H3z',
  organizacion:'M9 3h6v5H9zM2 16h6v5H2zM16 16h6v5h-6zM12 8v4M5 16v-4h14v4',
  inventario:'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9M7.5 5.5l9 5',
  finanzas:'M3 5h16a2 2 0 012 2v12H3a2 2 0 01-2-2V7a2 2 0 012-2zM21 10h-6a2 2 0 000 4h6M16 12h.01',
  'recursos humanos':'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M13 7a4 4 0 11-8 0 4 4 0 018 0M22 21v-2a4 4 0 00-3-4M17 3a4 4 0 010 8',
  protocolos:'M8 3h8v4H8zM8 5H5v16h14V5h-3M8 12l2 2 4-4M8 18h8',
  comercial:'M3 4h3l3 11h10l2-8H7M10 21h.01M18 21h.01',
  'plan de trabajo':'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 15l2 2 5-5',
  clientes:'M12 12a4 4 0 100-8 4 4 0 000 8M4 21v-2a5 5 0 015-5h6a5 5 0 015 5v2',
  'usuarios y accesos':'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM9 12l2 2 4-4',
  documentacion:'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h8',
  reportes:'M4 3v18h17M8 17v-5M13 17V8M18 17V5'
 };
 function decorate(){
  for(const control of nav.querySelectorAll('.nav-item,.nav-parent')){
   const label=control.dataset.navigationLabel||[...control.childNodes].filter(node=>node.nodeType===3||(node.nodeType===1&&!node.classList.contains('ico')&&!node.classList.contains('chev')&&!/badge|count/.test(node.className||''))).map(node=>node.textContent).join('').trim();
   if(label){
    control.title=label;
    if(!control.hasAttribute('aria-label'))control.setAttribute('aria-label',label);
    const key=label.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const icon=control.querySelector(':scope > .ico');
    if(icon&&sectionIcons[key]&&icon.dataset.sectionIcon!==key){
     icon.dataset.sectionIcon=key;
     icon.setAttribute('aria-hidden','true');
     icon.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+sectionIcons[key]+'"/></svg>';
    }
   }
  }
  // Keep the existing user actions accessible when only their icons are displayed.
  const logout=sidebar.querySelector('#cartel-sign-out');if(logout)logout.setAttribute('aria-label','Cerrar sesión');
 }
 toggle.onclick=()=>app.classList.contains('desktop-rail-expanded')?collapse():expand();
 sidebar.addEventListener('click',event=>{
  if(!desktop.matches||event.target.closest('.desktop-rail-toggle'))return;
  // Close only after a leaf view is selected, not when opening a category.
  if(event.target.closest('[data-home],.submenu a[href]:not([data-soon])')){
   setTimeout(collapse,0);
   return;
  }
  if(event.target.closest('.nav-item,.nav-parent'))expand();
  else if(app.classList.contains('desktop-rail-expanded'))schedule();
 },true);
 sidebar.addEventListener('pointermove',()=>{if(app.classList.contains('desktop-rail-expanded'))schedule();},{passive:true});
 sidebar.addEventListener('keydown',event=>{if(event.key==='Escape'){collapse();return;}schedule();});
 sidebar.addEventListener('focusin',event=>{if(desktop.matches&&event.target.closest('.submenu'))expand();});
 document.addEventListener('pointerdown',event=>{if(!sidebar.contains(event.target))collapse();});
 for(const frame of app.querySelectorAll('iframe')){
  frame.addEventListener('load',()=>{
   schedule();
   try{frame.contentDocument?.addEventListener('pointerdown',collapse);}catch{}
  });
 }
 desktop.addEventListener('change',sync);
 new MutationObserver(decorate).observe(nav,{childList:true,subtree:true});
 new MutationObserver(decorate).observe(sidebar,{childList:true});
 decorate();sync();
})();
