const {setFilter,selectedFilter,openFilters}=require('./browser-filter-helpers.cjs');
const assert=require('node:assert/strict'),path=require('node:path');

/** Exercise mapped field controls and truthful per-event context in the real host runtime. */
async function runChecks(page,demoRows,artifacts){
 const id='event-fields',oldID='event-fields-unmapped',scope=page.locator('#'+id);
 const descriptions={A:'Label artwork update for Alpha assay. Confirm the revised instructions and packaging requirements for every affected market.',B:'Annual safety report for Beta assay only.',C:'Country-specific carton alignment.',D:'Literal <img src=x onerror=alert(1)> is source text.',E:'Broken-path event description must not flow into the submission.'};
 const base={...demoRows[0],BusinessUnit:'ID',Manufacturer:'ADK',Product:'Alpha assay',CommercialRegion:'Europe',ChangeID:'FIELD-CHANGE',ChangeQMS:'CHANGE-QMS-ONLY',ExpectedResponseID:'',ExpectedResponseCountry:'',AssessmentResponseID:'',AssessmentCountry:'',AssessmentMOHFiling:'',AssessmentTimeline:'',AssessmentDocumentation:'',RegistrationID:'',RegistrationState:'',RegistrationCountry:'',ActualDispatch:'',ActualSubmission:'',ActualApproval:'',ChangeResponseDue:'',ChangeResponseCount:null};
 const row=(event,country,suffix,extra={})=>({...base,EventName:'FIELD-EVENT-'+event,EventState:'In Progress State',AppID:'FIELD-APP-'+suffix,ROID:'FIELD-RO-'+suffix,SubID:'FIELD-SUB-'+suffix,Country:country,EventSubtype:'Product Change Assessment',EventDescription:descriptions[event],EventQMS:'EVENT-QMS-'+event,CatalogNumber:'CAT-'+event,...extra});
 const rows=[
  row('A','France','A-FR',{AppID:'FIELD-SHARED-APP',CatalogNumber:' Cat-A '}),
  row('A','Germany','A-DE',{CatalogNumber:'CAT-B',EventSubtype:' product   change assessment ',EventDescription:'',EventQMS:''}),
  row('B','France','B-FR',{AppID:'FIELD-SHARED-APP',CatalogNumber:'cat-b',EventSubtype:'Annual Report'}),
  row('C','Spain','C-ES',{EventSubtype:''}),
  row('D','Italy','D-IT',{EventSubtype:'Other'}),
  row('E','Ireland','E-IE',{ROID:'',CatalogNumber:''})
 ];
 const shown=async()=> (await scope.locator('.cd-record[data-action=change]').allTextContents()).sort();
 const state=()=>page.evaluate(id=>dashboardHarness.state(id),id);
 const send=(options={})=>page.evaluate(({id,rows,options})=>dashboardHarness.send(id,rows,{width:1280,height:900,...options}),{id,rows,options});
 const resize=(width,height=900)=>page.evaluate(({id,width,height})=>dashboardHarness.send(id,[],{type:4,width,height,noDataView:true}),{id,width,height});
 const native=(key,values)=>scope.locator('select[data-filter='+key+']').selectOption(values,{force:true});
 const trigger=key=>scope.locator('[data-multi-trigger='+key+']');
 const menu=key=>scope.locator('.cd-filter-menu[data-filter-menu='+key+']');
 const open=async key=>{await openFilters(scope);await trigger(key).scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await trigger(key).click();await menu(key).waitFor({state:'visible'});return menu(key);};
 const option=(box,label)=>box.getByRole('option',{name:label,exact:true});
 const all=async key=>{const box=await open(key);await box.locator('[data-filter-action=all]').click();await box.locator('[data-filter-action=apply]').click();};
 const query=async value=>{await scope.locator('[data-search]').fill(value);await page.clock.runFor(300);};
 const record=id=>scope.locator('[data-main-record="'+id+'"]');
 const destroy=async id=>page.evaluate(async id=>{const r=dashboardHarness.instances[id];if(r){r.visual.destroy();await r.visual.queue;r.element.remove();delete dashboardHarness.instances[id];}},id);
 await page.setViewportSize({width:1280,height:1000});await page.evaluate(id=>dashboardHarness.create(id),id);
 try{
  await send();
  assert.deepEqual((await state()).eventSubtypes,['product change assessment','__blank__'],'Startup explicitly selects Product Change Assessment and blank');
  assert.deepEqual((await state()).catalogCodes,[],'Catalog defaults to all codes');
  assert.deepEqual(await shown(),['FIELD-EVENT-A','FIELD-EVENT-C','FIELD-EVENT-E']);
  assert.match(await scope.locator('.cd-coverage').last().textContent(),/Events 5/,'Loaded coverage includes excluded event subtypes');
  assert.equal(await scope.locator('[data-group] option[value=submission]').count(),1,'Submission is available in the requested six-level View by selector');
  assert.equal(await trigger('catalogCodes').getAttribute('aria-haspopup'),'listbox');
  assert.equal(await trigger('eventSubtypes').getAttribute('aria-haspopup'),'listbox');
  let box=await open('eventSubtypes');
  assert.equal(await box.getByRole('listbox').getAttribute('aria-multiselectable'),'true');
  assert.equal(await option(box,'Product Change Assessment').getAttribute('aria-selected'),'true');
  assert.equal(await option(box,'(Blank)').getAttribute('aria-selected'),'true');
  await box.locator('.cd-filter-search').fill('annual');await option(box,'Annual Report').click();
  assert.deepEqual(await shown(),['FIELD-EVENT-A','FIELD-EVENT-C','FIELD-EVENT-E'],'Draft filter edits do not change the displayed records');
  assert.deepEqual((await state()).eventSubtypes,['product change assessment','__blank__']);
  await box.locator('[data-filter-action=apply]').click();
  assert.deepEqual(await shown(),['FIELD-EVENT-A','FIELD-EVENT-B','FIELD-EVENT-C','FIELD-EVENT-E'],'Selected subtypes combine with OR');
  assert(await trigger('eventSubtypes').evaluate(n=>n===document.activeElement),'Apply restores focus to the filter trigger');
  box=await open('eventSubtypes');await option(box,'Other').click();await box.locator('[data-filter-action=cancel]').click();
  assert.equal((await state()).eventSubtypes.includes('other'),false,'Cancel discards draft selection');
  box=await open('eventSubtypes');await option(box,'Other').click();await page.keyboard.press('Escape');
  assert.equal(await menu('eventSubtypes').count(),0,'Escape after a pointer selection closes the draft menu');
  assert.equal((await state()).eventSubtypes.includes('other'),false,'Escape discards draft selection');
  box=await open('eventSubtypes');await option(box,'Other').click();await scope.locator('h1').click();
  assert.equal((await state()).eventSubtypes.includes('other'),false,'Outside click discards draft selection');
  await all('eventSubtypes');assert.deepEqual((await state()).eventSubtypes,[]);assert.equal((await shown()).length,5);
  box=await open('catalogCodes');await box.locator('.cd-filter-search').fill('cat-a');
  assert.equal(await box.getByRole('option').count(),1,'Catalog options can be searched');
  await box.getByRole('option').click();await box.locator('[data-filter-action=apply]').click();
  assert.deepEqual((await state()).catalogCodes,['cat-a']);assert.deepEqual(await shown(),['FIELD-EVENT-A']);
  assert.deepEqual((await scope.locator('.cd-countries [data-action=country]').allTextContents()).sort(),['France','Germany'],'Catalog membership retains all scoped countries of the matching parent');
  box=await open('catalogCodes');await box.locator('.cd-filter-search').fill('cat-b');await box.getByRole('option').click();
  assert.deepEqual(await shown(),['FIELD-EVENT-A'],'Catalog draft does not narrow or broaden counts before Apply');
  await box.locator('[data-filter-action=apply]').click();assert.deepEqual((await state()).catalogCodes.sort(),['cat-a','cat-b']);assert.deepEqual(await shown(),['FIELD-EVENT-A','FIELD-EVENT-B']);
  box=await open('catalogCodes');await box.locator('[data-filter-action=clear]').click();
  assert(await box.locator('[data-filter-action=apply]').isDisabled(),'An empty subset cannot silently mean All');
  await box.locator('[data-filter-action=all]').click();assert.equal(await box.locator('[data-filter-action=apply]').isDisabled(),false);await box.locator('[data-filter-action=apply]').click();
  assert.deepEqual((await state()).catalogCodes,[]);assert.equal((await shown()).length,5);
  await trigger('catalogCodes').scrollIntoViewIfNeeded();const scrollBefore=await scope.locator('.change-dashboard').evaluate(n=>n.scrollTop);
  await trigger('catalogCodes').focus();await page.keyboard.press('Enter');box=menu('catalogCodes');await box.locator('.cd-filter-search').fill('cat-a');
  await page.keyboard.press('Home');await page.keyboard.press('Space');
  assert.equal(await box.getByRole('option').getAttribute('aria-selected'),'true','Keyboard navigation plus Space toggles a catalog option');
  assert.deepEqual((await state()).catalogCodes,[],'Keyboard edits also wait for Apply');await page.keyboard.press('Control+Enter');
  assert.deepEqual((await state()).catalogCodes,['cat-a']);assert(await trigger('catalogCodes').evaluate(n=>n===document.activeElement));
  assert.equal(await scope.locator('.change-dashboard').evaluate(n=>n.scrollTop),scrollBefore,'Keyboard filter application does not jump the visual to the top');
  await all('catalogCodes');
  await native('eventSubtypes',['__blank__']);assert.deepEqual(await shown(),['FIELD-EVENT-C'],'Blank subtype is distinct from All');
  await native('eventSubtypes',['product change assessment']);await native('catalogCodes',['cat-a','cat-b']);
  const selected=(await state());await scope.locator('[data-action=reset-table]').click();
  assert.deepEqual((await state()).catalogCodes,selected.catalogCodes);assert.deepEqual((await state()).eventSubtypes,selected.eventSubtypes,'Reset table preserves top filters');
  box=await open('catalogCodes');await box.locator('.cd-filter-search').fill('CAT-C');await box.getByRole('option').click();await send();assert.equal(await menu('catalogCodes').count(),0,'Refresh closes an unapplied draft');
  box=await open('catalogCodes');await box.locator('.cd-filter-search').fill('CAT-C');await box.getByRole('option').click();await resize(760);assert.equal(await menu('catalogCodes').count(),0,'Resize closes an unapplied draft');
  assert.deepEqual((await state()).catalogCodes,selected.catalogCodes);assert.deepEqual((await state()).eventSubtypes,selected.eventSubtypes,'Refresh and resize preserve applied multi-select filters');
  await resize(1280);await scope.locator('[data-action=reset]').click();
  assert.deepEqual((await state()).catalogCodes,[]);assert.deepEqual((await state()).eventSubtypes,[],'Clear filters deliberately chooses all subtypes');assert.equal((await shown()).length,5);
  await setFilter(scope.locator('[data-filter=unit]'),'ID');
  const a=record('FIELD-EVENT-A');assert.equal(await a.locator('.cd-event-description').textContent(),descriptions.A);
  assert.match(await a.locator('.cd-qms-reference').textContent(),/EVENT-QMS-A/);assert.doesNotMatch(await a.locator('.cd-qms-reference').textContent(),/CHANGE-QMS-ONLY|EVENT-QMS-B/,'The event QMS column does not substitute Change QMS or another event');
  assert.match(await a.locator('.cd-event-description').getAttribute('title'),/Label artwork update/,'Full description remains available on hover');
  assert.equal(await scope.locator('img').count(),0,'Descriptions remain literal text, never HTML');
  assert.equal(await record('FIELD-EVENT-D').locator('.cd-event-description').textContent(),descriptions.D);
  await query('artwork requirements');assert.deepEqual(await shown(),['FIELD-EVENT-A'],'Event descriptions participate in dashboard search');
  await query('EVENT-QMS-B');assert.deepEqual(await shown(),['FIELD-EVENT-B'],'Event QMS references participate in search');await query('');
  await scope.locator('[data-filter-toggle=main][data-col=qms]').click();await scope.locator('[data-table-filter=main][data-col=qms]').fill('EVENT-QMS-A');assert.deepEqual(await shown(),['FIELD-EVENT-A']);
  await scope.locator('[data-action=reset-table]').click();await scope.locator('[data-sort=main][data-col=qms]').click();
  assert.equal((await state()).sort,'qms');assert.equal((await state()).direction,'asc');await scope.locator('[data-sort=main][data-col=qms]').click();assert.equal((await state()).direction,'desc');
  await query('FIELD-EVENT-A');await scope.locator('[data-action=export]').click();
  const csv=await page.evaluate(id=>dashboardHarness.instances[id].exports.at(-1)?.[0],id);
  for(const field of ['Event IDs','Event subtypes','Event descriptions','Event QMS references','Catalog codes',descriptions.A,'EVENT-QMS-A','FIELD-EVENT-A'])assert(csv.includes(field),'Export includes '+field);
  assert.doesNotMatch(csv,/EVENT-QMS-B|Annual safety report/,'Export does not invent context from another event');await query('');
  await scope.locator('[data-group]').selectOption('application');
  await scope.locator('[data-action=change][data-value=FIELD-SHARED-APP]').click();
  const subContext=subID=>scope.locator('.cd-submission-event-context[data-submission-id="'+subID+'"]');
  const chooseSub=async subID=>scope.getByRole('button',{name:'Select submission '+subID,exact:true}).click();
  await chooseSub('FIELD-SUB-A-FR');
  assert.equal(await subContext('FIELD-SUB-A-FR').locator('[data-event-id=FIELD-EVENT-A]').count(),1);
  assert.match(await subContext('FIELD-SUB-A-FR').textContent(),/Label artwork update/);assert.doesNotMatch(await subContext('FIELD-SUB-A-FR').textContent(),/Annual safety|EVENT-QMS-B/,'A shared application does not bleed context between its ROs/submissions');
  assert.equal(await subContext('FIELD-SUB-B-FR').locator('[data-event-id=FIELD-EVENT-B]').count(),1);
  assert.match(await subContext('FIELD-SUB-B-FR').textContent(),/Annual safety report/);assert.doesNotMatch(await subContext('FIELD-SUB-B-FR').textContent(),/Label artwork|EVENT-QMS-A/);
  await native('eventSubtypes',['product change assessment']);
  assert.doesNotMatch(await scope.locator('.cd-detail').textContent(),/Annual safety|EVENT-QMS-B/,'Subtype filtering scopes event context in Application view');
  assert.equal(await scope.getByRole('button',{name:'Select submission FIELD-SUB-B-FR',exact:true}).count(),0,'Excluded subtype paths are not retained in the diagram');
  await scope.locator('[data-group]').selectOption('event');await scope.locator('[data-action=change][data-value=FIELD-EVENT-A]').click();await chooseSub('FIELD-SUB-A-DE');
  assert.match(await subContext('FIELD-SUB-A-DE').textContent(),/Label artwork update/,'Exact EventName metadata may populate a second complete submission path');
  await scope.locator('[data-action=change][data-value=FIELD-EVENT-E]').click();await chooseSub('FIELD-SUB-E-IE');
  assert.equal(await subContext('FIELD-SUB-E-IE').locator('[data-event-id]').count(),0,'Missing RO link does not create an event-to-submission relationship');
  assert.equal(await subContext('FIELD-SUB-E-IE').count(),0,'Broken-path submission context is not inherited');
  await page.evaluate(id=>dashboardHarness.create(id),oldID);
  await page.evaluate(({id,rows})=>dashboardHarness.send(id,rows,{omit:['EventSubtype','EventDescription','CatalogNumber'],width:1280,height:900}),{id:oldID,rows});
  const old=page.locator('#'+oldID);assert.equal(await old.locator('.cd-record[data-action=change]').count(),5,'Unmapped subtype never hides existing report records');
  assert(await old.locator('[data-multi-trigger=eventSubtypes]').isDisabled());assert(await old.locator('[data-multi-trigger=catalogCodes]').isDisabled());
  await destroy(oldID);
  await send();await native('eventSubtypes',['product change assessment','__blank__']);await scope.locator('[data-action=reset-table]').click();
  await scope.locator('[data-action=change][data-value=FIELD-EVENT-A]').click();
  const detail=scope.locator('.cd-event-context');await detail.locator('summary').click();assert.match(await detail.textContent(),/Label artwork update.*requirements/s,'Full description is retained in Details');
  assert(await detail.locator('.cd-full-description').isVisible(),'The full description can be opened visibly');
  assert(await detail.locator('.cd-full-description').evaluate(n=>n.scrollHeight<=n.clientHeight+1),'The full description has no line clamp in Details');await detail.locator('summary').click();
  for(const [width,height]of [[1280,900],[760,900],[390,844]]){
   await page.setViewportSize({width,height:1000});await resize(width,height);
   assert(await scope.locator('.change-dashboard').evaluate(n=>n.scrollWidth===n.clientWidth),'New fields do not force horizontal scrolling of the entire visual');
   const tiny=await scope.locator('.cd-event-description,.cd-qms-reference,[data-multi-trigger]').evaluateAll(ns=>ns.filter(n=>n.getClientRects().length&&parseFloat(getComputedStyle(n).fontSize)<13).map(n=>n.className));assert.deepEqual(tiny,[],'New controls and fields retain readable text');
   box=await open('catalogCodes');const geometry=await box.evaluate(n=>{const b=n.getBoundingClientRect(),r=n.closest('.change-dashboard').getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,rl:r.left,rr:r.right};});
   assert(geometry.left>=geometry.rl-1&&geometry.right<=geometry.rr+1,'Multi-select menu stays anchored inside the visual');await page.keyboard.press('Escape');
  }
  await page.setViewportSize({width:1280,height:1000});await resize(1280,900);await scope.locator('.change-dashboard').evaluate(n=>n.scrollTop=0);
  if(artifacts)await scope.locator('.change-dashboard-host').screenshot({path:path.join(artifacts,'preview-event-fields.png')});
 }finally{await destroy(id);await destroy(oldID);await page.setViewportSize({width:1280,height:1000});}
 console.log('PASS event fields: default PCA/blank, searchable OR multi-selects with Apply/Cancel/All, preserved scopes, QMS/description search/sort/export, exact linked submission context, missing-link safety, legacy unmapped reports, responsive readable fields.');
}
module.exports={runChecks};
