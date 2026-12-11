const {PGlite}=require('@electric-sql/pglite'), assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const db=new PGlite();await db.exec(`
create role anon;create role authenticated;create schema auth;create schema studio_access_private;
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
create table studio_access_private.work_plan_tasks(id uuid primary key default gen_random_uuid(),worker_id uuid not null);
create function studio_access_private.work_plan_scope() returns table(user_id uuid) language sql as $$select auth.uid()$$;
create function public.work_plan_assign(p_id uuid,p_worker uuid,p_week date,p_date date,p_title text,p_description text,p_priority text,p_expected integer) returns uuid language plpgsql security definer as $$declare t uuid;begin if auth.uid() is distinct from p_worker then raise exception 'No autorizado';end if;insert into studio_access_private.work_plan_tasks(worker_id) values(p_worker) returning id into t;return t;end$$;
grant usage on schema studio_access_private to authenticated;
`);await db.exec(fs.readFileSync('supabase/migrations/20261210004458_work_plan_reference_photo.sql','utf8'));await db.exec(fs.readFileSync('supabase/migrations/20261211200448_work_plan_create_with_photo.sql','utf8'));
const worker='00000000-0000-0000-0000-000000000002',other='00000000-0000-0000-0000-000000000003',photo='data:image/jpeg;base64,/9j/AAAA';
const create=(user,p)=>db.query('select public.work_plan_create_with_photo($1,\'2026-12-07\',null,\'Nueva tarea\',\'Nota\',\'normal\',$2) id',[user,p]);
await assert.rejects(create(worker,photo));await db.exec("select set_config('test.actor','"+worker+"',false);set role authenticated");await assert.rejects(create(other,photo));await assert.rejects(create(worker,'invalid'));const {rows}=await create(worker,photo);assert.equal((await db.query('select public.work_plan_task_photo($1) photo',[rows[0].id])).rows[0].photo,photo);
await db.exec('reset role');assert.equal((await db.query('select count(*)::int n from studio_access_private.work_plan_tasks')).rows[0].n,1);
assert.equal((await db.query("select has_function_privilege('anon','public.work_plan_create_with_photo(uuid,date,date,text,text,text,text)','execute') allowed")).rows[0].allowed,false);
console.log('Atomic task photo creation, authentication, scope and private retrieval OK');await db.close()})().catch(e=>{console.error(e);process.exit(1)});
