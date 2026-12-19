const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const context={Date,dispatchModule:require('../shared/dispatch-required.js')};
vm.createContext(context);
vm.runInContext(fs.readFileSync(__dirname+'/roadmap-2026.logic.js','utf8').replace(/^import .*\r?\n/gm,'').replaceAll('export ','')+';this.baseApi={summarize};',context);
vm.runInContext(fs.readFileSync(__dirname+'/roadmap-executive.logic.js','utf8').replaceAll('export ','')+';this.executiveApi={summarizeExecutive,executiveCategories,executiveSiteFilterKey,executiveSiteOptions,filterExecutiveSiteRows};',context);
const {summarize}=context.baseApi,{summarizeExecutive,executiveSiteFilterKey,executiveSiteOptions,filterExecutiveSiteRows}=context.executiveApi;
const plain=value=>JSON.parse(JSON.stringify(value)),ids=records=>Array.from(records,r=>r.id).sort(),day=value=>Date.parse(value+'T00:00:00Z');
const today=day('2026-12-18');
const base=(rows,options={})=>summarize(rows,today,!!options.inferred,options.unit || '*',{year:2026,...options});
const model=(rows,options={})=>summarizeExecutive(base(rows,options),options);
const record=(id,extra={})=>({SubID:id,LatestDispatch:'2026-12-10',Site:'ADK',DispatchRequired:true,...extra});
const byId=(summary,id)=>summary.allRecords.find(record=>record.id===id);
function reconciles(summary) {
 assert.equal(summary.total,summary.totals.reduce((sum,n)=>sum+n,0));
 assert.equal(summary.total,summary.months.flat().reduce((sum,n)=>sum+n,0));
 assert.equal(summary.total,summary.sites.reduce((sum,site)=>sum+site.total,0));
 summary.totals.forEach((value,i)=>{
  assert.equal(value,summary.months.reduce((sum,month)=>sum+month[i],0));
  assert.equal(value,summary.sites.reduce((sum,site)=>sum+site.totals[i],0));
 });
 assert.equal(summary.coverage.scopedDistinct,summary.total+summary.reviewCount+summary.notRequiredCount+summary.outsideYearCount);
 assert.equal(summary.coverage.loadedDistinct,summary.coverage.scopedDistinct+summary.scopedOutSiteCount);
 assert.equal(new Set(summary.allRecords.map(record=>record.id)).size,summary.allRecords.length);
 assert.equal(summary.completed,summary.totals[0]);
 for(const item of summary.records){
  assert.equal(new Date(item.reportingDay).getUTCFullYear(),summary.year);
  assert.equal(new Date(item.reportingDay).getUTCMonth(),item.month);
  assert.equal(item.reportingDay,item.dates[item.reportingField].day);
  if(item.category===0){
   assert.equal(item.reportingField,'ActualDispatch');
   assert.ok(item.actualDispatchDay<=summary.today);
  }else{
   assert.equal(item.dates.ActualDispatch.kind,'blank');
   assert.equal(item.reportingField,item.planField);
   assert.equal(item.reportingDay,item.planDay);
   assert.equal(item.category,summary.today>item.graceEndDay?1:2);
  }
 }
}

// Pending day seven stays In Progress; day eight becomes Late – In Progress.
// Every confirmed dispatch is Completed, independently of its plan lateness.
const boundaries=model([
 record('pending-day7',{LatestDispatch:'2026-12-11'}),
 record('pending-day8'),
 record('pending-today',{LatestDispatch:'2026-12-18'}),
 record('pending-future',{LatestDispatch:'2026-12-25'}),
 record('actual-before',{ActualDispatch:'2026-12-09'}),
 record('actual-day0',{ActualDispatch:'2026-12-10'}),
 record('actual-day7',{ActualDispatch:'2026-12-17'}),
 record('actual-day8',{ActualDispatch:'2026-12-18'})
]);
assert.deepEqual(plain(boundaries.categories.map(category=>category.label)),['Completed','Late – In Progress','In Progress']);
assert.deepEqual(plain(boundaries.totals),[4,1,3]);
assert.equal(byId(boundaries,'pending-day7').category,2);
assert.equal(byId(boundaries,'pending-day8').category,1);
assert.equal(byId(boundaries,'actual-day7').category,0);
assert.equal(byId(boundaries,'actual-day8').category,0);
assert.equal(byId(boundaries,'actual-day7').actualAfterGrace,false);
assert.equal(byId(boundaries,'actual-day8').actualAfterGrace,true);
assert.equal(byId(boundaries,'actual-day7').graceEndDay,day('2026-12-17'));
assert.equal(boundaries.graceDays,7);
assert.equal(boundaries.planBasisLabel,'LBE planned dispatch');
reconciles(boundaries);

// Actual LM dispatches follow the actual year and month, even across a plan boundary.
const yearRows=[
 record('completed-prior-year',{LatestDispatch:'2026-01-03',ActualDispatch:'2025-12-28'}),
 record('prior-plan-current-actual',{LatestDispatch:'2025-12-30',ActualDispatch:'2026-01-03'}),
 record('future-plan',{LatestDispatch:'2027-01-02'}),
 record('cross-month',{LatestDispatch:'2026-02-28',ActualDispatch:'2026-03-05'}),
 record('future-actual',{ActualDispatch:'2026-12-19'}),
 record('unplanned-actual',{LatestDispatch:null,ActualDispatch:'2026-06-18'}),
 record('future-year-actual',{ActualDispatch:'2027-01-01',LatestDispatch:null}),
 record('old-actual-no-plan',{ActualDispatch:'2025-11-24',LatestDispatch:null})
];
const operational=base(yearRows),before=JSON.stringify(operational),yearModel=summarizeExecutive(operational);
assert.equal(JSON.stringify(operational),before,'executive summary must not mutate operational records or arrays');
assert.deepEqual(ids(yearModel.records),['cross-month','prior-plan-current-actual','unplanned-actual']);
assert.equal(byId(yearModel,'completed-prior-year').executiveCoverageBucket,'outsideYear');
assert.equal(byId(yearModel,'prior-plan-current-actual').month,0);
assert.equal(byId(yearModel,'cross-month').month,2);
assert.equal(byId(yearModel,'cross-month').sourceMonth,2);
assert.equal(byId(yearModel,'unplanned-actual').month,5);
assert.equal(byId(yearModel,'unplanned-actual').graceEndDay,null);
assert.equal(byId(yearModel,'unplanned-actual').actualAfterGrace,null);
assert.deepEqual(ids(yearModel.outsideYearRecords),['completed-prior-year','future-plan','old-actual-no-plan']);
assert.deepEqual(plain(byId(yearModel,'future-actual').reviewReasonCodes),['future-actual-dispatch']);
assert.deepEqual(plain(byId(yearModel,'future-year-actual').reviewReasonCodes),['future-actual-dispatch']);
const previous=model(yearRows,{year:2025});
assert.deepEqual(ids(previous.records),['completed-prior-year','old-actual-no-plan']);
assert.equal(previous.months[11][0],1);
reconciles(previous);
reconciles(yearModel);

// Actual dispatch survives bad planning evidence. Neither an invalid LBE nor
// an invalid actual can be replaced by a lower-priority date for open work.
const plans=model([
 record('missing-lbe',{LatestDispatch:null,OriginalDispatch:'2026-06-01',ActualDispatch:'2026-06-01'}),
 record('completed-bad-plan',{LatestDispatch:'not a date',ActualDispatch:'2026-06-02'}),
 record('completed-conflicting-plan',{LatestDispatch:'2026-07-01',ActualDispatch:'2026-06-03'}),
 record('completed-conflicting-plan',{LatestDispatch:'2026-04-01',ActualDispatch:'2026-06-03'}),
 record('invalid-lbe',{LatestDispatch:'not a date',OriginalDispatch:'2026-06-01'}),
 record('conflict-lbe',{LatestDispatch:'2026-06-01',OriginalDispatch:'2026-06-01'}),
 record('conflict-lbe',{LatestDispatch:'2026-06-02',OriginalDispatch:'2026-06-01'}),
 record('invalid-actual',{ActualDispatch:'not a date'}),
 record('conflict-actual',{ActualDispatch:'2026-12-11'}),
 record('conflict-actual',{ActualDispatch:'2026-12-12'}),
 record('same-day-duplicates',{ActualDispatch:'2026-12-10'}),
 record('same-day-duplicates',{ActualDispatch:'2026-12-10'})
]);
assert.deepEqual(ids(plans.records),['completed-bad-plan','completed-conflicting-plan','missing-lbe','same-day-duplicates']);
assert.equal(plans.completed,4);assert.equal(plans.reviewCount,4);assert.equal(plans.coverage.loadedDistinct,8);
assert.equal(byId(plans,'missing-lbe').planDay,null);
assert.equal(byId(plans,'missing-lbe').originalDispatchDay,day('2026-06-01'));
assert.equal(byId(plans,'completed-conflicting-plan').dates.LatestDispatch.kind,'issue');
assert.equal(byId(plans,'completed-bad-plan').planDay,null);
assert.equal(byId(plans,'invalid-lbe').reportingDay,null);
assert.equal(byId(plans,'conflict-actual').reportingField,null);
assert.deepEqual(plain(byId(plans,'conflict-lbe').dateValues.LatestDispatch),['2026-06-01','2026-06-02']);
assert.ok(byId(plans,'invalid-actual').reviewReasons[0].includes('invalid or conflicting'));
const differing=[record('baseline',{OriginalDispatch:'2026-01-01',LatestDispatch:'2026-02-01',ActualDispatch:'2026-03-20'})];
assert.equal(model(differing).onTime,1);
assert.equal(model(differing,{baseline:'original'}).completed,1);
assert.equal(model(differing,{baseline:'original'}).records[0].actualAfterGrace,true);
assert.equal(model(differing,{baseline:'original'}).records[0].month,2);
reconciles(plans);

// Only a blank LBE permits the initial date to supply the open dispatch month.
const openPlans=[
 record('fallback-day7',{LatestDispatch:null,OriginalDispatch:'2026-12-11'}),
 record('fallback-day8',{LatestDispatch:'',OriginalDispatch:'2026-12-10'}),
 record('prefer-lbe',{LatestDispatch:'2026-11-18',OriginalDispatch:'2025-10-19'}),
 record('old-fallback',{LatestDispatch:null,OriginalDispatch:'2025-12-29'}),
 record('invalid-fallback',{LatestDispatch:null,OriginalDispatch:'2026-02-30'}),
 record('missing-both',{LatestDispatch:null,OriginalDispatch:null}),
 record('lbe-only',{LatestDispatch:'2026-12-19'})
];
const open=model(openPlans);
assert.deepEqual(plain(open.totals),[0,2,2]);
assert.equal(byId(open,'fallback-day7').reportingField,'OriginalDispatch');
assert.equal(byId(open,'fallback-day7').graceEndDay,today);
assert.equal(byId(open,'fallback-day7').category,2);
assert.equal(byId(open,'fallback-day8').category,1);
assert.equal(byId(open,'prefer-lbe').reportingField,'LatestDispatch');
assert.equal(byId(open,'prefer-lbe').month,10);
assert.equal(byId(open,'old-fallback').executiveCoverageBucket,'outsideYear');
assert.deepEqual(plain(byId(open,'invalid-fallback').reviewReasonCodes),['plan-date-issue']);
assert.deepEqual(plain(byId(open,'missing-both').reviewReasonCodes),['missing-plan']);
const original=model(openPlans,{baseline:'original'});
assert.deepEqual(ids(original.records),['fallback-day7','fallback-day8']);
assert.equal(byId(original,'prefer-lbe').executiveCoverageBucket,'outsideYear');
assert.equal(byId(original,'lbe-only').executiveCoverageBucket,'review');
reconciles(open);reconciles(original);

// With a shared eligible site and no contradictory evidence, the source
// Overview and Executive should now agree on the IDs and calendar buckets.
const joined=[
 record('one',{Site:'ARDG',BusinessUnit:'ID',ActualDispatch:'2026-03-16',LatestDispatch:null}),
 record(' one ',{Site:'ARDG',BusinessUnit:'ID',ActualDispatch:'2026-03-16',LatestDispatch:null}),
 record('two',{Site:'ARDG',BusinessUnit:'ID',ActualDispatch:'2026-03-18',LatestDispatch:'2025-12-01'}),
 record('three',{Site:'ARDG',BusinessUnit:'ID',ActualDispatch:'2025-12-31',LatestDispatch:'2026-03-10'}),
 record('four',{Site:'ARDG',BusinessUnit:'ID',LatestDispatch:null,OriginalDispatch:'2026-12-12'}),
 record('five',{Site:'ARDG',BusinessUnit:'ID',LatestDispatch:null}),
 record('six',{Site:'ARDG',BusinessUnit:'ID',LatestDispatch:'2026-11-18'})
];
const filtered=base(joined,{site:'site:ARDG',unit:'ID'}),aligned=summarizeExecutive(filtered);
assert.deepEqual(ids(aligned.records),ids(filtered.records));
assert.deepEqual(plain(aligned.totals),[2,1,1]);
assert.equal(aligned.completed,filtered.totals[0]);
assert.equal(aligned.sites[0].months[2][0],2);
assert.equal(aligned.reviewCount,1);
assert.deepEqual(ids(aligned.outsideYearRecords),['three']);
assert.deepEqual(plain(aligned.months.map(month=>month.reduce((a,b)=>a+b,0))),plain(filtered.months.map(month=>month.reduce((a,b)=>a+b,0))));
reconciles(aligned);

// Later milestone/state evidence cannot manufacture dispatch or prove unfinished work.
const evidenceRows=[
 record('submitted',{ActualSubmission:'2026-12-12'}),
 record('approved',{ActualApproval:'2026-12-12'}),
 record('distributed-state',{SubStatus:'Distributed'}),
 record('approved-state',{ROStatus:'Health Authority Approved'}),
 record('closed-state',{SubStatus:'Closed State'}),
 record('cancelled',{SubStatus:'Cancelled'}),
 record('inactive',{ROStatus:'Inactive'}),
 record('conflict-state',{SubStatus:'Planned'}),
 record('conflict-state',{SubStatus:'In Progress'}),
 record('pending-approval',{SubStatus:'Pending Approval'}),
 record('open-state',{SubStatus:'In Progress',ROStatus:'Planned'}),
 record('invalid-submission',{ActualSubmission:'invalid'}),
 record('confirmed-actual',{ActualDispatch:'2026-12-10',ActualSubmission:'2026-12-12',ROStatus:'Health Authority Approved'})
];
const evidence=model(evidenceRows),inferred=model(evidenceRows,{inferred:true});
assert.deepEqual(ids(evidence.records),['confirmed-actual','open-state','pending-approval']);
assert.equal(evidence.reviewCount,9);
assert.deepEqual(plain(inferred.totals),plain(evidence.totals));
assert.deepEqual(ids(inferred.reviewRecords),ids(evidence.reviewRecords),'operational inference must not alter executive evidence rules');
assert.ok(byId(evidence,'approved-state').reviewReasons.some(reason=>reason.includes('Health Authority Approved')));
reconciles(evidence);

// Explicit false is separate; unknown/blank/unmapped/conflicted flags are not false.
const requirements=model([
 record('false',{DispatchRequired:false,ActualDispatch:'invalid'}),
 record('false-text',{DispatchRequired:' FALSE ',LatestDispatch:null}),
 record('false-current-actual',{DispatchRequired:false,ActualDispatch:'2026-01-11',LatestDispatch:'2025-12-31'}),
 record('false-old-actual',{DispatchRequired:false,ActualDispatch:'2025-12-31',LatestDispatch:'2026-01-11'}),
 record('blank',{DispatchRequired:null}),
 record('invalid',{DispatchRequired:'yes'}),
 record('conflict',{DispatchRequired:true}),
 record('conflict',{DispatchRequired:false})
]);
assert.equal(requirements.notRequiredCount,4);assert.equal(requirements.total,3);
assert.equal(requirements.notRequiredInYearCount,1);
assert.equal(byId(requirements,'conflict').dispatchRequired.kind,'conflict');
const unmapped=model([record('unmapped')],{mappedRoles:['SubID','LatestDispatch','Site']});
assert.equal(unmapped.total,1);assert.equal(unmapped.notRequiredCount,0);
reconciles(requirements);

// Exact known site aliases reconcile. Unknown/blank/multiple sites are retained
// separately and excluded consistently from the whole executive cohort.
const siteRows=[
 record('scr-both',{Site:'SCR'}),
 record('scr-both',{Site:'Abbott Diagnostics Scarborough, Inc.'}),
 record('scr-case',{Site:' abbott  diagnostics SCARBOROUGH, Inc. '}),
 record('abo',{Site:' abo '}),
 record('adj',{Site:'ADJ'}),
 record('adk',{Site:'ADK'}),
 record('ajg',{Site:'AJG'}),
 record('ardg',{Site:'ARDG'}),
 record('unknown',{Site:'Site X'}),
 record('unknown-case',{Site:'site x'}),
 record('multi',{Site:'SCR'}),
 record('multi',{Site:'ADK'}),
 record('blank',{Site:' '})
];
const siteSummary=model(siteRows);
assert.equal(siteSummary.total,7);assert.equal(siteSummary.siteCount,6);assert.equal(siteSummary.mainSiteCount,6);
assert.equal(siteSummary.sites.find(site=>site.key==='site:SCR').total,2);
assert.equal(siteSummary.scopedOutSiteCount,4);assert.equal(siteSummary.scopedDistinct,7);assert.equal(siteSummary.loadedDistinct,11);
assert.equal(siteSummary.sites.some(site=>site.key==='site:site x'),false);
assert.equal(siteSummary.unassignedCount,0);assert.equal(siteSummary.multipleSiteCount,0);
assert.deepEqual(plain(siteSummary.scopedOutSiteReasonCounts),{unassigned:1,multiple:1,other:2});
assert.equal(siteSummary.scopeLabel,'Six main sites');
assert.equal(byId(siteSummary,'scr-both').sourceSiteKey,'ambiguous');
assert.deepEqual(plain(byId(siteSummary,'scr-both').sites),['Abbott Diagnostics Scarborough, Inc.','SCR'],'retain original association evidence');
assert.deepEqual(plain(siteSummary.sites.slice(0,6).map(site=>site.shortLabel)),['ABO','ADJ','ADK','AJG','ARDG','SCR']);
reconciles(siteSummary);

// Canonical top filters must match site-card membership even when the code and
// full-name aliases occur on different IDs. Filtering retains all evidence rows.
const scarboroughName='Abbott Diagnostics Scarborough, Inc.';
const aliasRows=[
 record('code-only',{Site:'SCR',BusinessUnit:'ID'}),
 record('name-only',{Site:scarboroughName,BusinessUnit:'ID'}),
 record('both-aliases',{Site:'SCR',BusinessUnit:'ID'}),
 record('both-aliases',{Site:scarboroughName,BusinessUnit:'ID'}),
 record('true-multiple',{Site:'SCR',BusinessUnit:'ID'}),
 record('true-multiple',{Site:'ADK',BusinessUnit:'ID'}),
 record('name-case',{Site:' abbott  diagnostics SCARBOROUGH, Inc. ',BusinessUnit:'ID'}),
 record('alias-conflict',{Site:'SCR',BusinessUnit:'ID'}),
 record('alias-conflict',{Site:scarboroughName,BusinessUnit:'Other',LatestDispatch:'2026-12-11'}),
 record('other-site',{Site:'ABO',BusinessUnit:'ID'}),
 record('',{Site:scarboroughName,BusinessUnit:'ID'}),
 record(null,{Site:'ABO',BusinessUnit:'ID'})
];
const sourceSnapshot=JSON.stringify(aliasRows),fullAliasBase=base(aliasRows,{unit:'ID'}),choices=executiveSiteOptions(fullAliasBase);
assert.equal(choices.filter(site=>site.key==='site:SCR').length,1);
assert.equal(choices.some(site=>site.key==='site:'+scarboroughName),false);
assert.equal(executiveSiteFilterKey('site:'+scarboroughName),'site:SCR');
assert.equal(executiveSiteFilterKey('site: scr '),'site:SCR');
for(const filter of ['site:SCR','site:'+scarboroughName]){
 const kept=filterExecutiveSiteRows(aliasRows,filter);
 const selected=summarizeExecutive({...base(kept,{unit:'ID'}),siteFilter:executiveSiteFilterKey(filter)});
 assert.deepEqual(ids(selected.records),['both-aliases','code-only','name-case','name-only']);
 assert.equal(selected.sites.find(site=>site.key==='site:SCR').total,4);
 assert.equal(selected.reviewCount,1);assert.equal(selected.scopedOutSiteCount,1);assert.equal(selected.missingIdRows,1);
 assert.equal(byId(selected,'alias-conflict').dateValues.LatestDispatch.length,2,'canonical filtering keeps contradictory cross-BU evidence');
 assert.equal(selected.scopedOutSiteRecords[0].id,'true-multiple','canonical selection must not reassign genuinely shared sites');
 reconciles(selected);
}
assert.equal(JSON.stringify(aliasRows),sourceSnapshot,'canonical filtering must not mutate supplied rows');
assert.deepEqual(ids(base(aliasRows,{unit:'ID',site:'site:SCR'}).allRecords),['alias-conflict','both-aliases','code-only','true-multiple'],'operational source-value site filtering remains unchanged');
const spacedIDs=model([record('ID  A'),record('ID A')]);assert.equal(spacedIDs.total,2,'distinct IDs retain internal whitespace');

// Shared filtering selects IDs, retaining cross-membership conflicts for review.
const shared=model([
 record('cross-site',{BusinessUnit:'ID',Site:'ADK'}),
 record('cross-site',{BusinessUnit:'Other',Site:'SCR',LatestDispatch:'2026-12-11'}),
 record('keep',{BusinessUnit:'ID',Site:'ADK'}),
 record('omit',{BusinessUnit:'Other',Site:'ADK'})
],{unit:'ID',site:'site:ADK'});
assert.equal(shared.coverage.loadedDistinct,2);assert.equal(shared.total,1);assert.equal(shared.reviewCount,0);assert.equal(shared.scopedOutSiteCount,1);
assert.equal(shared.scopedOutSiteRecords.find(record=>record.id==='cross-site').dateValues.LatestDispatch.length,2);
assert.equal(shared.scopeLabel,'Selected main sites');
reconciles(shared);
const unknownSelected=model(siteRows,{site:'site:Site X'});
assert.equal(unknownSelected.total,0);assert.equal(unknownSelected.reviewCount,0);assert.equal(unknownSelected.scopedOutSiteCount,1);reconciles(unknownSelected);

// Missing IDs are delivered rows, not submissions. Review reasons may overlap.
const missing=model([
 record('missing-all',{LatestDispatch:null,OriginalDispatch:null}),
 record('overlap',{ActualSubmission:'2026-12-12',ActualApproval:'2026-12-13',SubStatus:'Distributed'}),
 record(' ',{LatestDispatch:'2026-12-10'}),
 record(null,{LatestDispatch:'2026-12-10'})
]);
assert.equal(missing.missingIdRows,2);assert.equal(missing.coverage.loadedDistinct,2);assert.equal(missing.reviewCount,2);
assert.equal(byId(missing,'overlap').reviewReasons.length,3);
assert.ok(missing.reviewReasons.reduce((sum,reason)=>sum+reason.count,0)>missing.reviewCount);
reconciles(missing);
const duplicatedBase=base([record('unexpected-duplicate')]);duplicatedBase.allRecords.push({...duplicatedBase.allRecords[0]});
const duplicateSummary=summarizeExecutive(duplicatedBase);
assert.equal(duplicateSummary.coverage.loadedDistinct,1);assert.equal(duplicateSummary.reviewCount,1);reconciles(duplicateSummary);
const empty=model([]);assert.equal(empty.total,0);assert.equal(empty.siteCount,0);reconciles(empty);
console.log('PASS: actual LM dispatch year and month, blank-LBE initial fallback, day-seven/day-eight boundaries, six-site scope, retained review evidence, no milestone inference, distinct IDs, site aliases, shared filters and count reconciliation.');
