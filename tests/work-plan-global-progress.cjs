const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../assets/work-plan.js'),'utf8');
const progress=source.slice(source.indexOf('function weeklyProgressCounts('),source.indexOf('function renderStart(rows)'));
function el(tag,text='',cls=''){return {tag,text,cls,children:[],dataset:{},attrs:{},style:{},append(...kids){this.children.push(...kids)},setAttribute(k,v){this.attrs[k]=v}}}
const own={id:'own',worker_id:'a',scheduled_on:'2026-12-14',status:'pending',priority:'normal'},indirect={id:'indirect',worker_id:'b',scheduled_on:'2026-12-15',status:'done',priority:'high'},old={id:'old',worker_id:'b',scheduled_on:'2026-12-08',status:'in_progress',priority:'urgent'},undated={id:'undated',worker_id:'b',scheduled_on:null,status:'pending'};
const ctx={data:{tasks:[own,indirect],global:[own,old,undated]},person:'',managerPlan:()=>true,globalTasks:()=>[own],week:'2026-12-14',shift:()=> '2026-12-20',$:el,animateMetricCount(){}};
ctx.window={};ctx.today=()=>ctx.week;ctx.monday=()=>ctx.week;ctx.selectedWorker=t=>t.worker_id===ctx.person;
vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/work-plan-team.js'),'utf8'),ctx);vm.runInContext(progress,ctx);
const all=ctx.weeklyProgressD([own]);assert.equal(all.children[0].children[0].text,'Avance global del plan de trabajo');assert.match(all.children[0].children[1].text,/1 de 3 completadas/);
ctx.person='a';const one=ctx.weeklyProgressD([own]);assert.equal(one.children[0].children[0].text,'Avance semanal');assert.match(one.children[0].children[1].text,/0 de 1 completadas/);
console.log('Global graphic counts all scoped plans, including indirect workers; individual graphic remains scoped.');
