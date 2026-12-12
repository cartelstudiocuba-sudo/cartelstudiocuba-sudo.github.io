const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM(fs.readFileSync('equipamiento.html','utf8'),{url:'https://example.test/equipamiento.html',runScripts:'outside-only'}).window;
 const rpcCalls=[];w.CartelLoad={createClient:()=>({auth:{onAuthStateChange(){}},rpc:async(name,args)=>{rpcCalls.push({name,args});return {data:null}}})};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 w.URL.createObjectURL=()=> 'blob:fixture';w.URL.revokeObjectURL=()=>{};
 w.eval(fs.readFileSync('assets/incident-followup.js','utf8'));
 const source=fs.readFileSync('assets/equipment.js','utf8').replace('void initialEquipmentLoad();\n})();','window.test={setData(v){data=v;},editItem,epoch:()=>dialogEpoch,stubCompression(){shrinkPhoto=async f=>f;}};\n})();');
 w.eval(source);w.test.stubCompression();w.test.setData({caps:{manage:true},items:[],containers:[],kits:[],orders:[],movements:[],incidents:[]});
 const d=w.document,$=s=>d.querySelector(s),wait=()=>new Promise(r=>setTimeout(r,30));await w.test.editItem();
 const editor=$('#editor'),epoch=w.test.epoch(),name=$('[name=name]'),code=$('[name=code]'),brand=$('[name=brand_model]'),gallery=$('.equipment-identity-photo input[type=file]:not([capture])'),camera=$('.equipment-identity-photo input[capture]'),preview=$('.equipment-photo-preview');
 name.value='Equipo de prueba';brand.value='Marca ficticia';$('[data-value="Cámara"]').click();
 const initialCode=code.value,initialCategory=$('[name=category]').value;
 const pickerCancel=input=>input.dispatchEvent(new w.Event('cancel',{bubbles:true,cancelable:false}));
 pickerCancel(gallery);assert.equal(editor.open,true);assert.equal(w.test.epoch(),epoch);assert.equal(name.value,'Equipo de prueba');assert.equal(brand.value,'Marca ficticia');assert.equal(code.value,initialCode);assert.equal($('[name=category]').value,initialCategory);assert.equal($('.equipment-first-step').hidden,false);assert.equal(preview.hidden,true);
 pickerCancel(camera);assert.equal(editor.open,true);
 const file=new w.File([new Uint8Array([255,216,255,217])],'fixture.jpg',{type:'image/jpeg'});Object.defineProperty(gallery,'files',{configurable:true,value:[file]});gallery.dispatchEvent(new w.Event('change',{bubbles:true}));await wait();assert.equal(preview.hidden,false);assert.match(preview.src,/^data:image\/jpeg;base64,/);const previous=preview.src;
 Object.defineProperty(gallery,'files',{configurable:true,value:[]});pickerCancel(gallery);assert.equal(editor.open,true);assert.equal(w.test.epoch(),epoch);assert.equal(preview.src,previous);assert.equal(name.value,'Equipo de prueba');
 // Retry with a different photo; draft and previously populated fields survive.
 const file2=new w.File([new Uint8Array([255,216,1,255,217])],'fixture2.jpg',{type:'image/jpeg'});Object.defineProperty(gallery,'files',{configurable:true,value:[file2]});gallery.dispatchEvent(new w.Event('change',{bubbles:true}));await wait();assert.notEqual(preview.src,previous);assert.equal(editor.open,true);
 $('.equipment-wizard-next').click();assert.equal($('.equipment-storage').hidden,false);assert.equal(name.value,'Equipo de prueba');assert.equal(rpcCalls.length,0);
 // Native cancellation directly on the editor still closes it intentionally.
 editor.dispatchEvent(new w.Event('cancel',{cancelable:true}));assert.equal(editor.open,false);assert.equal(w.test.epoch(),epoch+1);
 await w.test.editItem();$('#cancel').click();assert.equal(editor.open,false);
 console.log('Gallery and camera cancellation preserve draft, selected photo, retry, and progress; editor cancellation still works');w.close();
})().catch(e=>{console.error(e);process.exit(1)});
