const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const repo=path.join(__dirname,'..'),w=new JSDOM(fs.readFileSync(path.join(repo,'equipamiento.html'),'utf8'),{url:'https://example.test/equipamiento.html',runScripts:'outside-only'}).window;
w.CartelLoad={createClient:()=>({auth:{onAuthStateChange(){}}})};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false};
const source=fs.readFileSync(path.join(repo,'assets/equipment.js'),'utf8').replace('void initialEquipmentLoad();\n})();','window.test={equipmentShelf,recordPosition};\n})();');
w.eval(source);
const root=w.document.createElement('div');w.document.body.append(root);
const selector=w.test.equipmentShelf(root,'Gaveta 3 del clóset',()=>{},'Almacén tecnológico');
const $=s=>root.querySelector(s),tabs=[...root.querySelectorAll('.equipment-position-tab')];
assert.deepEqual(tabs.map(t=>t.textContent.replace(/^[▤▦⋯]/,'')),['Estantes','Clóset del almacén','Otros']);
assert.equal(tabs[1].getAttribute('aria-pressed'),'true');
const grid=$('.warehouse-closet');
assert.equal(grid.querySelectorAll('[data-closet-kind=division]').length,6);
assert.equal(grid.querySelectorAll('[data-closet-kind=drawer]').length,6);
const slot=value=>grid.querySelector('[data-value="'+value+' del clóset"]');
assert.equal(slot('División F').style.gridColumn,'1 / 3');
for(const [i,letter] of [...'ABCD'].entries()){assert.equal(slot('División '+letter).style.gridColumn,'1');assert.equal(slot('División '+letter).style.gridRow,(2+i*6)+' / span 6');}
assert.equal(slot('División E').style.gridColumn,'2');
for(let i=1;i<=6;i++){assert.equal(slot('Gaveta '+i).style.gridColumn,'2');assert.equal(slot('Gaveta '+i).style.gridRow,(8+(i-1)*3)+' / span 3');}
assert.equal(slot('Gaveta 3').getAttribute('aria-pressed'),'true');
slot('División F').click();assert.equal(selector.input.value,'División F del clóset');assert.equal(slot('Gaveta 3').getAttribute('aria-pressed'),'false');
assert.equal(w.test.recordPosition(selector.input.value).value,'F');
tabs[0].click();assert.equal($('.equipment-position-grid button[data-value="A5"]')!==null,true);
selector.setLocation('Clóset de arte');assert.equal(root.querySelectorAll('.equipment-position-tab').length,1);assert.equal(root.querySelectorAll('.divisions .equipment-position-button').length,4);
console.log('Unified closet: 12 accessible positions, proper layout and selection, existing shelves and art closet preserved.');w.close();
