/* Dense fictional data verifies the usable overview area, not CSS declarations. */
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');

async function overviewBounds(root){return root.evaluate(element=>{
  const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
  const visual=element.querySelector('.registration-map'),grid=element.querySelector('.map-site-overview');
  return {visual:rect(visual),outer:[visual.clientWidth,visual.scrollWidth,visual.clientHeight,visual.scrollHeight],grid:rect(grid),gridScroll:[grid.clientHeight,grid.scrollHeight],cards:[...grid.querySelectorAll('.map-site-card')].map(card=>{const title=card.querySelector('h3'),counts=card.querySelector('.map-site-counts'),map=card.querySelector('.map-mini-world');return {card:rect(card),title:rect(title),counts:rect(counts),map:rect(map),titleFont:parseFloat(getComputedStyle(title).fontSize),countFont:parseFloat(getComputedStyle(counts).fontSize),text:title.textContent,countsText:counts.textContent};})};
});}

function assertReadableOverview(g,{allVisible,label}){
  assert.equal(g.cards.length,6,label+': all six site maps are present');
  assert(g.outer[1]<=g.outer[0]+1,label+': no outer horizontal clipping');
  for(const [i,c]of g.cards.entries()){
    assert(c.titleFont>=18&&c.countFont>=15,label+': readable site title/count sizes '+JSON.stringify(c));
    assert(c.text.trim()&&c.countsText.trim(),label+': site title and counts have visible content');
    assert(c.title.bottom<=c.counts.top+1&&c.counts.bottom<=c.map.top+1,label+': title, counts and map do not overlap');
    assert(c.map.width>=200&&c.map.height>=130,label+': geography has usable drawing area '+JSON.stringify(c.map));
    assert(c.map.left>=c.card.left&&c.map.right<=c.card.right+1&&c.map.bottom<=c.card.bottom+1,label+': map stays within its card');
    if(allVisible)assert(c.card.left>=g.grid.left-1&&c.card.right<=g.grid.right+1&&c.card.top>=g.grid.top-1&&c.card.bottom<=g.grid.bottom+1&&c.card.bottom<=g.visual.bottom+1,label+': every card fits the visible overview without scrolling '+JSON.stringify(g));
    for(let j=i+1;j<g.cards.length;j++){const a=c.card,b=g.cards[j].card;assert(a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1,label+': site cards do not overlap');}
  }
  if(allVisible){assert(g.gridScroll[1]<=g.gridScroll[0]+1,label+': all six maps fit without internal vertical scrolling');assert(g.outer[3]<=g.outer[2]+1,label+': full overview fits the visual height');assert.equal(new Set(g.cards.map(c=>Math.round(c.card.left))).size,3,label+': three site columns');assert.equal(new Set(g.cards.map(c=>Math.round(c.card.top))).size,2,label+': two site rows');}
}

async function overviewLayoutChecks(page,{artifacts,packaged}={}){
  const {demoRows}=await import('./demo.mjs'),rows=demoRows(new Date('2026-11-04T12:00:00Z')),id='overview-readable';
  await page.evaluate(id=>coverageHarness.create(id),id);
  const root=page.locator('#'+id),mode=value=>root.locator('button[data-map-view="'+value+'"]'),toggle=root.locator('[data-overview-filter-toggle]');
  const snap=()=>page.evaluate(id=>coverageHarness.snapshot(id),id);
  const send=(options={})=>page.evaluate(({id,rows,options})=>coverageHarness.send(id,rows,{width:1280,height:720,...options}),{id,rows,options});
  const screenshot=async suffix=>{if(artifacts)await page.screenshot({path:path.join(artifacts,(packaged?'package-':'source-')+'overview-readable-'+suffix+'.png'),fullPage:true});};
  try{
    await page.setViewportSize({width:1280,height:720});await send();const baseline=await snap();
    await mode('overview').click();assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await root.locator('.map-toolbar').isHidden(),true,'Overview starts with compact controls');assert.equal(await root.locator('.map-active').isHidden(),true);assert.equal((await snap()).state.listLayout.hidden,true);
    assert.match(await root.locator('.map-overall-label').textContent(),/Overall/,'Summary counts are explicitly labelled as overall coverage');
    assert.equal(await toggle.evaluate(node=>(node.getAttribute('aria-controls')||'').trim().split(/\s+/).every(id=>!!document.getElementById(id))),true,'Filters toggle identifies its controlled content');
    assert.match(await root.locator('.map-overview-scope').textContent(),/ID/,'Collapsed controls still identify the business-unit scope');
    assert.deepEqual((await snap()).metrics,baseline.metrics,'Compact presentation does not alter overall counts');
    for(const size of [{width:1280,height:720},{width:1920,height:1080}]){
      await page.setViewportSize(size);await send({type:4,...size});
      const bounds=await overviewBounds(root);assertReadableOverview(bounds,{allVisible:true,label:size.width+'×'+size.height});
      if(artifacts)fs.writeFileSync(path.join(artifacts,(packaged?'package-':'source-')+'overview-geometry-'+size.width+'x'+size.height+'.json'),JSON.stringify(bounds,null,2));
      assert.deepEqual((await snap()).metrics,baseline.metrics);await screenshot(size.width+'x'+size.height);
    }
    // Opening controls is keyboard accessible and filtering retains an explicit
    // scope even when that panel is collapsed again.
    await toggle.focus();await page.keyboard.press('Enter');assert.equal(await toggle.getAttribute('aria-expanded'),'true');assert.equal(await root.locator('.map-toolbar').isVisible(),true);
    const products=root.locator('details[data-filter="products"]');await products.locator('summary').click();await products.getByRole('checkbox',{name:'Assay Alpha',exact:true}).check();await products.locator('summary').click();
    const filtered=await snap();assert.deepEqual(filtered.state.filters.products,['Assay Alpha']);assert(filtered.metrics[1]>0&&filtered.metrics[1]<baseline.metrics[1],'Product selection changes the overall registration scope');
    await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await toggle.evaluate(n=>n===document.activeElement),true,'Collapsing returns focus to its toggle');
    assert.deepEqual((await snap()).metrics,filtered.metrics);assert.deepEqual((await snap()).state.filters,filtered.state.filters);
    const scope=root.locator('.map-overview-scope');assert.match((await scope.getAttribute('title')||'')+' '+(await scope.getAttribute('aria-label')||''),/Assay Alpha/,'Full active filter values remain accessible in the compact scope');
    await send({type:4,width:1280,height:720});await page.setViewportSize({width:1280,height:720});assert.equal((await snap()).state.overviewFiltersOpen,false);assertReadableOverview(await overviewBounds(root),{allVisible:true,label:'Filtered1280×720'});
    // Ordinary controls stay available in Coverage/By site, without discarding
    // the overview preference or its selected product.
    await mode('coverage').click();assert.equal(await root.locator('.map-toolbar').isVisible(),true);assert.equal(await toggle.isHidden(),true);assert.deepEqual((await snap()).state.filters.products,['Assay Alpha']);
    await mode('site').click();assert.equal(await root.locator('.map-toolbar').isVisible(),true);await mode('overview').click();assert.equal(await root.locator('.map-toolbar').isHidden(),true);assert.equal((await snap()).state.overviewFiltersOpen,false);assert.deepEqual((await snap()).metrics,filtered.metrics);
    await toggle.click();await mode('coverage').click();await mode('overview').click();assert.equal((await snap()).state.overviewFiltersOpen,true,'Explicit expanded controls preference survives mode switches');assert.equal(await root.locator('.map-toolbar').isVisible(),true);
    await root.getByRole('button',{name:'Reset filters',exact:true}).click();const units=root.locator('details[data-filter="units"]');await units.locator('summary').click();await units.getByRole('checkbox',{name:'ID',exact:true}).check();await units.locator('summary').click();await toggle.click();assert.deepEqual((await snap()).metrics,baseline.metrics,'Reset and reselecting ID restore original totals');
    // Inspecting a country reveals its list, while the headline remains overall.
    const country=root.locator('.map-site-card[data-site-key="ABO"] .map-site-country[data-site-country="372"]');await country.focus();await page.keyboard.press('Enter');assert.equal(await root.locator('.map-side').isVisible(),true);assert.deepEqual((await snap()).metrics,baseline.metrics);assert.equal((await snap()).state.selectedCountry,'372');
    const count=await root.locator('.map-record-table tbody tr').count();assert(count>0);await root.locator('[data-map-layout="toggle-list"]').click();assert.equal(await root.locator('.map-side').isHidden(),true);assert.equal((await snap()).state.selectedCountry,'372');assertReadableOverview(await overviewBounds(root),{allVisible:true,label:'Restored full overview'});
    await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('light');assertReadableOverview(await overviewBounds(root),{allVisible:true,label:'Light overview'});await screenshot('light');
    await page.evaluate(id=>{coverageHarness.instances[id].host.colorPalette={isHighContrast:true,foreground:{value:'#ffffff'},background:{value:'#000000'}};},id);await send({type:4});assert.equal(await root.locator('.map-high-contrast').count(),1);assertReadableOverview(await overviewBounds(root),{allVisible:true,label:'High-contrast overview'});
    await page.evaluate(id=>{coverageHarness.instances[id].host.colorPalette={isHighContrast:false};},id);await send({type:4});await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('dark');
    await page.setViewportSize({width:390,height:900});await send({type:4,width:390,height:900});const narrow=await overviewBounds(root);assertReadableOverview(narrow,{allVisible:false,label:'Narrow overview'});assert.equal(new Set(narrow.cards.map(c=>Math.round(c.card.left))).size,1);await screenshot('390');
    const last=root.locator('.map-site-card').last();await last.scrollIntoViewIfNeeded();const lastBounds=await last.boundingBox(),visible=await root.locator('.registration-map').boundingBox();assert(lastBounds.y>=visible.y-1&&lastBounds.y+lastBounds.height<=visible.y+visible.height+1,'Last site card remains reachable on a narrow screen');
    console.log('PASS overview readability: dense data, six maps fully visible at1280×720/1920×1080, larger labels, compact scope/controls, preserved filtering, keyboard focus, normal-mode controls, country/list interactions, light/high-contrast/narrow layout.');
  }finally{await page.evaluate(async id=>{const r=coverageHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();},id);await page.setViewportSize({width:1280,height:900});}
}

async function overviewLayoutTouchChecks(page){
  const {demoRows}=await import('./demo.mjs');await page.evaluate(()=>coverageHarness.create('overview-touch'));
  await page.evaluate(rows=>coverageHarness.send('overview-touch',rows,{width:390,height:900}),demoRows(new Date('2026-11-04T12:00:00Z')));
  const root=page.locator('#overview-touch');await root.locator('button[data-map-view="overview"]').tap();const toggle=root.locator('[data-overview-filter-toggle]');assert((await toggle.boundingBox()).height>=44,'Overview filter toggle has a44px touch target');
  const before=await page.evaluate(()=>coverageHarness.snapshot('overview-touch'));await toggle.tap();assert.equal(await toggle.getAttribute('aria-expanded'),'true');await toggle.tap();assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.deepEqual((await page.evaluate(()=>coverageHarness.snapshot('overview-touch'))).metrics,before.metrics);assertReadableOverview(await overviewBounds(root),{allVisible:false,label:'Touch overview'});
  await page.evaluate(async()=>{const r=coverageHarness.instances['overview-touch'];r.visual.destroy();await r.visual.queue;r.element.remove();});console.log('PASS overview touch: accessible controls toggle preserves scope and readable site labels.');
}
module.exports={overviewLayoutChecks,overviewLayoutTouchChecks};
