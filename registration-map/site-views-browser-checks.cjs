/* Exercises the production map and exact PBIVIZ through the shared host harness. */
const assert=require('node:assert/strict');
const path=require('node:path');
const SCARBOROUGH='Abbott Diagnostics Scarborough, Inc.';
const SIX=['ABO','ADJ','ADK','AJG','ARDG','SCR'];
async function showOverviewFilters(root){const toggle=root.locator('[data-overview-filter-toggle]');if(await toggle.count()&&await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')==='false')await toggle.click();}
async function hideOverviewFilters(root){const toggle=root.locator('[data-overview-filter-toggle]');if(await toggle.count()&&await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')==='true')await toggle.click();}

function siteRows(){
  const base={RegistrationCountry:'Ireland',RegistrationState:'Approved',RegistrationStart:'2020-01-01',RegistrationEnd:'2030-01-01',Product:'Alpha device',ProductFamily:'Diagnostic family',Manufacturer:'ABO',BusinessUnit:'ID',CatalogNumber:'CAT-A'};
  const row=(n,fields={})=>({...base,RegistrationID:'SITE-'+n,...fields});
  return [row(1),row(1),row(1,{Manufacturer:'ADK',Product:'Beta device',CatalogNumber:'CAT-B'}),row(1,{Manufacturer:'',CatalogNumber:'CAT-A'}),
    row(1,{Manufacturer:'ADJ',Product:'Hidden product',BusinessUnit:'CMI',CatalogNumber:'CAT-HIDDEN'}),
    row(2,{Manufacturer:'ADK'}),row(3,{Manufacturer:'ADJ',RegistrationCountry:'France'}),
    row(4,{Manufacturer:'AJG',RegistrationCountry:'Germany'}),row(5,{Manufacturer:'ARDG',RegistrationCountry:'United States'}),
    row(6,{Manufacturer:SCARBOROUGH,RegistrationCountry:'India'}),row(7,{Manufacturer:''}),
    row(8,{Manufacturer:'SCR',RegistrationCountry:'Germany'}),row(9,{Manufacturer:'Unmapped local site',RegistrationCountry:'France'}),
    row(10,{RegistrationState:'Withdrawn',RegistrationCountry:'France'}),row(11,{RegistrationEnd:'2026-11-12'}),
    row(12,{Manufacturer:SCARBOROUGH,RegistrationCountry:'France',BusinessUnit:'CMI'}),
    row(13,{Manufacturer:'ADK',RegistrationCountry:'Atlantis'}),
    row(14,{Manufacturer:'',RegistrationManufacturingSite:'ABO',RegistrationCountry:'Italy'})];
}

async function siteFilterReopenChecks(page){
  const id='site-filter-reopen';await page.evaluate(id=>coverageHarness.create(id),id);
  try{
    await page.evaluate(({id,rows})=>coverageHarness.send(id,rows,{width:1280,height:850}),{id,rows:siteRows()});
    const root=page.locator('#'+id),units=root.locator('details[data-filter="units"]');
    await units.locator('summary').click();assert.equal(await units.getByRole('checkbox',{name:'ID',exact:true}).isChecked(),true);await units.locator('summary').click();
    await root.getByRole('button',{name:'Reset filters',exact:true}).click();
    const immediate=await units.evaluate(node=>{
      // Opening the native details dispatches toggle asynchronously. Read the
      // first visible frame before that queued event can replace stale choices.
      node.querySelector('summary').click();
      const label=[...node.querySelectorAll('.map-filter-options label')].find(n=>n.textContent.trim()==='ID');
      return {open:node.open,checked:label.querySelector('input').checked};
    });
    assert.deepEqual(immediate,{open:true,checked:false},'Reopening after Reset immediately shows ID unchecked, before the queued native toggle event');
    await units.getByRole('checkbox',{name:'ID',exact:true}).check();
    assert.equal(await units.getByRole('checkbox',{name:'ID',exact:true}).evaluate(node=>node===document.activeElement),true,'Updating filter state preserves focus on the checked control');
    const state=await page.evaluate(id=>coverageHarness.snapshot(id),id);assert.deepEqual(state.state.filters.units,['ID']);assert.equal(state.metrics[1],12,'Selecting the freshly cleared ID checkbox restores the correct unique total');
    await units.locator('summary').click();
    console.log('PASS filter reopen: Reset synchronizes checked values before native details toggle; selecting ID restores12 registrations.');
  }finally{await page.evaluate(async id=>{const r=coverageHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();},id);}
}

async function siteViewChecks(page,{artifacts,packaged}={}){
  const id='site-views',rows=siteRows();await page.evaluate(id=>coverageHarness.create(id),id);
  const root=page.locator('#'+id),mode=value=>root.locator('button[data-map-view="'+value+'"]');
  const send=(data=rows,options={})=>page.evaluate(({id,data,options})=>coverageHarness.send(id,data,{width:1280,height:850,...options}),{id,data,options});
  const snap=()=>page.evaluate(id=>coverageHarness.snapshot(id),id);
  const site=key=>root.locator('button[data-site-key="'+key+'"][aria-pressed]');
  const recordIDs=()=>root.locator('.map-record-table tbody tr').evaluateAll(nodes=>nodes.map(n=>n.dataset.registrationId));
  const screenshot=async name=>{if(artifacts)await page.screenshot({path:path.join(artifacts,(packaged?'package-':'source-')+'sites-'+name+'.png'),fullPage:true});};
  const setFilter=async(key,value)=>{await showOverviewFilters(root);const details=root.locator('details[data-filter="'+key+'"]');if(!await details.evaluate(n=>n.open))await details.locator('summary').click();const checkbox=details.getByRole('checkbox',{name:value,exact:true}),filterValue=await checkbox.inputValue();await checkbox.check();assert((await snap()).state.filters[key].includes(filterValue),'Checking '+key+'='+value+' updates actual filter state');await details.locator('summary').click();};
  const reset=async()=>{await showOverviewFilters(root);await root.getByRole('button',{name:'Reset filters',exact:true}).click();await setFilter('units','ID');};
  const selectCountry=async(country='372')=>{await root.locator('.map-world .map-country[data-country="'+country+'"]').focus();await page.keyboard.press('Enter');};
  const allRegistrations=async()=>{await root.locator('.map-metrics button').nth(1).click();};
  try{
    await page.setViewportSize({width:1280,height:960});await send();
    assert.equal((await snap()).state.mapView,'coverage','Existing Coverage mode remains the startup view');
    assert.equal((await snap()).metrics[1],12,'A registration shared by sites is counted once in global totals');
    assert.deepEqual((await snap()).state.filters.units,['ID']);
    assert.equal(await mode('coverage').getAttribute('aria-pressed'),'true');
    await root.getByRole('button',{name:'Zoom in',exact:true}).click();const savedZoom=(await snap()).state.zoom;
    await mode('site').click();
    assert.equal((await snap()).state.selectedSite,'ABO','By site starts with the first site with matching records');
    for(const key of SIX)assert.equal(await site(key).count(),1,'One main-map legend button for '+key);
    const expected={ABO:3,ADJ:1,ADK:3,AJG:1,ARDG:1,SCR:1,other:2,unassigned:1};
    for(const [key,count] of Object.entries(expected)){
      await site(key).click();assert.equal((await snap()).state.selectedSite,key);assert.equal((await snap()).metrics[1],count,key+' distinct site total');
      await allRegistrations();const ids=await recordIDs();assert.equal(ids.length,count);
      if(key==='SCR')assert.deepEqual(ids,['SITE-6'],'Scarborough full source name is distinct from unverified raw SCR');
      if(key==='other')assert.deepEqual(ids,['SITE-8','SITE-9']);
      if(key==='unassigned')assert.deepEqual(ids,['SITE-7'],'Partial blank memberships do not also classify a known-site registration as Unassigned');
    }
    await site('ABO').click();await selectCountry();assert.deepEqual(await recordIDs(),['SITE-1','SITE-11']);
    assert.doesNotMatch(await root.locator('.map-record-table').textContent(),/Legal ADK|Legal ADJ|Hidden product/,'Selected site list displays only the source memberships that passed the focus');
    await root.getByRole('button',{name:'CSV',exact:true}).click();
    const csv=await page.evaluate(id=>coverageHarness.instances[id].exports.at(-1)[0],id);assert.match(csv,/SITE-1/);assert.match(csv,/SITE-11/);assert.doesNotMatch(csv,/ADK|ADJ|CAT-B|Hidden product/,'Site-country export does not leak another site membership');
    await site('ADK').click();await selectCountry();assert.deepEqual(await recordIDs(),['SITE-1','SITE-2'],'Shared country records use the selected site membership');

    await reset();await mode('site').click();await site('ADK').click();await setFilter('products','Alpha device');
    assert.equal((await snap()).metrics[1],2,'Product and site focus use one matching source row');await selectCountry();assert.deepEqual(await recordIDs(),['SITE-2']);
    await setFilter('sites','ABO');assert.equal((await snap()).metrics[1],0,'Top Site filter AND selected map site cannot borrow another membership');
    await reset();await mode('site').click();await site('ABO').click();await setFilter('countries','France');assert.equal((await snap()).metrics[1],0,'Top country filter intersects site coverage');
    await root.getByRole('button',{name:'Registration state: Approved, Conditionally Approved ×',exact:true}).click();assert.equal((await snap()).metrics[1],1,'Registration states still constrain site coverage');await allRegistrations();assert.deepEqual(await recordIDs(),['SITE-10']);
    await reset();await mode('site').click();await site('ABO').click();await root.getByRole('combobox',{name:'Expiry',exact:true}).selectOption('next90');assert.equal((await snap()).metrics[1],1);await allRegistrations();assert.deepEqual(await recordIDs(),['SITE-11']);
    await reset();await mode('site').click();await site('ABO').click();await root.getByRole('searchbox',{name:'Search registrations',exact:true}).fill('CAT-B');await page.waitForFunction(id=>coverageHarness.instances[id].visual.app.getState().filters.search==='CAT-B',id);assert.equal((await snap()).metrics[1],0,'Search cannot borrow the same ID from another site');await site('ADK').click();assert.equal((await snap()).metrics[1],1);
    await reset();const units=root.locator('details[data-filter="units"]');await units.locator('summary').click();await units.getByRole('button',{name:'All business units',exact:true}).click();await units.getByRole('checkbox',{name:'CMI',exact:true}).check();await units.locator('summary').click();await mode('site').click();await site('ADJ').click();assert.equal((await snap()).metrics[1],1);await allRegistrations();assert.deepEqual(await recordIDs(),['SITE-1'],'Business-unit focus retains its own source membership');

    await reset();await mode('overview').click();
    const cards=root.locator('.map-site-card');assert.equal(await cards.count(),6,'Exactly six site maps are rendered');
    assert.deepEqual((await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.siteKey))).sort(),[...SIX].sort());
    const cardCounts=await cards.evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.dataset.siteKey,[Number(n.dataset.registrationCount),Number(n.dataset.countryCount)]])));
    assert.deepEqual(cardCounts,{ABO:[3,2],ADJ:[1,1],ADK:[3,1],AJG:[1,1],ARDG:[1,1],SCR:[1,1]},'Each card counts distinct registrations and placed countries, including shared membership without changing global totals');
    assert.equal((await snap()).metrics[1],12,'Overview totals are global unique registrations');
    const emptyCountry=root.locator('.map-site-card[data-site-key="ABO"] .map-site-country[data-site-country="826"]'),beforeEmpty=await snap();
    assert.equal(await emptyCountry.getAttribute('aria-disabled'),'true','A country with no matching registrations is explicitly unavailable in the site overview');assert.equal(await emptyCountry.evaluate(n=>getComputedStyle(n).pointerEvents),'none','Empty neighbouring shapes cannot take a touch intended for a matching country');
    await emptyCountry.dispatchEvent('click');await emptyCountry.dispatchEvent('keydown',{key:'Enter',bubbles:true});assert.deepEqual((await snap()).state,beforeEmpty.state,'Disabled mini-map country activation does not change selection or filters');assert.deepEqual((await snap()).metrics,beforeEmpty.metrics);
    await setFilter('products','Beta device');assert.equal((await snap()).metrics[1],1);assert.equal(await cards.count(),6,'Sites with zero matches remain in the overview');assert.equal(await root.locator('.map-site-card[data-site-key="ABO"]').getAttribute('data-registration-count'),'0');assert.equal(await root.locator('.map-site-card[data-site-key="ADK"]').getAttribute('data-registration-count'),'1');
    await reset();await hideOverviewFilters(root);
    // The following layout/interaction checks are shared with the package verifier.
    for(const width of [1920,1280,760,390]){
      await page.setViewportSize({width,height:1000});await send([],{type:4,width,height:900});
      const geometry=await root.evaluate(element=>{const visual=element.querySelector('.registration-map');return {outer:[visual.clientWidth,visual.scrollWidth],cards:[...element.querySelectorAll('.map-site-card')].map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};})};});
      assert(geometry.outer[1]<=geometry.outer[0]+1,'Overview remains inside host at '+width);
      assert(geometry.cards.every(c=>c.width>=220&&c.height>=180),'Small maps retain usable dimensions at '+width+': '+JSON.stringify(geometry));
      for(let a=0;a<6;a++)for(let b=a+1;b<6;b++){const x=geometry.cards[a],y=geometry.cards[b];assert(x.right<=y.x+1||y.right<=x.x+1||x.bottom<=y.y+1||y.bottom<=x.y+1,'Site maps do not overlap');}
      if(width>=1280)assert.equal(new Set(geometry.cards.map(c=>Math.round(c.y))).size,2,'Wide overview fits six maps in two rows');
      if(width===390)assert.equal(new Set(geometry.cards.map(c=>Math.round(c.x))).size,1,'Narrow overview stacks sites');
      await screenshot('overview-'+width);
    }
    await page.setViewportSize({width:1280,height:960});await send([],{type:4,width:1280,height:850});
    const aboIreland=root.locator('.map-site-card[data-site-key="ABO"] [data-site-country="372"]');
    await aboIreland.focus();await page.keyboard.press('Enter');assert.equal((await snap()).state.selectedSite,'ABO');assert.equal((await snap()).state.selectedCountry,'372');assert.deepEqual(await recordIDs(),['SITE-1','SITE-11']);assert.equal(await root.locator('.map-side').isVisible(),true);
    assert.equal((await snap()).metrics[1],12,'Selecting a card country narrows the list while Overview totals remain global');
    assert.deepEqual(await cards.evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.dataset.siteKey,[Number(n.dataset.registrationCount),Number(n.dataset.countryCount)]]))),cardCounts,'Selecting one card does not alter other site panels');
    await allRegistrations();assert.equal((await recordIDs()).length,12,'Global Overview KPI opens all registrations, clearing the previous view-only site scope');
    await site('other').click();await root.locator('.map-country-table').getByRole('button',{name:'Germany',exact:true}).click();assert.deepEqual(await recordIDs(),['SITE-8'],'Other source sites remain accessible beside the six-site overview');
    await site('unassigned').click();await root.locator('.map-country-table').getByRole('button',{name:'Ireland',exact:true}).click();assert.deepEqual(await recordIDs(),['SITE-7'],'Blank-site registrations remain accessible in Overview');
    await aboIreland.focus();await page.keyboard.press('Enter');
    await root.locator('[data-sort-key="registration"]').click();const savedSort=(await snap()).state.registrationSort;
    await root.getByRole('button',{name:'SITE-1',exact:true}).click();assert.equal((await snap()).state.selectedId,'SITE-1');
    await mode('coverage').click();assert.equal((await snap()).state.selectedId,null,'Mode change closes Details from the previous source membership');assert.equal((await snap()).state.selectedCountry,'372');assert.equal((await snap()).state.zoom,savedZoom,'Map zoom survives mode changes');assert.equal((await snap()).metrics[1],12,'Coverage ignores the previous site focus');assert.deepEqual((await snap()).state.registrationSort,savedSort,'Mode switching preserves registration sorting');assert.deepEqual((await snap()).state.filters.units,['ID']);
    await mode('site').click();await site('ABO').focus();await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement?.dataset.siteKey),'ABO','Keyboard site selection retains control focus');await screenshot('by-site-1280');
    await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('light');await mode('overview').click();await screenshot('overview-light');assert.equal(await root.locator('.registration-map').getAttribute('data-theme'),'light');
    await page.evaluate(id=>{coverageHarness.instances[id].host.colorPalette={isHighContrast:true,foreground:{value:'#ffffff'},background:{value:'#000000'},foregroundSelected:{value:'#ffff00'},hyperlink:{value:'#00ffff'}};},id);await send([],{type:4});assert.equal(await root.locator('.map-high-contrast').count(),1);assert.equal(await cards.count(),6);
    assert.equal(await root.locator('.map-site-card[data-site-key="ABO"] [data-site-country="372"]').evaluate(n=>getComputedStyle(n).fill),'rgb(255, 255, 255)','High-contrast site coverage uses host foreground, not colour alone');
    await page.evaluate(id=>{coverageHarness.instances[id].host.colorPalette={isHighContrast:false};},id);await send([],{type:4});
    // Old reports retain normal coverage without guessing a site from another field.
    await send(rows,{omit:['Manufacturer','RegistrationManufacturingSite']});assert.equal(await mode('site').isDisabled(),true);assert.equal(await mode('overview').isDisabled(),true);assert.equal((await snap()).metrics[1],12);assert.equal((await snap()).state.mapView,'coverage');assert.equal((await snap()).state.selectedSite,null);assert.equal((await snap()).state.listLayout.hidden,false,'Losing site mappings restores the visible-list preference before Overview');assert.match(await root.textContent(),/Map a site field/i);
    await send();assert.equal(await mode('site').isEnabled(),true);assert.equal(await mode('overview').isEnabled(),true);
    await root.locator('[data-map-layout="toggle-list"]').click();await mode('overview').click();await send(rows,{omit:['Manufacturer','RegistrationManufacturingSite']});assert.equal((await snap()).state.listLayout.hidden,true,'Losing site mappings also preserves an explicit hidden-list preference');await send();
    await send([...rows,{...rows[0],RegistrationID:'TINY-SG',RegistrationCountry:'Singapore'}]);await mode('overview').click();
    const tiny=root.locator('.map-site-card[data-site-key="ABO"] .map-site-dot[data-site-country="702"]');assert.equal(await tiny.count(),1,'Tiny countries retain a distinct selectable target in each site map');await tiny.focus();await page.keyboard.press('Space');assert.equal((await snap()).state.selectedCountry,'702');assert.deepEqual(await recordIDs(),['TINY-SG']);assert.equal(await tiny.evaluate(n=>n.classList.contains('is-selected')),true);assert.equal(await root.locator('.map-site-card[data-site-key="ABO"]').getAttribute('data-selected'),'true');assert(await tiny.evaluate(n=>getComputedStyle(n).stroke!=='none'&&parseFloat(getComputedStyle(n).strokeWidth)>=2),'Tiny-country focus is visible without relying only on fill colour');
    await reset();await mode('overview').click();
    const countriesBefore=await cards.locator('[data-site-country]').count(),singleMapTargets=await root.locator('.map-world .map-country,.map-world .map-country-dot').count();assert.equal(countriesBefore,6*singleMapTargets,'Six offline maps contain one set of country geometry and tiny-country targets each');
    const large=Array.from({length:2000},(_,i)=>({...rows[0],RegistrationID:'LARGE-SITE-'+i,Manufacturer:i%6===5?SCARBOROUGH:SIX[i%6],RegistrationCountry:i%2?'France':'Ireland'}));
    await send(large);assert.equal((await snap()).metrics[1],2000);assert.equal(await cards.locator('[data-site-country]').count(),countriesBefore,'Larger record volumes do not duplicate country geometry');
    for(let i=0;i<3;i++){await mode('coverage').click();await mode('overview').click();}
    assert.equal(await cards.count(),6);assert.equal(await cards.locator('[data-site-country]').count(),countriesBefore,'Repeated mode switches do not accumulate maps');
    console.log('PASS site views: six site buckets, shared registration deduplication, scoped country lists/CSV, Other/blanks/raw SCR, all existing filter intersections, overview layout/keyboard/themes, missing site mappings.');
  }finally{await page.evaluate(async id=>{const r=coverageHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();},id);await page.setViewportSize({width:1280,height:900});}
}

async function siteViewTouchChecks(page,{artifacts,packaged}={}){
  await page.evaluate(()=>coverageHarness.create('site-touch'));
  await page.evaluate(rows=>coverageHarness.send('site-touch',rows,{width:390,height:900}),siteRows());
  const root=page.locator('#site-touch'),mode=value=>root.locator('button[data-map-view="'+value+'"]');
  for(const name of ['coverage','site','overview'])assert((await mode(name).boundingBox()).height>=44,'Touch mode control has44px target: '+name);
  await mode('site').tap();const abo=root.locator('button[data-site-key="ABO"][aria-pressed]');assert((await abo.boundingBox()).height>=44);await abo.tap();
  await mode('overview').tap();const country=root.locator('.map-site-card[data-site-key="ABO"] [data-site-country="372"]');await country.scrollIntoViewIfNeeded();
  await require('./coverage-group-browser-checks.cjs').assertCountryTouchClear(root.locator('.map-site-card[data-site-key="ABO"]'),'.map-mini-world');
  const hit=await country.evaluate(node=>{const r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;window.siteTouchTrace=[];for(const type of ['pointerdown','touchstart','click'])node.closest('.registration-map').addEventListener(type,e=>window.siteTouchTrace.push({type,country:e.target.getAttribute('data-site-country'),x:e.clientX,y:e.clientY}),{once:true,capture:true});return {bounds:{x:r.x,y:r.y,width:r.width,height:r.height},center:{x,y},centerCountry:document.elementFromPoint(x,y)?.getAttribute('data-site-country'),viewport:{width:innerWidth,height:innerHeight,scale:visualViewport?.scale}};});
  if(artifacts)await page.screenshot({path:path.join(artifacts,(packaged?'package-':'source-')+'sites-touch-before-country.png'),fullPage:true});
  await country.tap();const trace=await page.evaluate(()=>window.siteTouchTrace);
  const state=await page.evaluate(()=>coverageHarness.snapshot('site-touch'));assert.equal(state.state.selectedSite,'ABO');assert.equal(state.state.selectedCountry,'372','Ireland touch hit: '+JSON.stringify({hit,trace}));assert.equal(state.metrics[1],12);assert.equal(await root.locator('.map-side').isVisible(),true);
  if(artifacts)await page.screenshot({path:path.join(artifacts,(packaged?'package-':'source-')+'sites-touch.png'),fullPage:true});
  await page.evaluate(async()=>{const r=coverageHarness.instances['site-touch'];r.visual.destroy();await r.visual.queue;r.element.remove();});
  console.log('PASS site-view touch:44px mode/site controls and mini-map country activation.');
}
module.exports={siteRows,siteFilterReopenChecks,siteViewChecks,siteViewTouchChecks};
