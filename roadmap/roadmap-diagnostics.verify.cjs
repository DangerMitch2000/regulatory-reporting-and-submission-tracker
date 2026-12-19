const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={Date,dispatchModule:require('../shared/dispatch-required.js')};
vm.createContext(context);
for(const name of ['roadmap-2026.logic.js','roadmap-executive.logic.js','roadmap-diagnostics.ui.js']) {
 const code=fs.readFileSync(__dirname+'/'+name,'utf8').replace(/^import .*\r?\n/gm,'').replaceAll('export ','');
 vm.runInContext(code,context,{filename:name});
}
const now=Date.UTC(2026,11,18);
const row=(SubID,patch={})=>({SubID,Site:'ARDG',BusinessUnit:'ID',LatestDispatch:'2026-03-10',ActualDispatch:'2026-03-11',DispatchRequired:true,...patch});
const summarize=(records,site)=>context.summarize(records,now,false,'ID',{site,year:2026});
const records=[
 row('NO-LBE',{LatestDispatch:null}),row('NO-LBE',{LatestDispatch:null}),row('OTHER-PLAN-YEAR',{LatestDispatch:'2025-12-29'}),
 row('MULTIPLE'),row('MULTIPLE',{Site:'ADK'}),row('ALIAS',{Site:'ardg'}),
 row('FUTURE',{ActualDispatch:'2026-12-29'}),row('SUBMITTED',{ActualDispatch:null,ActualSubmission:'2026-05-03'}),
 row('RO',{ActualDispatch:null,ROStatus:'Approved'}),row('FALLBACK',{ActualDispatch:null,LatestDispatch:null,OriginalDispatch:'2026-03-10'}),
 row('OUTSIDE',{ActualDispatch:'2025-12-03'}),row('UNDATED',{ActualDispatch:null,LatestDispatch:null}),
 row('CONFLICT'),row('CONFLICT',{ActualDispatch:'2026-05-03'}),row('NOT-REQUIRED',{DispatchRequired:false}),row(null)
];
const overview=summarize(records,'site:ARDG');
const executive=context.summarizeExecutive(summarize(context.filterExecutiveSiteRows(records,'site:ARDG'),'*'));
const {rows,results}=context.compareDispatchViews(overview,executive);
const byId=id=>rows.find(record=>record.id===id);
assert.equal(overview.coverage.missingIdRows,1);
assert.equal(rows.length,12);
assert.equal(results.all.overview,overview.total);
assert.equal(results.all.executive,executive.total);
assert.equal(results.completed.executive,executive.completed);
assert.equal(results.completed.overview,3);
assert.equal(results.completed.executive,3);
assert.equal(rows.filter(r=>r.completed==='overviewOnly').length,1);
assert.equal(rows.filter(r=>r.completed==='executiveOnly').length,1);
assert.equal(byId('MULTIPLE').completed,'overviewOnly');
assert.equal(byId('ALIAS').completed,'executiveOnly');
assert.equal(byId('FALLBACK').all,'both');
for (const id of ['NO-LBE','OTHER-PLAN-YEAR']) assert.equal(byId(id).completed,'both');
for (const id of ['OUTSIDE','UNDATED','CONFLICT']) assert.equal(byId(id).all,'neither');
for (const id of ['FUTURE','RO','SUBMITTED','FALLBACK','NOT-REQUIRED']) assert.equal(byId(id).completed,'neither');
for (const id of ['RO','SUBMITTED','NOT-REQUIRED']) assert.equal(byId(id).all,'overviewOnly');
for (const metric of ['all','completed']) for (const record of rows) assert.ok(context.diagnosticReason(record,metric,2026));
const empty=summarize([],'*');
assert.equal(context.compareDispatchViews(empty,context.summarizeExecutive(empty)).rows.length,0);
console.log('PASS: dispatch diagnostic ID sets, matching totals with different IDs, completion evidence, date fallback, missing IDs and site scope.');
