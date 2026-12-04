const assert=require('node:assert/strict');
const {setFilter,selectedFilter,openFilters}=require('./browser-filter-helpers.cjs');

/** Six View by levels share controls, while each record keeps its own scope and evidence. */
async function runChecks(page,demoRows){
 const id='new-groupings',scope=page.locator('#'+id),extraIDs=[];
 const groups=[['change','Change ID','ChangeID','Change ID'],['event','Event','EventName','Event ID'],['application','Application','AppID','Application ID'],['ro','RO','ROID','RO ID'],['submission','Submission','SubID','Submission ID'],['registration','Registration','RegistrationID','Registration ID']];
 const base={...demoRows[0],ChangeID:'GROUP-C1',ChangeStatus:'In Progress',EventName:'GROUP-E1',EventState:'In Progress State',AppID:'GROUP-A1',AppStatus:'Active',ROID:'GROUP-R1',ROStatus:'Planned',SubID:'GROUP-S1',SubStatus:'Planned',RegistrationID:'GROUP-G1',RegistrationState:'Planned',RegistrationCountry:'Finland',RegistrationStart:'',RegistrationEnd:'',Country:'France',Manufacturer:'ADK',RegistrationManufacturingSite:'',BusinessUnit:'ID',Product:'Group assay',CatalogNumber:'CAT-A',CommercialRegion:'Europe',EventSubtype:'Product Change Assessment',EventDescription:'Event one description belongs only to its linked records.',EventQMS:'GROUP-QMS-1',ActualDispatch:'2026-10-01',ActualSubmission:'2026-10-05',ActualApproval:'',LatestApproval:'2026-11-20',ExpectedResponseID:'',ExpectedResponseCountry:'',AssessmentResponseID:'',AssessmentCountry:'',ChangeResponseCount:null,ChangeResponseDue:'',ChangeProjectID:'Group fixture'};
 const blankParents={ChangeID:'',EventName:'',EventState:'',EventSubtype:'',EventDescription:'',EventQMS:'',AppID:'',ROID:'',SubID:'',RegistrationID:'',RegistrationState:'',RegistrationCountry:'',ActualDispatch:'',ActualSubmission:'',ActualApproval:''};
 const rows=[
  base,{...base,CatalogNumber:'CAT-B'},
  {...base,RegistrationID:'GROUP-G2',RegistrationState:'Approved',RegistrationCountry:'France',RegistrationStart:'2026-10-20'},
  {...base,SubID:'GROUP-S2',SubStatus:'In Progress',RegistrationID:'GROUP-G3',RegistrationCountry:'Sweden'},
  {...base,ROID:'GROUP-R2',ROStatus:'In Progress',SubID:'GROUP-S3',SubStatus:'Distributed',RegistrationID:'GROUP-G4',RegistrationCountry:'France'},
  {...base,ChangeID:'GROUP-C2',EventName:'GROUP-E2',EventState:'Closed State',AppID:'GROUP-A2',Country:'Germany',Manufacturer:'ADJ',ROID:'GROUP-R3',ROStatus:'Health Authority Approved',SubID:'GROUP-S4',SubStatus:'Completed',RegistrationID:'GROUP-G5',RegistrationState:'Approved',RegistrationCountry:'Germany',RegistrationStart:'2026-10-20',EventSubtype:'',EventDescription:'Event two description must not bleed across the shared dataset.',EventQMS:'GROUP-QMS-2'},
  {...base,...blankParents,ROID:'GROUP-R-ORPHAN',ROStatus:'Planned',Country:'Spain'},
  {...base,...blankParents,SubID:'GROUP-S-ORPHAN',SubStatus:'Planned',Country:'Italy'},
  {...base,...blankParents,RegistrationID:'GROUP-G-ORPHAN',RegistrationState:'Planned',RegistrationCountry:'Netherlands',Country:''},
  {...base,...blankParents,Country:'Belgium'}
 ];
 const expected={change:['GROUP-C1','GROUP-C2'],event:['GROUP-E1','GROUP-E2'],application:['GROUP-A1','GROUP-A2'],ro:['GROUP-R1','GROUP-R2','GROUP-R3','GROUP-R-ORPHAN'],submission:['GROUP-S1','GROUP-S2','GROUP-S3','GROUP-S4','GROUP-S-ORPHAN'],registration:['GROUP-G1','GROUP-G2','GROUP-G3','GROUP-G4','GROUP-G5','GROUP-G-ORPHAN']};
 const expectedStates={change:{'GROUP-C1':'In Progress'},event:{'GROUP-E1':'In Progress State','GROUP-E2':'Closed State'},application:{'GROUP-A1':'Active'},ro:{'GROUP-R1':'Planned','GROUP-R2':'In Progress','GROUP-R3':'Health Authority Approved'},submission:{'GROUP-S1':'Planned','GROUP-S2':'In Progress','GROUP-S3':'Distributed','GROUP-S4':'Completed'},registration:{'GROUP-G1':'Planned','GROUP-G2':'Approved','GROUP-G-ORPHAN':'Planned'}};
 const shown=async()=> (await scope.locator('.cd-record[data-action=change]').allTextContents()).sort();
 const selectedNode=()=>scope.locator('[data-node][aria-pressed=true]').evaluateAll(ns=>ns.map(n=>JSON.parse(n.dataset.node)));
 const nodeIDs=async()=> (await scope.locator('[data-node]').evaluateAll(ns=>ns.map(n=>JSON.parse(n.dataset.node)[1]))).sort();
 const choose=async kind=>{await scope.locator('[data-group]').selectOption(kind);await scope.locator('[data-action=view][data-value=all]').click();};
 const record=value=>scope.locator('[data-main-record="'+value+'"]');
 const select=async(value,keyboard=false)=>{const button=record(value).locator('[data-action=change]');if(keyboard){await button.focus();await page.keyboard.press('Enter');}else await button.click();assert(await scope.locator('.cd-related-records').evaluate(n=>n.open));assert.equal(await scope.locator('[data-graph-mode=diagram]').getAttribute('aria-pressed'),'true');};
 const send=(data=rows,options={})=>page.evaluate(({id,data,options})=>dashboardHarness.send(id,data,{width:1280,height:950,...options}),{id,data,options});
 const destroy=async key=>page.evaluate(async key=>{const r=dashboardHarness.instances[key];if(r){r.visual.destroy();await r.visual.queue;r.element.remove();delete dashboardHarness.instances[key];}},key);
 await page.setViewportSize({width:1280,height:1000});await page.evaluate(id=>dashboardHarness.create(id),id);
 try{
  await send();
  assert.deepEqual(await scope.locator('[data-group] option').evaluateAll(ns=>ns.map(n=>[n.value,n.textContent])),groups.map(([key,label])=>[key,label]),'View by exposes exactly the six requested levels');
  assert.equal(await scope.locator('[data-group]').evaluate(n=>n.multiple),false,'View by remains a single choice');
  assert.equal(await scope.locator('[data-group]').inputValue(),'event','Event remains the startup view');
  await scope.locator('[data-inactive]').check();
  const loaded=await scope.locator('.cd-coverage').last().textContent();
  assert.match(loaded,/Chg 2.*Events 2.*Apps 2.*ROs 4.*Subs 5.*Regs 6/,'Loaded totals are distinct IDs, including orphan records');
  for(const [kind,label,field,csvLabel]of groups){
   await choose(kind);
   assert.deepEqual(await shown(),[...expected[kind]].sort(),kind+' displays every distinct mapped ID once');
   assert.match(await scope.locator('[data-sort=main][data-col=record]').textContent(),new RegExp(label+' / description'));
   assert.match(await scope.locator('.cd-page').first().textContent(),new RegExp('of '+expected[kind].length+' '));
   assert.equal(await scope.locator('.cd-coverage').last().textContent(),loaded,'Changing grouping does not change all-loaded coverage');
   for(const [key,state]of Object.entries(expectedStates[kind]))assert.match(await record(key).locator('td').first().locator('.cd-context').textContent(),new RegExp(state),key+' displays its own source state');
   const missing=rows.filter(row=>!row[field]).length;
   assert.match(await scope.locator('.cd-unlinked > summary').textContent(),new RegExp('Missing '+csvLabel+': '+missing+' delivered rows'),'Missing '+field+' stays outside grouped totals and remains reviewable');
   await scope.locator('[data-action=export]').click();
   const csv=await page.evaluate(id=>dashboardHarness.instances[id].exports.at(-1)?.[0],id);
   assert(csv.startsWith('"'+csvLabel+'","'+label+' state"'),kind+' CSV labels describe its actual grain');
   const firstValues=csv.split('\r\n').slice(1).map(line=>line.match(/^"((?:[^"]|"")*)"/)?.[1]);
   assert.deepEqual([...new Set(firstValues)].sort(),[...expected[kind]].sort(),kind+' CSV includes the same distinct record IDs as the list');
   await scope.locator('[data-action=copy]').click();assert.deepEqual((await scope.locator('.cd-copybox textarea').inputValue()).split('\n').sort(),[...expected[kind]].sort());await scope.locator('[data-action=close-copy]').click();
  }
  // Real custom View by menu: the newly added levels are single-select and keyboard reachable.
  const group=scope.locator('[data-group]');await group.scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await group.click();
  let menu=scope.locator('.cd-filter-menu[data-filter-menu=group]');await menu.waitFor({state:'visible'});
  assert.notEqual(await menu.getByRole('listbox').getAttribute('aria-multiselectable'),'true');
  await menu.getByRole('option',{name:'RO',exact:true}).click();assert.equal(await group.inputValue(),'ro');assert(await group.evaluate(n=>n===document.activeElement));
  await group.focus();await page.keyboard.press('ArrowDown');menu=scope.locator('.cd-filter-menu[data-filter-menu=group]');await menu.waitFor({state:'visible'});await menu.locator('.cd-filter-search').fill('Submission');await page.keyboard.press('Enter');assert.equal(await group.inputValue(),'submission');

  // Preserve all applied multi-value filters, but clear a state from the previous record type.
  const filters={site:['ADK','ADJ'],product:['Group assay'],unit:['ID'],region:['Europe'],country:['France','Germany'],catalogCodes:['cat-a','cat-b'],eventSubtypes:['product change assessment','__blank__']};
  for(const [key,values]of Object.entries(filters))await setFilter(scope.locator('[data-filter='+key+']'),values);
  for(const [kind,label]of groups){
   await choose(kind);
   for(const [key,values]of Object.entries(filters))assert.deepEqual((await selectedFilter(scope.locator('[data-filter='+key+']'))).sort(),[...values].sort(),kind+' preserves '+key+' choices');
   assert.deepEqual(await selectedFilter(scope.locator('[data-filter=status]')),[],'Switching record type clears the previous source state');
   await openFilters(scope);assert.match(await scope.locator('[data-multi-trigger=status]').getAttribute('aria-label'),new RegExp(label+' state'));
   const ownState=Object.values(expectedStates[kind])[0];await setFilter(scope.locator('[data-filter=status]'),[ownState]);
   assert((await shown()).length>0,'Own state filter has a matching '+kind);
  }
  await scope.locator('[data-action=reset]').click();await scope.locator('[data-inactive]').check();

  const paths=[
   ['ro','GROUP-R1',['GROUP-C1','GROUP-E1','GROUP-A1','GROUP-R1','GROUP-S1','GROUP-S2','GROUP-G1','GROUP-G2','GROUP-G3']],
   ['submission','GROUP-S1',['GROUP-C1','GROUP-E1','GROUP-A1','GROUP-R1','GROUP-S1','GROUP-G1','GROUP-G2']],
   ['registration','GROUP-G1',['GROUP-C1','GROUP-E1','GROUP-A1','GROUP-R1','GROUP-S1','GROUP-G1']]
  ];
  for(const [kind,key,nodes]of paths){
   await choose(kind);const counts=await scope.locator('.cd-metric strong,.cd-coverage').allTextContents();
   await select(key,true);
   assert.deepEqual(await selectedNode(),[[kind,key]],'Selecting a '+kind+' anchors the diagram to that exact record');
   assert.deepEqual(await nodeIDs(),[...nodes].sort(),kind+' graph excludes siblings that merely share an application/RO/submission');
   assert.deepEqual(await scope.locator('.cd-metric strong,.cd-coverage').allTextContents(),counts,'Opening a record changes neither totals nor filters');
   assert(await record(key).locator('[data-action=change]').evaluate(n=>n===document.activeElement),'Opening keeps keyboard focus on the initiating ID');
   await record(key).locator('[data-action=change]').evaluate(n=>{n.focus({preventScroll:true});n.closest('.change-dashboard').scrollTop=100;});
   const scroll=()=>scope.evaluate(n=>({root:n.querySelector('.change-dashboard').scrollTop,main:n.querySelector('.cd-body>.cd-table-wrap').scrollTop,left:n.querySelector('.cd-body>.cd-table-wrap').scrollLeft,page:window.scrollY}));
   const before=await scroll();await record(key).locator('[data-action=change]').evaluate(n=>n.click());assert.deepEqual(await scroll(),before,'Revealing the '+kind+' node only scrolls inside its diagram');
   await scope.locator('[data-action=copy-linked]').click();const copied=await scope.locator('.cd-copybox textarea').inputValue();assert(copied.startsWith(groups.find(g=>g[0]===kind)[1]+': '+key));assert.doesNotMatch(copied,/GROUP-R2|GROUP-S3|GROUP-G4/);await scope.locator('[data-action=close-copy]').click();
   await send();await send([],{type:4,width:760,height:850,noDataView:true});
   assert.deepEqual(await selectedNode(),[[kind,key]],'Refresh and resize preserve the anchored '+kind);assert.deepEqual(await nodeIDs(),[...nodes].sort());
   await send([],{type:4,width:1280,height:950,noDataView:true});
  }
  assert.deepEqual(await scope.locator('.cd-countries [data-action=country]').allTextContents(),['Finland'],'Registration own country takes precedence over its application country');
  assert.match(await scope.locator('.cd-evidence > h3').textContent(),/Finland/,'Anchored registration synchronizes its actual country evidence');
  assert.match(await scope.locator('.cd-registration-evidence[data-registration-id=GROUP-G1]').textContent(),/GROUP-G1.*Planned/s,'Registration evidence displays the selected registration and its own state');
  assert.equal(await record('GROUP-G1').locator('.cd-approval-cell strong').textContent(),'0 / 1','A planned registration cannot borrow approval from an approved sibling');
  assert.doesNotMatch(await scope.locator('.cd-countries').textContent(),/Approval recorded/);
  await select('GROUP-G2');assert.equal(await record('GROUP-G2').locator('.cd-approval-cell strong').textContent(),'1 / 1');assert.match(await scope.locator('.cd-countries').textContent(),/Approval recorded/);
  assert.deepEqual(await nodeIDs(),['GROUP-C1','GROUP-E1','GROUP-A1','GROUP-R1','GROUP-S1','GROUP-G2'].sort(),'Choosing a sibling registration replaces, rather than combines, the previous selection');
  await scope.locator('.cd-registration-dates > summary').click();
  await scope.locator('.cd-detail').screenshot({path:require('node:path').join(__dirname,'.test-artifacts/new-grouping-preview.png')});

  for(const [kind,key,country]of [['ro','GROUP-R-ORPHAN','Spain'],['submission','GROUP-S-ORPHAN','Italy'],['registration','GROUP-G-ORPHAN','Netherlands']]){
   await choose(kind);await select(key);
   assert.deepEqual(await selectedNode(),[[kind,key]]);assert.deepEqual(await nodeIDs(),[key],'An orphan '+kind+' remains a real isolated diagram node');
   assert.equal(await scope.locator('.cd-graph-lines path').count(),0,'No relationship is invented across missing IDs');
   assert.deepEqual(await scope.locator('.cd-countries [data-action=country]').allTextContents(),[country]);
   assert.match(await scope.locator('.cd-evidence').textContent(),/Needs review|missing|not linked|No completion inferred|Review/i,'An orphan remains reviewable');
   assert.equal(await scope.locator('.cd-submission-event-context').count(),0,'No upstream event description is invented for an orphan');
   if(kind==='ro')assert.match(await scope.locator('.cd-ro-evidence[data-ro-id=GROUP-R-ORPHAN]').textContent(),/GROUP-R-ORPHAN.*Planned/s,'An RO without a submission shows its own record evidence');
  }
  // Including inactive records must reveal their own evidence, not just a generic excluded notice.
  const withdrawn={...base,RegistrationID:'GROUP-G-WITHDRAWN',RegistrationState:'Withdrawn',RegistrationCountry:'France',RegistrationStart:'2026-03-01',RegistrationEnd:'2026-08-31'};
  await choose('registration');await send([...rows,withdrawn]);
  await scope.locator('[data-inactive]').uncheck();assert.equal(await record(withdrawn.RegistrationID).count(),0,'Withdrawn registrations are outside the normal active worklist');
  await scope.locator('[data-inactive]').check();await select(withdrawn.RegistrationID);
  assert.match(await scope.locator('.cd-registration-evidence[data-registration-id=GROUP-G-WITHDRAWN]').textContent(),/GROUP-G-WITHDRAWN.*Withdrawn/s,'Include inactive retains the actual registration ID and state in evidence');
  assert.match(await scope.locator('.cd-registration-dates').textContent(),/01 Mar 2026.*31 Aug 2026/s,'Withdrawn registration dates remain available for review');
  assert.deepEqual(await selectedNode(),[['registration',withdrawn.RegistrationID]]);
  assert.equal(await record(withdrawn.RegistrationID).locator('.cd-approval-cell strong').textContent(),'0 / 1','A withdrawn registration is not counted as approved');
  await send();assert.equal(await record(withdrawn.RegistrationID).count(),0);assert(!(await nodeIDs()).includes(withdrawn.RegistrationID),'A refreshed-away registration cannot remain in the diagram');
  // Two events share an application; leaf descriptions and QMS references still follow exact paths.
  const separate={...base,EventName:'GROUP-E2',EventDescription:'Unrelated event two only.',EventQMS:'GROUP-QMS-2',ROID:'GROUP-R2',SubID:'GROUP-S2',RegistrationID:'GROUP-G2'};
  const broken={...base,AppID:'',ROID:'GROUP-R-BROKEN',SubID:'GROUP-S-BROKEN',RegistrationID:'GROUP-G-BROKEN'};
  await send([base,separate,broken]);
  for(const [kind,key,bad]of [['ro','GROUP-R1','GROUP-R-BROKEN'],['submission','GROUP-S1','GROUP-S-BROKEN'],['registration','GROUP-G1','GROUP-G-BROKEN']]){
   await choose(kind);await select(key);
   assert.equal(await record(key).locator('.cd-event-description').textContent(),base.EventDescription);
   assert.equal(await record(key).locator('.cd-qms-reference').textContent(),base.EventQMS);
   assert.deepEqual(await scope.locator('.cd-event-context [data-event-id]').evaluateAll(ns=>ns.map(n=>n.dataset.eventId)),['GROUP-E1'],'Shared application cannot attach the other event to '+kind+' details');
   assert(!(await nodeIDs()).includes('GROUP-E2'));
   await select(bad);assert.equal(await record(bad).locator('.cd-event-description').count(),0,'Missing application link prevents inherited '+kind+' description');
   assert.equal(await record(bad).locator('.cd-qms-reference').textContent(),'—');assert.equal(await scope.locator('.cd-event-context').count(),0);
  }
  // Membership filters must not turn a canonically conflicting own state into a clean state colour.
  const conflictRows=[
   {...base,RegistrationState:'Approved',RegistrationCountry:'France'},
   {...base,EventName:'GROUP-E2',EventSubtype:'Renewal',AppID:'GROUP-A2',CommercialRegion:'APAC',ROStatus:'Archived',SubStatus:'Withdrawn',RegistrationState:'Withdrawn',RegistrationCountry:'France'}
  ];
  await send(conflictRows);await setFilter(scope.locator('[data-filter=eventSubtypes]'),['product change assessment','__blank__']);await setFilter(scope.locator('[data-filter=region]'),['Europe']);
  for(const [kind,key,states]of [['ro','GROUP-R1',['Planned','Archived']],['submission','GROUP-S1',['Planned','Withdrawn']],['registration','GROUP-G1',['Approved','Withdrawn']]]){
   await choose(kind);await select(key);
   const context=await record(key).locator('td').first().locator('.cd-context').textContent();for(const state of states)assert(context.includes(state),'Main '+kind+' row keeps canonical '+state+' evidence');
   const node=scope.locator('[data-node][aria-pressed=true]');assert.equal(await node.getAttribute('data-state'),'conflicting values','Own '+kind+' graph colour cannot hide a filtered-out conflicting state');
   const title=await node.getAttribute('title');for(const state of states)assert(title.includes(state));assert.match(title,/Conflicting states/);
   assert.deepEqual(await nodeIDs(),['GROUP-C1','GROUP-E1','GROUP-A1','GROUP-R1','GROUP-S1','GROUP-G1'].sort(),'Canonical state display does not bring excluded Renewal/APAC paths back into the diagram');
   assert.match(await scope.locator('.cd-evidence').textContent(),/conflicting/i,'Country work continues to flag canonical evidence conflicts');
  }
  await scope.locator('[data-action=reset]').click();await scope.locator('[data-inactive]').check();
  await send();
  // A deliberately unmapped chosen level never falls back to some other ID silently.
  for(const [kind,label,field]of groups.slice(3)){
   await choose(kind);await send(rows,{omit:[field]});
   assert.equal(await scope.locator('[data-group]').inputValue(),kind);assert.deepEqual(await shown(),[]);
   assert.match(await scope.locator('.cd-empty').textContent(),new RegExp('Map '+field));await send();
  }
  // Reports that map only one newly supported ID can start directly at that useful level.
  for(const [kind,,field]of groups.slice(3)){
   const child=id+'-'+kind;extraIDs.push(child);await page.evaluate(id=>dashboardHarness.create(id),child);
   const own=rows.find(row=>row[field]==='GROUP-'+({ro:'R',submission:'S',registration:'G'}[kind])+'-ORPHAN');
   await page.evaluate(({id,row,omit})=>dashboardHarness.send(id,[row],{width:1280,height:950,omit}),{id:child,row:own,omit:groups.map(g=>g[2]).filter(f=>f!==field)});
   const view=page.locator('#'+child);assert.equal(await view.locator('[data-group]').inputValue(),kind,'First mapped '+field+' is a usable startup group');
   await view.locator('[data-action=view][data-value=all]').click();assert.deepEqual(await view.locator('.cd-record[data-action=change]').allTextContents(),[own[field]]);
   assert.equal(await view.locator('.host-notice').isVisible(),false,'A valid single-level report is not labelled unmapped');
  }
 }finally{for(const key of [id,...extraIDs])await destroy(key);await page.setViewportSize({width:1280,height:1000});}
 console.log('PASS six View by levels: exact distinct IDs/states, own-country registration evidence, preserved multi-filters, keyboard menus, anchored diagrams without sibling leakage, orphans, unmapped/single-level reports and CSV/copy labels.');
}
module.exports={runChecks};
