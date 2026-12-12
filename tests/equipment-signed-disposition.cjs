const assert=require('node:assert/strict'),fs=require('node:fs');
const ui=fs.readFileSync('assets/incident-followup.js','utf8'),equipment=fs.readFileSync('assets/equipment.js','utf8'),html=fs.readFileSync('equipamiento.html','utf8'),plan=fs.readFileSync('plan-trabajo.html','utf8'),sql=fs.readFileSync('supabase/migrations/20261212205037_signed_equipment_disposition.sql','utf8');
for(const token of ['Responsable del cobro: Jefe de Área','Efectivo pendiente de entrega','Definir destino','Autorizar baja','Confirmar recepción física','Registrar entrega firmada','Constancia firmada de baja','destination_propose','destination_approve','destination_reject','receiptSignature'])assert(ui.includes(token),token);
assert.match(equipment,/\['orders','Pedidos',[^\]]+\],\['incidents','Incidencias',[^\]]+\],\['retirements','Bajas',[^\]]+\],\['map','Mapa 3D',[^\]]+\],\['moves','Histórico de movimientos'/);
for(const token of ['equipment_retirements','Bajas en trámite','Bajas registradas','Ver seguimiento y constancia'])assert(equipment.includes(token),token);
for(const token of ['destination_chief','destination_manager','destination_receipt','receipt_signed','area_debt_cash_due(ob)>0','on_hand=on_hand-1,retired=retired+1','destination_plan'])assert(sql.includes(token),token);
assert(html.includes('245-disposition')&&html.includes('242-retirements'));assert(plan.includes('9-disposition'));assert.equal((html.match(/data-section-index="/g)||[]).length,9);
console.log('Disposition UI, release ordering, financial/physical separation and authorization contract OK');
