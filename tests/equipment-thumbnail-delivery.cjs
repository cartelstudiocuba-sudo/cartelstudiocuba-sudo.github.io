const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<main></main>',{url:'https://example.test/',runScripts:'outside-only'}),w=dom.window;
w.eval(fs.readFileSync(require('node:path').join(__dirname,'../assets/equipment-photos.js'),'utf8'));
const api=w.CartelEquipmentPhotos,thumb='data:image/jpeg;base64,AAAA',full='data:image/jpeg;base64,BBBB',calls=[],auth=[];
const rows=Array.from({length:55},(_,i)=>({id:String(i),updated_at:'v1',has_photo:true}));
let concurrent=0,maxConcurrent=0;
const stub={auth:{onAuthStateChange:fn=>auth.push(fn)},rpc:async(name,args)=>{
 calls.push([name,args]);
 if(name==='equipment_list_light')return {data:{items:rows.map(p=>({...p}))}};
 if(name==='equipment_thumbnails'){concurrent++;maxConcurrent=Math.max(maxConcurrent,concurrent);await new Promise(r=>setTimeout(r,10));concurrent--;return {data:args.p_ids.filter(id=>id!=='54').map(id=>({id,updated_at:'v1',photo:thumb}))};}
 if(name==='equipment_photos')return {data:args.p_ids.map(id=>({id,updated_at:'v1',photo:full}))};
 throw Error(name);
}};
(async()=>{
 const s=await api.snapshot(stub,null),loader=api.create(stub);
 const all=await Promise.all(s.items.map(p=>loader.getThumbnail(p)));
 assert.equal(all[0],thumb);assert.equal(all[54],full);
 assert.equal(calls.filter(x=>x[0]==='equipment_thumbnails').length,3);
 assert.equal(maxConcurrent,3);assert.equal(calls.filter(x=>x[0]==='equipment_photos').length,1);
 assert.equal(s.items[0].photo,undefined);assert.equal(s.items[0].photo_thumbnail,thumb);
 assert.equal(await loader.getThumbnail(s.items[0]),thumb);
 const img=w.document.createElement('img');loader.attach(img,s.items[0],false);assert.equal(img.src,thumb);
 const enlarged=w.document.createElement('img');loader.attach(enlarged,s.items[0],true);assert.equal(enlarged.src,thumb);await enlarged._equipmentLoad();assert.equal(enlarged.src,full);
 const fresh=await api.snapshot(stub,s);assert.equal(fresh.items[0].photo,full);assert.equal(fresh.items[1].photo_thumbnail,thumb);
 auth.forEach(fn=>fn('SIGNED_OUT'));await assert.rejects(loader.getThumbnail(fresh.items[1]),/Sesión finalizada/);
 console.log('Small thumbnails, parallel batching, caching, original-on-demand and fallback passed.');dom.window.close();
})().catch(e=>{console.error(e);dom.window.close();process.exitCode=1});
