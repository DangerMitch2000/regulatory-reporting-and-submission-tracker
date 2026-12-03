import assert from 'node:assert/strict';
import fields from './fields.json' with {type:'json'};
import {analyze,derive,roles,DEFAULT_STATE,DEFAULT_EVENT_SUBTYPES,BLANK_EVENT_SUBTYPE,linkedSubmissionContext,mainColumns,toCsv,mapTable} from './logic.mjs';

const asOf=Date.UTC(2026,11,3),all={view:'all'},options={asOf,groupBy:'event'};
const row=(id,extra={})=>({ChangeID:'CHANGE-1',ChangeStatus:'In Progress',ChangeQMS:'CHANGE-QMS',EventName:'EVENT-A',EventState:'In Progress State',EventSubtype:'Product Change Assessment',EventDescription:'Update assay instructions',EventQMS:'EVENT-QMS-A',AppID:'APP-SHARED',AppStatus:'Active',ROID:'RO-'+id,ROStatus:'In Progress',SubID:'SUB-'+id,SubStatus:'Planned',Country:'France',CommercialRegion:'Europe',Manufacturer:'ADK',Product:'Assay One',BusinessUnit:'ID',CatalogNumber:'01A',DispatchRequired:true,LatestDispatch:'2026-12-01',LatestSubmission:'2027-01-15',LatestApproval:'2027-06-01',...extra});
const source=[
 row('A1'),
 row('A2',{EventSubtype:'',EventDescription:'',EventQMS:'',Country:'Germany',CatalogNumber:'02B',Manufacturer:'ADJ',Product:'Assay Two'}),
 row('B1',{EventName:'EVENT-B',EventSubtype:'Renewal',EventDescription:'Renewal evidence only',EventQMS:'EVENT-QMS-B',Country:'Spain',CatalogNumber:'03C'}),
 row('B2',{EventName:'EVENT-B',EventSubtype:'',EventDescription:'',EventQMS:'',Country:'Italy',CatalogNumber:'03C'}),
 row('C1',{EventName:'EVENT-C',EventSubtype:'',EventDescription:'Blank subtype event',EventQMS:'EVENT-QMS-C',AppID:'APP-C',Country:'Japan',CommercialRegion:'Asia',CatalogNumber:'04D'}),
 row('NONE',{ChangeID:'',EventName:'',EventSubtype:'',EventDescription:'',EventQMS:'',AppID:'APP-NO-EVENT',ROID:'',SubID:'',Country:'Netherlands',CatalogNumber:'05E'}),
 row('A1',{CatalogNumber:'01a'})
];
const ids=result=>result.shown.map(c=>c.id).sort(),model=analyze(source,options);
const get=(result,id)=>result.shown.find(c=>c.id===id);
assert.equal(roles.length,72);assert.equal(new Set(roles).size,72);
assert.equal(roles[69],'CommercialRegion');assert.deepEqual(roles.slice(70),['EventSubtype','EventDescription']);
assert.equal(roles.filter(r=>r==='CatalogNumber').length,1);assert.equal(roles.filter(r=>r==='EventQMS').length,1);
assert.match(fields.find(f=>f.name==='CatalogNumber').description,/catalog_or_reference_number__v/);
assert.match(fields.find(f=>f.name==='EventQMS').description,/related_change_control_number__rim/);
assert.deepEqual(DEFAULT_STATE.eventSubtypes,['product change assessment',BLANK_EVENT_SUBTYPE]);
assert.deepEqual(DEFAULT_EVENT_SUBTYPES,DEFAULT_STATE.eventSubtypes);
assert.deepEqual(ids(derive(model,all)),['EVENT-A','EVENT-C'],'startup selects product assessments and canonically blank events');
assert.deepEqual(ids(derive(model,{...all,eventSubtypes:['__blank__']})),['EVENT-C'],'a blank membership row cannot admit an event with a recorded Renewal subtype');
assert.deepEqual(ids(derive(model,{...all,eventSubtypes:['  PRODUCT   change ASSESSMENT ']})),['EVENT-A']);
assert.deepEqual(ids(derive(model,{...all,eventSubtypes:['Renewal','__blank__']})),['EVENT-B','EVENT-C'],'multi-select subtypes match OR');
assert.deepEqual(ids(derive(model,{...all,eventSubtypes:[]})),['EVENT-A','EVENT-B','EVENT-C'],'explicit empty selection means all');
assert.deepEqual(ids(derive(model,{...all,eventSubtypes:['Not in delivered data']})),[],'retained missing selection must not silently become All');
assert.equal(model.options.eventSubtypes.filter(o=>o.value==='product change assessment').length,1);
assert.deepEqual(model.options.eventSubtypes.find(o=>o.value===BLANK_EVENT_SUBTYPE),{value:BLANK_EVENT_SUBTYPE,label:'(Blank)'});
assert.equal(model.options.catalogCodes.filter(o=>o.value==='01a').length,1,'case-equivalent codes share one filter option');
assert.equal(model.options.catalogCodes.find(o=>o.value==='01a').label,'01A','catalog leading zeros are retained');

const catalog=derive(model,{...all,catalogCodes:['01a','04d']});
assert.deepEqual(ids(catalog),['EVENT-A','EVENT-C']);
assert.equal(get(catalog,'EVENT-A').total,2,'catalog selection retains all countries in the matching parent');
assert.equal(get(catalog,'EVENT-A').related.counts.submission,2,'duplicate memberships never inflate related record counts');
assert.deepEqual(ids(derive(model,{...all,catalogCodes:['01A'],site:'ADJ'})),[],'catalog and site must match the same membership');
assert.deepEqual(ids(derive(model,{...all,catalogCodes:['01A'],product:'Assay Two'})),[],'catalog and product must match the same membership');
assert.deepEqual(ids(derive(model,{...all,catalogCodes:['03c']})),[],'subtype filtering precedes catalog parent selection');
assert.deepEqual(ids(derive(model,{...all,catalogCodes:['03c'],eventSubtypes:[]})),['EVENT-B']);
assert.deepEqual(ids(derive(model,{...all,catalogCodes:['1A']})),[],'catalog codes are identifiers, not numeric values');

const oldFields=roles.filter(r=>!['EventSubtype','EventDescription','CatalogNumber'].includes(r));
const oldModel=analyze(source,{...options,mappedFields:oldFields});
assert.deepEqual(ids(derive(oldModel,{...all,eventSubtypes:['anything'],catalogCodes:['missing']})),['EVENT-A','EVENT-B','EVENT-C'],'unmapped controls do not remove legacy records');
assert.deepEqual(oldModel.options.catalogCodes,[]);assert.deepEqual(oldModel.options.eventSubtypes,[]);
const mapped=mapTable({columns:[{roles:{AppID:true}},{roles:{EventSubtype:true}},{roles:{EventDescription:true}},{roles:{CatalogNumber:true}}],rows:[['APP-1','Renewal','A description','00123']]});
assert.equal(mapped.rows[0].CatalogNumber,'00123');assert.equal(mapped.rows[0].EventDescription,'A description');

for(const groupBy of ['application','change']){
 const grouped=analyze(source,{asOf,groupBy}),result=derive(grouped,all),parent=get(result,groupBy==='application'?'APP-SHARED':'CHANGE-1');
 assert(parent);assert(!parent.countries.some(c=>['Spain','Italy'].includes(c.name)),'shared parents do not carry excluded-event countries into the result');
 assert(!parent.scopedRows.some(r=>r.EventName==='EVENT-B'));assert(!parent.eventContexts.some(e=>e.id==='EVENT-B'));
 assert.equal(parent.related.ids.submission.includes('SUB-B1'),false);assert.equal(result.visibleCoverage.submission,3);
 assert.equal(grouped.coverage.submission,5,'loaded coverage remains all delivered records');
 assert.deepEqual(linkedSubmissionContext(parent,'SUB-B1'),[]);
 assert.equal(derive(grouped,{...all,eventSubtypes:[]}).visibleCoverage.submission,5);
 if(groupBy==='application')assert(get(result,'APP-NO-EVENT'),'applications with no event remain accessible as blank subtype');
}

const initial=derive(model,all),a=get(initial,'EVENT-A');
assert.deepEqual(a.eventDescriptions,['Update assay instructions']);assert.deepEqual(a.eventQMS,['EVENT-QMS-A']);
assert.deepEqual(linkedSubmissionContext(a,'SUB-A2'),[{id:'EVENT-A',descriptions:['Update assay instructions'],qms:['EVENT-QMS-A'],subtypes:['Product Change Assessment']}],'exact Event ID enriches a linked filing even when its own row has no event text');
assert.deepEqual(linkedSubmissionContext(a,'SUB-B1'),[],'a shared application is not sufficient event linkage');
assert.deepEqual(linkedSubmissionContext(a,''),[]);
const german=get(derive(model,{...all,country:'Germany'}),'EVENT-A');
assert.deepEqual(german.eventDescriptions,['Update assay instructions'],'canonical event metadata remains available within a selected country');
assert.equal(linkedSubmissionContext(german,'SUB-A1').length,0,'country scope excludes sibling-country filing context');
assert.equal(linkedSubmissionContext(german,'SUB-A2').length,1);
const change=get(derive(analyze(source,{asOf,groupBy:'change'}),all),'CHANGE-1');
assert.deepEqual(change.qms,['CHANGE-QMS']);assert.deepEqual(change.eventQMS,['EVENT-QMS-A','EVENT-QMS-C'],'event QMS never replaces Change QMS');
const fullApp=get(derive(analyze(source,{asOf,groupBy:'application'}),{...all,eventSubtypes:[]}),'APP-SHARED');
assert.equal(linkedSubmissionContext({...fullApp,scopedRows:fullApp.countries.find(c=>c.name==='Germany').rows},'SUB-A2')[0].id,'EVENT-A');
assert.deepEqual(linkedSubmissionContext({...fullApp,scopedRows:fullApp.countries.find(c=>c.name==='Germany').rows},'SUB-B1'),[]);

const brokenSource=[row('NO-RO',{ROID:''}),row('NO-APP',{AppID:''}),row('MISSING-RO',{ROID:'',SubID:'SUB-SPLIT'}),row('PATH-ONLY',{ROID:'RO-SPLIT',SubID:''})];
const broken=derive(analyze(brokenSource,options),all).shown[0];
for(const id of ['SUB-NO-RO','SUB-NO-APP','SUB-SPLIT'])assert.deepEqual(linkedSubmissionContext(broken,id),[],'partial paths cannot be stitched into invented event-to-submission links');
const missingEvent=derive(analyze([row('NO-EVENT',{EventName:'',EventSubtype:'',AppID:'APP-NO-EVENT'})],{asOf,groupBy:'application'}),all).shown[0];
assert.deepEqual(linkedSubmissionContext(missingEvent,'SUB-NO-EVENT'),[]);
const multiSource=[row('MULTI'),row('MULTI',{EventDescription:'Second description',EventQMS:'EVENT-QMS-SECOND'}),row('MULTI',{EventName:'EVENT-B',EventSubtype:'Renewal',EventDescription:'Other actual event link',EventQMS:'EVENT-QMS-B'})];
const multi=analyze(multiSource,{asOf,groupBy:'application'}),multiAll=derive(multi,{...all,eventSubtypes:[]}).shown[0],multiDefault=derive(multi,all).shown[0];
assert.equal(linkedSubmissionContext(multiAll,'SUB-MULTI').length,2,'multiple real complete paths are all retained');
assert.deepEqual(linkedSubmissionContext(multiDefault,'SUB-MULTI').map(e=>e.id),['EVENT-A'],'subtype scope removes context for the excluded event');
assert.deepEqual(linkedSubmissionContext(multiDefault,'SUB-MULTI')[0].descriptions,['Second description','Update assay instructions'],'conflicting/multiple descriptions are retained, never an arbitrary first value');
assert.deepEqual(linkedSubmissionContext(multiDefault,'SUB-MULTI')[0].qms,['EVENT-QMS-A','EVENT-QMS-SECOND']);

const conflictSource=[row('CONFLICT'),row('CONFLICT',{EventName:'EVENT-B',EventSubtype:'Renewal',SubStatus:'Sent To Health Authority',LatestDispatch:'2026-11-15'})];
const conflicted=derive(analyze(conflictSource,{asOf,groupBy:'application'}),all).shown[0];
const sub=conflicted.countries.flatMap(c=>c.submissions)[0];
assert.equal(sub.plans.dispatch.kind,'conflict','filtering out an event membership must not hide a canonical submission date conflict');
assert(sub.issues.some(issue=>/state/i.test(issue)),'canonical state conflicts remain visible');
assert.equal(conflicted.scopedRows.length,1);assert.equal(sub.rows.length,2,'canonical filing evidence still uses all delivered rows');
const conflictingSubtype=derive(analyze([row('TYPE'),row('TYPE',{EventSubtype:'Renewal'})],options),{...all,eventSubtypes:['Renewal']}).shown[0];
assert.equal(conflictingSubtype.scopedRows.length,2,'an event with multiple nonblank subtype values is kept whole when any selected value matches');

assert.deepEqual(ids(derive(model,{...all,search:'instructions'})),['EVENT-A']);
assert.deepEqual(ids(derive(model,{...all,search:'event-qms-a'})),['EVENT-A']);
assert.deepEqual(ids(derive(model,{...all,search:'renewal evidence'})),[],'search cannot reintroduce a filtered event');
assert.deepEqual(ids(derive(model,{...all,eventSubtypes:[],search:'renewal evidence'})),['EVENT-B']);
assert.deepEqual(ids(derive(model,{...all,columnFilters:{qms:'EVENT-QMS-A'}})),['EVENT-A']);
assert.deepEqual(ids(derive(model,{...all,columnFilters:{description:'instructions'}})),['EVENT-A']);
assert(mainColumns.some(c=>c.key==='qms'));assert(mainColumns.some(c=>c.key==='description'));
assert.equal(derive(model,{...all,sort:'description',direction:'asc'}).shown[0].id,'EVENT-C');
const csv=toCsv(initial.shown,'event'),header=csv.split('\r\n')[0];
assert.equal(header.split(',').length,26);assert(header.endsWith('"Event IDs","Event subtypes","Event descriptions","Event QMS references","Catalog codes"'));
assert.match(csv,/Update assay instructions/);assert.match(csv,/EVENT-QMS-A/);assert.equal(csv.includes('Renewal evidence only'),false);
const brokenCsv=toCsv([broken],'event');
const brokenSubmissionLines=brokenCsv.split('\r\n').filter(line=>/SUB-NO-RO|SUB-NO-APP|SUB-SPLIT/.test([...line.matchAll(/"((?:[^"]|"")*)"/g)][7]?.[1]||''));
assert(brokenSubmissionLines.length);assert(brokenSubmissionLines.every(line=>!line.includes('Update assay instructions')),'CSV follows the same complete-path rule as filing Details');
const unsafe=derive(analyze([row('UNSAFE',{EventDescription:'=FORMULA()',EventQMS:'+FORMULA()',CatalogNumber:'@CODE'})],options),all);
const unsafeCsv=toCsv(unsafe.shown,'event');assert(unsafeCsv.includes("'=FORMULA()"));assert(unsafeCsv.includes("'+FORMULA()"));assert(unsafeCsv.includes("'@CODE"));
const empty=derive(analyze([],{...options,mappedFields:roles}),{...all,catalogCodes:['01A'],eventSubtypes:['Renewal']});
assert.deepEqual(empty.state.catalogCodes,['01A']);assert.deepEqual(empty.state.eventSubtypes,['Renewal'],'empty refresh does not reset saved filter choices');
console.log('PASS event fields: 72 compatible roles; canonical subtype defaults/blank/unmapped handling; multi-code parent selection; scoped association filtering; complete-path event descriptions and QMS; canonical conflict preservation; search, sort, CSV and empty refresh.');
