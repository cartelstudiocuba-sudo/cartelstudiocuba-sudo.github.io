const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const repo=path.join(__dirname,'..');
const w=new JSDOM(fs.readFileSync(path.join(repo,'equipamiento.html'),'utf8'),{url:'https://example.test/equipamiento.html',runScripts:'outside-only'}).window;
w.CartelLoad={createClient:()=>({auth:{onAuthStateChange(){}}})};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false};
const source=fs.readFileSync(path.join(repo,'assets/equipment.js'),'utf8').replace('void initialEquipmentLoad();\n})();','window.test={setData(v){data=v;},editItem,equipmentPositions,recordPosition,validateAll:()=>activeEquipmentWizard.validateAll()};\n})();');
w.eval(source);
const p={id:'main',name:'Cámara',code:'EQ-0001',quantity:1,on_hand:1,retired:0,condition:'good',category:'Cámara',location:'Almacén tecnológico',shelf:'A5'};
w.test.setData({caps:{manage:true},items:[p],containers:[],kits:[],orders:[],movements:[],incidents:[]});
(async()=>{
 await w.test.editItem();
 const $=s=>w.document.querySelector(s);
 const name=$('[name=name]'),next=$('.equipment-wizard-next'),category=$('.equipment-category-grid');
 next.click();
 assert.equal(name.getAttribute('aria-invalid'),'true');
 assert.equal(category.getAttribute('aria-invalid'),'true');
 assert.ok($('#form-error').textContent.includes('categoría'));
 assert.ok(w.document.getElementById(name.dataset.validationMessage).textContent.includes('nombre'));
 name.value='Cable';name.dispatchEvent(new w.Event('input',{bubbles:true}));
 assert.equal(name.hasAttribute('aria-invalid'),false);
 $('[data-value="Cámara"]').click();
 assert.equal(category.hasAttribute('aria-invalid'),false);
 $('.equipment-accessory-switch input').click();
 next.click();
 assert.match($('#form-error').textContent,/principal/);
 assert.equal($('.equipment-accessory-panel .equipment-choice').getAttribute('aria-invalid'),'true');
 $('.equipment-accessory-switch input').click();
 next.click();
 assert.equal($('.equipment-storage').hidden,false);
 for(const letter of 'ABCDEFGH'){
   const value=letter+'5';
   assert.ok(w.test.equipmentPositions[0][1].includes(value));
   assert.ok($('.equipment-position-grid button[data-value="'+value+'"]'));
   assert.equal(w.test.recordPosition(value).label,'Estante');
 }
 $('.equipment-position-grid button[data-value="A5"]').click();
 assert.equal($('[name=shelf]').value,'A5');
 assert.equal(w.test.validateAll(),true);
 // Validation at the final step must still find an invalid identity field.
 name.value='';assert.equal(w.test.validateAll(),false);assert.equal($('.equipment-first-step').hidden,false);
 assert.equal(name.getAttribute('aria-invalid'),'true');
 console.log('Required messages, cross-step focus, and shelf level 5: OK');w.close();
})().catch(e=>{console.error(e);w.close();process.exitCode=1});
