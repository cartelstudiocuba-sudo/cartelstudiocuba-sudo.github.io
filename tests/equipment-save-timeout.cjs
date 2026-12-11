const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM('<p id="form-error"></p>',{runScripts:'outside-only'}).window;
 const d=w.document,source=fs.readFileSync('assets/equipment.js','utf8');
 w.$=id=>d.getElementById(id);
 let responses=[],calls=[];
 w.client={rpc:async(name,args)=>{calls.push({name,args});return responses.shift()||{data:'saved'}}};
 w.eval(source.slice(source.indexOf('async function rpc('),source.indexOf('function heading(')));
 const timeout={error:{code:'57014',message:'canceling statement due to statement timeout'}},payload={container_id:'container',name:'Synthetic test'};
 responses=[timeout,{data:'saved'}];assert.equal(await w.mutate('item',null,payload),'saved');assert.equal(calls.length,2);assert.deepEqual(calls[0].args,calls[1].args);
 calls=[];responses=[timeout,timeout];await assert.rejects(w.mutate('item',null,payload),/datos del formulario se conservan/);assert.equal(calls.length,2);const id=calls[0].args.p_data.operation_id;assert.equal(calls[1].args.p_data.operation_id,id);
 responses=[{data:'saved'}];await w.mutate('item',null,payload);assert.equal(calls[2].args.p_data.operation_id,id);
 calls=[];responses=[{error:{code:'23505',message:'código duplicado'}}];await assert.rejects(w.mutate('item',null,payload));assert.equal(calls.length,1);
 assert.doesNotMatch(fs.readFileSync('assets/equipment.js','utf8'),/rpc\('equipment_list'\)/);
 const sql=fs.readFileSync('supabase/migrations/20261211215827_equipment_light_project_metadata_before_json.sql','utf8');
 assert.match(sql,/from \(select id,code,name,category,/);assert.match(sql,/octet_length\(photo\)>0/);assert.doesNotMatch(sql,/to_jsonb\(t\)-'photo'/);
 w.close();console.log('Timeout: one retry, same operation ID, preserved data and no retry on other errors.');
})().catch(e=>{console.error(e);process.exit(1)});
