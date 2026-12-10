(()=>{'use strict';
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
function mount(home,client,open){
 if(home.querySelector('.chief-economic-queue'))return;
 const panel=make('section',null,'area-chief-card chief-economic-queue'),heading=make('h2','Reposiciones económicas por aprobar'),count=make('span','—','chief-economic-count'),list=make('div',null,'area-chief-list');heading.append(count);panel.append(heading,list);panel.setAttribute('aria-label','Reposiciones económicas por aprobar');
 const anchor=home.querySelector('.operational-shortcuts');if(anchor)anchor.before(panel);else home.append(panel);
 let running=false,queued=false;
 async function refresh(){if(running){queued=true;return;}running=true;try{
 const {data,error}=await client.rpc('incident_economic_approval_queue');if(error)throw error;const rows=Array.isArray(data)?data:[];count.textContent=String(rows.length);list.replaceChildren();
 if(!rows.length){list.append(make('p','No hay reposiciones pendientes de aprobación.','area-chief-message'));return;}
 for(const row of rows){const button=make('button',null,'chief-economic-row'),copy=make('span'),state=make('span','Revisar ›','chief-economic-review');button.type='button';copy.append(make('strong',row.name||'Equipo'),make('small',(row.code||'—')+' · '+(row.payer||'—')));const amount=make('strong',Number(row.amount||0).toFixed(2)+' '+row.currency);button.append(copy,amount,state);button.onclick=()=>open('/equipamiento.html?view=incidents&status=economic&incident='+encodeURIComponent(row.incident_id)+'&economic='+encodeURIComponent(row.obligation_id));list.append(button);}
 }catch{count.textContent='—';list.replaceChildren(make('p','No se pudieron consultar las reposiciones.','area-chief-message'));const retry=make('button','Reintentar','area-chief-review');retry.type='button';retry.onclick=refresh;list.append(retry);}finally{running=false;if(queued){queued=false;void refresh();}}}
 list.append(make('p','Consultando reposiciones…','area-chief-message'));void refresh();
 window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===document.getElementById('frame')?.contentWindow&&event.data?.type==='equipment-incidents-changed')void refresh();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
 document.querySelectorAll('[data-home]').forEach(button=>button.addEventListener('click',()=>void refresh()));
}
window.CartelEconomicApprovalHome={mount};
})();
