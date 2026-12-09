/* Independent joined-row fixtures for site activity geography and drill-through. */
const assert=require('node:assert/strict');
const path=require('node:path');
const SIX=['ABO','ADJ','ADK','AJG','ARDG','SCR'];
const SCARBOROUGH='Abbott Diagnostics Scarborough, Inc.';

function activityMapRows(){
  const base={RegistrationID:null,RegistrationCountry:'France',RegistrationState:'Approved',RegistrationStart:'2020-01-01',RegistrationEnd:'2030-12-31',BusinessUnit:'ID',Manufacturer:'ADK',RegistrationManufacturingSite:'',Country:'France',Product:'Alpha',CatalogNumber:'CAT-A',KeySubmission:false,ActualSubmission:'2026-02-01',ActualApproval:'2026-03-01',ROStatus:'Approved',ROType:'Initial Registration',SubmissionType:'Initial'};
  const row=(id,fields={})=>({...base,ROID:'MAP-RO-'+id,SubID:'MAP-SUB-'+id,...fields});
  const x=row('X',{SubID:'MAP-SUB-X1',KeySubmission:true,ROType:'Renewal'});
  const partial=row('PARTIAL');
  return[x,{...x,CatalogNumber:'JOIN-DUPLICATE'},
    {...x,SubID:'MAP-SUB-X2',Manufacturer:'ABO',Country:'Germany',Product:'Beta',CatalogNumber:'CAT-B',ActualSubmission:'2026-02-02'},
    row('ADJ',{Manufacturer:'ADJ',Country:'Spain'}),row('AJG',{Manufacturer:'AJG',Country:'Italy'}),
    row('ARDG',{Manufacturer:'ARDG',Country:'Ireland'}),row('SCR',{Manufacturer:SCARBOROUGH,Country:'Japan'}),
    row('SHARED',{RegistrationManufacturingSite:'AJG',Country:'Brazil',KeySubmission:true}),
    row('OTHER',{Manufacturer:'SCR',Country:'United States'}),row('BLANK',{Manufacturer:'',Country:'Canada'}),
    row('UNKNOWN',{Country:'Atlantis'}),partial,{...partial,Manufacturer:'',CatalogNumber:'BLANK-DUPLICATE'},
    {...partial,Manufacturer:'',Country:'Germany',CatalogNumber:'BLANK-GERMANY'},
    row('FALLBACK',{Manufacturer:'ADJ',Country:'',RegistrationCountry:'Mexico'}),
    row('PREVIOUS',{ActualSubmission:'2025-02-01',ActualApproval:'2025-03-01'}),
    row('FUTURE',{ActualSubmission:'2026-12-01',ActualApproval:'2026-12-01'}),
    row('PLAN',{ActualSubmission:null,ActualApproval:null,LatestSubmission:'2027-01-01',LatestApproval:'2027-02-01',ROStatus:'Planned',KeySubmission:true}),
    row('CONFLICT'),row('CONFLICT',{BusinessUnit:'CMI',Product:'Hidden',ActualSubmission:'2026-02-02',ActualApproval:'2026-03-02'})];
}

async function mapBounds(root){return root.evaluate(element=>{
  const rect=n=>{const r=n.getBoundingClientRect();return{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
  const visual=element.querySelector('.registration-map'),panel=element.querySelector('.map-activity');
  return{visual:rect(visual),outer:[visual.clientWidth,visual.scrollWidth,visual.clientHeight,visual.scrollHeight],panel:rect(panel),panelScroll:[panel.clientHeight,panel.scrollHeight],cards:[...element.querySelectorAll('.map-activity-site-card')].map(card=>({card:rect(card),svg:rect(card.querySelector('.map-activity-mini-world')),title:rect(card.querySelector('h3')),titleFont:parseFloat(getComputedStyle(card.querySelector('h3 button')).fontSize)}))};
});}
function assertMapBounds(g,{width,allVisible,minimumGeographyHeight=115}){
  assert.equal(g.cards.length,6,'All six sites are present at'+width);assert(g.outer[1]<=g.outer[0]+1,'No outer horizontal overflow at'+width);
  for(const [i,c]of g.cards.entries()){
    assert(c.titleFont>=16,'Site titles stay readable at'+width);assert(c.svg.width>=200&&c.svg.height>=minimumGeographyHeight,'Each site has meaningful geography area at'+width+':'+JSON.stringify(c));
    assert(c.title.bottom<=c.svg.top+1&&c.svg.left>=c.card.left-1&&c.svg.right<=c.card.right+1&&c.svg.bottom<=c.card.bottom+1,'Site heading and map do not overlap or leave their card');
    for(let j=i+1;j<g.cards.length;j++){const a=c.card,b=g.cards[j].card;assert(a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1,'Site cards never overlap');}
    if(allVisible)assert(c.card.top>=g.panel.top-1&&c.card.bottom<=g.panel.bottom+1&&c.card.bottom<=g.visual.bottom+1,'All six maps fit in the executive slide at'+width+':'+JSON.stringify(g));
  }
  if(allVisible){assert(g.outer[3]<=g.outer[2]+1&&g.panelScroll[1]<=g.panelScroll[0]+1,'Executive map requires no vertical scrolling at'+width);assert.equal(new Set(g.cards.map(c=>Math.round(c.card.left))).size,3);assert.equal(new Set(g.cards.map(c=>Math.round(c.card.top))).size,2);}
}

async function activityMapChecks(page,{artifacts,packaged}={}){
  const id='activity-map-checks',rows=activityMapRows();await page.evaluate(id=>coverageHarness.create(id),id);
  const root=page.locator('#'+id),panel=root.locator('.map-activity'),card=key=>panel.locator('.map-activity-site-card[data-site-key="'+key+'"]');
  const send=(data=rows,options={})=>page.evaluate(({id,data,options})=>coverageHarness.send(id,data,{width:1280,height:720,...options}),{id,data,options});
  const state=()=>page.evaluate(id=>coverageHarness.snapshot(id).state,id),activity=async()=>(await state()).activity;
  const headline=async key=>{const box=panel.locator('[data-activity-headline="'+key+'"]');return Number(await (await box.count()?box:panel.locator('[data-activity-metric="'+(key==='selected'?(await activity()).metric:key)+'"]')).getAttribute('data-count'));};
  const ids=()=>panel.locator('.map-activity-table tbody tr').evaluateAll(nodes=>nodes.map(n=>n.dataset.activityId));
  const country=(site,id)=>card(site).locator('path[data-activity-site-country="'+id+'"]');
  const openExplore=async()=>{if(!(await activity()).explore)await panel.locator('[data-activity-action="explore"]').click();};
  const back=async()=>{await panel.locator('[data-activity-action="back-maps"]').click();assert.equal((await activity()).view,'map');assert.equal((await activity()).explore,false);};
  const setFilter=async(key,label)=>{await openExplore();const d=root.locator('details[data-filter="'+key+'"]');if(!await d.evaluate(n=>n.open))await d.locator('summary').click();await d.getByRole('checkbox',{name:label,exact:true}).check();await d.locator('summary').click();};
  const reset=async()=>{await openExplore();await root.getByRole('button',{name:'Reset filters',exact:true}).click();await setFilter('units','ID');};
  const screenshot=async suffix=>{if(artifacts)await page.screenshot({path:path.join(artifacts,(packaged?'package-':'source-')+'activity-map-'+suffix+'.png'),fullPage:true});};
  try{
    await page.setViewportSize({width:1280,height:720});await send();await root.locator('[data-map-view="activity"]').click();
    assert.equal((await activity()).view,'map');assert.equal((await activity()).metric,'approvals');assert.equal((await activity()).year,2026);assert.equal((await activity()).explore,false);
    assert.equal(await headline('selected'),11);assert.equal(await headline('renewals'),1);assert.equal(await headline('countries'),10);
    assert.match(await panel.locator('.map-activity-map-footnote').textContent(),/Actuals through 04 Nov 2026/,'Presentation shows the actual reference date used for year-to-date milestones');
    assert.equal(await root.locator('details[data-filter="units"]').isVisible(),false,'Presentation view hides editing controls while keeping the scope visible');
    const explore=panel.locator('[data-activity-action="explore"]');await explore.focus();await page.keyboard.press('Enter');assert.equal((await activity()).explore,true);assert.equal(await root.locator('details[data-filter="units"]').isVisible(),true);await page.keyboard.press('Space');assert.equal((await activity()).explore,false);assert.equal(await page.evaluate(()=>document.activeElement?.dataset.activityAction),'explore','Toggling presentation keeps keyboard focus');assert.equal(await headline('selected'),11);
    const expected={ABO:1,ADJ:2,ADK:4,AJG:2,ARDG:1,SCR:1};for(const [key,count]of Object.entries(expected))assert.equal(Number(await card(key).getAttribute('data-count')),count,key+' counts distinct approved ROs');
    assert.equal(Number(await card('ADK').getAttribute('data-country-count')),2);assert.equal(await country('ADK','276').getAttribute('aria-disabled'),'true','ADK/France plus ABO/Germany must not invent ADK/Germany');
    await country('ADK','276').dispatchEvent('click');assert.equal((await activity()).view,'map','An empty country cannot open a false drill');
    await country('ADK','250').focus();await page.keyboard.press('Enter');assert.equal((await activity()).view,'records');assert.equal((await activity()).explore,true);assert.deepEqual((await ids()).sort(),['MAP-RO-PARTIAL','MAP-RO-X']);
    const x=panel.locator('tr[data-activity-id="MAP-RO-X"]');assert.equal(await x.locator('td').nth(4).textContent(),'ADK');assert.equal(await x.locator('td').nth(5).textContent(),'France');assert.doesNotMatch(await x.textContent(),/Beta|Germany|ABO/,'Drill-through retains only the selected site-country source path');
    await panel.getByRole('button',{name:'CSV',exact:true}).click();const csv=await page.evaluate(id=>coverageHarness.instances[id].exports.at(-1)[0],id);assert.deepEqual(csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(',')[1].replace(/^"|"$/g,'')).sort(),['MAP-RO-PARTIAL','MAP-RO-X']);assert.doesNotMatch(csv,/Germany|ABO|Beta/);await back();
    await panel.locator('[data-activity-site="other"]').click();assert.deepEqual(await ids(),['MAP-RO-OTHER']);assert.match(await panel.locator('.map-activity-table').textContent(),/SCR/);await back();
    await panel.locator('[data-activity-site="unassigned"]').click();assert.deepEqual((await ids()).sort(),['MAP-RO-BLANK','MAP-RO-PARTIAL']);const partial=panel.locator('tr[data-activity-id="MAP-RO-PARTIAL"]');assert.equal(await partial.locator('td').nth(5).textContent(),'Germany');assert.equal(await partial.locator('td').nth(4).textContent(),'Not recorded','A known French site must not fill a blank German site');await back();
    await panel.locator('[data-activity-unplaced="all"]').click();assert.deepEqual(await ids(),['MAP-RO-UNKNOWN']);assert.match(await panel.locator('.map-activity-table').textContent(),/Atlantis/);await back();
    await panel.locator('[data-activity-site="SCR"]').click();assert.deepEqual(await ids(),['MAP-RO-SCR']);assert.match(await panel.locator('.map-activity-table').textContent(),/Abbott Diagnostics Scarborough, Inc\./);await back();
    await openExplore();await panel.locator('[data-activity-metric="submissions"]').click();assert.equal(await headline('selected'),12);await country('ADK','250').focus();await page.keyboard.press('Enter');assert.deepEqual((await ids()).sort(),['MAP-SUB-PARTIAL','MAP-SUB-X1']);
    await panel.locator('[data-activity-metric="keyApprovals"]').click();assert.equal((await activity()).drill,null,'Changing metric clears a stale country drill');await panel.locator('[data-activity-view="map"]').click();assert.equal(await headline('selected'),2);assert.equal(Number(await card('ADK').getAttribute('data-count')),2);assert.equal(Number(await card('ABO').getAttribute('data-count')),1);
    await panel.locator('[data-activity-metric="keySubmissions"]').click();assert.equal(await headline('selected'),3);assert.equal(Number(await card('ADK').getAttribute('data-count')),2);assert.equal(Number(await card('ABO').getAttribute('data-count')),1);assert.equal(Number(await card('AJG').getAttribute('data-count')),1);
    await panel.locator('[data-activity-metric="renewals"]').click();assert.equal(await headline('selected'),1);assert.equal(Number(await card('ADK').getAttribute('data-count')),1);assert.equal(Number(await card('ABO').getAttribute('data-count')),1,'A shared renewal appears in both sites but only once overall');
    await panel.locator('[data-activity-metric="approvals"]').click();await panel.locator('[data-activity-year]').selectOption('2025');assert.equal(await headline('selected'),1);assert.equal(Number(await card('ADK').getAttribute('data-count')),1);assert.equal(Number(await card('ABO').getAttribute('data-count')),0);await panel.locator('[data-activity-year]').selectOption('2026');
    await setFilter('products','Alpha');assert.equal(Number(await card('ABO').getAttribute('data-count')),0,'Product filter cannot keep another product\'s site-country membership');assert.equal(await headline('selected'),11);
    await setFilter('sites','ABO');assert.equal(await headline('selected'),0,'Product and Site intersect on the same row');await reset();await setFilter('countries','Germany');assert.equal(await headline('selected'),2);assert.equal(Number(await card('ADK').getAttribute('data-count')),0);assert.equal(Number(await card('ABO').getAttribute('data-count')),1);await reset();
    await send(rows,{omit:['Manufacturer','RegistrationManufacturingSite']});assert.equal(await headline('selected'),11,'Missing site mappings never remove valid actual milestones');assert.match(await panel.textContent(),/map.*site|site.*map/i);assert.equal(await card('ADK').getAttribute('data-count'),'','Unmapped site is not a false zero');
    await send(rows,{omit:['Country','RegistrationCountry']});assert.equal(await headline('selected'),11);if((await activity()).explore)await panel.locator('[data-activity-action="explore"]').click();assert.equal(await panel.locator('[data-activity-headline="countries"]').getAttribute('data-count'),'','Unmapped country is unavailable rather than a false zero');
    await send(rows,{omit:['ActualApproval']});assert.equal(await panel.locator('[data-activity-headline="selected"]').getAttribute('data-count'),'');assert.match(await panel.textContent(),/Not mapped/);await send([]);assert.equal(await headline('selected'),0);for(const key of SIX)assert.equal(Number(await card(key).getAttribute('data-count')),0,'Mapped empty data remains a real zero');
    await send();if((await activity()).explore)await panel.locator('[data-activity-action="explore"]').click();
    const fills=[];for(const [key,countryID]of [['ABO','276'],['ADJ','724'],['ADK','250'],['AJG','380'],['ARDG','372'],['SCR','392']])fills.push(await country(key,countryID).evaluate(n=>getComputedStyle(n).fill));assert.equal(new Set(fills).size,6,'All six sites have distinguishable map colours');
    await page.evaluate(id=>{coverageHarness.instances[id].host.colorPalette={isHighContrast:true,foreground:{value:'#ffffff'},background:{value:'#000000'}};},id);await send([],{type:4,width:1280,height:720});assert.equal(await root.locator('.map-high-contrast').count(),1);await country('ADK','250').focus();await page.keyboard.press('Enter');assert.deepEqual((await ids()).sort(),['MAP-RO-PARTIAL','MAP-RO-X']);await back();
    const {demoRows}=await import('./demo.mjs');await page.evaluate(id=>{coverageHarness.instances[id].host.colorPalette={isHighContrast:false};},id);await send(demoRows(new Date('2026-11-04T12:00:00Z')));
    for(const [width,height]of [[1280,720],[1920,1080],[760,900],[390,900]]){await page.setViewportSize({width,height});await send([],{type:4,width,height});assertMapBounds(await mapBounds(root),{width,allVisible:width>=1280});await screenshot(width+'x'+height);}
    await page.setViewportSize({width:1280,height:720});await send([],{type:4,width:1280,height:720});await openExplore();await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('light');await panel.locator('[data-activity-action="explore"]').click();assertMapBounds(await mapBounds(root),{width:1280,allVisible:true});await screenshot('light');
    await page.setViewportSize({width:1920,height:1080});await send([],{type:4,width:1920,height:1080});assertMapBounds(await mapBounds(root),{width:1920,allVisible:true});await screenshot('light-1920x1080');
    console.log('PASS Activity maps: distinct joint site/country counts, no crossed links, shared sites, no-registration records, Other/Unassigned/unplaced, exact drills/CSV, metrics/year/filter changes, unmapped versus zero, six colours, full-slide geometry, keyboard/themes.');
  }finally{await page.evaluate(async id=>{const r=coverageHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();},id);await page.setViewportSize({width:1280,height:900});}
}

async function activityMapTouchChecks(page){
  const id='activity-map-touch';await page.setViewportSize({width:390,height:960});await page.evaluate(id=>coverageHarness.create(id),id);
  try{await page.evaluate(({id,rows})=>coverageHarness.send(id,rows,{width:390,height:900}),{id,rows:activityMapRows()});const root=page.locator('#'+id);await root.locator('[data-map-view="activity"]').tap();const brazil=root.locator('.map-activity-site-card[data-site-key="ADK"] path[data-activity-site-country="076"]');await brazil.scrollIntoViewIfNeeded();await brazil.tap();assert.deepEqual(await root.locator('.map-activity-table tbody tr').evaluateAll(nodes=>nodes.map(n=>n.dataset.activityId)),['MAP-RO-SHARED']);const back=root.locator('[data-activity-action="back-maps"]');assert((await back.boundingBox()).height>=44,'Back to maps remains a usable touch target');await back.tap();assert.equal((await page.evaluate(id=>coverageHarness.snapshot(id).state.activity,id)).view,'map');console.log('PASS Activity-map touch: country drill and44px return-to-map control.');}
  finally{await page.evaluate(async id=>{const r=coverageHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();},id);}
}
const countryAliasAdditions=[
  ['Cape Verde Islands','132','Cape Verde'],['Cook Islands (the) (NZ)','184','Cook Islands'],['Iran (Islamic Republic of)','364','Iran'],
  ['Tanzania, the United Republic of','834','Tanzania'],["Lao People's Democratic Republic (the)/Laos",'418','Laos'],["Lao People’s Democratic Republic (the)/Laos",'418','Laos'],['Czechia/Czech Republic','203','Czech Republic']
];
const countryAliasCases=[
  ['Korea (the Republic of)','410','South Korea'],['Korea (Republic of)','410','South Korea'],['Korea (the Republic of)/South Korea','410','South Korea'],
  ['Bolivia (Plurinational State of)','068','Bolivia'],['Myanmar/Burma','104','Myanmar'],['Philippines (the)','608','Philippines'],
  ['United Arab Emirates (the)','784','United Arab Emirates'],['Dominican Republic (the)','214','Dominican Republic'],
  ['Congo (the Democratic Republic of the)','180','Democratic Republic of the Congo'],['Congo (Democratic Republic of the)','180','Democratic Republic of the Congo'],
  ['Congo (the Democratic Republic of the)/Democratic Republic of the Congo','180','Democratic Republic of the Congo'],['Congo (the Democratic Republic of the)/Democratic Republic of Congo','180','Democratic Republic of the Congo'],
  ['Russian Federation (the)/Russia','643','Russia'],['Northern Mariana Islands (the)','580','Northern Mariana Islands'],['Macedonia','807','North Macedonia'],...countryAliasAdditions
];
// First two labels are explicit groups in all views, never individual countries.
const countryAliasUnplaced=['WHO (Multi-country)','EU Multicountry','Zanzibar','Congo','Korea','Congo (the Democratic Republic of the)/Democratic...','Atlantis','','Tokelau (NZ)'];
const countryAliasActivityUnplaced=countryAliasUnplaced.slice(2);
function countryAliasRows(){
  const row=(n,country)=>({RegistrationID:'ALIAS-REG-'+n,ROID:'ALIAS-RO-'+n,SubID:'ALIAS-SUB-'+n,RegistrationCountry:country,Country:country,RegistrationState:'Approved',RegistrationStart:'2020-01-01',RegistrationEnd:'2030-12-31',BusinessUnit:'ID',Manufacturer:'ADK',RegistrationManufacturingSite:'AJG',Product:'Alias product',CatalogNumber:'ALIAS-'+n,ActualSubmission:'2026-03-01',ActualApproval:'2026-04-01',KeySubmission:true,ROType:'Renewal',ROStatus:'Approved',SubmissionType:'Renewal'});
  return[...countryAliasCases.flatMap(([raw,,canonical],i)=>[row(i+1,raw),{...row(i+1,canonical),CatalogNumber:'DUPLICATE-'+(i+1)}]),...countryAliasUnplaced.flatMap((raw,i)=>{const r=row('UNPLACED-'+i,raw);return[r,{...r,CatalogNumber:'JOIN-DUPLICATE'}];})];
}

async function countryAliasChecks(page){
  const id='country-aliases',rows=countryAliasRows(),total=countryAliasCases.length+countryAliasUnplaced.length;await page.evaluate(id=>coverageHarness.create(id),id);
  const root=page.locator('#'+id),panel=root.locator('.map-activity'),snap=()=>page.evaluate(id=>coverageHarness.snapshot(id),id);
  const ids=()=>root.locator('.map-record-table tbody tr').evaluateAll(nodes=>nodes.map(n=>n.dataset.registrationId));
  const activityIds=()=>panel.locator('.map-activity-table tbody tr').evaluateAll(nodes=>nodes.map(n=>n.dataset.activityId));
  const expectedIds=(country,prefix)=>countryAliasCases.flatMap(([,code],i)=>code===country?[prefix+(i+1)]:[]);
  const countryTotals=new Map();for(const [,country]of countryAliasCases)countryTotals.set(country,(countryTotals.get(country)||0)+1);
  const mode=value=>root.locator('[data-map-view="'+value+'"]');
  try{
    await page.setViewportSize({width:1280,height:850});await page.evaluate(({id,rows})=>coverageHarness.send(id,rows,{width:1280,height:850}),{id,rows});
    assert.equal((await snap()).metrics[1],total,'Recognizing aliases does not change overall distinct registration totals');
    for(const [country]of countryTotals){await root.locator('.map-world path[data-country="'+country+'"]').focus();await page.keyboard.press('Enter');assert.deepEqual((await ids()).sort(),expectedIds(country,'ALIAS-REG-').sort(),'Coverage resolves real source names for'+country);}
    await mode('site').click();await root.locator('button[data-site-key="ADK"][aria-pressed]').click();await root.locator('.map-world path[data-country="410"]').focus();await page.keyboard.press('Enter');assert.deepEqual((await ids()).sort(),expectedIds('410','ALIAS-REG-').sort(),'By site uses the same canonical aliases');
    for(const country of new Set(countryAliasAdditions.map(([,id])=>id))){await root.locator('.map-world path[data-country="'+country+'"]').focus();await page.keyboard.press('Enter');assert.deepEqual((await ids()).sort(),expectedIds(country,'ALIAS-REG-').sort(),'By site resolves new photo labels for'+country);}
    await mode('overview').click();const overview=root.locator('.map-site-card[data-site-key="AJG"]');assert.equal(Number(await overview.getAttribute('data-registration-count')),total);await overview.locator('path[data-site-country="068"]').focus();await page.keyboard.press('Enter');assert.deepEqual(await ids(),expectedIds('068','ALIAS-REG-'),'Site overview drills into the corrected Bolivia name');
    for(const country of new Set(countryAliasAdditions.map(([,id])=>id))){await overview.locator('path[data-site-country="'+country+'"]').focus();await page.keyboard.press('Enter');assert.deepEqual((await ids()).sort(),expectedIds(country,'ALIAS-REG-').sort(),'Overview resolves new photo labels for'+country);}
    await mode('activity').click();assert.equal(Number(await panel.locator('[data-activity-headline="selected"]').getAttribute('data-count')),total);assert.equal(Number(await panel.locator('[data-activity-headline="countries"]').getAttribute('data-count')),countryTotals.size);
    assert.equal(Number(await panel.locator('[data-activity-unplaced="all"]').getAttribute('data-count')),countryAliasActivityUnplaced.length);
    for(const key of ['who','eu'])assert.equal(Number(await panel.locator('.map-activity-map-tools [data-activity-group="'+key+'"]').getAttribute('data-count')),1,'Supported groups are separate from country coverage');
    for(const [country,count]of countryTotals){
      const p=panel.locator('.map-activity-site-card[data-site-key="ADK"] path[data-activity-site-country="'+country+'"]');assert.equal(Number(await p.getAttribute('data-count')),count);assert.equal(await p.getAttribute('aria-disabled'),'false');await p.focus();await page.keyboard.press('Enter');assert.deepEqual((await activityIds()).sort(),expectedIds(country,'ALIAS-RO-').sort(),'Activity alias drill remains distinct');
      if(['184','418'].includes(country)){await panel.getByRole('button',{name:'CSV',exact:true}).click();const exported=await page.evaluate(id=>coverageHarness.instances[id].exports.at(-1)[0],id);assert.deepEqual(exported.trim().split(/\r?\n/).slice(1).map(line=>line.split(',')[1].replace(/^"|"$/g,'')).sort(),expectedIds(country,'ALIAS-RO-').sort(),'Corrected source aliases export only the selected country records');assert.match(exported,country==='184'?/Cook Islands/:/Laos/);assert.doesNotMatch(exported,/New Zealand|UNPLACED/,'Cook Islands source suffix must not assign records to New Zealand');}
      await panel.locator('[data-activity-action="back-maps"]').click();
    }
    await panel.locator('[data-activity-site="ADK"]').click();const countries=root.locator('details[data-filter="countries"]');await countries.locator('summary').click();await countries.getByRole('checkbox',{name:'South Korea',exact:true}).check();await countries.locator('summary').click();assert.deepEqual((await activityIds()).sort(),expectedIds('410','ALIAS-RO-').sort(),'Country filtering uses canonical names after alias correction');
    await panel.getByRole('button',{name:'CSV',exact:true}).click();let csv=await page.evaluate(id=>coverageHarness.instances[id].exports.at(-1)[0],id);assert.deepEqual(csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(',')[1].replace(/^"|"$/g,'')).sort(),expectedIds('410','ALIAS-RO-').sort());assert.match(csv,/South Korea/);assert.doesNotMatch(csv,/North Korea|UNPLACED/);
    await root.getByRole('button',{name:'Reset filters',exact:true}).click();await panel.locator('[data-activity-action="back-maps"]').click();await panel.locator('[data-activity-unplaced="all"]').click();assert.deepEqual((await activityIds()).sort(),countryAliasActivityUnplaced.map((_,i)=>'ALIAS-RO-UNPLACED-'+(i+2)).sort(),'Ambiguous, truncated, unsupported and unknown labels remain unplaced');
    const note=panel.locator('[data-activity-unplaced-note]');assert.equal(await note.isVisible(),true);assert.match(await note.textContent(),/remain in activity totals/);assert.match(await note.textContent(),/unsupported country groups/);assert.doesNotMatch(await note.textContent(),/invalid/i);
    await panel.getByRole('button',{name:'CSV',exact:true}).click();csv=await page.evaluate(id=>coverageHarness.instances[id].exports.at(-1)[0],id);for(const raw of countryAliasActivityUnplaced.filter(Boolean))assert(csv.includes(raw),'Unplaced CSV retains raw source label '+raw);assert.doesNotMatch(csv,/WHO \(Multi-country\)|EU Multicountry/);
    await panel.locator('[data-activity-action="back-maps"]').click();assert.equal(Number(await panel.locator('[data-activity-headline="selected"]').getAttribute('data-count')),total,'Reviewing unmapped areas preserves the executive total');
    console.log('PASS country aliases: exact source labels in Coverage/By site/overview/Activity, distinct joins, country filters, scoped CSV, unchanged totals and honest unsupported/ambiguous unplaced labels.');
  }finally{await page.evaluate(async id=>{const r=coverageHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();},id);await page.setViewportSize({width:1280,height:900});}
}
module.exports={activityMapRows,SIX,activityMapChecks,activityMapTouchChecks,countryAliasCases,countryAliasAdditions,countryAliasUnplaced,countryAliasActivityUnplaced,countryAliasRows,countryAliasChecks,mapBounds,assertMapBounds};
