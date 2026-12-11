const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const repo=path.join(__dirname,'..'),w=new JSDOM(fs.readFileSync(path.join(repo,'equipamiento.html'),'utf8'),{url:'https://example.test/equipamiento.html',runScripts:'outside-only'}).window;
w.CartelLoad={createClient:()=>({auth:{onAuthStateChange(){}}})};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false};
const source=fs.readFileSync(path.join(repo,'assets/equipment.js'),'utf8').replace('void initialEquipmentLoad();\n})();','window.test={equipmentShelf,recordPosition};\n})();');
w.eval(fs.readFileSync('assets/incident-followup.js','utf8'));
w.eval(source);
const root=w.document.createElement('div');w.document.body.append(root);
let location='Almacén tecnológico';
const selector=w.test.equipmentShelf(root,'Gaveta 3 del clóset',()=>{},location,value=>{location=value});
const $=s=>root.querySelector(s),tabs=[...root.querySelectorAll('.equipment-position-tab')];
assert.deepEqual(tabs.map(t=>t.textContent.replace(/^[▤▦⋯]/,'')),['Estantes almacén','Clóset del almacén','Colgado pared almacén','Clóset de arte','Sin posición asignada']);
assert.equal(tabs[1].getAttribute('aria-pressed'),'true');
const grid=$('.warehouse-closet');
assert.equal(grid.querySelectorAll('[data-closet-kind=division]').length,6);
assert.equal(grid.querySelectorAll('[data-closet-kind=drawer]').length,6);
const slot=value=>grid.querySelector('[data-value="'+value+' del clóset"]');
assert.equal(slot('División F').style.gridColumn,'2 / 4');
for(const [i,letter] of [...'ABCD'].entries()){assert.equal(slot('División '+letter).style.gridColumn,'2');assert.equal(slot('División '+letter).style.gridRow,(2+i*6)+' / span 6');}
assert.equal(slot('División E').style.gridColumn,'3');
for(let i=1;i<=6;i++){assert.equal(slot('Gaveta '+i).style.gridColumn,'3');assert.equal(slot('Gaveta '+i).style.gridRow,(8+(i-1)*3)+' / span 3');}
assert.equal(slot('Gaveta 3').getAttribute('aria-pressed'),'true');
slot('División F').click();assert.equal(selector.input.value,'División F del clóset');assert.equal(slot('Gaveta 3').getAttribute('aria-pressed'),'false');
assert.equal(w.test.recordPosition(selector.input.value).value,'F');
const hooks=grid.querySelector('[data-closet-kind=hooks]');assert.equal(grid.querySelectorAll('[data-closet-kind=hooks]').length,1);assert.equal(hooks.style.gridColumn,'1');assert.equal(hooks.style.gridRow,'1 / 26');assert.equal(hooks.querySelectorAll('.warehouse-wall-hook').length,6);hooks.click();assert.equal(selector.input.value,'Ganchos del clóset');assert.equal(hooks.getAttribute('aria-pressed'),'true');assert.equal(slot('División F').getAttribute('aria-pressed'),'false');assert.equal(w.test.recordPosition(selector.input.value).value,'Ganchos');
const restore=w.document.createElement('div');w.test.equipmentShelf(restore,'Ganchos del clóset',()=>{},'Almacén tecnológico');assert.equal(restore.querySelector('[data-closet-kind=hooks]').getAttribute('aria-pressed'),'true');
tabs[0].click();assert.equal($('.equipment-position-grid button[data-value="A5"]')!==null,true);
assert.ok(tabs.every(t=>t.querySelector('.equipment-position-tab-icon svg')));
tabs[2].click();const wall=$('.warehouse-wall-map');assert.ok(wall);assert.equal(wall.querySelectorAll('button').length,6);
for(const zone of ['back','left','right','front']){const choice=wall.querySelector('[data-wall-zone="'+zone+'"]');choice.click();assert.equal(selector.input.value,choice.dataset.value);assert.equal(choice.getAttribute('aria-pressed'),'true');assert.equal(w.test.recordPosition(selector.input.value).label,'Pared del almacén');}
wall.querySelector('[data-wall-zone=floor]').click();assert.equal(selector.input.value,'Suelto en el almacén');
assert.equal(wall.querySelector('[data-wall-zone=none]'),null);tabs[4].click();assert.equal(selector.input.value,'');assert.equal(tabs[4].getAttribute('aria-pressed'),'true');assert.equal($('.equipment-position-panel').hidden,true);
for(const value of ['Colgado en la pared','Suelto en el almacén','Colgado en pared izquierda del almacén']){const legacyRoot=w.document.createElement('div');w.test.equipmentShelf(legacyRoot,value,()=>{},'Almacén tecnológico');assert.equal(legacyRoot.querySelector('.warehouse-wall-map [aria-pressed=true]').dataset.value,value);}

tabs[3].click();assert.equal(location,'Clóset de arte');assert.equal(selector.input.value,'');assert.equal(root.querySelectorAll('.equipment-position-tab').length,5);assert.equal(root.querySelectorAll('.art-closet .equipment-position-button').length,5);
assert.equal(tabs[3].getAttribute('aria-pressed'),'true');
const artD=$('.art-closet [data-value="División D del clóset"]');artD.click();assert.equal(selector.input.value,'División D del clóset');
const artHooks=$('.art-closet [data-closet-kind=hooks]');assert.equal(artHooks.style.gridColumn,'1');assert.equal(artHooks.style.gridRow,'1 / 5');assert.equal(artHooks.querySelectorAll('.warehouse-wall-hook').length,6);assert.equal(artD.style.gridColumn,'2');assert.equal(artD.style.gridRow,'4');artHooks.click();assert.equal(selector.input.value,'Ganchos del clóset de arte');assert.equal(artHooks.getAttribute('aria-pressed'),'true');assert.equal(artD.getAttribute('aria-pressed'),'false');assert.equal(w.test.recordPosition(selector.input.value).label,'Clóset de arte');
const artHookRoot=w.document.createElement('div');w.test.equipmentShelf(artHookRoot,'Ganchos del clóset de arte',()=>{},'Clóset de arte');assert.equal(artHookRoot.querySelector('.art-closet [data-closet-kind=hooks]').getAttribute('aria-pressed'),'true');
tabs[1].click();assert.equal(location,'Almacén tecnológico');assert.equal(selector.input.value,'');assert.equal($('.warehouse-closet.art-closet'),null);
selector.setLocation('Clóset de arte');assert.equal(root.querySelectorAll('.art-closet .equipment-position-button').length,5);
const artRoot=w.document.createElement('div');w.test.equipmentShelf(artRoot,'División B del clóset',()=>{},'Clóset de arte');
assert.equal(artRoot.querySelector('.art-closet [data-value="División B del clóset"]').getAttribute('aria-pressed'),'true');
console.log('Unified closet: 13 accessible positions including a single hook zone, proper layout and selection, existing shelves and art closet location selection verified.');w.close();
