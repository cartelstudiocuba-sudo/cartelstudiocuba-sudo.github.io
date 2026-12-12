const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../assets/work-plan.js'),'utf8');
const render=source.slice(source.indexOf('function renderStart(rows){'),source.indexOf('function renderStartList(){'));
function element(tag,text='',cls=''){return {tag,text,cls,children:[],dataset:{},attrs:{},style:{setProperty(){}},append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v},get childElementCount(){return this.children.length}}}
function run(person,manager=false){
 const stats=element('div'),data={},calls=[];
 const sandbox={stats,data,person,startFilter:'this_week',chiefPlan:()=>true,managerPlan:()=>manager,weeklyProgressD:()=>element('div','','plan-progress-d'),recurringTasks:()=>[{id:'series'}],globalTasks:()=>[{kind:'late'},{kind:'undated'}],tasksForKey:()=>[{id:'this-week'}],overdueTask:t=>t.kind==='late',undatedTask:t=>t.kind==='undated',today:()=> '2026-12-07',window:{CartelPlanTeam:{renderGroups:()=>calls.push('team')}},$:element,btn:(text,cls)=>element('button',text,cls),startMetricIcon:()=>element('svg'),animateMetricCount(){},renderStartList:()=>calls.push('list')};
 vm.runInNewContext(render+';renderStart([{status:"done"}]);',sandbox);
 return {children:stats.children,calls};
}
assert.deepEqual(run('').calls,['team','list']);
for(const p of ['chief','technical','operative']){
 const r=run(p);assert.deepEqual(r.calls,['list']);assert.equal(r.children.filter(x=>x.cls==='plan-stat plan-kpi-color').length,6);assert.equal(r.children.filter(x=>x.cls==='plan-team-grid').length,0);
 assert.deepEqual(r.children.filter(x=>x.cls==='plan-stat plan-kpi-color').map(x=>x.dataset.status),['this_week','late','upcoming','undated','recurring','done']);
 assert.ok(r.children.some(x=>x.cls==='plan-progress-d'));
}
assert.deepEqual(run('manager-person',true).calls,['team','list']);
console.log('Chief overview preserves team cards; individual selection uses only the six metrics including Próximas and Recurrentes; manager unaffected.');
