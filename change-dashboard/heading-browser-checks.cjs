const assert=require('node:assert/strict');

/** Font fallback must not add a header line and displace the third record. */
async function runChecks(page,demoRows){
 const id='heading-fonts',scope=page.locator('#'+id);await page.setViewportSize({width:1280,height:1000});await page.evaluate(id=>dashboardHarness.create(id),id);
 try{
  await page.evaluate(({id,rows})=>dashboardHarness.send(id,rows,{width:1280,height:800}),{id,rows:demoRows});
  const metrics=await page.evaluate(id=>dashboardHarness.metrics(id),id),records=await scope.locator('[data-action=change]').allTextContents();
  // Windows normally resolves Segoe UI; Linux reaches the Arial/sans-serif
  // fallback. Force both paths even when the preferred face is installed.
  for(const font of ['Arial, sans-serif','sans-serif','"Segoe UI", Arial, sans-serif']){
   await scope.locator('.change-dashboard').evaluate((n,font)=>{n.style.fontFamily=font;n.scrollTop=0;},font);
   await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await scope.locator('.cd-body>.cd-table-wrap').first().evaluate(n=>n.scrollTop=0);
   const result=await scope.locator('.cd-body>.cd-table-wrap').first().evaluate(box=>{
    const b=box.getBoundingClientRect(),head=box.querySelector('thead').getBoundingClientRect(),rows=[...box.querySelectorAll('tbody tr[data-main-record]')].map(n=>n.getBoundingClientRect());
    const headings=[...box.querySelectorAll('[data-sort=main]')].map(n=>{const style=getComputedStyle(n),bounds=n.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(n);const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);return {column:n.dataset.col,label:n.textContent.trim(),font:style.fontFamily,fontSize:parseFloat(style.fontSize),lines:new Set(rects.map(r=>Math.round(r.top*10)/10)).size,width:bounds.width,textWidth:Math.max(0,...rects.map(r=>r.width)),complete:rects.length>0&&rects.every(r=>r.left>=bounds.left-1&&r.right<=bounds.right+1&&r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1)};});
    return {visible:rows.filter(r=>r.top>=head.bottom-1&&r.bottom<=b.bottom+1).length,height:b.height,header:head.height,rows:rows.slice(0,3).map(r=>r.height),headings};
   });
   assert.deepEqual(result.headings.filter(h=>h.lines!==1||!h.complete||h.fontSize<13),[],'Every main heading remains complete, single-line and readable with '+font+': '+JSON.stringify(result));
   assert(result.visible>=3,'Fallback font preserves at least three complete records at1280×800: '+font+' '+JSON.stringify(result));
   assert.deepEqual(await page.evaluate(id=>dashboardHarness.metrics(id),id),metrics);assert.deepEqual(await scope.locator('[data-action=change]').allTextContents(),records,'Font fallback does not affect the data or record order');
  }
  const qms=scope.locator('[data-sort=main][data-col=qms]');assert.match(await qms.evaluate(n=>n.getAttribute('aria-label')||n.textContent),/QMS reference/i,'A compact visible heading retains its complete accessible label');
 }finally{await page.evaluate(async id=>{const r=dashboardHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();delete dashboardHarness.instances[id];},id);await page.setViewportSize({width:1280,height:1000});}
 console.log('PASS fallback-font headings: Arial/sans-serif/Segoe stacks retain complete single-line labels, >=13px text, >=3 visible records and full accessible QMS wording.');
}
module.exports={runChecks};
