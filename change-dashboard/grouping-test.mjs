import assert from 'node:assert/strict';
import {analyze,derive,GROUPINGS,roles,mapTable,toCsv,topFilterMapped,linkedSubmissionContext} from './logic.mjs';

const asOf=Date.UTC(2026,11,3),all={view:'all'},base={ChangeID:'CHANGE-A',ChangeStatus:'In Progress',EventName:'EVENT-A',EventState:'In Progress State',EventSubtype:'Product Change Assessment',EventDescription:'Actual event description',EventQMS:'EVENT-QMS',AppID:'APP-A',AppStatus:'Active',ROID:'RO-A',ROStatus:'In Progress',SubID:'SUB-A',SubStatus:'Planned',Country:'France',CommercialRegion:'Europe',Manufacturer:'ADK',Product:'Assay',BusinessUnit:'ID',CatalogNumber:'001',DispatchRequired:true,LatestDispatch:'2026-12-01',LatestSubmission:'2027-01-01',LatestApproval:'2027-03-01'};
const row=(extra={})=>({...base,...extra}),analyzeAs=(rows,groupBy,extra={})=>analyze(rows,{asOf,groupBy,...extra}),run=(rows,groupBy,state={})=>derive(analyzeAs(rows,groupBy),{...all,...state}),get=(result,id)=>result.shown.find(c=>c.id===id);
assert.equal(roles.length,72);assert.deepEqual(Object.keys(GROUPINGS),['change','event','application','ro','submission','registration']);
for(const [groupBy,field,stateField]of [['ro','ROID','ROStatus'],['submission','SubID','SubStatus'],['registration','RegistrationID','RegistrationState']]){
 assert.equal(GROUPINGS[groupBy].field,field);assert.equal(GROUPINGS[groupBy].state,stateField);
 assert.deepEqual(mapTable({columns:[{roles:{[field]:true}}],rows:[['ONLY-ID']]}).missing,[],'each new primary ID can open the visual without a parent field');
}
const rows=[
 row({RegistrationID:'REG-APPROVED',RegistrationState:'Approved',RegistrationCountry:'France',RegistrationStart:'2026-09-01'}),
 row({RegistrationID:'REG-PENDING',RegistrationState:'Planned',RegistrationCountry:'France'}),
 row({SubID:'SUB-B',RegistrationID:'REG-DISPATCH',RegistrationState:'Planned',RegistrationCountry:'France'}),
 row({ROID:'RO-C',SubID:'SUB-C',SubStatus:'Completed',Country:'Germany',RegistrationID:'REG-SENT',RegistrationState:'Planned',RegistrationCountry:'Germany'}),
 row({ChangeID:'',EventName:'',EventSubtype:'',EventDescription:'',EventQMS:'',AppID:'',ROID:'',SubID:'',RegistrationID:'REG-ORPHAN',RegistrationState:'Approved',RegistrationCountry:'Canada',Country:''}),
 row({ChangeID:'',EventName:'',EventSubtype:'',EventDescription:'',EventQMS:'',AppID:'',ROID:'',SubID:'',RegistrationID:'REG-ORPHAN-PENDING',RegistrationState:'Planned',RegistrationCountry:'Japan',Country:''}),
 row({AppID:'',ROID:'',SubID:'SUB-ORPHAN',Country:'Italy'}),
 row({ROID:'RO-ONLY',SubID:'',Country:'Spain'}),
 row({AppID:'APP-NO-LEAF',ROID:'',SubID:'',Country:'Portugal'})
];
rows.push({...rows[0],CatalogNumber:'002'});
const ro=run(rows,'ro'),sub=run(rows,'submission'),reg=run(rows,'registration');
assert.equal(ro.shown.length,3);assert.equal(sub.shown.length,4);assert.equal(reg.shown.length,6,'joined duplicates do not inflate primary rows');
assert.equal(ro.visibleCoverage.ro,3);assert.equal(sub.visibleCoverage.submission,4);assert.equal(reg.visibleCoverage.registration,6);
assert.deepEqual(get(ro,'RO-A').related.ids.submission,['SUB-A','SUB-B']);assert.deepEqual(get(sub,'SUB-A').related.ids.submission,['SUB-A']);
assert.deepEqual(get(reg,'REG-PENDING').related.ids.registration,['REG-PENDING'],'registration rows contain no sibling registration IDs');
assert.equal(get(reg,'REG-APPROVED').done,1);assert.equal(get(reg,'REG-PENDING').done,0);
assert.equal(get(reg,'REG-PENDING').next.stage,'review','a planned registration cannot borrow approval from its sibling on the same SubID');
assert.match(get(reg,'REG-PENDING').next.action,/registration state/);
assert.equal(get(reg,'REG-DISPATCH').next.stage,'dispatch','a complete unique pending filing path can provide next work');
assert.equal(get(reg,'REG-SENT').next.stage,'approval');assert.equal(get(reg,'REG-SENT').registration.state,'Planned');
assert.equal(get(sub,'SUB-C').closed,false,'Completed submission means sent to authority, not a closed parent');
assert.equal(get(sub,'SUB-C').flags.approval,true);assert.equal(sub.counts.approval,1);
assert.equal(get(sub,'SUB-ORPHAN').next.stage,'review');assert.equal(get(sub,'SUB-ORPHAN').next.due,null,'missing upstream path cannot create a dispatch deadline');
assert.equal(get(ro,'RO-ONLY').next.stage,'review');assert.equal(get(ro,'RO-ONLY').next.ro.state,'In Progress');
const orphan=get(reg,'REG-ORPHAN');assert.equal(orphan.status,'Approved');assert.equal(orphan.done,1,'own approved registration is approval evidence without fabricated upstream IDs');
assert(orphan.attention);assert(orphan.issues.some(i=>/path is missing/.test(i)));assert.equal(orphan.related.counts.submission,0);
assert.equal(orphan.countries[0].name,'Canada');assert.equal(orphan.next.registration.id,'REG-ORPHAN');
assert.equal(get(reg,'REG-ORPHAN-PENDING').next.stage,'review');assert.equal(get(reg,'REG-ORPHAN-PENDING').next.due,null);
assert.equal(analyzeAs(rows,'registration').missing.length,3);assert.equal(analyzeAs(rows,'event').registrationRecords.size,0,'existing parent views skip new registration processing');

for(const kind of ['ro','submission','registration']){
 const field=GROUPINGS[kind].field,primary=kind==='ro'?'RO-A':kind==='submission'?'SUB-A':'REG-APPROVED';
 const selected=get(run(rows,kind,{status:[kind==='registration'?'Approved':kind==='ro'?'In Progress':'Planned'],country:['France'],unit:['ID'],catalogCodes:['001']}),primary);assert(selected,'own state and existing multiselect filters work in '+kind);
 assert(selected.scopedRows.every(r=>r[field]===primary));
 assert.equal(selected.eventDescriptions[0],'Actual event description');assert.deepEqual(selected.eventQMS,['EVENT-QMS']);
 const csv=toCsv([selected],kind);assert(csv.startsWith('"'+GROUPINGS[kind].label+' ID"'));assert(csv.includes(primary));
}
const upstreamInactive=run([row({SubStatus:'Withdrawn',ROStatus:'Archived',AppStatus:'Inactive',RegistrationID:'REG-ACTIVE',RegistrationState:'Approved',RegistrationCountry:'France'})],'registration').shown[0];
assert(upstreamInactive);assert.equal(upstreamInactive.done,1);assert.equal(upstreamInactive.scopedRows.length,1,'own active registration is not hidden by inactive ancestors');
assert(upstreamInactive.issues.some(i=>/inactive/.test(i)));
const inactiveRows=[row({RegistrationID:'REG-INACTIVE',RegistrationState:'Withdrawn',RegistrationCountry:'France'})];
assert.equal(run(inactiveRows,'registration').shown.length,0);const shownInactive=run(inactiveRows,'registration',{includeInactive:true});assert.equal(shownInactive.shown.length,1);assert.equal(shownInactive.shown[0].next.registration.state,'Withdrawn','Include inactive preserves the registration own evidence card');assert.equal(shownInactive.shown[0].next.stage,'excluded');assert.equal(shownInactive.counts.dispatch,0);
assert.equal(run([row({SubID:'',ROStatus:'Withdrawn'})],'ro',{includeInactive:true}).shown[0].next.ro.state,'Withdrawn','an excluded RO-only item also retains its own state');
const preferred=run([row({RegistrationID:'REG-COUNTRY',RegistrationState:'Approved',RegistrationCountry:'Canada',Country:'France'})],'registration').shown[0];
assert.equal(preferred.countries[0].name,'Canada');assert.equal(preferred.done,1);assert(preferred.issues.some(i=>/country differs/.test(i)));
const fallback=run([row({RegistrationID:'REG-FALLBACK',RegistrationState:'Approved',RegistrationCountry:''})],'registration').shown[0];assert.equal(fallback.countries[0].name,'France');
const ownCountryOnly=analyzeAs([{RegistrationID:'REG-COUNTRY-ONLY',RegistrationState:'Approved',RegistrationCountry:'Canada'}],'registration',{mappedFields:['RegistrationID','RegistrationState','RegistrationCountry']});
assert(topFilterMapped(ownCountryOnly,'country'));assert.equal(derive(ownCountryOnly,{...all,country:['Canada'],unit:['ID']}).shown.length,1);
const conflictingCountry=run([row({RegistrationID:'REG-CONFLICT',RegistrationState:'Approved',RegistrationCountry:'France'}),row({RegistrationID:'REG-CONFLICT',RegistrationState:'Approved',RegistrationCountry:'Canada'})],'registration').shown[0];
assert.equal(conflictingCountry.countries[0].name,'Country not recorded');assert.equal(conflictingCountry.done,0);assert(conflictingCountry.attention);
const stateConflictRows=[row({RegistrationID:'REG-STATE',RegistrationState:'Approved',RegistrationCountry:'France'}),row({EventName:'EVENT-RENEWAL',EventSubtype:'Renewal',RegistrationID:'REG-STATE',RegistrationState:'Withdrawn',RegistrationCountry:'France'})];
const stateConflict=run(stateConflictRows,'registration',{region:['Europe']}).shown[0];assert(stateConflict);assert.equal(stateConflict.scopedRows.length,1);assert.equal(stateConflict.registration.rows.length,2);assert.equal(stateConflict.done,0,'subtype/region membership filters cannot hide canonical registration state conflicts');
assert.equal(stateConflict.next.stage,'review');
for(const [kind,stateField]of [['ro','ROStatus'],['submission','SubStatus'],['registration','RegistrationState']]){
 const missingState=run([row({RegistrationID:'REG-MISSING-STATE',RegistrationState:'Planned',[stateField]:''})],kind).shown[0];assert(missingState);assert.equal(missingState.next.stage,'review','missing '+kind+' own state remains reviewable');
}

for(const [kind,field,id,path]of [['ro','ROID','RO-A',['AppID']],['submission','SubID','SUB-A',['AppID','ROID']],['registration','RegistrationID','REG-PATH',['AppID','ROID','SubID']]]){
 for(const missing of path){const broken=run([row({RegistrationID:'REG-PATH',RegistrationState:'Planned',[missing]:''})],kind).shown[0];assert(broken);assert.deepEqual(broken.eventDescriptions,[],kind+' does not inherit description across missing '+missing);assert.deepEqual(broken.eventQMS,[]);assert.deepEqual(broken.qms,[]);assert.equal(run([row({RegistrationID:'REG-PATH',RegistrationState:'Planned',[missing]:''})],kind,{search:'Actual event description'}).shown.length,0,'main search cannot bypass the complete-path description rule');}
 const valid=get(run([row({RegistrationID:'REG-PATH',RegistrationState:'Planned'})],kind),id);assert(valid);assert.equal(valid.eventDescriptions[0],'Actual event description');
}
const split=run([row({RegistrationID:'REG-SPLIT',RegistrationState:'Planned',ROID:''}),row({RegistrationID:'REG-SPLIT',RegistrationState:'Planned',AppID:''})],'registration').shown[0];
assert.equal(split.next.stage,'review');assert.deepEqual(split.eventContexts,[],'separate partial rows cannot be stitched into a complete path');
const siblings=[row({EventName:'EVENT-A',EventDescription:'Description A',ROID:'RO-A',SubID:'SUB-A',RegistrationID:'REG-A',RegistrationState:'Planned'}),row({EventName:'EVENT-B',EventDescription:'Description B',ROID:'RO-B',SubID:'SUB-B',RegistrationID:'REG-B',RegistrationState:'Planned'})];
for(const [kind,id]of [['ro','RO-A'],['submission','SUB-A'],['registration','REG-A']]){const parent=get(run(siblings,kind),id);assert.deepEqual(parent.eventDescriptions,['Description A']);assert.deepEqual(parent.related.ids.submission,['SUB-A']);assert.deepEqual(parent.related.ids.registration,['REG-A']);assert.deepEqual(linkedSubmissionContext(parent,'SUB-B'),[]);}
const assessments=row({RegistrationID:'REG-OWN',RegistrationState:'Approved',RegistrationCountry:'France',ExpectedResponseID:'UNRETURNED',ExpectedResponseCountry:'France',AssessmentResponseID:'',ChangeResponseCount:'invalid'});
assert.equal(run([assessments],'registration').shown[0].done,1,'parent assessment requirements do not replace a registration own approval state');
assert.equal(run([assessments],'submission').shown[0].countries[0].pending,false);
console.log('PASS six groupings: distinct own-ID rows and states, completed-submission approval queue, canonical registration state/country evidence, orphan reviews, no sibling leakage, strict event paths, filters/CSV and unchanged role count.');
