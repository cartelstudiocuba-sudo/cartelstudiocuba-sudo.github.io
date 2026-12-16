const assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('assets/area-debts.css','utf8');
const common=css.match(/\.area-debts #detail:is\(\[data-view=executive\],\[data-view=signature\]\)\{([^}]+)\}/);
assert(common);assert.match(common[1],/width:min\(760px/);assert.match(common[1],/height:min\(580px/);
const body=css.match(/#detail:is\(\[data-view=executive\],\[data-view=signature\]\) #detail-body\{([^}]+)\}/);
assert(body);for(const rule of ['display:flex','flex-direction:column','min-height:0','flex:1 1 auto','overflow:auto'])assert(body[1].includes(rule),rule);
assert.match(css,/#detail:is\(\[data-view=executive\],\[data-view=signature\]\) #detail-body> \*\{flex:0 0 auto;min-width:0\}/);
assert.match(css,/#detail\[data-view=executive\] \.debt-executive-hero\{min-height:max-content\}/);
for(const page of ['plan-trabajo.html','deudas-area.html'])assert.match(fs.readFileSync(page,'utf8'),/area-debts\.css\?v=20261216-constancia/);
console.log('Debt dialog: fixed dimensions, scrolling body, intrinsic-height hero and non-shrinking content in both entry points OK');

