const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{const w=new JSDOM(fs.readFileSync('equipamiento.html','utf8'),{url:'https://example.test/equipamiento.html',runScripts:'outside-only'}).window;
w.CartelLoad={createClient:()=>({auth:{onAuthStateChange(){}}})};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
let revoked=0,dims=[],encodes=0;w.URL.createObjectURL=()=> 'blob:test';w.URL.revokeObjectURL=()=>revoked++;
w.Image=class{constructor(){this.naturalWidth=3000;this.naturalHeight=2000;}set src(v){queueMicrotask(()=>this.onload());}};
w.HTMLCanvasElement.prototype.getContext=function(){return{fillRect(){},drawImage(img,x,y,width,height){dims.push([width,height]);}}};
w.HTMLCanvasElement.prototype.toBlob=function(cb,type,quality){encodes++;const bytes=quality>.8?300*1024:100*1024;setTimeout(()=>cb(new w.Blob([new Uint8Array(bytes)],{type})),0)};
w.eval(fs.readFileSync('assets/incident-followup.js','utf8'));
w.eval(fs.readFileSync('assets/equipment.js','utf8').replace('void initialEquipmentLoad();\n})();','window.test={incidentEvidenceInput,compressIncidentEvidence};\n})();'));
const doc=w.document,root=doc.createElement('div'),list=[];doc.body.append(root);w.test.incidentEvidenceInput(root,list);
const gallery=root.querySelector('[aria-label="Seleccionar fotografías de evidencia"]'),camera=root.querySelector('[aria-label="Tomar fotografía de evidencia"]');
assert.equal(gallery.multiple,true);assert.equal(camera.getAttribute('capture'),'environment');assert.equal(camera.accept,'image/*');
const f=name=>new w.File([new Uint8Array(1024*1024)],name,{type:'image/jpeg'});
function choose(input,files){Object.defineProperty(input,'files',{configurable:true,value:files});input.dispatchEvent(new w.Event('change'));}
async function settle(){for(let j=0;j<100;j++){if(gallery.checkValidity())return;await new Promise(r=>setTimeout(r,10));}throw Error('No terminó compresión');}
choose(gallery,[f('a.jpg'),f('b.jpg')]);assert.equal(gallery.checkValidity(),false);await settle();assert.equal(list.length,2);assert.equal(root.querySelectorAll('.incident-evidence-card').length,2);assert.deepEqual(dims[0],[1600,1067]);assert.ok(list.every(x=>x.content.startsWith('data:image/jpeg;base64,')&&x.content.length<280000));assert.equal(encodes,4);assert.equal(revoked,2);
choose(camera,[f('captura.jpg')]);await settle();assert.equal(list.length,3);assert.equal(list[2].filename,'captura.jpg');
root.querySelector('[aria-label="Quitar foto 2"]').click();assert.equal(list.length,2);
choose(gallery,[f('c.jpg'),f('d.jpg'),f('e.jpg'),f('f.jpg')]);assert.equal(list.length,2);assert.match(root.textContent,/3 fotografía/);
choose(gallery,[f('c.jpg'),f('d.jpg'),f('e.jpg')]);await settle();assert.equal(list.length,5);assert.ok([...root.querySelectorAll('.incident-evidence-actions button')].every(b=>b.disabled));
const second=doc.createElement('div');doc.body.append(second);w.test.incidentEvidenceInput(second,list);assert.equal(second.querySelectorAll('.incident-evidence-card').length,5);
console.log('Galería múltiple, cámara acumulativa, compresión, aspecto, límite, eliminación y borrador persistente OK');w.close();
})().catch(e=>{console.error(e);process.exit(1)});
