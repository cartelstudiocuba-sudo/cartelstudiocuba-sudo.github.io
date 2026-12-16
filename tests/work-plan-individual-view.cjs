const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../assets/work-plan.js'),'utf8');
const render=source.slice(source.indexOf('function renderStart(rows){'),source.indexOf('function renderStartList(){'));
function element(tag,text='',cls=''){return {tag,text,cls,children:[],dataset:{},attrs:{},style:{setProperty(){}},append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v},get childElementCount(){return this.children.length}}}
function run(person,manager=false){
 const stats=element('div'),data={},calls=[];
 const sandbox={stats,data,person,human:()=>"lunes, 7 de diciembre",chooseReportPerson:id=>assert.equal(id,'technical'),startFilter:'this_week',chiefPlan:()=>true,managerPlan:()=>manager,weeklyProgressD:()=>element('div','','plan-progress-d'),recurringTasks:()=>[{id:'series'}],globalTasks:()=>[{kind:'late'},{kind:'undated'}],tasksForKey:()=>[{id:'this-week'}],overdueTask:t=>t.kind==='late',undatedTask:t=>t.kind==='undated',today:()=> '2026-12-07',window:{CartelPlanTeam:{visiblePeople:()=>[{user_id:"technical"}],dailyTasks:()=>[{status:"done"},{status:"pending"}],renderGroups:(target,team,options)=>{assert.equal(options.daily,true);options.onOpen('technical');calls.push('team')}}},$:element,btn:(text,cls)=>element('button',text,cls),startMetricIcon:()=>element('svg'),animateMetricCount(){},renderStartList:()=>calls.push('list')};
 vm.runInNewContext(render+';renderStart([{status:"done"}]);',sandbox);
 return {children:stats.children,calls};
}
assert.deepEqual(run('').calls,['team']);
for(const manager of [false,true]){
 const items=run('',manager).children;
 assert.deepEqual(items.map(x=>x.cls),['plan-progress-d','plan-team-today','plan-team-grid']);
 assert.equal(items[1].children[1].text,'¿En qué trabaja mi equipo hoy?');
 assert.equal(items[1].children[3].text,'1 de 2 tareas completadas');
 assert.ok(!run('technical',manager).children.some(x=>x.cls==='plan-team-today'));
}
for(const p of ['chief','technical','operative']){
 const r=run(p);assert.deepEqual(r.calls,['list']);assert.equal(r.children.filter(x=>x.cls==='plan-stat plan-kpi-color').length,5);assert.equal(r.children.filter(x=>x.cls==='plan-team-grid').length,0);
 assert.deepEqual(r.children.filter(x=>x.cls==='plan-stat plan-kpi-color').map(x=>x.dataset.status),['this_week','upcoming','undated','recurring','done']);
 assert.ok(r.children.some(x=>x.cls==='plan-progress-d'));
}
assert.deepEqual(run('',true).calls,['team']);
for(const p of ['manager-person','administrator','chief-graphics','chief-audiovisual','indirect-worker']){
 const r=run(p,true);assert.deepEqual(r.calls,['list']);assert.equal(r.children.filter(x=>x.cls==='plan-stat plan-kpi-color').length,5);assert.equal(r.children.filter(x=>x.cls==='plan-team-grid').length,0);
}
console.log('Chief overview preserves team cards; individual selection uses only the five metrics including Próximas and Recurrentes; manager overview omits the general task list, while selected people retain it.');
// The real selector paints role first, full name second and an SVG for every role.
const selector=source.slice(source.indexOf('function personButton('),source.indexOf('async function load()'));
const fakeElement=(tag,text='',cls='')=>({...element(tag,text,cls),innerHTML:''});
const ctx={person:'',selectedDay:'2026-12-14',people:{classList:{contains:()=>true}},render(){ctx.rendered=true},$:fakeElement,btn:(text,cls,click)=>({...fakeElement('button',text,cls),click})};
vm.createContext(ctx);vm.runInContext(selector,ctx);
for(const [code,role,name] of [['manager_general','Manager General','Persona Gerente'],['administrador','Administrador','Persona Administradora'],['jefe_grafica','Jefe de Área (Dpto. Gráfica)','Persona Gráfica'],['jefe_audiovisuales','Jefe de Área (Dpto. Audiovisual)','Persona Audiovisual']]){
 const button=ctx.personButton(name,code,{role_code:code,role_title:role,full_name:name,is_self:code==='manager_general'});
 assert.deepEqual(button.children[1].children.map(n=>n.text),[role,name]);assert.match(button.children[0].innerHTML,/<svg/);
 button.click();assert.equal(ctx.person,code);assert.equal(ctx.selectedDay,'');assert.equal(ctx.rendered,true);
}
assert.match(ctx.personButton('Todos los planes','',null).children[0].innerHTML,/<svg/);
console.log('Role-first selectors show a distinct icon, full name and switch plans.');
