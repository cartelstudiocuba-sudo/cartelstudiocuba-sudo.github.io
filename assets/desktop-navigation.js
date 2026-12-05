(() => {
 const app=document.querySelector('.app'),sidebar=app?.querySelector(':scope > aside'),nav=sidebar?.querySelector('.nav');
 if(!sidebar||!nav)return;
 const desktop=matchMedia('(min-width:901px)');
 const toggle=document.createElement('button');
 toggle.type='button';toggle.className='desktop-rail-toggle';toggle.setAttribute('aria-label','Expandir menú');
 toggle.setAttribute('aria-expanded','false');
 toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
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
 function decorate(){
  for(const control of nav.querySelectorAll('.nav-item,.nav-parent')){
   const label=control.dataset.navigationLabel||[...control.childNodes].filter(node=>node.nodeType===3||(node.nodeType===1&&!node.classList.contains('ico')&&!node.classList.contains('chev')&&!/badge|count/.test(node.className||''))).map(node=>node.textContent).join('').trim();
   if(label){control.title=label;if(!control.hasAttribute('aria-label'))control.setAttribute('aria-label',label);}
  }
  // Keep the existing user actions accessible when only their icons are displayed.
  const logout=sidebar.querySelector('#cartel-sign-out');if(logout)logout.setAttribute('aria-label','Cerrar sesión');
 }
 toggle.onclick=()=>app.classList.contains('desktop-rail-expanded')?collapse():expand();
 sidebar.addEventListener('click',event=>{
  if(!desktop.matches||event.target.closest('.desktop-rail-toggle'))return;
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
