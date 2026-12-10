const {PGlite}=require('@electric-sql/pglite'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const db=new PGlite();await db.exec(`
create role anon;create role authenticated;create schema auth;create schema studio_access_private;
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
create table studio_access_private.work_plan_tasks(id uuid primary key,worker_id uuid);
create function studio_access_private.work_plan_scope() returns table(user_id uuid) language sql as $$select auth.uid()$$;
insert into studio_access_private.work_plan_tasks values('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
`);await db.exec(fs.readFileSync('supabase/migrations/20261210004458_work_plan_reference_photo.sql','utf8'));
await db.exec("insert into studio_access_private.work_plan_task_photos(task_id,photo) values('00000000-0000-0000-0000-000000000001','data:image/jpeg;base64,AAAA')");
const read=()=>db.query("select public.work_plan_task_photo('00000000-0000-0000-0000-000000000001') as photo");
await assert.rejects(read());await db.exec("select set_config('test.actor','00000000-0000-0000-0000-000000000003',false)");await assert.rejects(read());await db.exec("select set_config('test.actor','00000000-0000-0000-0000-000000000002',false)");assert.equal((await read()).rows[0].photo,'data:image/jpeg;base64,AAAA');
assert.equal((await db.query("select has_table_privilege('authenticated','studio_access_private.work_plan_task_photos','select') as allowed")).rows[0].allowed,false);
console.log('Fotografías privadas: alcance de tareas, autenticación y acceso directo verificados.');await db.close()})().catch(e=>{console.error(e);process.exit(1)});
