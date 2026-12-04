const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');

/** Capture the shipped runtime with the same fictional data as the public preview. */
async function runChecks(page,artifacts){
 const {previewRows}=await import(pathToFileURL(path.join(__dirname,'demo-preview-data.mjs')).href);
 const id='release-preview',scope=page.locator('#'+id);await page.setViewportSize({width:1280,height:1000});await page.evaluate(id=>dashboardHarness.create(id),id);
 const resize=(width,height)=>page.evaluate(({id,width,height})=>dashboardHarness.send(id,[],{type:4,width,height,noDataView:true}),{id,width,height});
 const top=()=>scope.locator('.change-dashboard').evaluate(n=>n.scrollTop=0);
 const paint=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 try{
  await page.evaluate(({id,rows})=>dashboardHarness.send(id,rows,{width:1280,height:800}),{id,rows:previewRows});
  assert(await scope.locator('.cd-event-description').count()>0,'Release screenshots show mapped event descriptions');
  assert.equal(await scope.locator('[data-multi-trigger=catalogCodes]').isDisabled(),false);assert.equal(await scope.locator('[data-multi-trigger=eventSubtypes]').isDisabled(),false);
  assert.equal(await scope.locator('.cd-qms-reference').count(),await scope.locator('.cd-record[data-action=change]').count(),'Every row has the separate QMS reference column');
  for(const theme of ['dark','light']){
   await scope.locator('[data-theme]').selectOption(theme);await top();await paint();
   const text=await scope.locator('.cd-change-table').textContent();assert.match(text,/Update|update|transfer/,'Preview contains human-readable fictional descriptions');assert.doesNotMatch(text,/FIELD-EVENT|onerror=|Broken-path/,'Technical stress fixtures are excluded from release screenshots');
   await scope.locator('.change-dashboard-host').screenshot({path:path.join(artifacts,'preview-'+theme+'.png')});
  }
  await scope.locator('[data-theme]').selectOption('dark');const description=scope.locator('[data-action=description][data-value=DEMO-EVT-103]');await description.click();
  assert.equal(await description.getAttribute('aria-expanded'),'true');assert(await scope.locator('.cd-description-row[data-description-for=DEMO-EVT-103] .cd-full-description').isVisible(),'Release preview shows the new full-width reading view');
  await top();await paint();await scope.locator('.change-dashboard-host').screenshot({path:path.join(artifacts,'preview-description.png')});await description.click();
  await scope.locator('[data-theme]').selectOption('dark');await page.setViewportSize({width:500,height:900});await resize(500,650);await top();await paint();
  await scope.locator('.change-dashboard-host').screenshot({path:path.join(artifacts,'preview-compact.png')});
  await page.setViewportSize({width:1280,height:1100});await resize(1280,1000);
  await scope.locator('[data-action=change][data-value=DEMO-EVT-101]').click();await scope.getByRole('button',{name:'Select submission DEMO-SUB-101-FR',exact:true}).click();
  const linked=scope.locator('.cd-submission-event-context[data-submission-id=DEMO-SUB-101-FR]');await linked.locator('summary').click();
  assert(await linked.locator('.cd-full-description').isVisible());assert.match(await linked.textContent(),/multilingual carton artwork/,'Linked submission preview shows its exact event description');
  await scope.locator('.cd-detail').scrollIntoViewIfNeeded();await paint();await scope.locator('.cd-detail').screenshot({path:path.join(artifacts,'preview-relationships.png')});
 }finally{await page.evaluate(async id=>{const r=dashboardHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();delete dashboardHarness.instances[id];},id);await page.setViewportSize({width:1280,height:1000});}
 console.log('PASS release previews: mapped filters/QMS, readable descriptions, full-width description expansion, Dark/Light, compact and relationship screenshots.');
}
module.exports={runChecks};
