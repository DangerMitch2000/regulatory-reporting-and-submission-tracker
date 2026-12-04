const assert=require('node:assert/strict'),path=require('node:path');
const {openFilters}=require('./browser-filter-helpers.cjs');

/** Presentation and accessibility checks share the source and actual PBIVIZ runtime. */
async function runChecks(page,demoRows,artifacts){
 const id='readability',scope=page.locator('#'+id);await page.setViewportSize({width:1280,height:900});await page.evaluate(id=>dashboardHarness.create(id),id);
 const send=(width,height)=>page.evaluate(({id,width,height})=>dashboardHarness.send(id,[],{type:4,width,height,noDataView:true}),{id,width,height});
 const resetScroll=()=>scope.locator('.change-dashboard').evaluate(n=>n.scrollTop=0);
 const paint=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 try{
  await page.evaluate(({id,rows})=>dashboardHarness.send(id,rows,{width:1280,height:800}),{id,rows:demoRows});
  assert.equal(await scope.locator('[data-theme]').inputValue(),'dark','Dark remains the requested startup default');
  const initialMetrics=await scope.locator('.cd-metric strong').allTextContents(),coverage=await scope.locator('.cd-coverage').allTextContents();
  assert.equal(coverage.length,2,'Worklist and Loaded coverage are preserved');assert.match(coverage[0],/Worklist/);assert.match(coverage[1],/Loaded/);
  assert.equal(await scope.locator('.cd-coverage-details').evaluate(n=>n.open),false,'Full record counts are collapsed initially');
  assert.equal(await scope.locator('.cd-help').evaluate(n=>n.open),false,'Repeated explanatory text is moved to collapsed help');
  await scope.locator('.cd-coverage-details summary').click();assert(await scope.locator('.cd-coverage').first().isVisible());assert.match(await scope.locator('.cd-coverage-details').textContent(),/ROs.*Subs.*Regs/s);await scope.locator('.cd-coverage-details summary').click();
  await scope.locator('.cd-coverage-details summary').focus();await page.evaluate(({id,rows})=>dashboardHarness.send(id,rows,{width:1280,height:800}),{id,rows:demoRows});assert.equal(await page.evaluate(()=>document.activeElement?.dataset.disclosure),'coverage','Coverage summary retains keyboard focus across refresh');
  await scope.locator('.cd-help summary').click();assert.match(await scope.locator('.cd-help').textContent(),/overlap/i);assert.match(await scope.locator('.cd-help').textContent(),/source refresh/i);await scope.locator('.cd-help summary').click();
  for(const [width,height]of [[1280,800],[1000,700],[500,650]]){
   await page.setViewportSize({width,height:900});await send(width,height);await openFilters(scope);await resetScroll();await paint();
   const layout=await scope.evaluate(section=>{
    const root=section.querySelector('.change-dashboard');
    const selectors='.cd-filters label,.cd-search label,.cd-metric-label,.cd-heading-actions button,.cd-record,.cd-title,.cd-event-description,.cd-qms-reference,[data-multi-trigger],.cd-context,.cd-planning-label,.cd-planning-value,.cd-evidence dt,.cd-evidence dd,.cd-countries td,.cd-page';
    const tiny=[...root.querySelectorAll(selectors)].filter(n=>n.getClientRects().length&&n.checkVisibility({checkVisibilityCSS:true})).map(n=>({label:n.textContent.trim().slice(0,80),font:parseFloat(getComputedStyle(n).fontSize)})).filter(n=>n.font<13);
    const filters=root.querySelector('.cd-filter-strip').getBoundingClientRect(),labels=[...root.querySelectorAll('.cd-filter-panel>label,.cd-view-filter')].map(n=>{const b=n.getBoundingClientRect();return {text:n.textContent.trim().slice(0,30),left:b.left,right:b.right,top:b.top,bottom:b.bottom};});
    const search=root.querySelector('.cd-search').getBoundingClientRect(),heading=root.querySelector('.cd-heading').getBoundingClientRect(),header=root.querySelector('.cd-header').getBoundingClientRect();
    return {tiny,labels,filters:{left:filters.left,right:filters.right},search:{left:search.left,right:search.right},heading:{left:heading.left,right:heading.right},headerBottom:header.bottom,filtersTop:filters.top,overflow:root.scrollWidth-root.clientWidth,hostWidth:section.querySelector('.change-dashboard-host').getBoundingClientRect().width};
   });
   if(width===1280){const visibleRows=await scope.locator('.cd-body>.cd-table-wrap').first().evaluate(box=>{const b=box.getBoundingClientRect(),head=box.querySelector('thead').getBoundingClientRect();const rows=[...box.querySelectorAll('tbody tr')].map(n=>n.getBoundingClientRect());return {count:rows.filter(r=>r.top>=head.bottom-1&&r.bottom<=b.bottom+1).length,height:b.height,header:head.height,rows:rows.slice(0,3).map(r=>r.height)};});assert(visibleRows.count>=3,'Full-width dashboard shows at least three complete records without shrinking text: '+JSON.stringify(visibleRows));}
   assert.deepEqual(layout.tiny,[],'Relevant text remains at least13px at '+width+'px');assert.equal(layout.overflow,0,'Only inner tables/diagram scroll horizontally');assert.equal(layout.hostWidth,width);
   assert(layout.search.left>=layout.heading.left-1&&layout.search.right<=layout.heading.right+1,'Search stays inside its header area');assert(layout.headerBottom<=layout.filtersTop+1,'Header and filter rows do not overlap');
   assert(layout.labels.every(b=>b.left>=layout.filters.left-1&&b.right<=layout.filters.right+1),'Top filter labels stay within their container');
   for(let i=0;i<layout.labels.length;i++)for(let j=i+1;j<layout.labels.length;j++){const a=layout.labels[i],b=layout.labels[j];assert(!(Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1),'Top filter controls do not overlap');}
   for(const theme of ['light','dark']){
    await scope.locator('[data-theme]').selectOption(theme);await resetScroll();await paint();
    const contrasts=await scope.evaluate(section=>{
     const root=section.querySelector('.change-dashboard'),canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d',{willReadFrequently:true});const rgb=s=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=s;ctx.fillRect(0,0,1,1);const a=ctx.getImageData(0,0,1,1).data;return [a[0],a[1],a[2],a[3]/255];};
     const luminance=c=>{const v=c.slice(0,3).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
     const background=node=>{let out=[255,255,255],layers=[];for(let n=node;n;n=n.parentElement){const c=rgb(getComputedStyle(n).backgroundColor);layers.push(c);if(c[3]===1)break;}for(const c of layers.reverse())out=out.map((x,i)=>c[i]*c[3]+x*(1-c[3]));return out;};
     return [...root.querySelectorAll('.cd-metric-label,.cd-record,.cd-title,.cd-event-description,.cd-qms-reference,[data-multi-trigger],.cd-context,.cd-heading-actions button,.cd-filter-chip-label,.cd-page,.cd-theme')].filter(n=>n.getClientRects().length&&n.checkVisibility({checkVisibilityCSS:true})).map(n=>{const fg=rgb(getComputedStyle(n).color),bg=background(n),a=luminance(fg),b=luminance(bg);return {label:n.textContent.trim().slice(0,70),ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),fg,bg};}).filter(n=>n.ratio<4.5-0.01);
    });
    assert.deepEqual(contrasts,[],'Ordinary text has at least4.5:1 contrast in '+theme+' at '+width);
   }
   await scope.locator('[data-theme]').selectOption('light');await resetScroll();await paint();
   assert.deepEqual(await scope.locator('.cd-metric strong').allTextContents(),initialMetrics,'Visual changes do not change counts');assert.deepEqual(await scope.locator('.cd-coverage').allTextContents(),coverage);
   if(width===1280){await scope.locator('.change-dashboard-host').screenshot({path:path.join(artifacts,'preview-light.png')});await scope.locator('[data-theme]').selectOption('dark');await scope.locator('.change-dashboard-host').screenshot({path:path.join(artifacts,'preview-dark.png')});await scope.locator('[data-theme]').selectOption('light');}
   if(width===500){await scope.locator('[data-theme]').selectOption('dark');await scope.locator('.change-dashboard-host').screenshot({path:path.join(artifacts,'preview-compact.png')});}
  }
  await page.setViewportSize({width:1280,height:900});await send(1280,800);await scope.locator('[data-action=change][data-value=DEMO-EVT-101]').click();await scope.getByRole('button',{name:'Select submission DEMO-SUB-101-FR',exact:true}).click();
  for(const theme of ['light','dark']){
   await scope.locator('[data-theme]').selectOption(theme);
   const faded=await scope.locator('.cd-graph-node[data-active=false],.cd-countries tr[data-related=false]').evaluateAll(ns=>ns.filter(n=>Number(getComputedStyle(n).opacity)<1).map(n=>({className:n.className,opacity:getComputedStyle(n).opacity})));
   assert.deepEqual(faded,[],'Unselected records retain readable text opacity in '+theme);
   const clipped=await scope.locator('.cd-graph-node button').evaluateAll(ns=>ns.filter(n=>parseFloat(getComputedStyle(n).lineHeight)+parseFloat(getComputedStyle(n).paddingTop)+parseFloat(getComputedStyle(n).paddingBottom)>n.clientHeight+1).map(n=>n.textContent));assert.deepEqual(clipped,[],'Larger diagram text fits inside node height');
  }
  await scope.locator('[data-theme]').selectOption('dark');await scope.locator('.cd-detail').screenshot({path:path.join(artifacts,'preview-relationships.png')});
 }finally{await page.evaluate(async id=>{const r=dashboardHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();delete dashboardHarness.instances[id];},id);await page.setViewportSize({width:1280,height:1000});}
 console.log('PASS readability: Dark default and Light option, collapsed help/full coverage, stable counts, >=13px text, 4.5:1 ordinary-text contrast, responsive controls, and readable selected/unselected diagram records.');
}
module.exports={runChecks};
