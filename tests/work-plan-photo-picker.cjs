const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM('<form></form>',{runScripts:'outside-only'}).window,d=w.document;
 w.$=(tag,text='',cls='')=>Object.assign(d.createElement(tag),{textContent:text,className:cls});
 w.btn=(text,cls,fn)=>Object.assign(w.$('button',text,cls),{type:'button',onclick:fn});
 w.busy=false;const jpeg='data:image/jpeg;base64,/9j/AAAA';
 const js=fs.readFileSync('assets/work-plan.js','utf8');w.eval(js.slice(js.indexOf('function mountTaskReferencePicker('),js.indexOf('function edit(task){')));
 let finish;w.prepareTaskReferencePhoto=()=>new Promise(resolve=>finish=resolve);
 const form=d.querySelector('form'),picker=w.mountTaskReferencePicker(form),inputs=form.querySelectorAll('input[type=file]');assert.equal(inputs.length,2);assert.equal(inputs[1].getAttribute('capture'),'environment');
 assert.equal(await picker.read(),null);Object.defineProperty(inputs[0],'files',{value:[new w.File(['x'],'test.jpg',{type:'image/jpeg'})]});inputs[0].onchange();const read=picker.read();finish(jpeg);assert.equal(await read,jpeg);assert.equal(form.querySelector('img').src,jpeg);assert.equal(form.querySelector('img').hidden,false);
 [...form.querySelectorAll('button')].find(b=>b.textContent.includes('Quitar')).click();assert.equal(await picker.read(),null);assert.equal(form.querySelector('img').hidden,true);
 w.prepareTaskReferencePhoto=async()=>{throw Error('Imagen inválida')};inputs[0].onchange();await assert.rejects(picker.read(),/Imagen inválida/);
 [...form.querySelectorAll('button')].find(b=>b.textContent.includes('Quitar')).click();assert.equal(await picker.read(),null);
 // Creating a manual task passes the optional image with the task settings.
 assert.match(js,/const reference=task\?null:mountTaskReferencePicker\(form\)/);assert.match(js,/if\(!task\)return rpc\('work_plan_create_configured',\{\.\.\.args,p_photo:photo,p_requirement:/);
 console.log('Photo picker: gallery, camera, preparation, preview, clear and validation passed');w.close();
})().catch(e=>{console.error(e);process.exit(1)});
