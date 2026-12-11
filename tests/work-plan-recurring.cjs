const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM('<main></main>',{runScripts:'outside-only'}).window,d=w.document;
 w.$=(tag,text='',cls='')=>{const e=d.createElement(tag);e.textContent=text;e.className=cls;return e};
 w.btn=(text,cls,fn)=>{const e=w.$('button',text,cls);e.type='button';e.onclick=fn;return e};
 w.field=(root,label,e)=>{const l=w.$('label',label);l.append(e);root.append(l);return e};
 w.select=(opts,v)=>{const s=w.$('select');for(const [id,label] of opts){const o=w.$('option',label);o.value=id;s.append(o)}s.value=v;return s};
 w.human=(x)=>x;w.today=()=> '2026-12-11';w.week='2026-12-07';w.shift=(s,n)=>{const x=new Date(s+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};w.monday=s=>w.shift(s,-((new Date(s+'T12:00:00Z').getUTCDay()+6)%7));w.labels={pending:'Pendiente'};
 let calls=[],save,form;w.modal=(title,setup)=>{form=w.$('form');const dialog=w.$('dialog');dialog.append(form);d.body.append(dialog);save=setup(form,dialog)};
 w.rpc=async(name,args)=>{calls.push({name,args});return {tasks:[]}};
 w.data={people:[{user_id:'worker',is_self:true,role_code:'gestor_tecnico'}],recurring:[]};
 w.canConfigureTask=()=>true;w.canCreateTask=()=>true;w.selectedWorker=()=>true;
 const src=fs.readFileSync('assets/work-plan.js','utf8');
 w.eval(src.slice(src.indexOf('const repeats={'),src.indexOf('function taskCard(t,p,global=false){')));
 assert.equal(w.lastMatchingWeekday('2026-12-11'),'2026-12-25');assert.equal(w.lastMatchingWeekday('2027-02-05'),'2027-02-26');
 assert.match(w.repeatRuleLabel('monthly_last_weekday',1,'2026-12-25'),/Último viernes de cada mes/);
 const task={id:'task',worker_id:'worker',week_start:'2026-12-07',scheduled_on:'2026-12-11',revision:2,priority:'normal',repeat_kind:'none'};
 w.editTaskDate(task);await new Promise(r=>setTimeout(r,0));
 const picker=form.querySelector('.plan-repeat-picker');assert.ok(picker);
 picker.querySelector('[data-repeat=monthly_last_weekday]').click();await new Promise(r=>setTimeout(r,0));assert.match(form.querySelector('.plan-date-selection').textContent,/2026-12-25/);await save();
 assert.equal(calls.at(-1).name,'work_plan_set_date_repeat');assert.equal(calls.at(-1).args.p_date,'2026-12-25');assert.equal(calls.at(-1).args.p_repeat,'monthly_last_weekday');assert.equal(calls.at(-1).args.p_reset,true);
 picker.querySelector('[data-repeat=custom]').click();const every=picker.querySelector('input[type=number]');every.value='2';every.dispatchEvent(new w.Event('input'));await save();assert.equal(calls.at(-1).args.p_interval,2);
 picker.querySelector('[data-repeat=none]').click();await save();assert.equal(calls.at(-1).args.p_repeat,'none');
 w.editTaskDate({...task,equipment_incident_id:'incident'});assert.equal(form.querySelector('.plan-repeat-picker'),null);
 w.editTaskDate({...task,repeat_kind:'monthly_last_weekday',repeat_anchor:'2026-12-25'});assert.equal(form.querySelector('.plan-repeat-picker'),null); // old occurrence, not series leaf
 const team=fs.readFileSync('assets/work-plan-team.js','utf8');w.eval(team);
 const count=w.CartelPlanTeam.counts({global:[],tasks:[],recurring:[{worker_id:'worker'},{worker_id:'other'}]},'worker','2026-12-11');assert.equal(count.recurring,1);assert.equal(count.this_week,0);
 w.close();console.log('Recurring selector, last weekday, custom interval, stop, non-recurring automated tasks and series count OK');
})().catch(e=>{console.error(e);process.exit(1)});
