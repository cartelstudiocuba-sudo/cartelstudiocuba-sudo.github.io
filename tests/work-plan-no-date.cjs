const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM('<main></main>',{runScripts:'outside-only'}).window,d=w.document;
 let save,form,calls=[],recommendResolvers=[];
 w.$=(tag,text='',cls='')=>{const el=d.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;};
 w.btn=(text,cls,fn)=>{const el=w.$('button',text,cls);el.type='button';el.onclick=fn;return el;};
 w.week='2026-12-07';w.today=()=> '2026-12-11';w.shift=(s,n)=>{const x=new Date(s+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};w.monday=s=>w.shift(s,-((new Date(s+'T12:00:00Z').getUTCDay()+6)%7));w.human=(s)=>s;w.labels={pending:'Pendiente'};
 w.repeatAllowed=()=>false;
 w.modal=(title,setup)=>{form=w.$('form');const dialog=w.$('dialog');dialog.append(form);d.body.append(dialog);save=setup(form,dialog);};
 w.rpc=(name,args)=>{calls.push([name,args]);if(name==='work_plan_week')return Promise.resolve({tasks:[]});return Promise.resolve();};
 const source=fs.readFileSync('assets/work-plan.js','utf8');w.eval(source.slice(source.indexOf('function editTaskDate(t,openRepeat=false,anchor=null){'),source.indexOf('function taskCard(t,p,global=false){')));
 w.editTaskDate({id:'a',worker_id:'b',week_start:'2026-12-07',scheduled_on:'2026-12-12',revision:2,priority:'normal'});
 const choices=[...form.querySelectorAll('.plan-date-shortcut')];assert.deepEqual(choices.map(x=>x.textContent),['Sin fecha','Hoy','Mañana','Esta semana','Próxima semana']);
 // A delayed week recommendation must not override the explicit undated selection.
 choices[3].click();choices[0].click();await Promise.resolve();await Promise.resolve();assert.equal(choices[0].getAttribute('aria-pressed'),'true');assert.match(form.querySelector('.plan-date-selection').textContent,/Sin fecha/);await save();assert.equal(calls.at(-1)[0],'work_plan_distribute');assert.equal(calls.at(-1)[1].p_date,null);assert.equal(calls.at(-1)[1].p_week,'2026-12-07');
 choices[1].click();await save();assert.equal(calls.at(-1)[1].p_date,'2026-12-11');w.close();console.log('Date dialog: explicit undated selection, cancelled recommendation, existing date shortcut OK');
})().catch(e=>{console.error(e);process.exit(1)});
