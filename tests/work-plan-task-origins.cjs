const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('assets/work-plan.js','utf8');
const start=s.indexOf('const taskOrigins='),end=s.indexOf('function inlineTask(t,compact=false)');
function element(){return {dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v}}}
const ctx={ $:element};vm.createContext(ctx);vm.runInContext(s.slice(start,end),ctx);
const examples=[
 [{title:'Reparar un equipo'},'manual','Tarea manual'],
 [{bar_restock:true,title:'Abastecer productos del bar'},'bar','Abastecimiento del bar'],
 [{equipment_incident_id:'i',title:'Gestionar reparación · cámara'},'equipment','Equipamiento e incidencias'],
 [{equipment_incident_id:'i',title:'Gestionar recuperación del importe · cámara'},'finance','Finanzas · reposición económica'],
 [{task_source:'finance'},'finance','Finanzas · reposición económica'],
 [{title:'Gestionar recuperación del importe · manual'},'manual','Tarea manual']
];
for(const [t,expected,label] of examples){ctx.t=t;const icon=vm.runInContext('taskOriginIcon(t)',ctx);assert.equal(icon.dataset.origin,expected);assert.equal(icon.attrs['aria-label'],label);assert.match(icon.innerHTML,/<svg/);}
assert.match(s,/open.append\(taskOriginIcon\(t\),text/);assert.match(s,/toggle.append\(taskOriginIcon\(t\),summary/);
console.log('Task origins: manual, bar, equipment and finance; no manual title guessing; accessible icons');
