const assert=require('node:assert/strict');
(async()=>{const {collect,executiveSummary,selectPage,isKey,day,mapTable,referenceDay,describeNext,filterRows,summarizeRows,sortRows}=await import('./key-submissions.logic.js');const row=(id,x={})=>({SubID:id,KeySubmission:'Key Submission',BusinessUnit:'ID',LatestDispatch:'2026-03-01',...x});
assert.equal(isKey('Non-Key Submission'),false);assert.equal(isKey(' key submission '),true);assert.equal(isKey(''),false);assert.ok(Number.isNaN(day('2026-02-30')));assert.equal(day('2026-03-01T23:00:00-05:00'),Date.UTC(2026,2,1));
const data=[row('a',{Product:'One'}),row('a',{Product:'Two',Country:'France'}),row('b',{KeySubmission:'Non-Key Submission'}),row('c',{BusinessUnit:'CMI'}),row('d',{ActualDispatch:'2025-01-01'}),row('e',{LatestDispatch:null}),row('f',{ActualDispatch:'2026-04-01',LatestDispatch:'2027-01-01',ActualSubmission:'2026-05-01',LatestApproval:'2026-07-01'}),row('g',{LatestDispatch:'bad',OriginalDispatch:'2026-01-01'}),row('h',{ActualDispatch:'2026-03-01',ActualApproval:'2026-08-01'}),row('i',{BusinessUnit:' id ',KeySubmission:'KEY SUBMISSION'}),row('',{})];let result=collect(data);assert.equal(result.records.length,4);assert.equal(result.records.find(r=>r.id==='a').products.length,2);assert.deepEqual(result.undated,['e']);assert.deepEqual(result.outside,['d']);assert.equal(result.excluded[0].id,'g');assert.equal(result.records.find(r=>r.id==='f').next,'Approval');assert.equal(result.records.find(r=>r.id==='h').next,'Approved');assert.equal(result.unidentified,1);
const conflicting=collect([row('c'),row('c',{LatestDispatch:'2026-04-01'})]);assert.equal(conflicting.records.length,0);assert.equal(conflicting.excluded.length,1);
for(const label of ['Key Submission','Key Submissions',' KEY SUBMISSIONS ','Key_Submissions'])assert.equal(isKey(label),true,label);
for(const label of ['Non-Key Submission','Non-Key Submissions','Non Key Submissions','Not Key Submissions','Key Submissions pending',null])assert.equal(isKey(label),false,String(label));
assert.equal(collect([row('plural',{KeySubmission:'Key Submissions'}),row('negative',{KeySubmission:'Non-Key Submissions'})]).records.length,1);
assert.deepEqual(collect(data.map(r=>({...r,KeySubmission:r.KeySubmission==='Key Submission'?'Key Submissions':r.KeySubmission}))).records,result.records);
assert.ok(mapTable({columns:[],rows:[]}).missing.includes('KeySubmission'));assert.throws(()=>mapTable({columns:[{roles:{SubID:true}},{roles:{SubID:true}}]}),/one column/);
const noDispatch=(id,x={})=>row(id,{LatestDispatch:null,DispatchRequired:false,LatestSubmission:'2026-05-01',...x});
let flags=collect([noDispatch('alternative'),noDispatch('submitted',{ActualSubmission:'2026-02-01',LatestApproval:'2026-08-01'}),noDispatch('approved',{LatestSubmission:null,ActualApproval:'2026-08-01'}),noDispatch('blank',{DispatchRequired:null}),noDispatch('invalid',{DispatchRequired:'no'}),noDispatch('true',{DispatchRequired:true})]);
assert.deepEqual(flags.records.map(r=>r.id).sort(),['alternative','approved','submitted']);
assert.equal(flags.records.find(r=>r.id==='alternative').next,'Submission');assert.equal(flags.records.find(r=>r.id==='alternative').alternativeScope,true);assert.equal(flags.records.find(r=>r.id==='alternative').dates.LatestDispatch.value,null);assert.equal(flags.records.find(r=>r.id==='submitted').next,'Approval');assert.equal(flags.records.find(r=>r.id==='approved').next,'Approved');
flags=collect([row('known-dispatch',{DispatchRequired:false,ActualDispatch:'2025-01-01',LatestSubmission:'2026-02-01'}),noDispatch('bad-dispatch',{ActualDispatch:'bad'}),noDispatch('bad-submission',{ActualSubmission:'bad',ActualApproval:'2026-06-01'}),noDispatch('future-reference',{ActualSubmission:'2027-01-01'})]);assert.equal(flags.records.length,0);assert.deepEqual(flags.excluded.map(r=>r.id),['bad-dispatch','bad-submission']);assert.deepEqual(flags.outside,['known-dispatch','future-reference']);
flags=collect([row('false',{DispatchRequired:false}),row('true',{DispatchRequired:' TRUE '}),row('blank'),row('conflict',{DispatchRequired:false}),row('conflict',{DispatchRequired:true,BusinessUnit:'CMI',Product:'Other membership'}),row('invalid',{DispatchRequired:'maybe'})],{dispatchFilter:'review'});assert.deepEqual(flags.records.map(r=>r.id),['conflict','invalid']);assert.equal(flags.records[0].dispatchRequired.kind,'conflict');assert.ok(flags.records[0].products.includes('Other membership'));
assert.equal(collect([row('false',{DispatchRequired:false})],{dispatchFilter:'false',dispatchMapped:false}).records.length,0);assert.equal(collect([row('unmapped')],{dispatchFilter:'unmapped',dispatchMapped:false}).records.length,1);assert.equal(collect([noDispatch('unmapped')],{dispatchMapped:false}).records.length,0);
assert.equal(mapTable({columns:[{roles:{SubID:true}},{roles:{KeySubmission:true}},{roles:{BusinessUnit:true}},{roles:{LatestSubmission:true}}],rows:[]}).missing.length,0);assert.equal(mapTable({columns:[],rows:[]}).dispatchMapped,false);assert.equal(mapTable({columns:[{roles:{DispatchRequired:true}}],rows:[[false]]}).dispatchMapped,true);assert.throws(()=>mapTable({columns:[{roles:{DispatchRequired:true}},{roles:{DispatchRequired:true}}]}),/one column/);
// A conflicted actual milestone cannot count as approved because a different
// actual approval field happens to be usable. The registration remains in scope.
const broken=collect([row('actual-conflict',{ActualSubmission:'bad',ActualApproval:'2026-08-01'})]).records[0];
assert.equal(broken.next,'Check dates');assert.equal(broken.complete,false);assert.equal(describeNext(broken).approved,false);assert.equal(describeNext(broken).review,true);

const fixedNow=new Date(2026,11,3,12),asOf=Date.UTC(2026,11,2),DAY=86400000;
assert.equal(referenceDay(fixedNow),asOf);
assert.equal(referenceDay(new Date(2027,0,1,1)),Date.UTC(2026,11,31));
assert.equal(referenceDay(new Date(2026,2,30,1)),Date.UTC(2026,2,29));
assert.equal(referenceDay(new Date(2026,9,26,1)),Date.UTC(2026,9,25));
assert.throws(()=>referenceDay(new Date(NaN)),/valid current date/);
const pending={next:'Approval',target:asOf,complete:false,issues:[],dispatchRequired:{key:'true'}};
assert.equal(describeNext({...pending,target:asOf-DAY},{now:fixedNow}).overdue,true);
assert.equal(describeNext({...pending,target:asOf-DAY},{asOf}).label,'1 day overdue');
assert.equal(describeNext(pending,{asOf}).overdue,false);
assert.equal(describeNext(pending,{asOf}).due30,true);
assert.equal(describeNext({...pending,target:asOf+30*DAY},{asOf}).due30,true);
assert.equal(describeNext({...pending,target:asOf+31*DAY},{asOf}).due30,false);
assert.equal(describeNext({...pending,target:null},{asOf}).missingTarget,true);
assert.equal(describeNext({...pending,target:null},{asOf}).review,true);
assert.equal(describeNext({...pending,target:asOf-DAY,issues:['OriginalDispatch']},{asOf}).review,true);
assert.equal(describeNext({...pending,target:asOf-DAY,issues:['OriginalDispatch']},{asOf}).overdue,true,'Independent source review does not conceal a usable overdue target');
assert.equal(describeNext({...pending,dispatchRequired:{key:'review'}},{asOf}).review,true);
assert.equal(describeNext({...pending,next:'Approved',complete:false},{asOf}).approved,true,'Approval truth follows the resolved milestone, not an inconsistent flag');
assert.equal(describeNext({...pending,next:'Check dates',complete:true},{asOf}).approved,false);
assert.equal(describeNext({...pending,next:'Approved',issues:['OriginalDispatch']},{asOf}).review,true,'Approved evidence can coexist with an unrelated date issue');

const planning=collect([
 row('SORT-A',{LatestDispatch:'2026-12-01',Product:'Zulu',Country:'France',Site:'ADK',SubStatus:'Planned'}),
 row('SORT-B',{LatestDispatch:'2026-12-02',Product:'Alpha',Country:'Germany',Site:'ABO',SubStatus:'In Progress'}),
 row('SORT-C',{ActualDispatch:'2026-10-01',ActualSubmission:'2026-11-01',LatestApproval:'2027-01-01',Product:'Beta',Country:'France',Site:'ADK'}),
 row('SORT-D',{ActualDispatch:'2026-10-01',ActualSubmission:'2026-11-01',LatestApproval:'2027-01-02',Country:'Germany',Site:'ADK'}),
 row('SORT-MISSING',{ActualDispatch:'2026-10-01',Product:'Other',Site:'ABO'}),
 row('SORT-APPROVED',{ActualApproval:'2026-11-01',Country:'France',Product:'Approved product'}),
 row('SORT-CONFLICT',{ActualSubmission:'bad',ActualApproval:'2026-11-01',Country:'France'})
]).records;
const originalSnapshot=JSON.stringify(planning),page=selectPage(planning,{now:fixedNow,size:3});
assert.deepEqual(page.summary,{total:7,overdue:1,due30:2,approved:1,review:2});
assert.equal(page.asOf,asOf);assert.equal(page.rows.length,3);assert.equal(page.pages,3);
assert.deepEqual(selectPage(planning,{now:fixedNow,attention:'overdue'}).matches.map(r=>r.id),['SORT-A']);
assert.deepEqual(selectPage(planning,{now:fixedNow,attention:'overdue'}).summary,page.summary,'Attention selection does not change summary totals');
assert.deepEqual(selectPage(planning,{now:fixedNow,country:'France',site:'ADK'}).matches.map(r=>r.id),['SORT-A','SORT-C']);
assert.deepEqual(selectPage(planning,{now:fixedNow,country:'France',site:'ADK'}).summary,{total:2,overdue:1,due30:1,approved:0,review:0});
assert.equal(filterRows(planning,{now:fixedNow,status:'planned'})[0].id,'SORT-A');
assert.deepEqual(filterRows(planning,{now:fixedNow,stage:'approval'}).map(r=>r.id),['SORT-C','SORT-D']);
assert.deepEqual(filterRows(planning,{now:fixedNow,stage:'review'}).map(r=>r.id),['SORT-CONFLICT']);
assert.equal(selectPage(planning,{now:fixedNow,query:'Zulu',page:99}).page,0);
assert.equal(selectPage(planning,{now:fixedNow,query:'not present',page:99}).pages,1);
assert.equal(selectPage(planning,{now:fixedNow,size:3,page:99}).page,2);
assert.equal(selectPage(planning,{now:fixedNow,size:0,page:-1}).size,1);
assert.deepEqual(selectPage(planning,{now:fixedNow,sort:'next-desc'}).matches.slice(0,4).map(r=>r.id),['SORT-D','SORT-C','SORT-B','SORT-A']);
assert.equal(selectPage(planning,{now:fixedNow,sort:'next-desc'}).matches.at(-1).id,'SORT-APPROVED','Approved remains after pending in date order');
assert.deepEqual(sortRows(planning,{sort:'id',direction:'desc'}).map(r=>r.id),[...planning].map(r=>r.id).sort().reverse());
assert.equal(selectPage(planning,{now:fixedNow,sort:'product',query:'Alpha'}).matches[0].products[0],'Alpha');
assert.deepEqual(summarizeRows(filterRows(planning,{now:fixedNow,attention:'approved'}),{now:fixedNow}),{total:1,overdue:0,due30:0,approved:1,review:0});
assert.equal(JSON.stringify(planning),originalSnapshot,'Filtering, sorting, summaries and pagination never mutate canonical records');
const joinedMembership=collect([row('JOIN',{Product:'First',Country:'France',Site:'ADK'}),row('JOIN',{Product:'Second',Country:'Germany',Site:'ABO'})]).records;
const matchedMembership=filterRows(joinedMembership,{country:'France',site:'ABO',query:'Second',now:fixedNow});
assert.equal(matchedMembership.length,1,'Local facets select whole submissions using their recorded membership lists');
assert.equal(matchedMembership[0],joinedMembership[0]);assert.deepEqual(matchedMembership[0].countries,['France','Germany']);

result=collect(Array.from({length:30000},(_,i)=>row('K'+String(Math.floor(i/3)).padStart(5,'0'))));assert.equal(result.records.length,10000);assert.equal(selectPage(result.records).rows.length,10);assert.equal(selectPage(result.records,{page:1}).rows[0].id,'K00010');assert.equal(selectPage(result.records,{query:'K00010',page:99}).page,0);assert.equal(selectPage(result.records,{query:'absent'}).rows.length,0);assert.equal(selectPage(result.records.slice(0,3)).rows.length,3);
const checks=collect([
 row('01',{Site:'scr',ActualApproval:'2026-03-05'}),
 row('01',{Site:'Abbott Diagnostics Scarborough, Inc.',ActualApproval:'2026-03-05',Product:'Duplicate join'}),
 row('02',{Site:'ADK',ActualApproval:'2027-03-07'}),
 row('02',{Site:'ABO',ActualApproval:'2027-03-07'}),
 row('03',{Site:'',ActualDispatch:'2026-04-04',ActualSubmission:'2026-05-04'}),
 row('04',{Site:'Other',ActualApproval:'2026-12-32'}),
 row('05',{Site:'  adk  ',ActualApproval:'2026-06-05'}),
 row('05',{Site:'  adk  ',ActualApproval:'2026-06-08'})
]).records;
assert.deepEqual(executiveSummary(checks),{total:5,approved:2,awaiting:1,peak:1,peakMonths:['2026-03','2027-03'],sites:[{site:'ADK',total:1,approved:0},{site:'SCR',total:1,approved:1}]});
assert.equal(executiveSummary(selectPage(checks,{attention:'approved',size:1}).matches).total,2);
assert.deepEqual(executiveSummary([]),{total:0,approved:0,awaiting:0,peak:0,peakMonths:[],sites:[]});
console.log('PASS: executive summaries, fixed 2026, ID-only, exact key flag, no Non-Key false positives, date priority/conflicts, multiple memberships, 30,000 rows, yesterday reference, truthful milestone summaries, filter/sort/paging, canonical membership preservation and search.');})().catch(e=>{console.error(e);process.exit(1)});
