const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../assets/work-plan.js'),'utf8');
const st=source.slice(source.indexOf('const reassignmentRoles='),source.indexOf('function assignmentIcon'));
const chief={user_id:'chief',role_code:'jefe_audiovisuales',is_self:true},tech={user_id:'tech',role_code:'gestor_tecnico',can_manage:true},op={user_id:'op',role_code:'gestor_operativo_audiovisual',can_manage:true},other={user_id:'other',role_code:'gestor_comercial_grafica',can_manage:true};
function check(people,id,status,fields={}){return vm.runInNewContext(st+';JSON.stringify(assignmentPeople(task).map(p=>[p.user_id,assignmentRole(p)]))',{data:{people,viewer_role:people.find(p=>p.is_self)?.role_code},chiefRoles:['jefe_audiovisuales','jefe_grafica'],task:{worker_id:id,status,...fields}})}
for(const id of ['chief','tech','op'])assert.deepEqual(JSON.parse(check([chief,tech,op,other],id,'pending')),[['chief','Jefe de área'],['tech','Gestor técnico'],['op','Gestor operativo']]);
for(const status of ['done','cancelled','deleted'])assert.equal(check([chief,tech,op], 'tech',status),'[]');
assert.equal(check([chief,tech,op,other],'other','pending'),'[]');
assert.equal(check([{...tech,is_self:true},op],'tech','pending'),'[]');
assert.equal(check([{...chief,role_code:'manager_general'},tech,op],'tech','pending'),'[]');
assert.ok(source.indexOf('quick.append(assigned)')<source.indexOf('quick.append(flag,date)'));
const manager={user_id:'manager',role_code:'manager_general',role_title:'Manager General',is_self:true},admin={user_id:'admin',role_code:'administrador',role_title:'Administrador',can_manage:true},graphics={user_id:'graphics',role_code:'jefe_grafica',role_title:'Jefe de Área (Dpto. Gráfica)',can_manage:true},av={...chief,is_self:false,can_manage:true,role_title:'Jefe de Área (Dpto. Audiovisual)'};
const org=[manager,admin,graphics,av,{...tech,can_manage:false},{...op,can_manage:false}];
for(const id of ['manager','admin','graphics','chief'])assert.deepEqual(JSON.parse(check(org,id,'pending')),[['manager','Manager General'],['admin','Administrador'],['graphics','Jefe de Área (Dpto. Gráfica)'],['chief','Jefe de Área (Dpto. Audiovisual)']]);
assert.equal(check(org,'tech','pending'),'[]');
for(const status of ['done','cancelled','deleted'])assert.equal(check(org,'manager',status),'[]');
for(const fields of [{area_debt_id:'d'},{bar_restock:true},{equipment_incident_id:'i'}])assert.equal(check(org,'manager','pending',fields),'[]');
console.log('Assignment: chiefs within their area; general manager self and only direct reports; active manual tasks, role labels, before priority.');
