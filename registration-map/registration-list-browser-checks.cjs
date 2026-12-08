/* Shared by the real Visual source harness and the extracted PBIVIZ runtime. */
const assert = require('node:assert/strict');
const path = require('node:path');

function rowsForList() {
  const base = {RegistrationCountry:'Ireland',RegistrationState:'Approved',RegistrationStart:'2020-01-01',RegistrationEnd:'2030-01-01',Product:'Alpha device',ProductFamily:'Alpha family',Manufacturer:'ADK',BusinessUnit:'ID'};
  const row = (n, fields = {}) => ({...base, RegistrationID:'LIST-'+n,...fields});
  return [row(10,{ProductFamily:'Beta family',Manufacturer:'ABO',RegistrationEnd:'2028-01-01'}),
    row(2), row(1,{RegistrationState:'Conditionally Approved'}),
    row(3,{ProductFamily:'',Manufacturer:'',RegistrationState:'',RegistrationEnd:''}),
    row(4,{ProductFamily:'Gamma family',Manufacturer:'AX',RegistrationState:'Withdrawn',RegistrationEnd:'not a date'}),
    row(5,{Manufacturer:'ABO',RegistrationManufacturingSite:'SCR',RegistrationState:'Conditionally Approved',RegistrationStart:'2035-01-01',RegistrationEnd:'2031-01-01'}),
    row(5,{Manufacturer:'ADK',RegistrationManufacturingSite:'SCR',RegistrationState:'Conditionally Approved',RegistrationStart:'2035-01-01',RegistrationEnd:'2031-01-01'}),
    row(6,{ProductFamily:'Delta family',Manufacturer:'ZZ',RegistrationEnd:'9999-12-31'}),
    row(7,{ProductFamily:'Epsilon family',Manufacturer:'ZZ',RegistrationEnd:'2030-01-01'}),
    row(7,{ProductFamily:'Epsilon family',Manufacturer:'ZZ',RegistrationEnd:'2032-01-01'}),
    row(8,{ProductFamily:'Zeta family',Manufacturer:'ZZ',RegistrationEnd:'2029-01-01'}),
    row(5,{Product:'Restricted product',ProductFamily:'Outside unit',Manufacturer:'SECRET',RegistrationManufacturingSite:'OTHER',BusinessUnit:'CMI',RegistrationState:'Conditionally Approved',RegistrationStart:'2035-01-01',RegistrationEnd:'2031-01-01'}),
    row(99,{RegistrationCountry:'France',ProductFamily:'France only',Manufacturer:'FR'})];
}

async function registrationListChecks(page, {artifacts, packaged} = {}) {
  const rows=rowsForList(), id='sortable-list';
  await page.evaluate(id=>coverageHarness.create(id),id);
  const root=page.locator('#'+id), table=root.locator('.map-record-table'), wrap=root.locator('.map-record-table-wrap');
  const send=(data=rows,options={})=>page.evaluate(({id,data,options})=>coverageHarness.send(id,data,{width:1280,height:850,...options}),{id,data,options});
  const snap=()=>page.evaluate(id=>coverageHarness.snapshot(id),id);
  const ids=()=>table.locator('tbody tr').evaluateAll(nodes=>nodes.map(n=>n.dataset.registrationId));
  const chooseIreland=async()=>{await root.locator('.map-country[data-country="372"]').focus();await page.keyboard.press('Enter');};
  const screenshot=async name=>{if(artifacts)await page.screenshot({path:path.join(artifacts,(packaged?'package-':'source-')+'registration-'+name+'.png'),fullPage:true});};
  const sort=async(key,direction)=>{
    let s=(await snap()).state.registrationSort;
    if(s.key!==key||s.direction!==direction)await table.locator('[data-sort-key="'+key+'"]').click();
    s=(await snap()).state.registrationSort;
    if(s.direction!==direction)await table.locator('[data-sort-key="'+key+'"]').click();
    assert.deepEqual((await snap()).state.registrationSort,{key,direction});
    assert.equal(await table.locator('th[aria-sort="'+(direction==='asc'?'ascending':'descending')+'"]').count(),1);
  };
  const expected={
    registration:[[1,2,3,4,5,6,7,8,10],[10,8,7,6,5,4,3,2,1]],
    productFamilies:[[1,2,5,10,6,7,4,8,3],[8,4,7,6,10,1,2,5,3]],
    sites:[[10,5,1,2,4,6,7,8,3],[6,7,8,4,1,2,5,10,3]],
    state:[[2,6,7,8,10,1,5,4,3],[4,1,5,2,6,7,8,10,3]],
    end:[[10,8,1,2,3,4,5,6,7],[1,2,8,10,3,4,5,6,7]]
  };
  try {
    await page.setViewportSize({width:1280,height:960});await send();
    await root.getByRole('button',{name:'Registration state: Approved, Conditionally Approved ×',exact:true}).click();
    await chooseIreland();
    const initial=await snap();assert.equal(initial.metrics[1],10,'Joined sites and conflicting dates do not inflate registration count');
    assert.deepEqual(await table.locator('th button').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),['Sort by Registration','Sort by Site','Sort by Product families','Sort by State','Sort by End date']);
    const multi=table.locator('tr[data-registration-id="LIST-5"]');
    assert.equal(await multi.locator('.map-site-legal .map-site-name').textContent(),'ABO · ADK');
    assert.equal(await multi.locator('.map-site-registration .map-site-name').textContent(),'SCR');
    assert.doesNotMatch(await multi.locator('.map-site-value').textContent(),/SECRET|OTHER/,'Site evidence uses matching ID-unit memberships');
    assert.equal(await table.locator('tr[data-registration-id="LIST-3"] .map-site-value').textContent(),'Not recorded');
    for(const [key,orders] of Object.entries(expected))for(const [i,direction]of ['asc','desc'].entries()){
      await sort(key,direction);
      assert.deepEqual(await ids(),orders[i].map(n=>'LIST-'+n),key+' '+direction+' orders actual rows, retaining ties and unusable values');
      const current=await snap();assert.equal(current.state.selectedCountry,'372');assert.deepEqual(current.metrics,initial.metrics);assert.deepEqual(current.state.filters,initial.state.filters);
    }
    // Keyboard sorting remains anchored to the same header after DOM replacement.
    await table.locator('[data-sort-key="sites"]').focus();await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement?.dataset.sortKey),'sites');
    assert.deepEqual((await snap()).state.registrationSort,{key:'sites',direction:'asc'});
    await root.getByRole('button',{name:'CSV',exact:true}).click();
    const csv=await page.evaluate(id=>coverageHarness.instances[id].exports.at(-1)[0],id);
    assert.deepEqual(csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(',')[0].replace(/^"|"$/g,'')),expected.sites[0].map(n=>'LIST-'+n),'CSV follows all sorted country records');
    await page.evaluate(()=>{window.mapCopied='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.mapCopied=text;}}});});
    await root.getByRole('button',{name:'Copy IDs',exact:true}).click();
    assert.equal(await page.evaluate(()=>window.mapCopied),expected.sites[0].map(n=>'LIST-'+n).join('\n'));

    const geometry=()=>root.evaluate(element=>{
      const r=n=>{const x=n.getBoundingClientRect();return {x:x.x,y:x.y,width:x.width,height:x.height,right:x.right,bottom:x.bottom};};
      const visual=element.querySelector('.registration-map'),main=element.querySelector('.map-main'),side=element.querySelector('.map-side'),table=element.querySelector('.map-record-table'),wrap=element.querySelector('.map-record-table-wrap');
      const top=[...visual.children].slice(0,[...visual.children].indexOf(main)).filter(n=>n.getClientRects().length);
      return {main:r(main),topBottom:Math.max(...top.map(n=>r(n).bottom)),map:r(element.querySelector('.map-canvas-panel')),legend:r(element.querySelector('.map-legend')),footnote:r(element.querySelector('.map-footnote')),side:r(side),outer:[visual.clientWidth,visual.scrollWidth],sideOverflow:[side.clientWidth,side.scrollWidth],wrap:wrap&&r(wrap),table:table&&r(table),font:table&&parseFloat(getComputedStyle(table).fontSize)};
    });
    await wrap.evaluate(node=>{node.scrollLeft=0;node.scrollTop=0;});
    let g=await geometry();assert(g.map.width/g.main.width>=.67,'Default map receives at least two thirds of desktop width: '+JSON.stringify(g));
    const visibleSite=await table.locator('[data-sort-key="sites"]').boundingBox();assert(visibleSite.x+visibleSite.width<=g.wrap.right-12,'Site heading is visible beside registration without horizontal scrolling');
    await screenshot('default-map');
    const normalMapWidth=g.map.width;
    assert(g.font>=13);assert(g.outer[1]<=g.outer[0]+1);assert(g.sideOverflow[1]<=g.sideOverflow[0]+1);assert(g.wrap.width<g.table.width,'Readable columns scroll within the compact list');
    await root.locator('[data-map-layout="widen-list"]').focus();await page.keyboard.press('Enter');
    g=await geometry();assert(g.map.width<normalMapWidth-100);assert(g.side.width/g.main.width>=.5);
    await screenshot('wide-list');
    const widened=(await snap()).state;assert.deepEqual(widened.registrationSort,{key:'sites',direction:'asc'});assert.equal(widened.selectedCountry,'372');assert.deepEqual(widened.filters,initial.state.filters);
    await root.getByRole('button',{name:'LIST-5',exact:true}).click();
    const beforeDetail=(await snap()).state;
    await root.locator('[data-map-layout="widen-list"]').click();
    assert.equal((await snap()).state.selectedId,'LIST-5','Changing map/list widths does not close record Details');
    await root.locator('[data-map-layout="toggle-list"]').focus();await page.keyboard.press('Enter');
    assert.equal(await root.locator('.map-side').isHidden(),true);g=await geometry();assert(g.map.width>=g.main.width-2,'Hide list gives the map all available width');
    await screenshot('hidden-list');
    assert.equal((await snap()).state.selectedId,beforeDetail.selectedId);
    await page.keyboard.press('Enter');assert.equal(await root.locator('.map-record-id').textContent(),'LIST-5');
    await root.getByRole('button',{name:'Back',exact:true}).click();assert.deepEqual(await ids(),expected.sites[0].map(n=>'LIST-'+n));
    await root.locator('[data-map-layout="toggle-list"]').click();await chooseIreland();assert.equal(await root.locator('.map-side').isVisible(),true,'Selecting a country reveals its hidden list');
    await send([], {type:4});assert.deepEqual((await snap()).state.registrationSort,{key:'sites',direction:'asc'});
    await send();assert.deepEqual((await snap()).state.registrationSort,{key:'sites',direction:'asc'});assert.equal((await snap()).state.selectedCountry,'372');
    // A row-level product filter narrows site evidence without borrowing other memberships.
    const product=root.locator('details[data-filter="products"]');await product.locator('summary').click();await product.getByRole('checkbox',{name:'Alpha device',exact:true}).check();await product.locator('summary').click();
    assert.doesNotMatch(await table.textContent(),/SECRET|OTHER/);assert.deepEqual((await snap()).state.registrationSort,{key:'sites',direction:'asc'});
    await root.getByRole('button',{name:'Products: 1 selected ×',exact:true}).click();
    for(const width of [1920,1280,760,390,320,300]){
      await page.setViewportSize({width,height:960});await send([],{type:4,width,height:850});g=await geometry();
      assert(g.outer[1]<=g.outer[0]+1,'No outer horizontal overflow at '+width+': '+JSON.stringify(g));
      assert(g.sideOverflow[1]<=g.sideOverflow[0]+1,'Only the table wrapper scrolls horizontally at '+width);
      assert(g.font>=13,'Record labels remain legible at '+width);
      assert(g.topBottom<=g.main.y-1,'Header, filters and active chips remain above the map at '+width+': '+JSON.stringify(g));
      if(width<850){assert(g.side.y>=g.map.bottom-1,'Narrow layout stacks map and list');assert.equal(await root.locator('[data-map-layout="widen-list"]').isHidden(),true);assert(g.footnote.bottom<=g.map.bottom-1,'Wrapped map footnote stays within its panel at '+width+': '+JSON.stringify(g));assert(g.legend.bottom<=g.footnote.y+1,'Legend and map footnote do not overlap');assert(g.footnote.bottom<=g.side.y-1,'Map footnote does not cover list heading');}
      else assert(g.map.width/g.main.width>=.67);
      if(width===390){await root.locator('.map-main').evaluate(node=>node.scrollTop=0);await screenshot('narrow-map');}
      await wrap.evaluate(node=>{node.scrollLeft=node.scrollWidth;node.scrollTop=80;});
      const edge=await wrap.evaluate(node=>{const h=node.querySelector('thead th').getBoundingClientRect(),r=node.getBoundingClientRect();return {header:h.y,top:r.y};});
      assert(Math.abs(edge.header-edge.top)<=3,'Header remains at the table scroll boundary');
      await table.locator('[data-sort-key="end"]').focus();await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>document.activeElement?.dataset.sortKey),'end');
      if(artifacts&&[1280,390].includes(width))await page.screenshot({path:path.join(artifacts,(packaged?'package-':'source-')+'registration-list-'+width+'.png'),fullPage:true});
    }
    // Global ordering precedes page slicing; exports retain all 65 records.
    const many=Array.from({length:65},(_,i)=>({...rows[1],RegistrationID:'PAGE-'+(i+1),RegistrationEnd:new Date(Date.UTC(2028,0,i+1)).toISOString().slice(0,10)}));
    await page.setViewportSize({width:1280,height:960});await send(many);await sort('end','desc');
    assert.deepEqual(await ids(),Array.from({length:40},(_,i)=>'PAGE-'+(65-i)));
    await root.getByRole('button',{name:'Next',exact:true}).click();assert.deepEqual(await ids(),Array.from({length:25},(_,i)=>'PAGE-'+(25-i)));
    await root.getByRole('button',{name:'CSV',exact:true}).click();
    const allCsv=await page.evaluate(id=>coverageHarness.instances[id].exports.at(-1)[0],id);
    assert.deepEqual(allCsv.trim().split(/\r?\n/).slice(1).map(line=>line.split(',')[0].replace(/^"|"$/g,'')),Array.from({length:65},(_,i)=>'PAGE-'+(65-i)));
    await sort('registration','asc');assert.equal(await root.locator('.map-pagination span').textContent(),'1 / 2');assert.equal((await ids())[0],'PAGE-1','Changing sort returns to first globally ordered page');
    console.log('PASS registration list: five columns both directions, scoped sites, missing/invalid/conflicted/reversed dates, deterministic ties, keyboard focus, 65-record pagination/CSV, preserved scope and Details, larger map, responsive internal scrolling.');
  } finally {await page.evaluate(async id=>{const r=coverageHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();},id);await page.setViewportSize({width:1280,height:900});}
}

async function registrationListTouchChecks(page,{artifacts,packaged}={}){
  await page.evaluate(()=>coverageHarness.create('touch-list'));
  await page.evaluate(rows=>coverageHarness.send('touch-list',rows,{width:390,height:850}),rowsForList());
  const root=page.locator('#touch-list');await root.locator('.map-metrics button').nth(1).tap();
  const narrow=await root.evaluate(element=>{const r=s=>{const x=element.querySelector(s).getBoundingClientRect();return {top:x.top,bottom:x.bottom};};const visual=element.querySelector('.registration-map'),main=element.querySelector('.map-main'),top=[...visual.children].slice(0,[...visual.children].indexOf(main)).filter(n=>n.getClientRects().length);return {main:r('.map-main'),topBottom:Math.max(...top.map(n=>n.getBoundingClientRect().bottom)),map:r('.map-canvas-panel'),legend:r('.map-legend'),note:r('.map-footnote'),side:r('.map-side')};});
  assert(narrow.topBottom<=narrow.main.top-1,'Touch filters and active chips do not overlap map');
  assert(narrow.note.bottom<=narrow.map.bottom-1&&narrow.note.bottom<=narrow.side.top-1&&narrow.legend.bottom<=narrow.note.top+1,'Wrapped touch map text does not overlap list heading: '+JSON.stringify(narrow));
  const toggle=root.locator('[data-map-layout="toggle-list"]');
  assert((await toggle.boundingBox()).height>=44,'Map/list toggle has a touch target of at least44px');
  await toggle.tap();assert.equal(await root.locator('.map-side').isHidden(),true);await toggle.tap();
  const sort=root.locator('[data-sort-key="sites"]');await sort.scrollIntoViewIfNeeded();assert((await sort.boundingBox()).height>=44);
  await sort.tap();assert.deepEqual(await page.evaluate(()=>coverageHarness.instances['touch-list'].visual.app.getState().registrationSort),{key:'sites',direction:'asc'});
  if(artifacts)await page.screenshot({path:path.join(artifacts,(packaged?'package-':'source-')+'registration-touch.png'),fullPage:true});
  await page.setViewportSize({width:1280,height:960});await page.evaluate(()=>coverageHarness.send('touch-list',[],{type:4,width:1280,height:850}));
  const widen=root.locator('[data-map-layout="widen-list"]');assert((await widen.boundingBox()).height>=44);await widen.tap();assert.equal(await widen.getAttribute('aria-pressed'),'true');
  await page.evaluate(async()=>{const r=coverageHarness.instances['touch-list'];r.visual.destroy();await r.visual.queue;r.element.remove();});
  console.log('PASS registration list touch:44px layout/sort targets, hide/show, sort, widen.');
}
module.exports={registrationListChecks,registrationListTouchChecks};
