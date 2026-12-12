const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('assets/work-plan.js','utf8');
const items=[{id:'tray',equipment_incident_id:'i',status:'pending',scheduled_on:'2026-12-25'},{id:'late',equipment_incident_id:'i2',status:'pending',scheduled_on:'2026-12-10'},{id:'thermos',equipment_item_id:'p',status:'in_progress',scheduled_on:null},{id:'closed',equipment_item_id:'q',status:'done'},{id:'manual',status:'pending',scheduled_on:null}];
const ctx={globalTasks:()=>items.filter(t=>['pending','in_progress'].includes(t.status)),today:()=> '2026-12-11',monday:()=> '2026-12-07',shift:()=> '2026-12-13',filteredTasks:x=>x,overdueTask:t=>!!t.scheduled_on&&t.scheduled_on<'2026-12-11',undatedTask:t=>!t.scheduled_on,upcomingTask:t=>!!t.scheduled_on&&t.scheduled_on>'2026-12-13',visibleTasks:()=>items};vm.createContext(ctx);
vm.runInContext(s.slice(s.indexOf('function tasksForKey('),s.indexOf('function render(){')),ctx);
for(const [key,expected] of [['late',['late']],['undated',['thermos','manual']],['upcoming',['tray']],['global',['tray','late','thermos','manual']]])assert.deepEqual(Array.from(vm.runInContext('tasksForKey('+JSON.stringify(key)+')',ctx),t=>t.id),expected);
const list=s.slice(s.indexOf('function renderStartList(){'),s.indexOf('const historyFields='));
assert.doesNotMatch(list,/activeEquipmentFollowups|plan-active-followups/);assert.match(list,/appendTaskRows\(daily,selected/);assert.match(list,/openTaskList\('global'/);
console.log('Strict filters: overdue requires date; unscheduled and future stay in their views; all pending accessible separately');
