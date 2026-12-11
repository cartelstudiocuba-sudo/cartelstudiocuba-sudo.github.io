(()=>{'use strict';
const valid=s=>typeof s==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const has=p=>!!p&&(valid(p.photo)||p.has_photo===true);
async function snapshot(client,previous){
 let r=await client.rpc('equipment_list_light');
 if(r.error&&(r.error.code==='57014'||/statement timeout/i.test(r.error.message||''))){
  await new Promise(resolve=>setTimeout(resolve,400));r=await client.rpc('equipment_list_light');
 }
 if(r.error)throw r.error;
 if(!Array.isArray(r.data?.items))throw Error('Inventario no disponible.');
 const old=new Map((previous?.items||[]).map(p=>[p.id,p]));
 for(const p of r.data.items){const cached=old.get(p.id);if(p.has_photo&&p.updated_at&&cached?.updated_at===p.updated_at){if(valid(cached.photo))p.photo=cached.photo;if(valid(cached.photo_thumbnail))p.photo_thumbnail=cached.photo_thumbnail;}}
 return r.data;
}
function create(client){
 let active=true,scheduled=false,running=false,epoch=0,userId=null;const cache=new Map(),queue=[],thumbCache=new Map(),thumbQueue=[];let thumbScheduled=false,thumbRunning=0;
 function clear(){active=false;epoch++;for(const e of queue.splice(0))e.reject(Error('Sesión finalizada.'));cache.clear();for(const e of thumbQueue.splice(0))e.reject(Error('Sesión finalizada.'));thumbCache.clear();}
 client.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id;if(event==='SIGNED_OUT'||(userId&&next&&userId!==next))clear();else if(next)userId=next;});
 function schedule(){if(scheduled||running||!active)return;scheduled=true;setTimeout(flush,12);}
 async function flush(){
  scheduled=false;if(running||!active||!queue.length)return;running=true;const token=epoch,batch=queue.splice(0,8);
  try{
   const {data,error}=await client.rpc('equipment_photos',{p_ids:[...new Set(batch.map(e=>e.id))]});
   if(error)throw error;if(!active||token!==epoch)throw Error('Sesión finalizada.');
   const rows=new Map((Array.isArray(data)?data:[]).map(r=>[r.id,r]));
   for(const e of batch){const r=rows.get(e.id);if(!r||e.version!==r.updated_at||!valid(r.photo)){cache.delete(e.key);e.reject(Error('La fotografía cambió o no está disponible. Actualiza el inventario.'));}else e.resolve(r.photo);}
  }catch(err){for(const e of batch){cache.delete(e.key);e.reject(err);}}
  finally{running=false;if(queue.length)schedule();}
 }
 function get(p){
  if(!active)return Promise.reject(Error('Sesión finalizada.'));
  if(valid(p?.photo))return Promise.resolve(p.photo);
  if(!has(p))return Promise.resolve('');
  const key=p.id+'|'+p.updated_at;
  if(!cache.has(key)){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});cache.set(key,promise);queue.push({key,id:p.id,version:p.updated_at,resolve,reject});schedule();}
  return cache.get(key).then(src=>{if(!active)throw Error('Sesión finalizada.');p.photo=src;return src;});
 }
 function scheduleThumbnails(){
  if(thumbScheduled||thumbRunning>=3||!active||!thumbQueue.length)return;
  thumbScheduled=true;setTimeout(()=>{thumbScheduled=false;while(active&&thumbRunning<3&&thumbQueue.length)void flushThumbnails();},8);
 }
 async function flushThumbnails(){
  const token=epoch,batch=thumbQueue.splice(0,24);thumbRunning++;
  try{
   const {data,error}=await client.rpc('equipment_thumbnails',{p_ids:batch.map(e=>e.id)});
   if(error)throw error;if(!active||token!==epoch)throw Error('Sesión finalizada.');
   const rows=new Map((Array.isArray(data)?data:[]).map(r=>[r.id,r]));
   for(const e of batch){const row=rows.get(e.id);if(row&&e.version===row.updated_at&&valid(row.photo))e.resolve(row.photo);else{thumbCache.delete(e.key);e.resolve('');}}
  }catch(error){for(const e of batch){thumbCache.delete(e.key);if(!active||token!==epoch)e.reject(Error('Sesión finalizada.'));else e.resolve('');}}
  finally{thumbRunning--;scheduleThumbnails();}
 }
 function getThumbnail(p){
  if(!active)return Promise.reject(Error('Sesión finalizada.'));
  if(valid(p?.photo_thumbnail))return Promise.resolve(p.photo_thumbnail);
  if(valid(p?.photo))return Promise.resolve(p.photo);
  if(!has(p))return Promise.resolve('');
  const key=p.id+'|'+p.updated_at;
  if(!thumbCache.has(key)){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});thumbCache.set(key,promise);thumbQueue.push({key,id:p.id,version:p.updated_at,resolve,reject});scheduleThumbnails();}
  return thumbCache.get(key).then(src=>{if(!active)throw Error('Sesión finalizada.');if(src){p.photo_thumbnail=src;return src;}return get(p);});
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries)if(!entry.target.isConnected)observer.unobserve(entry.target);else if(entry.isIntersecting){observer.unobserve(entry.target);void entry.target._equipmentLoad?.().catch(()=>{});}}, {rootMargin:'350px'}):null;
 function attach(image,p,full=true){
  if(valid(p?.photo)){image.src=p.photo;return;}
  if(valid(p?.photo_thumbnail)){image.src=p.photo_thumbnail;if(!full)return;}
  let pending=null;image._equipmentLoad=()=>{observer?.unobserve(image);if(!pending)pending=(full?get(p):getThumbnail(p)).then(src=>{if(src)image.src=src;return src;}).catch(err=>{pending=null;throw err;});return pending;};
  if(observer)requestAnimationFrame(()=>{if(image.isConnected&&!pending)observer.observe(image);});else void image._equipmentLoad().catch(()=>{});
 }
 return {get,getThumbnail,attach};
}
window.CartelEquipmentPhotos={has,valid,snapshot,create};
})();
