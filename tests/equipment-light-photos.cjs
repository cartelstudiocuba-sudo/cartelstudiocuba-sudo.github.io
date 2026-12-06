const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<main></main>',{url:'https://example.test/',runScripts:'outside-only'}),w=dom.window;
w.eval(fs.readFileSync(require('node:path').join(__dirname,'../assets/equipment-photos.js'),'utf8'));
const api=w.CartelEquipmentPhotos,src='data:image/jpeg;base64,AAAA',calls=[],auth=[];
const rows=Array.from({length:12},(_,i)=>({id:String(i),updated_at:'v1',has_photo:true}));
const stub={auth:{onAuthStateChange(fn){auth.push(fn)}},rpc:async(name,args)=>{
 calls.push([name,args]);
 if(name==='equipment_list_light')return {data:{items:rows.map(p=>({...p}))}};
 if(name==='equipment_photos')return {data:args.p_ids.map(id=>({id,updated_at:'v1',photo:src}))};
 throw Error(name);
}};
(async()=>{
 const s=await api.snapshot(stub,null);assert.equal(s.items.length,12);assert.equal(calls.length,1);assert.equal(s.items[0].photo,undefined);
 const loader=api.create(stub);
 const a=s.items[0];assert.equal(await Promise.all([loader.get(a),loader.get(a)]).then(x=>x[0]),src);
 assert.equal(calls.filter(x=>x[0]==='equipment_photos').length,1);
 assert.equal(a.photo,src);
 const reload=await api.snapshot(stub,s);assert.equal(reload.items[0].photo,src);assert.equal(reload.items[1].photo,undefined);
 const photos=await Promise.all(reload.items.slice(1).map(p=>loader.get(p)));assert.equal(photos.length,11);
 assert.ok(calls.filter(x=>x[0]==='equipment_photos').every(x=>x[1].p_ids.length<=8));
 const visible={id:'0',updated_at:'v1',has_photo:true},img=w.document.createElement('img');loader.attach(img,visible);await img._equipmentLoad();assert.equal(img.src,src);
 const stale={id:'0',updated_at:'v2',has_photo:true};await assert.rejects(loader.get(stale),/cambió/);
 auth.forEach(fn=>fn('SIGNED_OUT'));await assert.rejects(loader.get(a),/Sesión finalizada/);
 const fallback=await api.snapshot({rpc:async name=>name==='equipment_list_light'?{error:{code:'PGRST202'}}:{data:{items:[{id:'x',photo:src}]}}},null);assert.equal(fallback.items[0].photo,src);
 console.log('Light metadata, batching, deduplication, version guard, photo attachment, fallback and session cleanup passed.');dom.window.close();
})().catch(e=>{console.error(e);dom.window.close();process.exitCode=1});
