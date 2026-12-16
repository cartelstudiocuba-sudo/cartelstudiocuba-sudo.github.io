const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=name=>fs.readFileSync('assets/'+name+'.js','utf8');
(async()=>{
 const w=new JSDOM('<button data-home></button><main id="workspace"><div class="operational-welcome"></div></main><iframe id="frame"></iframe>',{url:'https://fixture.test',runScripts:'outside-only',pretendToBeVisual:true}).window;
 try{
  const doc=w.document,home=doc.querySelector('main');
  let calls=0;
  w.eval(read('work-plan-team'));
  w.CartelPlanTeam.mount(home,{rpc:async()=>{calls++;return {data:{people:[],global:[],tasks:[]}}}},()=>{});
  home.classList.add('embedded');
  const notify=()=>w.dispatchEvent(new w.MessageEvent('message',{origin:w.location.origin,source:doc.querySelector('iframe').contentWindow,data:{type:'work-plan-changed'}}));
  notify();notify();assert.equal(calls,1);
  home.classList.remove('embedded');doc.querySelector('[data-home]').click();await Promise.resolve();assert.equal(calls,2);
  const src=read('work-plan');
  w.eval('let busy=false;function load(){window.reads++}const today=()=>"2026-12-16",monday=x=>x;let week=today();'+src.slice(src.indexOf('let renderedDay=today();'),src.lastIndexOf('void load();')));
  w.reads=0;
  const wake=()=>{w.dispatchEvent(new w.Event('focus'));doc.dispatchEvent(new w.Event('visibilitychange'));w.dispatchEvent(new w.Event('online'));};
  wake();await new Promise(r=>setTimeout(r,180));assert.equal(w.reads,1);
  doc.body.insertAdjacentHTML('beforeend','<dialog open></dialog>');wake();await new Promise(r=>setTimeout(r,180));assert.equal(w.reads,1);
  console.log('Single refresh after resume, open dialog protected, background team updates deferred until home');
 }finally{w.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
