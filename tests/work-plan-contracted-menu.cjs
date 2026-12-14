const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../assets/work-plan.js'),'utf8');
const menu=src.slice(src.indexOf('const reportManagerRoles='),src.indexOf('function personButton('));
function el(tag,text='',cls=''){return {tag,text,cls,children:[],attrs:{},dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},isConnected:true,append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v},getBoundingClientRect(){return {left:200,right:400,width:200,top:100,bottom:160}},remove(){this.removed=true},focus(){},contains(){return false}}}
let selected;
const manager={user_id:'a',role_title:'Jefe de Área (Dpto. Audiovisual)',role_code:'jefe_audiovisuales'};
const worker={user_id:'b',full_name:'María Díaz',role_title:'Gestor Técnico',role_code:'gestor_tecnico'};
const second={user_id:'c',full_name:'Yolanda Pérez',role_title:'Gestor Operativo',role_code:'gestor_operativo_audiovisual'};
const outside={user_id:'other',full_name:'Fuera de alcance',role_title:'Gestor Técnico'};
const body=el('body'),context={window:{innerWidth:900,innerHeight:750,addEventListener(){},CartelPlanTeam:{directPeople:()=>[manager]}},document:{body,addEventListener(){}},data:{people:[manager,worker,second]},person:'a',startFilter:'late',selectedDay:'2026-12-14',$:el,btn:(t,c,fn)=>({...el('button',t,c),onclick:fn}),personButton:()=>el('button'),rpc:async(name,args)=>{assert.equal(name,'work_plan_contracted_reports');assert.equal(args.p_manager,'a');return [worker,second,outside]},render(){selected=context.person}};
vm.createContext(context);vm.runInContext(menu,context);
(async()=>{
 const tab=context.personTab(manager),toggle=tab.children[1];
 await toggle.onclick();
 assert.equal(toggle.attrs['aria-expanded'],'true');
 const panel=body.children[0],list=panel.children[1];assert.equal(panel.children.length,2);assert.equal(list.children.length,2);
 assert.match(list.children[0].attrs['aria-label'],/María Díaz/);
 list.children[0].onclick();assert.equal(selected,'b');assert.equal(context.startFilter,'this_week');assert.equal(toggle.attrs['aria-expanded'],'false');assert.equal(panel.removed,true);
 await toggle.onclick();body.children[1].children[0].children[0].onclick();assert.equal(selected,'a');
 assert.equal(vm.runInNewContext("typeof reportManagerRoles",context),'object');
 assert.equal(vm.runInNewContext("reportManagerRoles.includes('manager_general')",context),false);
 console.log('Compact reports: only scoped users, direct worker rows, no duplicated manager arrow, menu closure.');
})().catch(e=>{console.error(e);process.exitCode=1});
