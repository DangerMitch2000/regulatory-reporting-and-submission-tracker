const assert=require('node:assert/strict');

const longDescription='Update the multilingual carton artwork, instructions for use and product labelling for all affected markets. Confirm the revised regulatory requirements and retain the country-specific filing evidence.\nSecond paragraph: assess the manufacturing transfer, packaging validation and release documentation before implementation.\nLiteral source text: <img src=x onerror=alert(1)>.';
const resizingDescription='Review the carton artwork and instructions for use across the affected markets, then confirm the filing requirements and retain the final country documentation before implementation.';
function fixture(demoRows){
 const base={...demoRows[0],EventSubtype:'Product Change Assessment',BusinessUnit:'ID',Manufacturer:'ADK',Product:'Description test assay',ExpectedResponseID:'',ExpectedResponseCountry:'',AssessmentResponseID:'',AssessmentCountry:'',RegistrationID:'',RegistrationState:'',ActualDispatch:'',ActualSubmission:'',ActualApproval:''};
 return Array.from({length:16},(_,i)=>{const suffix=String(i).padStart(2,'0');return {...base,EventName:'READ-EVENT-'+suffix,ChangeID:i<2?'READ-SHARED-CHANGE':'READ-CHANGE-'+suffix,AppID:'READ-APP-'+suffix,ROID:'READ-RO-'+suffix,SubID:'READ-SUB-'+suffix,EventDescription:i===1?'Brief event summary.':i===2?'':i===4?resizingDescription:longDescription,EventQMS:'READ-QMS-'+suffix,Country:i===1?'Germany':'France'};});
}
async function destroy(page,id){await page.evaluate(async id=>{const r=dashboardHarness.instances[id];if(r){r.visual.destroy();await r.visual.queue;r.element.remove();delete dashboardHarness.instances[id];}},id);}

async function runChecks(page,demoRows){
 const id='description-readability',other='description-second',scope=page.locator('#'+id);let rows=fixture(demoRows);
 const send=(current=rows,options={})=>page.evaluate(({id,rows,options})=>dashboardHarness.send(id,rows,{width:1280,height:900,...options}),{id,rows:current,options});
 const resize=(width,height=900)=>page.evaluate(({id,width,height})=>dashboardHarness.send(id,[],{type:4,width,height,noDataView:true}),{id,width,height});
 const toggle=record=>scope.locator('[data-action=description][data-value="'+record+'"]');
 const expanded=record=>scope.locator('.cd-description-row[data-description-for="'+record+'"]');
 const state=()=>page.evaluate(id=>{const s=dashboardHarness.state(id),r=dashboardHarness.instances[id].element;return {selected:s.selected,country:s.country,groupBy:s.groupBy,sort:s.sort,direction:s.direction,columnFilters:s.columnFilters,search:s.search,unit:s.unit,catalogCodes:s.catalogCodes,eventSubtypes:s.eventSubtypes,metrics:dashboardHarness.metrics(id),coverage:[...r.querySelectorAll('.cd-coverage')].map(n=>n.textContent),diagramOpen:r.querySelector('.cd-related-records')?.open,selectedNodes:[...r.querySelectorAll('[data-node][aria-pressed=true]')].map(n=>n.dataset.node)};},id);
 const scrolling=()=>scope.evaluate(n=>{const app=n.querySelector('.change-dashboard'),table=n.querySelector('.cd-body>.cd-table-wrap');return {window:window.scrollY,top:app.scrollTop,left:app.scrollLeft,tableTop:table.scrollTop,tableLeft:table.scrollLeft};});
 await page.setViewportSize({width:1280,height:1000});await page.evaluate(id=>dashboardHarness.create(id),id);
 try{
  await send();const first='READ-EVENT-00',third='READ-EVENT-03';await toggle(first).waitFor({state:'visible'});
  assert.equal(await toggle(first).getAttribute('aria-expanded'),'false');assert.equal(await expanded(first).count(),0,'Long descriptions begin as compact previews');
  assert.equal(await toggle('READ-EVENT-01').isVisible(),false,'A short description needs no expansion control');assert.equal(await toggle('READ-EVENT-02').count(),0,'Missing descriptions keep the product fallback');
  const preview=scope.locator('[data-main-record="'+first+'"] .cd-event-description');
  assert(await preview.evaluate(n=>n.scrollHeight>n.clientHeight),'The fixture exceeds the compact preview');assert(await preview.evaluate(n=>parseFloat(getComputedStyle(n).fontSize)>=13),'Description text remains readable');
  const resizeRecord='READ-EVENT-04';await toggle(resizeRecord).waitFor({state:'visible'});await toggle(resizeRecord).focus();const beforeResize=await state();
  await page.setViewportSize({width:2560,height:1000});await resize(2560);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await toggle(resizeRecord).isVisible(),false,'A wider viewport lets the moderate description fit without Read more');assert(await scope.locator('[data-action=change][data-value="'+resizeRecord+'"]').evaluate(n=>n===document.activeElement),'Resize restores focus to the record when its collapsed description control becomes unnecessary');assert.deepEqual(await state(),beforeResize,'Resize focus fallback does not activate the record');
  await page.setViewportSize({width:1280,height:1000});await resize(1280);await toggle(resizeRecord).waitFor({state:'visible'});
  const before=await state();await toggle(third).scrollIntoViewIfNeeded();await toggle(third).focus();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const priorScroll=await scrolling();
  await page.keyboard.press('Enter');assert.equal(await toggle(third).getAttribute('aria-expanded'),'true');assert(await toggle(third).evaluate(n=>n===document.activeElement),'Expansion retains the initiating control focus');
  assert.deepEqual(await state(),before,'Expanding another row does not select it, open its diagram or alter counts/sorting/filters');assert.deepEqual(await scrolling(),priorScroll,'Expansion does not jump the visual or its table scroll');
  const content=expanded(third).locator('.cd-main-event-description');assert(await content.isVisible());assert.equal(await expanded(third).locator('td').getAttribute('colspan'),'7');
  assert.equal(await content.locator('.cd-full-description').textContent(),longDescription,'Expanded text preserves every character and newline');assert.equal(await expanded(third).locator('img').count(),0,'Descriptions remain escaped text');
  assert(await content.locator('.cd-full-description').evaluate(n=>n.scrollHeight<=n.clientHeight+1&&['pre-wrap','pre-line','break-spaces'].includes(getComputedStyle(n).whiteSpace)),'Full text preserves line breaks without clipping');
  const target=await toggle(third).getAttribute('aria-controls');assert(target);assert(await toggle(third).evaluate(n=>n.closest('.change-dashboard').contains(document.getElementById(n.getAttribute('aria-controls')))),'The expansion control identifies its own full-text region');
  await page.keyboard.press('Space');assert.equal(await expanded(third).count(),0);assert.equal(await toggle(third).getAttribute('aria-expanded'),'false');assert(await toggle(third).evaluate(n=>n===document.activeElement));assert.deepEqual(await state(),before);assert.deepEqual(await scrolling(),priorScroll,'Collapse restores neither page nor table to the top');
  await toggle(first).click();await scope.locator('[data-action=change][data-value=READ-EVENT-01]').click();await scope.getByRole('button',{name:'Select submission READ-SUB-01',exact:true}).click();
  const withDiagram=await state();await toggle(first).click();await toggle(first).click();assert.deepEqual(await state(),withDiagram,'Description expansion preserves an already selected country/diagram branch');
  await scope.locator('[data-sort=main][data-col=qms]').click();assert(await expanded(first).isVisible());assert(await expanded(first).evaluate(n=>n.previousElementSibling?.dataset.mainRecord===n.dataset.descriptionFor),'Sorting keeps the expanded row attached to its own record');
  await scope.locator('[data-filter-toggle=main][data-col=qms]').click();await scope.locator('[data-table-filter=main][data-col=qms]').fill('READ-QMS-00');const filtered=await state();
  await toggle(first).click();await toggle(first).click();assert.deepEqual(await state(),filtered,'Expansion leaves active table filters and sort direction unchanged');
  const updated=longDescription+'\nUpdated source text delivered on refresh.';rows=rows.map(r=>r.EventName===first?{...r,EventDescription:updated}:r);await send();assert.equal(await expanded(first).locator('.cd-full-description').textContent(),updated,'An open description reflects refreshed source data');
  await toggle(first).focus();await send(rows.map(r=>r.EventName===first?{...r,EventDescription:''}:r));assert.equal(await expanded(first).count(),0,'A cleared source description removes the stale expansion');assert.equal(await toggle(first).count(),0);
  assert(await scope.locator('[data-action=change][data-value="'+first+'"]').evaluate(n=>n===document.activeElement),'If refresh removes the focused description control, focus returns to its record without activating it');await send();
  await scope.locator('[data-action=reset-table]').click();await scope.locator('[data-group]').selectOption('change');const shared='READ-SHARED-CHANGE';await toggle(shared).click();
  const sharedContent=expanded(shared);assert.equal(await sharedContent.locator('[data-event-id=READ-EVENT-00] .cd-full-description').textContent(),updated);assert.equal(await sharedContent.locator('[data-event-id=READ-EVENT-01] .cd-full-description').textContent(),'Brief event summary.','Grouped descriptions retain their event identities');
  await scope.locator('[data-group]').selectOption('event');if(await toggle(first).getAttribute('aria-expanded')!=='true')await toggle(first).click();
  for(const width of [760,390,1280]){
   await page.setViewportSize({width,height:1000});await resize(width);assert.equal(await toggle(first).getAttribute('aria-expanded'),'true','Resize preserves expanded content');
   assert(await scope.locator('.change-dashboard').evaluate(n=>n.scrollWidth===n.clientWidth),'The description does not widen the whole visual');
   const wrap=scope.locator('.cd-body>.cd-table-wrap');assert(await expanded(first).locator('.cd-full-description').evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1),'Long text wraps inside its full-text container');
   if(width<800){assert(await wrap.evaluate(n=>n.scrollWidth>n.clientWidth),'Narrow column overflow stays inside the table');await wrap.evaluate(n=>n.scrollLeft=140);
    const reading=await expanded(first).locator('.cd-main-event-description').evaluate(n=>{const b=n.getBoundingClientRect(),wrap=n.closest('.cd-table-wrap'),w=wrap.getBoundingClientRect();return {width:b.width,available:wrap.clientWidth,left:b.left-wrap.clientLeft,right:b.right,wl:w.left,wr:w.right};});
    assert(reading.width<=reading.available+1&&reading.left>=reading.wl-1&&reading.right<=reading.wr+1,'Expanded text stays within the visible table viewport while other columns scroll: '+JSON.stringify(reading));
   }
  }
  await page.evaluate(id=>dashboardHarness.create(id),other);await page.evaluate(({id,rows})=>dashboardHarness.send(id,rows,{width:1280,height:900}),{id:other,rows:fixture(demoRows).map(r=>({...r,EventDescription:'Separate dashboard: '+longDescription}))});
  const second=page.locator('#'+other);await second.locator('[data-action=description][data-value=READ-EVENT-00]').click();
  assert.notEqual(await toggle(first).getAttribute('aria-controls'),await second.locator('[data-action=description][data-value=READ-EVENT-00]').getAttribute('aria-controls'),'Two visual instances have distinct expansion target IDs');
  assert.doesNotMatch(await expanded(first).textContent(),/Separate dashboard/,'Another visual cannot overwrite this description');
 }finally{await destroy(page,id);await destroy(page,other);await page.setViewportSize({width:1280,height:1000});}
 console.log('PASS description reading: bounded preview, full escaped/newline text, per-event grouping, keyboard focus/scroll, unchanged selection/counts/filters/diagram, live refresh, responsive internal scrolling and instance isolation.');
}

async function runTouchChecks(page,demoRows){
 const id='description-touch',scope=page.locator('#'+id),rows=fixture(demoRows).slice(0,2);await page.evaluate(id=>dashboardHarness.create(id),id);
 try{
  await page.evaluate(({id,rows})=>dashboardHarness.send(id,rows,{width:800,height:900}),{id,rows});
  const control=scope.locator('[data-action=description][data-value=READ-EVENT-00]');await control.waitFor({state:'visible'});assert(await control.evaluate(n=>n.getBoundingClientRect().height>=44),'The description action has a full touch target');
  const selected=await page.evaluate(id=>dashboardHarness.state(id).selected,id);await control.tap();assert.equal(await control.getAttribute('aria-expanded'),'true');assert(await scope.locator('.cd-description-row .cd-full-description').isVisible());
  assert.equal(await page.evaluate(id=>dashboardHarness.state(id).selected,id),selected);assert.equal(await scope.locator('.cd-related-records').evaluate(n=>n.open),false,'Touch expansion does not open the diagram');
  await control.tap();assert.equal(await control.getAttribute('aria-expanded'),'false');assert.equal(await scope.locator('.cd-description-row').count(),0);
 }finally{await destroy(page,id);}
 console.log('PASS description touch: readable full-width expansion, 44px action and independent record selection.');
}
module.exports={runChecks,runTouchChecks};
