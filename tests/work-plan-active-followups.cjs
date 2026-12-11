const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('assets/work-plan.js','utf8'),ctx={};vm.createContext(ctx);
vm.runInContext(s.slice(s.indexOf('function activeEquipmentFollowups('),s.indexOf('function renderStartList()')),ctx);
const items=[{id:'tray',equipment_incident_id:'i',status:'pending',scheduled_on:'2026-12-25'},{id:'dispenser',equipment_incident_id:'i2',status:'pending',scheduled_on:'2026-12-24'},{id:'thermos',equipment_item_id:'p',status:'in_progress',scheduled_on:null},{id:'closed',equipment_item_id:'q',status:'done'},{id:'manual',status:'pending'},{id:'bar',status:'pending',bar_restock:true}];
ctx.items=items;ctx.visible=[items[2]];
assert.deepEqual(Array.from(vm.runInContext('activeEquipmentFollowups(items)',ctx),t=>t.id),['tray','dispenser','thermos']);
assert.deepEqual(Array.from(vm.runInContext('activeEquipmentFollowups(items,visible)',ctx),t=>t.id),['tray','dispenser']);
assert.match(s,/activeEquipmentFollowups\(globalTasks\(\),selected\)/);assert.match(s,/data\.global\|\|\[\]\)\]\.find\(t=>t\.id===requestedTask\)/);
console.log('Active linked tasks remain available independently of date filters, no duplicates, closed excluded');
