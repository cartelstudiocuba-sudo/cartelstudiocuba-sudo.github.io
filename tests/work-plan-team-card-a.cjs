const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../assets/work-plan-team.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../assets/work-plan-team.css'),'utf8');
function node(tag){const n={tag,children:[],dataset:{},attrs:{},css:{},classes:new Set(),append(...kids){this.children.push(...kids)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v}};n.style={setProperty(k,v){n.css[k]=v}};n.classList={add(k){n.classes.add(k)},toggle(k,b){if(b)n.classes.add(k);else n.classes.delete(k)}};return n}
const ctx={window:{},document:{createElement:node},Intl,Date};vm.runInNewContext(src,ctx);
const api=ctx.window.CartelPlanTeam,root=node('div'),date='2026-12-14';
const people=[
 {user_id:'mg',role_code:'manager_general',role_title:'Manager General',full_name:'Arantxa prueba',is_self:true},
 {user_id:'admin',role_code:'administrador',role_title:'Administrador',full_name:'Emmanuel prueba',can_manage:true},
 {user_id:'graphics',role_code:'jefe_grafica',role_title:'Jefe de Área (Dpto. Gráfica)',full_name:'Daniela prueba',can_manage:true},
 {user_id:'av',role_code:'jefe_audiovisuales',role_title:'Jefe de Área (Dpto. Audiovisual)',full_name:'Alejandro prueba',can_manage:true},
 {user_id:'tech',role_code:'gestor_tecnico',role_title:'Gestor Técnico',full_name:'Técnico prueba',can_manage:false}
];
const all=people.flatMap(p=>[date,'2026-12-13','2026-12-24',null].map((scheduled_on,i)=>({id:p.user_id+i,worker_id:p.user_id,scheduled_on,status:'pending'})));
const data={viewer_role:'manager_general',people,global:all,tasks:[],recurring:[]},calls=[];
api.renderGroups(root,data,{date,onSelect:(id,key)=>calls.push([id,key]),onOpen:id=>calls.push([id,'open'])});
assert.equal(root.css['--team-columns'],'4');assert.equal(root.css['--team-mobile-columns'],'2');
assert.equal(root.children.filter(n=>n.className==='plan-team-card').length,4);
for(const [i,card] of root.children.slice(0,4).entries()){
 const [head,grid]=card.children;
 assert.match(head.children[0].innerHTML,/<svg/);assert.equal(head.children[1].children[1].textContent,people[i].full_name);
 assert.equal(grid.children.length,5);assert.deepEqual(grid.children.map(b=>b.children[0].children[1].textContent),['2','1','1','0','0']);
 for(const b of grid.children){assert.match(b.children[0].children[0].innerHTML,/<svg/);b.onclick();}
 head.children[2].onclick();
 assert.deepEqual(calls.slice(-6).map(x=>x[1]),['this_week','upcoming','undated','recurring','done','open']);
 assert.ok(calls.slice(-6).every(x=>x[0]===people[i].user_id));
}
assert.equal(root.children.length,4);assert.equal(root.children.some(n=>n.className==='plan-team-indirect'),false);
assert.match(css,/grid-template-columns:repeat\(var\(--team-columns,4\),minmax\(0,1fr\)\)/);
assert.match(css,/\.plan-team-grid-a \.plan-team-metrics\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
assert.match(css,/\.plan-team-grid-a \.plan-team-metric\{[^}]*border:0[^}]*background:none/);
console.log('Concept A: four role cards, five unboxed clickable metrics per worker, no redundant team consultation block and open-plan action.');
const exampleDay={...data,global:[...all,{id:'extra1',worker_id:'mg',scheduled_on:date,status:'pending',priority:'urgent',title:'Urgente hoy',repeat_missed:3},{id:'extra2',worker_id:'mg',scheduled_on:date,status:'cancelled',title:'No mostrar'},{id:'extra3',worker_id:'mg',scheduled_on:'2026-12-15',status:'pending',title:'Mañana'}],tasks:[{id:'extra1',worker_id:'mg',scheduled_on:date,status:'pending',priority:'urgent',title:'Urgente hoy',repeat_missed:3},{id:'done1',worker_id:'mg',scheduled_on:date,status:'done',priority:'high',title:'Completada hoy'}]};
const taskCalls=[];
api.renderGroups(root,exampleDay,{date,daily:true,onOpen:id=>calls.push([id,'open']),onTask:(task,worker)=>taskCalls.push([task.id,worker.user_id])});
assert.ok(root.classes.has('plan-team-grid-b-daily'));assert.equal(root.children.length,4);
const mg=root.children[0];assert.equal(mg.children[0].children[2].textContent,'Hoy · 3');
assert.equal(mg.children[1].className,'plan-team-day-list');
assert.doesNotMatch(mg.children[1].children[0].title,/frecuencia|retraso/);
assert.deepEqual(mg.children[1].children.map(n=>n.dataset.status),['pending','pending','done']);
assert.deepEqual(mg.children[1].children.map(n=>n.children[1].textContent).filter(Boolean),['Urgente hoy','Completada hoy']);
mg.children[1].children[0].onclick();assert.deepEqual(taskCalls,[['extra1','mg']]);
console.log('Concept B: daily scheduled tasks only, deduplicated, ordered by status and priority, completed state retained, direct task opening.');
