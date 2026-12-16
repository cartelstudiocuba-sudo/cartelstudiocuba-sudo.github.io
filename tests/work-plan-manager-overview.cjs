const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../assets/work-plan-team.js'),'utf8');
function node(tag){return {tag,children:[],dataset:{},attrs:{},append(...kids){this.children.push(...kids)},setAttribute(k,v){this.attrs[k]=v},querySelector(){return null},after(panel){this.panel=panel}}}
const document={createElement:node,querySelector:()=>null,addEventListener(){}};
const context={setInterval:()=>0,window:{addEventListener(){}},document,Intl,Date};vm.runInNewContext(src,context);
const api=context.window.CartelPlanTeam;
for(const [mode,labels] of [['manager',[]],['area',['Ver todos los planes ›','↻ Actualizar']],['self',['Abrir mi plan ›','↻ Actualizar']]]){
 const home=node('main'),anchor=node('div');home.querySelector=s=>s==='#exchange-mobile-trigger'?anchor:null;
 api.mount(home,{rpc:async()=>new Promise(()=>{})},()=>{},mode);
 const heading=anchor.panel.children[0];
 assert.deepEqual(heading.children.filter(n=>n.tag==='button').map(n=>n.textContent),labels);
}
const css=fs.readFileSync(path.join(__dirname,'../assets/work-plan.css'),'utf8');
assert.match(css,/\.plan-hero-gold,\s*#work-plan\.plan-pilot-tabs \.plan-progress-d,\s*#work-plan\.plan-pilot-tabs \.plan-people-visual \.plan-person\{\s*background:linear-gradient\(145deg,var\(--plan-glass-raised\),var\(--plan-glass-base\)\)/);
console.log('Manager dashboard removes both heading actions, preserves other roles; shared glass surface for banner, chart and person buttons.');
