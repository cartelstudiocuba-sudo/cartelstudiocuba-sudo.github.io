const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const w=new JSDOM('<main></main>',{runScripts:'outside-only'}).window,d=w.document;
w.$=(tag,text='',cls='')=>{const e=d.createElement(tag);e.textContent=text;e.className=cls;return e};
w.rank={urgent:0,high:1,normal:2,low:3,none:4};
w.inlineTask=t=>{const row=w.$('article',t.title);row.dataset.id=t.id;row.dataset.priority=t.priority;return row};
const src=fs.readFileSync('assets/work-plan.js','utf8');
w.eval(src.slice(src.indexOf('const taskOrigins='),src.indexOf('function inlineTask(t)'))+'\n'+src.slice(src.indexOf('const undatedOriginLabels='),src.indexOf('function startMetricIcon(')));
const items=[
{id:'mnone',title:'Manual sin prioridad',priority:'none'},
{id:'enormal',title:'Reparación',equipment_incident_id:'i',priority:'normal'},
{id:'mhigh',title:'Manual alta',priority:'high'},
{id:'finance',title:'Gestionar recuperación del importe · cámara',equipment_incident_id:'j',priority:'low'},
{id:'bar',title:'Comprar refrescos',bar_restock:true,priority:'normal'},
{id:'elow',title:'Repuesto',equipment_item_id:'p',priority:'low'},
{id:'eurgent',title:'Diagnóstico',equipment_incident_id:'x',priority:'urgent'},
{id:'murgent',title:'Manual urgente',priority:'urgent'},
{id:'furgent',title:'Otra deuda',task_source:'finance',priority:'urgent'}
];
const original=items.map(t=>t.id),root=d.querySelector('main');
w.appendTaskRows(root,items,'Sin tareas',true);
const groups=[...root.querySelectorAll('.plan-origin-group')];
assert.deepEqual(groups.map(x=>x.dataset.origin),['manual','bar','equipment','finance']);
assert.deepEqual(groups.map(x=>[...x.querySelectorAll('article')].map(t=>t.dataset.id)),[['murgent','mhigh','mnone'],['bar'],['eurgent','enormal','elow'],['furgent','finance']]);
assert.deepEqual(groups.map(x=>x.querySelector('.plan-origin-group-count').textContent),['3','1','3','2']);
assert.deepEqual(groups.map(x=>x.querySelector('.plan-task-origin').dataset.origin),['manual','bar','equipment','finance']);
assert.deepEqual(items.map(t=>t.id),original);
root.replaceChildren();w.appendTaskRows(root,[items[0]],'Sin tareas',true);assert.equal(root.querySelectorAll('.plan-origin-group').length,1);
root.replaceChildren();w.appendTaskRows(root,[],'Sin tareas',true);assert.equal(root.textContent,'Sin tareas');
root.replaceChildren();w.appendTaskRows(root,items,'Sin tareas',false);assert.equal(root.querySelectorAll('.plan-origin-group').length,0);assert.deepEqual([...root.querySelectorAll('article')].map(x=>x.dataset.id),original);
assert.match(src,/appendTaskRows\(daily,selected,[^;]*startFilter==='undated'/);
assert.match(src,/appendTaskRows\(popup.rows,rows,[^;]*popup.key==='undated'/);
assert.match(src,/if\(key==='backlog'\)appendOriginGroups/);
w.close();console.log('Undated origin groups: exact classification, priority ordering, counts, empty states and other views unchanged');
