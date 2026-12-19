const assert=require('node:assert/strict');
(async()=>{const {collect,executiveSummary,executiveMarkets,selectPage,isKey,day,mapTable,referenceDay,describeNext,filterRows,summarizeRows,sortRows}=await import('./key-submissions.logic.js');const row=(id,x={})=>({SubID:id,KeySubmission:'Key Submission',BusinessUnit:'ID',LatestDispatch:'2026-03-01',...x});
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
const ready=(id,country,product,date,extra={})=>row(id,{
 Country:country,Product:product,ActualDispatch:'2026-03-01',ActualSubmission:'2026-05-01',LatestApproval:date,...extra
});
// Synthetic aliases and quarter boundaries only.
const portfolio=[
 ready('01','Canada','Clearview PBP2a kit','2026-08-03',{ActualApproval:'2026-05-09'}),
 ready('01','CA','Clearview PBP2a kit','2026-08-03',{ActualApproval:'2026-05-09',Site:'Another join'}),
 ready('02','CAN','Clearview PBP2a other kit','2026-08-03',{ActualApproval:'2026-05-09'}),
 ready('03','Philippines (the)','Determine example','2027-03-31'),
 ready('03','PH','Second product','2027-03-31'),
 ready('04','Mexico','Example Rapid Test (ABON)','2027-04-01'),
 ready('05','MEX','Example assay','2027-09-30'),
 ready('06','Tanzania, the United Republic of','Example reader','2027-10-01'),
 ready('07','Thailand','Example device','2028-01-15'),
 ready('08','WHO (Multi-country)','Example buffer',null),
 ready('09','European Union (EU - Multicountry)','Example reader','2027-05-12'),
 ready('09','EU','Example reader','2027-05-13'),
 row('10',{Product:'Device',Country:'Country X'}),
 row('11',{Product:'Device',Country:'Mexico',ActualDispatch:'2026-03-01'}),
 row('11',{Product:'Device',Country:'Thailand',ActualDispatch:'2026-03-01'}),
 row('12',{Country:'',ActualApproval:'2027-02-01'}),
 row('13',{Country:'Mexico',ActualApproval:'2026-06-05'}),
 row('13',{Country:'Mexico',ActualApproval:'2026-06-08'})
];
const checks=collect(portfolio).records;
const stats=executiveSummary(checks),tiles=stats.groups.flatMap(g=>g.tiles);
assert.deepEqual([stats.total,stats.approved,stats.planned,stats.later,stats.early,stats.review,stats.marketCount],[13,3,4,1,2,3,5]);
assert.deepEqual(stats.quarters,[1,1,1,1]);
assert.equal(tiles.length,13);
assert.equal(new Set(tiles.map(t=>t.record.id)).size,13);
const tile=id=>tiles.find(t=>t.record.id===id);
assert.equal(stats.groups.find(g=>g.label==='Clearview PBP2a').tiles.length,2);
assert.ok(stats.groups.find(g=>g.label==='ABON rapid tests'));
assert.equal(stats.groups.find(g=>g.label==='Determine').tiles[0].record.products.length,2);
assert.deepEqual(['01','02','03','04','05','06','07','08','09','10','11','12'].map(id=>tile(id).code),['CAN','CAN','PHL','MEX','MEX','TZA','THA','WHO','EU','?','+2','—']);
assert.equal(tile('07').year,2028);
assert.equal(tile('12').kind,'approved');
assert.equal(tile('11').market,'Mexico, Thailand');
assert.equal(tile('09').kind,'review');
assert.equal(tile('09').year,null);
assert.equal(tile('13').kind,'review');
assert.deepEqual(executiveSummary(collect([...portfolio].reverse()).records),stats);
assert.equal(executiveSummary(selectPage(checks,{attention:'approved',size:1}).matches).total,3);
assert.deepEqual(executiveSummary([]),{total:0,marketCount:0,groups:[],approved:0,planned:0,later:0,early:0,review:0,quarters:[0,0,0,0]});
assert.equal(executiveSummary(result.records).total,10000);
const byMarket=rows=>executiveMarkets(executiveSummary(collect(rows).records));
const grouped=executiveMarkets(stats);
assert.equal(grouped.highlight,null);
assert.deepEqual(grouped.groups.map(g=>g.label),stats.groups.map(g=>g.label));
const canadian=grouped.groups.find(g=>g.label==='Clearview PBP2a').markets;
assert.equal(canadian.length,1);
assert.deepEqual(canadian[0],{label:'Canada',code:'CAN',kind:'approved',stage:'Approved',year:2026,tiles:[tile('01'),tile('02')]});
assert.deepEqual(executiveMarkets(executiveSummary([])),{groups:[],highlight:null});
const fourth=(id,country,product='Example test')=>ready(id,country,product,'2027-10-19');
const canada=[fourth('a','CAN','Determine A'),fourth('a','Canada','Determine A'),fourth('b','CA','Detrmine B'),fourth('c','Canada','DETRMINE C')];
const canadaView=byMarket(canada);
assert.deepEqual(canadaView.highlight,{market:'Canada',quarter:4,count:3,total:3});
assert.deepEqual(canadaView.groups.map(g=>g.label),['Determine']);
const canadaChips=canadaView.groups[0].markets;
assert.equal(canadaChips.length,1);
assert.equal(canadaChips[0].tiles.length,3);
assert.deepEqual(canadaChips[0].tiles[1].record.products,['Detrmine B']);
const mexico=[fourth('a','MX'),fourth('b','Mexico'),fourth('c','MEX','Another product')];
assert.deepEqual(byMarket(mexico).highlight,{market:'Mexico',quarter:4,count:3,total:3});
assert.equal(byMarket(mexico).groups.length,2);
assert.equal(byMarket([fourth('a','MX'),fourth('a','Mexico')]).highlight,null);
const mixed=[...mexico.slice(0,2),fourth('c','Mexico'),fourth('c','IE')];
assert.deepEqual(byMarket(mixed).highlight,{market:'Mexico',quarter:4,count:2,total:3});
assert.equal(byMarket([...mixed,fourth('d','')]).highlight,null);
assert.equal(byMarket([...mixed,fourth('d','WHO')]).highlight,null);
const ambiguous=['EU','European Union','WHO','WHO (Multi-country)','','','Unmapped','Unmapped'].map((country,i)=>fourth('t'+i,country));
ambiguous.push(fourth('p','IE'),fourth('p','France'),fourth('q','Ireland'),fourth('q','FR'));
const unclear=byMarket(ambiguous);
assert.equal(unclear.groups[0].markets.length,10);
assert.ok(unclear.groups[0].markets.every(m=>m.tiles.length===1));
assert.equal(unclear.groups[0].markets.filter(m=>m.code==='?').length,2);
assert.equal(unclear.highlight,null);
const stages=byMarket([
 ready('a','CN','Panel','2027-03-01'),ready('b','China','Panel','2027-09-10'),
 ready('c','CHN','Panel','2028-05-04'),ready('d','China','Panel','2029-03-11'),
 ready('e','CN','Panel',null,{ActualApproval:'2027-01-03'}),
 row('f',{Product:'Panel',Country:'CHN'}),
 row('g',{Product:'Panel',Country:'China',ActualDispatch:'2026-03-01',LatestSubmission:'2026-04-23'}),
 ready('h','China','Panel',null),ready('i','China','Panel',null,{ActualApproval:'Invalid'})
]);
assert.equal(stages.groups[0].markets.length,8);
assert.ok(stages.groups[0].markets.every(m=>m.label==='China'));
assert.equal(stages.groups[0].markets.filter(m=>m.kind==='early').length,2);
assert.equal(stages.groups[0].markets.find(m=>m.kind==='plan').tiles.length,2);
assert.equal(stages.highlight,null);
const first=[ready('i','France','Item','2027-01-01'),ready('j','France','Item','2027-03-31')];
assert.deepEqual(byMarket([...mexico,...first]).highlight,{market:'Mexico',quarter:4,count:3,total:3});
assert.deepEqual(byMarket([...mixed,...first]).highlight,{market:'France',quarter:1,count:2,total:2});
assert.deepEqual(byMarket([...mexico.slice(0,2),...first]).highlight,{market:'France',quarter:1,count:2,total:2});
console.log('PASS: executive market groups and quarterly highlights, executive summaries, fixed 2026, ID-only, exact key flag, no Non-Key false positives, date priority/conflicts, multiple memberships, 30,000 rows, yesterday reference, truthful milestone summaries, filter/sort/paging, canonical membership preservation and search.');})().catch(e=>{console.error(e);process.exit(1)});
