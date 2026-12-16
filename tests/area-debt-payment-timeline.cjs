const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:720},timezoneId:'America/Havana'});
  const html=fs.readFileSync('deudas-area.html','utf8').replace(/<script[^>]*>.*?<\/script>/g,'').replace(/<link[^>]*>/g,'');
  await page.route('https://fixture.test/**',r=>r.fulfill({body:'<html></html>',contentType:'text/html'}));await page.goto('https://fixture.test/deudas-area.html');
  await page.setContent(html);await page.addStyleTag({path:'assets/area-debts.css'});
  await page.evaluate(()=>{
   const payment=(id)=>({id,source:'area_chief',actor_name:'Alejandro',date:'2026-12-12',amount:2});
   const evidence=(id,at)=>({id,stage:'collect',actor:'Alejandro',signer:'Trabajador de prueba',at,amount:2});
   window.fixture={id:'debt',title:'Bandeja plástica para transportar vasos',area:'Audiovisual',code:'EQ-X',payer:'Trabajador de prueba',currency:'USD',amount:5,paid:4,cash_in_custody:4,status:'partial',payments:[payment('second'),payment('first')],evidence:[evidence('first','2026-12-12T11:01:00Z'),evidence('second','2026-12-12T11:02:00Z')]};
   window.signatureCalls=[];
   window.CartelLoad={createClient:()=>({rpc:async(name,args)=>name==='area_debts'?{data:{areas:['Audiovisual'],can_collect:true,rows:[window.fixture]}}:name==='area_debt_signature'?(window.signatureCalls.push(args.p_operation),{data:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg=='}):{error:{message:'Unexpected RPC'}}})};
   window.CartelRequestsCenter={icon:()=>document.createElement('span'),loadThumbnails:async()=>{}};
  });
  await page.addScriptTag({path:'assets/area-debts.js'});
  await page.locator('.debt-card').click();const rows=page.locator('.debt-timeline-row');assert.equal(await rows.count(),2);
  assert.match(await rows.first().innerText(),/12\/12\/2026 · 06:01:00\s+Cobro del área\s+Alejandro\s+· Jefe de Área\s+Ver firma\s+2[,.]00 USD/);
  assert.equal(await page.locator('.debt-timeline-count').innerText(),'2 cobros');
  assert.equal(await page.locator('.debt-timeline-evidence:visible').count(),0);
  await rows.first().getByRole('button',{name:'Ver firma'}).click();await page.locator('.debt-timeline-evidence:visible img').waitFor();
  assert.deepEqual(await page.evaluate(()=>window.signatureCalls),['first']);assert.match(await page.locator('.debt-timeline-evidence:visible').innerText(),/Firma del trabajador: Trabajador de prueba/);
  await rows.first().getByRole('button',{name:'Ocultar firma'}).click();assert.equal(await page.locator('.debt-timeline-evidence:visible').count(),0);
  await rows.last().getByRole('button',{name:'Ver firma'}).click();await page.locator('.debt-timeline-evidence:visible img').waitFor();assert.deepEqual(await page.evaluate(()=>window.signatureCalls),['first','second']);await rows.last().getByRole('button',{name:'Ocultar firma'}).click();
  for(const width of [1000,768,390]){
   await page.setViewportSize({width,height:720});
   const positions=await rows.first().evaluate(el=>[...el.children].map(n=>n.getBoundingClientRect().toJSON()));
   const [date,source,actor,sign,amount]=positions;
   assert(source.right<=amount.left && source.top<amount.bottom && amount.top<source.bottom);
   assert(actor.top>=date.bottom);
   if(width===390)assert(date.top>=source.bottom && sign.top>=actor.bottom);
   else assert(source.right<=date.left && date.right<=amount.left && actor.right<=sign.left);
   assert(await rows.first().evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   const bounds=await page.locator('#detail').boundingBox();assert(bounds.width<=width,'Dialog stays inside viewport');
  }
  await page.locator('#close-footer').click();await page.evaluate(()=>{window.fixture.payments=[];window.fixture.evidence=[];window.fixture.paid=0;});await page.locator('#refresh').click();await page.locator('.debt-card').click();assert.match(await page.locator('.debt-history-empty').innerText(),/Sin cobros registrados/);
  console.log('Timeline: chronological signed payments, real collector, signature operation mapping, mobile/desktop row layout and empty history OK');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
