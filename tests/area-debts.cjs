const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
(async()=>{
 const w=new JSDOM(fs.readFileSync('deudas-area.html','utf8'),{url:'https://example.test/deudas-area.html',runScripts:'outside-only'}).window;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const sample={id:'a',item_id:'i',title:'Equipo ficticio',code:'EQ-X',area:'Audiovisual',currency:'USD',payer:'Persona',amount:50,paid:20,status:'partial',payments:[{date:'2026-12-10',amount:20}]};
 let data={areas:['Audiovisual'],rows:[sample,{...sample,id:'b',currency:'CUP',amount:500,paid:0,status:'approval'},{...sample,id:'c',currency:'USD',amount:100,paid:100,status:'paid'}]};
 w.CartelLoad={createClient:()=>({rpc:async()=>({data,error:null})})};
 w.CartelRequestsCenter={icon:()=>w.document.createElement('span'),loadThumbnails:async()=>{}};
 w.eval(fs.readFileSync('assets/area-debts.js','utf8'));await new Promise(r=>setTimeout(r,10));
 const d=w.document;assert.equal(d.querySelectorAll('.debt-card').length,2);assert.equal(d.querySelectorAll('.debt-total').length,2);assert.match(d.getElementById('totals').textContent,/30[,.]00 USD/);assert.match(d.getElementById('totals').textContent,/500[,.]00 CUP/);
 d.querySelector('.debt-card').click();assert.equal(d.getElementById('detail').open,true);assert.match(d.getElementById('detail-body').textContent,/10\/12\/2026/);d.getElementById('close').click();
 d.querySelector('[data-filter=closed]').click();assert.equal(d.querySelectorAll('.debt-card').length,1);assert.match(d.getElementById('cards').textContent,/Liquidada/);
 data={areas:['Gráfica'],rows:[]};d.getElementById('refresh').click();await new Promise(r=>setTimeout(r,10));assert.equal(d.querySelectorAll('.debt-card').length,0);assert.match(d.getElementById('areas').textContent,/Gráfica/);
 console.log('Area debts: separate currencies, balance, approvals, history, detail, empty area OK');w.close();
})().catch(e=>{console.error(e);process.exit(1)});
