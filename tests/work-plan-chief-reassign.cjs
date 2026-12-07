const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../assets/work-plan.js'),'utf8');
const st=source.slice(source.indexOf('const reassignmentRoles='),source.indexOf('function assignmentIcon'));
const chief={user_id:'chief',role_code:'jefe_audiovisuales',is_self:true},tech={user_id:'tech',role_code:'gestor_tecnico',can_manage:true},op={user_id:'op',role_code:'gestor_operativo_audiovisual',can_manage:true},other={user_id:'other',role_code:'gestor_comercial_grafica',can_manage:true};
function check(people,id,status){return vm.runInNewContext(st+';JSON.stringify(assignmentPeople(task).map(p=>[p.user_id,assignmentRole(p)]))',{data:{people},chiefRoles:['jefe_audiovisuales','jefe_grafica'],task:{worker_id:id,status}})}
for(const id of ['chief','tech','op'])assert.deepEqual(JSON.parse(check([chief,tech,op,other],id,'pending')),[['chief','Jefe de área'],['tech','Gestor técnico'],['op','Gestor operativo']]);
for(const status of ['done','cancelled','deleted'])assert.equal(check([chief,tech,op], 'tech',status),'[]');
assert.equal(check([chief,tech,op,other],'other','pending'),'[]');
assert.equal(check([{...tech,is_self:true},op],'tech','pending'),'[]');
assert.equal(check([{...chief,role_code:'manager_general'},tech,op],'tech','pending'),'[]');
assert.ok(source.indexOf('quick.append(assigned)')<source.indexOf('quick.append(flag,date)'));
console.log('Assignment: chief only, same area, role labels, active tasks, before priority.');
