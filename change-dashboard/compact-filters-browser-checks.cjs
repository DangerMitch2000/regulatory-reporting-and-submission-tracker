const assert=require('node:assert/strict');
const {setFilter,selectedFilter,openFilters}=require('./browser-filter-helpers.cjs');
async function assertStripGeometry(scope,width,{touch=false}={}){
 const g=await scope.locator('.cd-filter-strip').evaluate(strip=>{
  const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
  const controls=[...strip.querySelectorAll('.cd-view-filter,[data-multi-trigger]')].map(n=>({label:n.textContent.trim(),...rect(n),font:parseFloat(getComputedStyle(n).fontSize)}));
  const labels=[...strip.querySelectorAll('.cd-filter-chip-label')].map(n=>{const box=rect(n),range=document.createRange();range.selectNodeContents(n);return {label:n.textContent,font:parseFloat(getComputedStyle(n).fontSize),complete:[...range.getClientRects()].every(r=>r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1)};});
  return {bounds:rect(strip),height:strip.closest('.cd-filters').getBoundingClientRect().height,controls,labels,overflow:strip.closest('.change-dashboard').scrollWidth-strip.closest('.change-dashboard').clientWidth};
 });
 assert.equal(g.controls.length,9,'View by and all eight data chips are always present');assert.equal(g.labels.length,9,'Each inline control retains its own visible label');
 assert.equal(g.overflow,0,'Chips wrap inside a '+width+'px visual');assert(g.controls.every(c=>c.width>0&&c.height>0&&c.left>=g.bounds.left-1&&c.right<=g.bounds.right+1),'Every chip stays inside the strip at '+width+': '+JSON.stringify(g));
 assert.deepEqual(g.labels.filter(l=>!l.complete||l.font<13),[],'Short filter labels remain complete and >=13px at '+width);
 assert(g.controls.every(c=>c.font>=13&&(!touch||c.height>=43.5)),'Chips retain readable text and touch targets at '+width);
 for(let i=0;i<g.controls.length;i++)for(let j=i+1;j<g.controls.length;j++){const a=g.controls[i],b=g.controls[j];assert(!(Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1),'Inline controls overlap at '+width+': '+JSON.stringify([a,b]));}
 const rows=new Set(g.controls.map(c=>Math.round(c.top)));assert.equal(rows.size,width>=1100?1:width>=650?2:width>=380?3:5,'Visual width determines compact chip wrapping');
 if(!touch&&width>=1100)assert(g.height<=50,'Desktop filter strip uses at most50px at '+width+': '+g.height);
}
async function assertMenuGeometry(menu,trigger,scale=1){
 const g=await menu.evaluate(n=>{const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};},box=rect(n),root=rect(n.closest('.change-dashboard')),outerHeight=n=>{const s=getComputedStyle(n);return n.getBoundingClientRect().height+parseFloat(s.marginTop)+parseFloat(s.marginBottom);};return {box,root,width:innerWidth,height:innerHeight,direction:n.dataset.direction,minimum:[...n.querySelectorAll('.cd-filter-search,.cd-filter-multi-tools,.cd-filter-multi-actions')].reduce((sum,n)=>sum+outerHeight(n),2)+(n.querySelector('[role=option]')?.getBoundingClientRect().height||0),actions:[...n.querySelectorAll('[data-filter-action=apply],[data-filter-action=cancel]')].map(rect),hit:document.elementFromPoint(box.left+8,box.top+8)?.closest('.cd-filter-menu')===n};});
 const a=await trigger.boundingBox(),b=g.box;assert(b.left>=Math.max(0,g.root.left)-1&&b.right<=Math.min(g.width,g.root.right)+1&&b.top>=Math.max(0,g.root.top)-1&&b.bottom<=Math.min(g.height,g.root.bottom)+1,'Edge menu stays within the visible host');
 if(g.direction==='overlay'){const above=a.y-Math.max(0,g.root.top)-4*scale,below=Math.min(g.height,g.root.bottom)-a.y-a.height-4*scale;assert(Math.max(above,below)<g.minimum+2,'Overlay is reserved for an anchor with insufficient room on either side: '+JSON.stringify(g));}
 else {assert(['up','down'].includes(g.direction));assert(Math.abs((g.direction==='down'?b.top-a.y-a.height:a.y-b.bottom)-4*scale)<1,'Menu is anchored to its compact chip');}assert(g.hit,'Menu remains above chart content');
 assert(g.actions.every(c=>c.left>=b.left-1&&c.right<=b.right+1&&c.top>=b.top-1&&c.bottom<=b.bottom+1),'Apply and Cancel stay inside the visible menu: '+JSON.stringify(g));
}
async function runChecks(page,demoRows){
 const id='compact-multifilters',scope=page.locator('#'+id),keys=['site','product','unit','region','country','status','catalogCodes','eventSubtypes'];
 const base={...demoRows[0],ExpectedResponseID:'',ExpectedResponseCountry:'',AssessmentResponseID:'',AssessmentCountry:'',RegistrationID:'',RegistrationState:'',ActualDispatch:'',ActualSubmission:'',ActualApproval:''};
 const row=(s,extra)=>({...base,ChangeID:'MULTI-CHANGE-'+s,EventName:'MULTI-EVENT-'+s,AppID:'MULTI-APP-'+s,ROID:'MULTI-RO-'+s,SubID:'MULTI-SUB-'+s,EventDescription:'',EventSubtype:'Product Change Assessment',CatalogNumber:'CAT-'+s,...extra});
 const rows=[row('A',{Manufacturer:'ADK',Product:'Alpha',BusinessUnit:'ID',CommercialRegion:'Europe',Country:'France',EventState:'In Progress State'}),row('A',{Manufacturer:'ADK',Product:'Alpha',BusinessUnit:'ID',CommercialRegion:'Europe',Country:'Germany',EventState:'In Progress State',AppID:'MULTI-APP-A-DE',ROID:'MULTI-RO-A-DE',SubID:'MULTI-SUB-A-DE'}),row('B',{Manufacturer:'ADJ',Product:'Beta',BusinessUnit:'ID',CommercialRegion:'APAC',Country:'Japan',EventState:'Planned State',EventSubtype:''}),row('C',{Manufacturer:'SCR',Product:'Gamma',BusinessUnit:'Other',CommercialRegion:'North America',Country:'United States',EventState:'In Progress State',EventSubtype:'Annual Report'}),row('D',{Manufacturer:'ADK',Product:'Beta',BusinessUnit:'Other',CommercialRegion:'Europe',Country:'Spain',EventState:'On Hold'})];
 const trigger=key=>scope.locator('[data-multi-trigger='+key+']'),store=key=>scope.locator('[data-filter='+key+']'),menu=key=>scope.locator('.cd-filter-menu[data-filter-menu='+key+']');
 const shown=async()=> (await scope.locator('[data-action=change]').allTextContents()).sort();
 const expected=letters=>letters.map(s=>'MULTI-EVENT-'+s).sort();
 const send=(current=rows,options={})=>page.evaluate(({id,rows,options})=>dashboardHarness.send(id,rows,{width:1280,height:800,...options}),{id,rows:current,options});
 const snapshot=async()=>Object.fromEntries(await Promise.all(keys.map(async key=>[key,await selectedFilter(store(key))])));
 const open=async key=>{await openFilters(scope);await trigger(key).scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await trigger(key).click();await menu(key).waitFor({state:'visible'});return menu(key);};
 const choose=async(key,labels)=>{const box=await open(key);await box.locator('[data-filter-action=clear]').click();for(const label of labels){await box.locator('.cd-filter-search').fill(label);await box.getByRole('option',{name:label,exact:true}).click();}await box.locator('[data-filter-action=apply]').click();};
 const reset=async()=>{await scope.locator('[data-action=reset]').click();await scope.locator('[data-action=view][data-value=all]').click();};
 await page.setViewportSize({width:1280,height:1000});await page.evaluate(id=>dashboardHarness.create(id),id);
 try{
  await send();await openFilters(scope);
  assert.equal(await scope.locator('[data-action=toggle-filters],.cd-filter-summary').count(),0,'Always-visible chips replace the disclosure and duplicate summary');
  assert.deepEqual(await selectedFilter(store('unit')),['ID']);assert.deepEqual((await selectedFilter(store('eventSubtypes'))).sort(),['__blank__','product change assessment']);assert.deepEqual(await shown(),expected(['A','B']));
  assert.match(await trigger('unit').textContent(),/ID/,'Default business unit remains visible in its chip');assert.match(await trigger('eventSubtypes').getAttribute('title'),/Product Change Assessment.*Blank|Blank.*Product Change Assessment/i,'Full selected values remain available without a helper paragraph');assert.match(await trigger('eventSubtypes').getAttribute('aria-description'),/Product Change Assessment/i,'Screen readers can identify the selected subtype values');
  assert(await scope.locator('.cd-filters').evaluate(n=>n.getBoundingClientRect().height<=50),'All nine desktop controls fit in a filter strip at most50px tall');
  for(const key of keys){assert.equal(await store(key).evaluate(n=>n.multiple),true,key+' allows multiple values');assert(await trigger(key).isVisible());assert.equal(await trigger(key).getAttribute('aria-haspopup'),'listbox');}
  assert.equal(await scope.locator('[data-group]').evaluate(n=>n.multiple),false,'View by remains a single grouping');assert.equal(await scope.locator('[data-theme]').evaluate(n=>n.multiple),false,'Theme remains one choice');
  const cases=[['site',['ADK','ADJ'],['A','B','D']],['product',['Alpha','Beta'],['A','B','D']],['unit',['ID','Other'],['A','B','C','D']],['region',['Europe','APAC'],['A','B','D']],['country',['France','Japan'],['A','B']],['status',['In Progress State','Planned State'],['A','B','C']],['catalogCodes',['CAT-A','CAT-B'],['A','B']],['eventSubtypes',['Product Change Assessment','(Blank)'],['A','B','D']]];
  for(const [key,labels,letters]of cases){await reset();await choose(key,labels);assert.equal((await selectedFilter(store(key))).length,2,key+' retains both choices');assert.deepEqual(await shown(),expected(letters),'OR membership applies within '+key);await openFilters(scope);}
  await reset();await choose('site',['ADK']);await choose('product',['Beta']);assert.deepEqual(await shown(),expected(['D']),'Different filters combine with AND');await choose('unit',['ID']);assert.deepEqual(await shown(),[],'An additional filter can legitimately produce no matches');await setFilter(store('unit'),[]);assert.deepEqual(await shown(),expected(['D']));
  await reset();await choose('country',['France','Germany']);assert.deepEqual(await shown(),expected(['A']));assert.deepEqual((await scope.locator('.cd-countries [data-action=country]').allTextContents()).sort(),['France','Germany'],'Multiple countries narrow work to the selected countries');
  await choose('region',['Europe','APAC']);await choose('unit',['ID','Other']);const applied=await snapshot();const loaded=await scope.locator('.cd-coverage').last().textContent();
  await scope.locator('[data-action=reset-table]').click();assert.deepEqual(await snapshot(),applied,'Reset table preserves every multi-select filter');
  const draft=await open('country');await draft.getByRole('option',{name:'Germany',exact:true}).click();await page.keyboard.press('Escape');assert.equal(await menu('country').count(),0,'Escape removes the draft menu');assert.deepEqual(await snapshot(),applied,'Escape discards unapplied menu edits');assert(await trigger('country').evaluate(n=>n===document.activeElement));await send();assert.deepEqual(await snapshot(),applied);await openFilters(scope);
  await send(rows.filter(r=>r.Country!=='Germany'));assert.deepEqual(await snapshot(),applied,'Temporarily absent selected values are retained');assert.deepEqual(await shown(),expected(['A']));await send();assert.equal(await scope.locator('.cd-coverage').last().textContent(),loaded);
  for(const width of [390,760,1280,1920]){
   await page.setViewportSize({width,height:1000});await page.evaluate(({id,width})=>dashboardHarness.send(id,[],{type:4,width,height:800,noDataView:true}),{id,width});assert.deepEqual(await snapshot(),applied);await openFilters(scope);
   await assertStripGeometry(scope,width);
   for(const key of ['status','eventSubtypes']){const edge=await open(key);await assertMenuGeometry(edge,trigger(key));await page.keyboard.press('Escape');assert(await trigger(key).evaluate(n=>n===document.activeElement));}
  }
  await page.setViewportSize({width:1920,height:1200});await page.evaluate(id=>dashboardHarness.send(id,[],{type:4,width:1280,height:800,noDataView:true}),id);
  for(const scale of [.67,1.25]){
   await scope.evaluate((n,scale)=>{n.style.transformOrigin='top left';n.style.transform='scale('+scale+')';},scale);
   for(const key of ['status','eventSubtypes']){const edge=await open(key);await assertMenuGeometry(edge,trigger(key),scale);await page.keyboard.press('Escape');}
  }
  await scope.evaluate(n=>n.style.transform='');
  await page.setViewportSize({width:390,height:900});await page.evaluate(id=>dashboardHarness.send(id,[],{type:4,width:390,height:800,noDataView:true}),id);
  assert(await scope.locator('.change-dashboard').evaluate(n=>n.scrollWidth===n.clientWidth),'Inline chips do not widen the visual');
  let box=await open('country');const bounds=await box.evaluate(n=>{const b=n.getBoundingClientRect(),r=n.closest('.change-dashboard').getBoundingClientRect();return {left:b.left,right:b.right,rl:r.left,rr:r.right};});assert(bounds.left>=bounds.rl-1&&bounds.right<=bounds.rr+1,'Expanded filter menu stays inside the narrow visual');await page.keyboard.press('Escape');
  await reset();assert.deepEqual(await snapshot(),Object.fromEntries(keys.map(key=>[key,[]])),'Clear filters deliberately chooses All for every data dimension');assert.equal((await shown()).length,4);
  await setFilter(store('product'),['Alpha']);await send(rows,{omit:['Product'],width:390});assert(await trigger('product').isDisabled());assert.deepEqual(await selectedFilter(store('product')),['Alpha'],'Missing mapping does not erase the saved choice');assert.equal((await shown()).length,4,'An unmapped role cannot exclude records');
  await send(rows,{width:390});assert.deepEqual(await shown(),expected(['A']),'Restored mapping reapplies the saved choice');
  const longProduct='Alpha assay with a very long catalog and product family description for multiple markets';await send(rows.map(r=>r.Product==='Alpha'?{...r,Product:longProduct}:r),{width:390});await setFilter(store('product'),[longProduct]);await assertStripGeometry(scope,390);
  assert((await trigger('product').getAttribute('title')).includes(longProduct));assert((await trigger('product').getAttribute('aria-description')).includes(longProduct),'A compact value preserves its full accessible description');
  box=await open('product');await box.locator('.cd-filter-search').fill(longProduct);assert(await box.getByRole('option',{name:longProduct,exact:true}).evaluate(n=>n.scrollWidth<=n.clientWidth+1),'Long choices wrap inside the popup instead of widening it');await page.keyboard.press('Escape');
 }finally{await page.evaluate(async id=>{const r=dashboardHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();delete dashboardHarness.instances[id];},id);await page.setViewportSize({width:1280,height:1000});}
 console.log('PASS inline filters: nine visible compact controls, <=50px wide strip, readable wrapped labels, eight real OR multi-selects with AND across dimensions, defaults, country scope, edge-menu anchoring, retained choices and unmapped fallback.');
}
async function runTouchChecks(page,demoRows){
 const id='inline-filter-touch',scope=page.locator('#'+id);await page.evaluate(id=>dashboardHarness.create(id),id);
 try{
  await page.evaluate(({id,rows})=>dashboardHarness.send(id,rows,{width:800,height:900}),{id,rows:demoRows});
  for(const [width,height,visualHeight]of [[390,1000,900],[800,1000,900],[800,450,400]]){
   await page.setViewportSize({width,height});await page.evaluate(({id,width,height})=>dashboardHarness.send(id,[],{type:4,width,height,noDataView:true}),{id,width,height:visualHeight});await openFilters(scope);await assertStripGeometry(scope,width,{touch:true});
   const trigger=scope.locator('[data-multi-trigger=country]');await trigger.scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await trigger.tap();
   const menu=scope.locator('.cd-filter-menu[data-filter-menu=country]');await menu.waitFor({state:'visible'});await assertMenuGeometry(menu,trigger);
   await menu.locator('[data-filter-action=clear]').tap();
   for(const country of ['France','Germany']){await menu.locator('.cd-filter-search').fill(country);await menu.getByRole('option',{name:country,exact:true}).tap();}
   await menu.locator('[data-filter-action=apply]').tap();assert.deepEqual((await selectedFilter(scope.locator('[data-filter=country]'))).sort(),['France','Germany']);assert(await trigger.evaluate(n=>n===document.activeElement),'Touch Apply restores focus to its chip');
  }
  // When the whole visible host is shorter than touch menu chrome, its own
  // scroll surface must make the footer reachable without moving the report.
  await page.evaluate(id=>dashboardHarness.send(id,[],{type:4,width:800,height:190,noDataView:true}),id);
  const trigger=scope.locator('[data-multi-trigger=country]');await trigger.scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await trigger.tap();
  const menu=scope.locator('.cd-filter-menu[data-filter-menu=country]');await menu.waitFor({state:'visible'});assert.equal(await menu.getAttribute('data-scroll-body'),'true','A190px host uses explicit popup-body scrolling');
  await menu.locator('.cd-filter-search').fill('France');await menu.getByRole('option',{name:'France',exact:true}).tap();
  const scrollBefore=await scope.evaluate(n=>({page:window.scrollY,visual:n.querySelector('.change-dashboard').scrollTop}));
  await menu.evaluate(n=>n.scrollTop=n.scrollHeight);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await menu.count(),1,'Internal whole-menu scrolling keeps the popup open');assert(await menu.evaluate(n=>n.scrollTop>0),'Short menu scrolls internally to its footer');await assertMenuGeometry(menu,trigger);
  assert.deepEqual(await scope.evaluate(n=>({page:window.scrollY,visual:n.querySelector('.change-dashboard').scrollTop})),scrollBefore,'Revealing menu actions does not scroll the page or visual');
  await menu.locator('[data-filter-action=apply]').tap();assert.deepEqual(await selectedFilter(scope.locator('[data-filter=country]')),['Germany'],'A selection applies from the internally scrolled short popup');
  assert.equal(await menu.count(),0);assert(await trigger.evaluate(n=>n===document.activeElement));
 }finally{await page.evaluate(async id=>{const r=dashboardHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();delete dashboardHarness.instances[id];},id);await page.setViewportSize({width:800,height:900});}
 console.log('PASS inline-filter touch: complete wrapped labels, nine >=44px controls, visible actions at390/800px and landscape, plus internally scrollable actions in a190px host.');
}
module.exports={runChecks,runTouchChecks};
