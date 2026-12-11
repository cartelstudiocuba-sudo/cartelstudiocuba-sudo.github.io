const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM('<dialog open><div id="body"></div></dialog>',{url:'https://example.test/plan-trabajo.html',runScripts:'outside-only'}).window;
 const d=w.document;let opened=null,loaded=0,info={can_request:true,items:[{name:'Refresco',stock:2,minimum:10,suggested:18}],budgets:[]};
 w.$=(tag,text='',cls='')=>{const n=d.createElement(tag);n.textContent=text;n.className=cls;return n;};
 w.btn=(text,cls,fn)=>{const b=w.$('button',text,cls);b.onclick=fn;return b;};
 w.rpc=async()=>info;w.busy=false;w.load=async()=>{loaded++};w.openBarBudget=t=>{opened=t.id};
 const s=fs.readFileSync('assets/work-plan.js','utf8'),fn=s.slice(s.indexOf('function mountBarRestock('),s.indexOf('function openBarBudget('));
 w.eval(fn+';mountBarRestock(document.querySelector("dialog"),document.getElementById("body"),{id:"task"});');
 await new Promise(r=>setTimeout(r,10));assert.match(d.body.textContent,/Refresco/);assert.match(d.body.textContent,/18/);assert.match(d.body.textContent,/Sin presupuesto solicitado/);
 d.querySelector('.plan-bar-request').click();assert.equal(opened,'task');w.close();
 const b=fs.readFileSync('assets/purchase-budget.js','utf8');
 assert.ok(b.includes("product?.suggested??'1'"));assert.ok(b.includes("rpc('bar_restock_submit'"));assert.ok(b.includes("field('kind').value='Abastecimiento de nevera'"));
 console.log('Bar restock task: real-time product panel, suggested quantities, budget action and linked submission path OK');
})().catch(e=>{console.error(e);process.exit(1)});
