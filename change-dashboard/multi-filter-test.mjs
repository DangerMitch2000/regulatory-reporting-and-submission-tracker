import assert from 'node:assert/strict';
import {analyze,derive,roles,DEFAULT_STATE,MISSING_REGION,topFilterValues,topFilterMapped,toCsv} from './logic.mjs';

const asOf=Date.UTC(2026,11,3),options={asOf,groupBy:'event'},all={view:'all'};
const row=(event,id,extra={})=>({EventName:event,EventState:'In Progress State',EventSubtype:'Product Change Assessment',ChangeID:'CHANGE-'+event,ChangeStatus:'In Progress',AppID:'APP-'+id,AppStatus:'Active',ROID:'RO-'+id,ROStatus:'In Progress',SubID:'SUB-'+id,SubStatus:'Planned',Country:'France',CommercialRegion:'Europe',Manufacturer:'ADK',RegistrationManufacturingSite:'',Product:'One',BusinessUnit:'ID',CatalogNumber:'CAT1',DispatchRequired:true,LatestDispatch:'2026-12-01',EventDescription:'Description '+event,...extra});
const source=[
 row('EVENT-1','FR'),
 row('EVENT-1','DE',{Country:'Germany',Manufacturer:'ADJ',Product:'Two',CatalogNumber:'CAT2'}),
 row('EVENT-1','JP',{Country:'Japan',CommercialRegion:'Asia',Manufacturer:'ABO',BusinessUnit:'MD',CatalogNumber:'CAT3'}),
 row('EVENT-2','FR2',{EventState:'Planned State',Manufacturer:'ABO',BusinessUnit:'MD',CatalogNumber:'CAT4'}),
 row('EVENT-3','CA',{EventState:'Assessment State',Country:'Canada',CommercialRegion:'North America',Manufacturer:'',RegistrationManufacturingSite:'SCR',Product:'Three',CatalogNumber:'CAT5'}),
 row('EVENT-4','UNKNOWN',{EventState:'',Country:'',CommercialRegion:'',Manufacturer:'',Product:'',BusinessUnit:'',CatalogNumber:''})
];
const model=analyze(source,options),run=state=>derive(model,{...all,...state}),ids=result=>result.shown.map(c=>c.id).sort(),get=(result,id)=>result.shown.find(c=>c.id===id);
for(const [key,role]of [['catalogCodes','CatalogNumber'],['eventSubtypes','EventSubtype']]){assert(topFilterMapped(model,key));assert.equal(topFilterMapped(analyze(source,{...options,mappedFields:roles.filter(r=>r!==role)}),key),false,'shared availability helper also supports '+key);}
for(const key of ['site','product','unit','region','country','status'])assert.deepEqual(DEFAULT_STATE[key],[]);
assert.deepEqual(topFilterValues('all'),[]);assert.deepEqual(topFilterValues('ID'),['ID']);assert.deepEqual(topFilterValues(['ID','MD','ID']),['ID','MD']);
assert.deepEqual(topFilterValues(new Set(['ADK','SCR'])),['ADK','SCR']);
assert.deepEqual(run({site:'ADK',unit:'ID',country:'France'}).state.site,['ADK'],'legacy scalar inputs normalize to arrays');
assert.deepEqual(ids(run({site:['ADK','SCR']})),['EVENT-1','EVENT-3'],'site OR spans manufacturer and registration manufacturing site');
assert.deepEqual(ids(run({product:['One','Three']})),['EVENT-1','EVENT-2','EVENT-3']);
assert.deepEqual(ids(run({unit:['ID','MD']})),['EVENT-1','EVENT-2','EVENT-3']);
assert.deepEqual(ids(run({status:['In Progress State','Planned State']})),['EVENT-1','EVENT-2']);
assert.deepEqual(ids(run({site:['ADK'],product:['Two']})),[],'different rows of a parent cannot satisfy AND across site and product');
assert.deepEqual(ids(run({unit:['ID'],catalogCodes:['cat3']})),[],'catalog and business unit must match one membership');
assert.deepEqual(ids(run({site:['ADK','ADJ'],product:['Two'],unit:['ID'],catalogCodes:['cat2']})),['EVENT-1'],'OR choices remain ANDed across filters');
const parent=get(run({site:['ADK'],product:['One'],unit:['ID'],catalogCodes:['cat1']}),'EVENT-1');
assert.equal(parent.total,3);assert.equal(parent.related.counts.submission,3,'a matched parent retains its full country evidence');
assert.deepEqual(ids(run({region:['Europe','Asia']})),['EVENT-1','EVENT-2']);
assert.equal(get(run({region:['Europe','Asia']}),'EVENT-1').related.counts.submission,3);
assert.deepEqual(get(run({country:[' france ','Germany','FRANCE']}),'EVENT-1').countries.map(c=>c.name).sort(),['France','Germany'],'country OR uses the canonical case/spacing key without duplicate counts');
assert.equal(run({country:['France','Germany']}).visibleCoverage.submission,3);
assert.deepEqual(ids(run({region:['Europe'],country:['Japan']})),[],'region AND country narrow the same country work');
const japan=get(run({region:['Asia'],country:['Japan','Canada']}),'EVENT-1');assert.equal(japan.total,1);assert.deepEqual(japan.related.ids.submission,['SUB-JP']);
assert.equal(get(run({site:['ADK'],country:['Japan']}),'EVENT-1').total,1,'site chooses the parent while country chooses its work');
assert.deepEqual(ids(run({region:[MISSING_REGION,'North America']})),['EVENT-3','EVENT-4'],'blank region remains a selectable option alongside named regions');
assert.deepEqual(ids(run({country:['Country not recorded']})),['EVENT-4']);
for(const key of ['site','product','unit','region','country','status']){
 const result=run({[key]:['STALE-NOT-DELIVERED']});assert.equal(result.shown.length,0,key+' must not silently broaden a stale selection');assert.deepEqual(result.state[key],['STALE-NOT-DELIVERED']);
 assert.deepEqual(ids(run({[key]:[]})),['EVENT-1','EVENT-2','EVENT-3','EVENT-4'],key+' All clears its restriction');
}
const selected={site:['ADK','SCR'],product:['One','Three'],unit:['ID'],region:['Europe','North America'],country:['France','Canada'],status:['In Progress State','Assessment State']};
const empty=derive(analyze([],{...options,mappedFields:roles}),{...all,...selected});
for(const key of Object.keys(selected))assert.deepEqual(empty.state[key],selected[key],'empty data preserves '+key);
const partial=derive(analyze([source[0]],options),{...all,...selected});
for(const key of Object.keys(selected))assert.deepEqual(partial.state[key],selected[key],'partial data preserves '+key);
assert.deepEqual(ids(run(selected)),['EVENT-1','EVENT-3'],'returned options become usable again without resetting the applied filter');

const roleMap={site:['Manufacturer','RegistrationManufacturingSite'],product:['Product'],unit:['BusinessUnit'],region:['CommercialRegion'],country:['Country'],status:['EventState']};
for(const [key,omitted]of Object.entries(roleMap)){
 const unmapped=analyze(source,{...options,mappedFields:roles.filter(r=>!omitted.includes(r))});
 assert.equal(topFilterMapped(unmapped,key),false);assert.equal(derive(unmapped,{...all,[key]:['NOT-MAPPED']}).shown.length,4,key+' is ignored when its data roles are unmapped');
}
const registrationSiteOnly=analyze(source,{...options,mappedFields:roles.filter(r=>r!=='Manufacturer')});
assert(topFilterMapped(registrationSiteOnly,'site'));assert.deepEqual(ids(derive(registrationSiteOnly,{...all,site:['SCR']})),['EVENT-3']);
assert.deepEqual(ids(derive(registrationSiteOnly,{...all,site:['ADK']})),[],'unmapped alternate site values cannot satisfy a site filter');
for(const [groupBy,stateRole,label]of [['application','AppStatus','Active'],['change','ChangeStatus','In Progress']]){
 const grouped=analyze(source,{asOf,groupBy});assert(topFilterMapped(grouped,'status'));assert.equal(derive(grouped,{...all,status:[label]}).shown.length,groupBy==='application'?6:4);
 assert.equal(topFilterMapped(analyze(source,{asOf,groupBy,mappedFields:roles.filter(r=>r!==stateRole)}),'status'),false);
}
const assessmentOnly=analyze([{ChangeID:'CHANGE-ONLY',ExpectedResponseCountry:'France',ExpectedResponseID:'EXPECTED'}],{asOf,groupBy:'change',mappedFields:['ChangeID','ExpectedResponseCountry','ExpectedResponseID']});
assert(topFilterMapped(assessmentOnly,'country'));assert.equal(derive(assessmentOnly,{...all,country:['France']}).shown.length,1,'Change-view fallback countries remain filterable');

const conflicts=[row('EVENT-C','SAME'),row('EVENT-C','SAME',{CommercialRegion:'Asia',SubStatus:'Sent To Health Authority',LatestDispatch:'2026-11-15'})];
const conflictModel=analyze(conflicts,options),conflict=derive(conflictModel,{...all,region:['Europe','North America'],country:['France','Japan']}).shown[0];
assert.equal(conflict.scopedRows.length,1);const filing=conflict.countries[0].submissions[0];
assert.equal(filing.rows.length,2);assert.equal(filing.plans.dispatch.kind,'conflict');assert(filing.issues.some(i=>/state/i.test(i)),'multi-select region scope preserves canonical state and date conflicts');
assert.equal(conflictModel.coverage.submission,1);
const csv=toCsv(run({region:['Asia'],country:['Japan','Canada']}).shown,'event');assert.match(csv,/SUB-JP/);assert.doesNotMatch(csv,/SUB-FR|SUB-DE|SUB-CA/,'export respects combined multi-country and multi-region scope');
assert.deepEqual(ids(run({site:['ADK','SCR'],search:'Description EVENT-3',sort:'qms'})),['EVENT-3'],'search and sorting continue within the multi-select scope');
assert.equal(model.coverage.submission,6,'loaded coverage never changes when top filters change');
console.log('PASS multi filters: six array selections with scalar compatibility; OR within/AND across; same-row parent selection; scoped countries/regions; mapped/stale/partial handling; canonical evidence, search and export.');
