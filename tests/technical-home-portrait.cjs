const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const source=fs.readFileSync(require('node:path').join(__dirname,'../assets/technical-home.js'),'utf8');
async function test(mode){
 const dom=new JSDOM('<main id="home"></main><nav></nav>',{url:'https://example.test/dashboard.html',runScripts:'outside-only'}),w=dom.window,callbacks=[],revoked=[];
 w.URL.createObjectURL=()=> 'blob:portrait-test';w.URL.revokeObjectURL=url=>revoked.push(url);
 const api={auth:{onAuthStateChange(fn){callbacks.push(fn)}},rpc:async(name)=>{
  if(name==='technical_home_portrait')return {data:mode==='missing'?null:{bucket:'hr-hiring-private',path:'test/portrait'}};
  if(name==='work_plan_global')return {data:{people:[{user_id:'self',full_name:'Test Worker'}],tasks:[],global:[]}};
  if(name==='equipment_list_light')return {data:{items:[],incidents:[],orders:[]}};
  return {data:{products:[]}};
 },storage:{from(bucket){assert.equal(bucket,'hr-hiring-private');return {download:async path=>{assert.equal(path,'test/portrait');return {data:new w.Blob(['synthetic'],{type:'image/jpeg'})}}}}},from(){return {select(){return this},eq(){return this},in(){return this},order(){return this},then(resolve){resolve({data:[]})}}}};
 w.eval(source);w.CartelTechnicalHome.mount(w.document.querySelector('main'),api,{id:'self'},w.document.querySelector('nav'),()=>{});
 await new Promise(r=>setTimeout(r,30));const avatar=w.document.querySelector('.tech-avatar');
 if(mode==='missing')assert.equal(avatar.textContent,'TW');else{assert.equal(avatar.querySelector('img')?.src,'blob:portrait-test');callbacks.forEach(fn=>fn('SIGNED_OUT',null));assert.equal(avatar.querySelector('img'),null);assert.deepEqual(revoked,['blob:portrait-test']);}
 dom.window.close();
}
(async()=>{await test('present');await test('missing');console.log('Private portrait, initials fallback and sign-out cleanup passed.')})().catch(e=>{console.error(e);process.exitCode=1});
