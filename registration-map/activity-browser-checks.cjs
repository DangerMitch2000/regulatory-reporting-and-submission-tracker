/* Independent Activity fixtures shared by host and extracted-package tests. */
const assert=require('node:assert/strict');
const path=require('node:path');
const COVERAGE_ROLES=['RegistrationID','RegistrationCountry','RegistrationState','RegistrationStart','RegistrationEnd','RegistrationNumber','Product','ProductID','Manufacturer','RegistrationManufacturingSite','BusinessUnit','Country','AppID','ROID','SubID','CatalogNumber','RegistrationURL','RegistrationHolder','ProductFamily'];
const ACTIVITY_ROLES=['KeySubmission','ActualSubmission','ActualApproval','ROStatus','ROType','SubmissionType','RegistrationRenewalRequired','RegistrationRenewalTarget','LatestSubmission','LatestApproval'];
const ROLE_CONTRACT=[...COVERAGE_ROLES,...ACTIVITY_ROLES];

function activityRows(){
  const base={RegistrationID:'ACT-REG-1',RegistrationCountry:'Germany',RegistrationState:'Approved',RegistrationStart:'2020-01-01',RegistrationEnd:'2030-12-31',Country:'France',Product:'Alpha device',ProductFamily:'Alpha family',Manufacturer:'ADK',BusinessUnit:'ID',AppID:'ACT-APP',ROID:'ACT-RO-1',SubID:'ACT-SUB-1',CatalogNumber:'ACT-CAT-A',KeySubmission:true,ActualSubmission:'2026-03-15',ActualApproval:'2026-04-20',ROStatus:'Health Authority Approved',ROType:'Initial Registration',SubmissionType:'Initial',RegistrationRenewalRequired:false,RegistrationRenewalTarget:null,LatestSubmission:'2026-03-01',LatestApproval:'2026-04-01'};
  const row=fields=>({...base,...fields});
  const noReg=(sub,ro,fields={})=>row({RegistrationID:null,SubID:sub,ROID:ro,...fields});
  const plan=(sub,ro,fields={})=>noReg(sub,ro,{ActualSubmission:null,ActualApproval:null,ROStatus:'Planned',LatestSubmission:'2027-01-05',LatestApproval:'2027-02-01',...fields});
  return [base,row({CatalogNumber:'ACT-CAT-A2'}),row({RegistrationID:'ACT-REG-2',CatalogNumber:'ACT-CAT-A3'}),
    row({RegistrationID:'ACT-REG-3',Product:'Beta device',ProductFamily:'Beta family',Manufacturer:'ABO',CatalogNumber:'ACT-CAT-B'}),
    row({SubID:'ACT-SUB-2',ActualSubmission:'2026-03-16'}),
    noReg('ACT-SUB-NOREG','ACT-RO-NOREG',{Country:'Ireland',Manufacturer:'ABO',KeySubmission:false,ActualSubmission:'2026-06-10',ActualApproval:'2026-07-12',ROType:'Renewal',SubmissionType:'Renewal'}),
    noReg('ACT-SUB-KEY','ACT-RO-KEY',{KeySubmission:'Key Submission',ActualSubmission:'2026-08-01',ActualApproval:'2026-09-01',ROStatus:'Withdrawn',ROType:'Change',SubmissionType:'Renewal'}),
    noReg('ACT-SUB-PREV','ACT-RO-PREV',{ActualSubmission:'2025-03-15',ActualApproval:'2025-04-20',ROType:'Renewal'}),
    noReg('ACT-SUB-FUTURE','ACT-RO-FUTURE',{ActualSubmission:'2026-12-01',ActualApproval:'2027-01-15'}),
    noReg('ACT-SUB-CONFLICT','ACT-RO-CONFLICT',{ActualSubmission:'2026-01-10',ActualApproval:'2026-02-01'}),
    noReg('ACT-SUB-CONFLICT','ACT-RO-CONFLICT',{Product:'Hidden conflict product',BusinessUnit:'CMI',ActualSubmission:'2025-01-10',ActualApproval:'2026-02-02'}),
    noReg('ACT-SUB-INVALID','ACT-RO-INVALID',{ActualSubmission:'not a date',ActualApproval:'not a date'}),
    noReg('ACT-SUB-KEY-CONFLICT','ACT-RO-KEY-CONFLICT',{ActualSubmission:'2026-02-01',ActualApproval:'2026-03-01',KeySubmission:true}),
    noReg('ACT-SUB-KEY-CONFLICT','ACT-RO-KEY-CONFLICT',{CatalogNumber:'ACT-KEY-CONFLICT',ActualSubmission:'2026-02-01',ActualApproval:'2026-03-01',KeySubmission:false}),
    noReg(null,'ACT-RO-ONLY',{ActualSubmission:null,ActualApproval:'2026-09-10',KeySubmission:false}),
    noReg('ACT-SUB-ONLY',null,{ActualSubmission:'2026-09-20',ActualApproval:null,KeySubmission:false}),
    noReg(null,null,{ActualSubmission:'2026-03-10',ActualApproval:'2026-04-01'}),
    plan('ACT-SUB-LBE','ACT-RO-LBE'),
    plan('ACT-SUB-OVERDUE','ACT-RO-OVERDUE',{LatestSubmission:'2026-10-01',LatestApproval:'2026-10-15'}),
    plan('ACT-SUB-TERMINAL','ACT-RO-TERMINAL',{ROStatus:'Approved'}),
    plan('ACT-SUB-RENEWAL-PLAN','ACT-RO-RENEWAL-PLAN',{RegistrationID:'ACT-REG-RENEWAL',ROType:'Renewal',SubmissionType:'Renewal',KeySubmission:false,RegistrationRenewalRequired:true,RegistrationRenewalTarget:'2026-12-01'}),
    plan('ACT-SUB-RENEWAL-PLAN','ACT-RO-RENEWAL-PLAN',{RegistrationID:'ACT-REG-RENEWAL',ROType:'Renewal',SubmissionType:'Renewal',KeySubmission:false,RegistrationRenewalRequired:true,RegistrationRenewalTarget:'2026-12-01',CatalogNumber:'RENEWAL-DUPLICATE'}),
    plan('ACT-SUB-RENEWAL-FAR','ACT-RO-RENEWAL-FAR',{RegistrationID:'ACT-REG-RENEWAL-FAR',KeySubmission:false,RegistrationRenewalRequired:true,RegistrationRenewalTarget:'2027-06-01'}),
    plan('ACT-SUB-RENEWAL-PAST','ACT-RO-RENEWAL-PAST',{RegistrationID:'ACT-REG-RENEWAL-PAST',KeySubmission:false,RegistrationRenewalRequired:true,RegistrationRenewalTarget:'2026-10-01'}),
    plan('ACT-SUB-NOT-REQUIRED','ACT-RO-NOT-REQUIRED',{RegistrationID:'ACT-REG-NOT-REQUIRED',KeySubmission:false,RegistrationRenewalRequired:false,RegistrationRenewalTarget:'2026-12-01'})];
}

async function activityChecks(page,{artifacts,packaged}={}){
  const id='activity-checks',rows=activityRows();await page.evaluate(id=>coverageHarness.create(id),id);
  const root=page.locator('#'+id),panel=root.locator('.map-activity'),mode=value=>root.locator('button[data-map-view="'+value+'"]');
  const send=(data=rows,options={})=>page.evaluate(({id,data,options})=>coverageHarness.send(id,data,{width:1280,height:850,...options}),{id,data,options});
  const snap=()=>page.evaluate(id=>coverageHarness.snapshot(id),id);
  const metric=key=>panel.locator('[data-activity-metric="'+key+'"]'),plan=key=>panel.locator('[data-activity-plan="'+key+'"]');
  const ids=()=>panel.locator('.map-activity-table tbody tr').evaluateAll(nodes=>nodes.map(n=>n.dataset.activityId));
  const metricCounts=()=>panel.locator('[data-activity-metric]').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.dataset.activityMetric,n.dataset.available==='true'?Number(n.dataset.count):null])));
  const expected={submissions:6,approvals:5,renewals:1,keySubmissions:3,keyApprovals:2};
  const actualIDs={submissions:['ACT-SUB-1','ACT-SUB-2','ACT-SUB-NOREG','ACT-SUB-KEY','ACT-SUB-KEY-CONFLICT','ACT-SUB-ONLY'],approvals:['ACT-RO-1','ACT-RO-NOREG','ACT-RO-KEY','ACT-RO-KEY-CONFLICT','ACT-RO-ONLY'],renewals:['ACT-RO-NOREG'],keySubmissions:['ACT-SUB-1','ACT-SUB-2','ACT-SUB-KEY'],keyApprovals:['ACT-RO-1','ACT-RO-KEY']};
  const setFilter=async(key,label)=>{const d=root.locator('details[data-filter="'+key+'"]');if(!await d.evaluate(n=>n.open))await d.locator('summary').click();const checkbox=d.getByRole('checkbox',{name:label,exact:true}),value=await checkbox.inputValue();await checkbox.check();assert((await snap()).state.filters[key].includes(value),'Activity filter '+key+' applies its selected value');await d.locator('summary').click();};
  const reset=async()=>{await root.getByRole('button',{name:'Reset filters',exact:true}).click();await setFilter('units','ID');};
  const showPlan=async key=>{const d=panel.locator('details[data-activity-upcoming]');if(!await d.evaluate(n=>n.open))await d.locator('summary').click();await plan(key).click();};
  const screenshot=async suffix=>{if(artifacts)await page.screenshot({path:path.join(artifacts,(packaged?'package-':'source-')+'activity-'+suffix+'.png'),fullPage:true});};
  try{
    await page.setViewportSize({width:1280,height:900});await send();assert.equal((await snap()).state.mapView,'coverage','Existing startup mode is unchanged');
    await root.locator('.map-world .map-country[data-country="276"]').focus();await page.keyboard.press('Enter');await root.locator('[data-sort-key="sites"]').click();const registrationSort=(await snap()).state.registrationSort;
    await root.getByRole('combobox',{name:'Expiry',exact:true}).selectOption('expired');await root.getByRole('button',{name:'Registration state: Approved, Conditionally Approved ×',exact:true}).click();await setFilter('states','Withdrawn');
    await mode('activity').click();assert.equal(await panel.isVisible(),true);await panel.locator('[data-activity-action="explore"]').click();await panel.locator('[data-activity-view="records"]').click();await metric('submissions').click();assert.equal(await panel.locator('[data-activity-year]').inputValue(),'2026','Activity starts on the actual current year');
    assert.deepEqual(await metricCounts(),expected,'Actual counts are distinct entities; missing registrations, join duplicates and coverage-only filters do not change them');
    const coverage=panel.locator('[data-activity-date-coverage]');assert.equal(await coverage.getAttribute('data-missing'),'7');assert.equal(await coverage.getAttribute('data-invalid'),'3');assert.match(await coverage.textContent(),/^Across filtered records:/,'Missing or unusable dates are not falsely attributed to the selected year');
    const help=panel.locator('.map-activity-help');await help.locator('summary').click();assert.match(await help.textContent(),/Reference date: 04 Nov 2026/);await help.locator('summary').click();
    assert.equal(await root.locator('details[data-filter="states"]').isHidden(),true);assert.equal(await root.getByRole('combobox',{name:'Expiry',exact:true}).isHidden(),true);assert.equal(await root.locator('details[data-filter="roTypes"]').isVisible(),true);
    assert.equal((await snap()).state.selectedCountry,'276','Activity does not overwrite the map country selection');
    for(const [key,expectedIDs]of Object.entries(actualIDs)){
      await metric(key).click();assert.deepEqual((await ids()).sort(),[...expectedIDs].sort(),key+' shows exact distinct records');
      const fields=await panel.locator('[data-activity-record]').evaluateAll(nodes=>nodes.map(n=>n.dataset.activityDateField));assert(fields.every(field=>field===(key==='submissions'||key==='keySubmissions'?'ActualSubmission':'ActualApproval')),'Completed metrics never use planned dates');
    }
    await metric('submissions').click();assert.deepEqual(await ids(),['ACT-SUB-ONLY','ACT-SUB-KEY','ACT-SUB-NOREG','ACT-SUB-2','ACT-SUB-1','ACT-SUB-KEY-CONFLICT'],'Default actual-date sort is newest first');
    assert.match(await panel.locator('tr[data-activity-id="ACT-SUB-ONLY"] td').nth(1).textContent(),/20 Sep 2026/,'Dates keep the agreed three-letter month');
    assert.equal(await panel.locator('tr[data-activity-id="ACT-SUB-1"] td').nth(5).textContent(),'France','Activity uses application Country instead of conflicting registration-country membership');
    await panel.getByRole('button',{name:'ACT-SUB-NOREG',exact:true}).click();assert.match(await panel.locator('.map-activity-record-details').textContent(),/ActualSubmission/);assert.match(await panel.locator('.map-activity-record-details').textContent(),/ACT-RO-NOREG/);const linked=panel.locator('.map-activity-record-details dl>div').filter({has:page.locator('dt').filter({hasText:/^Linked registrations$/})});assert.equal(await linked.locator('dd').textContent(),'Not recorded','A completed submission without a registration remains inspectable');
    const checks=panel.locator('details[data-activity-checks]');await checks.locator('summary').click();const checksText=await checks.textContent();assert.match(checksText,/ACT-SUB-CONFLICT/);assert.match(checksText,/ACT-RO-CONFLICT/);assert.match(checksText,/ACT-RO-KEY-CONFLICT/);assert.match(checksText,/future actual date/i);assert.match(checksText,/invalid source/i);
    await screenshot('actuals-wide');

    await panel.locator('[data-activity-year]').selectOption('2025');assert.deepEqual(await metricCounts(),{submissions:1,approvals:1,renewals:1,keySubmissions:1,keyApprovals:1});await metric('submissions').click();assert.deepEqual(await ids(),['ACT-SUB-PREV']);
    await send([],{type:4,width:760,height:700});assert.equal(await panel.locator('[data-activity-year]').inputValue(),'2025');await mode('coverage').click();assert.equal((await snap()).state.selectedCountry,'276');assert.deepEqual((await snap()).state.registrationSort,registrationSort);assert.deepEqual((await snap()).state.filters.states,['Withdrawn']);assert.equal((await snap()).state.filters.expiry,'expired');assert.equal(await root.getByRole('combobox',{name:'Expiry',exact:true}).isVisible(),true);
    await mode('activity').click();assert.equal(await panel.locator('[data-activity-year]').inputValue(),'2025','Activity year survives mode switching');await panel.locator('[data-activity-year]').selectOption('2026');await send([],{type:4});
    await showPlan('keySubmissions');assert.equal(await plan('keySubmissions').getAttribute('data-count'),'2');assert.deepEqual((await ids()).sort(),['ACT-SUB-LBE','ACT-SUB-OVERDUE']);assert.equal(await panel.locator('thead th').nth(1).textContent().then(s=>s.replace(/[↑↓]/g,'').trim()),'Planned date');assert(await panel.locator('tr[data-activity-id="ACT-SUB-OVERDUE"]').textContent().then(s=>s.includes('Overdue')));assert((await panel.locator('[data-activity-record]').evaluateAll(nodes=>nodes.map(n=>n.dataset.activityDateField))).every(field=>field==='LatestSubmission'));
    await showPlan('keyApprovals');assert.equal(await plan('keyApprovals').getAttribute('data-count'),'2');assert.deepEqual((await ids()).sort(),['ACT-RO-LBE','ACT-RO-OVERDUE']);
    await showPlan('renewalsDue90');assert.equal(await plan('renewalsDue90').getAttribute('data-count'),'1');assert.deepEqual(await ids(),['ACT-REG-RENEWAL'],'Renewal target dates are a separate registration count, deduplicated and limited to the next90 days');assert.equal(await panel.locator('[data-activity-record]').getAttribute('data-activity-date-field'),'RegistrationRenewalTarget');
    await panel.locator('[data-activity-year]').selectOption('2025');assert.deepEqual(await ids(),['ACT-REG-RENEWAL'],'Upcoming target window is independent of the selected actual-milestone year');await showPlan('keySubmissions');assert.deepEqual((await ids()).sort(),['ACT-SUB-LBE','ACT-SUB-OVERDUE']);await panel.locator('[data-activity-year]').selectOption('2026');assert.deepEqual(await metricCounts(),expected,'Plans do not increase completed totals');
    await screenshot('plans-wide');

    // Both Activity-specific types and existing dimensions use matching source
    // memberships, while canonical conflicts remain visible across hidden rows.
    await reset();await setFilter('roTypes','Renewal');assert.deepEqual(await metricCounts(),{submissions:1,approvals:1,renewals:1,keySubmissions:0,keyApprovals:0});
    await reset();await setFilter('submissionTypes','Renewal');assert.deepEqual(await metricCounts(),{submissions:2,approvals:2,renewals:1,keySubmissions:1,keyApprovals:1},'Submission type alone does not classify an approved RO as a renewal');
    await reset();await setFilter('sites','ABO');await setFilter('products','Alpha device');assert.deepEqual(await metricCounts(),{submissions:1,approvals:1,renewals:1,keySubmissions:0,keyApprovals:0},'Product and Site must match the same Activity source membership');await metric('submissions').click();assert.deepEqual(await ids(),['ACT-SUB-NOREG']);
    await reset();await setFilter('countries','France');assert.deepEqual(await metricCounts(),{submissions:5,approvals:4,renewals:0,keySubmissions:3,keyApprovals:2});
    await reset();await root.getByRole('searchbox',{name:'Search registrations',exact:true}).fill('ACT-CAT-B');await page.waitForFunction(id=>coverageHarness.instances[id].visual.app.getState().filters.search==='ACT-CAT-B',id);assert.deepEqual(await metricCounts(),{submissions:1,approvals:1,renewals:0,keySubmissions:1,keyApprovals:1});await metric('submissions').click();assert.deepEqual(await ids(),['ACT-SUB-1']);assert.match(await panel.locator('.map-activity-table').textContent(),/Beta device/);assert.doesNotMatch(await panel.locator('.map-activity-table').textContent(),/Alpha device/);
    await reset();assert.deepEqual(await metricCounts(),expected);assert.doesNotMatch(await panel.locator('.map-activity-table').textContent(),/ACT-SUB-CONFLICT/,'Hidden conflicting rows cannot turn a canonical conflict into a valid actual date');
    // A prior report may not map any new fields. Show unavailable, never a false0.
    await send(rows,{omit:ACTIVITY_ROLES});assert.deepEqual(await metricCounts(),{submissions:null,approvals:null,renewals:null,keySubmissions:null,keyApprovals:null});assert.match(await panel.textContent(),/Not mapped/);await mode('coverage').click();assert.equal(await root.locator('.map-world').isVisible(),true);await mode('activity').click();
    await send(rows,{omit:['ActualSubmission']});assert.equal(await metric('submissions').getAttribute('data-available'),'false');assert.equal(await metric('approvals').getAttribute('data-count'),'5');await showPlan('keySubmissions');assert.equal(await plan('keySubmissions').getAttribute('data-available'),'false','Without actual-date mapping, a key plan cannot be assumed unfinished');
    await send(rows,{omit:['RegistrationID','RegistrationState','RegistrationCountry']});assert.deepEqual(await metricCounts(),expected,'Activity-only tables keep completed Sub/RO records without registration mappings');assert.equal(await root.locator('.host-notice').isHidden(),true,'Coverage-only field hints do not obscure Activity');
    await send(rows,{omit:['RegistrationID','RegistrationState','RegistrationCountry'],segment:true});assert.match(await root.locator('.host-notice').textContent(),/loaded rows only/,'Activity still shows partial host-delivery warnings');
    await send();assert.deepEqual(await metricCounts(),expected);

    // Sorting is applied before the40-row page window and CSV exports all65 IDs.
    const many=Array.from({length:65},(_,i)=>({...rows[0],RegistrationID:null,SubID:'ACT-LOAD-'+(i+1),ROID:'ACT-RO-LOAD-'+(i+1),ActualSubmission:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10)}));
    await send(many.flatMap(row=>[row,{...row,CatalogNumber:'JOIN-DUPLICATE'}]));await metric('submissions').click();assert.equal(await metric('submissions').getAttribute('data-count'),'65');assert.equal(await panel.locator('tbody tr').count(),40);
    const dateSort=panel.locator('[data-activity-sort="date"]');if((await snap()).state.activity.sort.key!=='date'||(await snap()).state.activity.sort.direction!=='desc'){await dateSort.click();if((await snap()).state.activity.sort.direction!=='desc')await dateSort.click();}
    assert.deepEqual(await ids(),Array.from({length:40},(_,i)=>'ACT-LOAD-'+(65-i)));await panel.locator('[data-activity-action="next"]').click();assert.deepEqual(await ids(),Array.from({length:25},(_,i)=>'ACT-LOAD-'+(25-i)));
    await panel.getByRole('button',{name:'CSV',exact:true}).click();const csv=await page.evaluate(id=>coverageHarness.instances[id].exports.at(-1)[0],id);assert.deepEqual(csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(',')[1].replace(/^"|"$/g,'')),Array.from({length:65},(_,i)=>'ACT-LOAD-'+(65-i)));assert.match(csv,/ActualSubmission/);assert.doesNotMatch(csv,/LatestSubmission/);
    await panel.locator('[data-activity-sort="id"]').focus();await page.keyboard.press('Enter');assert.equal((await snap()).state.activity.page,0);assert.equal((await ids())[0],'ACT-LOAD-1');assert.equal(await page.evaluate(()=>document.activeElement?.dataset.activitySort),'id','Sorting retains keyboard focus');
    for(const width of [1280,760,390]){await page.setViewportSize({width,height:900});await send([],{type:4,width,height:850});const g=await root.evaluate(element=>{const v=element.querySelector('.registration-map'),p=element.querySelector('.map-activity'),w=element.querySelector('.map-activity-table-wrap'),t=element.querySelector('.map-activity-table');return{outer:[v.clientWidth,v.scrollWidth],panel:[p.clientWidth,p.scrollWidth],wrap:w.getBoundingClientRect().width,table:t.getBoundingClientRect().width,font:parseFloat(getComputedStyle(t).fontSize)};});assert(g.outer[1]<=g.outer[0]+1&&g.panel[1]<=g.panel[0]+1,'Activity horizontal scrolling is contained at'+width+':'+JSON.stringify(g));assert(g.font>=13,'Activity text stays readable');if(width===390)await screenshot('390');}
    await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('light');await screenshot('light');await page.evaluate(id=>{coverageHarness.instances[id].host.colorPalette={isHighContrast:true,foreground:{value:'#ffffff'},background:{value:'#000000'}};},id);await send([],{type:4});assert.equal(await root.locator('.map-high-contrast').count(),1);assert.equal(await metric('submissions').getAttribute('data-count'),'65');
    if(artifacts){
      const {demoRows}=await import('./demo.mjs');await page.setViewportSize({width:1280,height:900});await page.evaluate(id=>{coverageHarness.instances[id].host.colorPalette={isHighContrast:false};},id);await send(demoRows(new Date('2026-11-04T12:00:00Z')));await reset();await metric('submissions').click();
      for(const d of ['details[data-activity-checks]','details[data-activity-upcoming]','.map-activity-help']){const detail=panel.locator(d);if(await detail.count()&&await detail.evaluate(n=>n.open))await detail.locator('summary').click();}
      await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('dark');await root.locator('.registration-map').evaluate(n=>n.scrollTop=0);await panel.evaluate(n=>n.scrollTop=0);await screenshot('release-dark');await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('light');await screenshot('release-light');
    }
    console.log('PASS Activity: current/year retention, distinct actual Sub/RO/renewal/key counts, duplicates/no-registration records, canonical conflicts, separate LBE/renewal plans, scope/type filters, unmapped roles, partial warnings,65-record sorting/export, responsive/theme/keyboard behavior.');
  }finally{await page.evaluate(async id=>{const r=coverageHarness.instances[id];r.visual.destroy();await r.visual.queue;r.element.remove();},id);await page.setViewportSize({width:1280,height:900});}
}

async function activityTouchChecks(page){
  await page.setViewportSize({width:390,height:960});await page.evaluate(()=>coverageHarness.create('activity-touch'));await page.evaluate(rows=>coverageHarness.send('activity-touch',rows,{width:390,height:900}),activityRows());
  const root=page.locator('#activity-touch');await root.locator('[data-map-view="activity"]').tap();await root.locator('[data-activity-action="explore"]').tap();await root.locator('[data-activity-view="records"]').tap();const metric=root.locator('[data-activity-metric="approvals"]');assert((await metric.boundingBox()).height>=44);await metric.tap();assert.equal(await metric.getAttribute('aria-pressed'),'true');assert.equal(await metric.getAttribute('data-count'),'5');
  const record=root.locator('.map-activity-table').getByRole('button',{name:'ACT-RO-NOREG',exact:true});await record.scrollIntoViewIfNeeded();await record.tap();assert.match(await root.locator('.map-activity-record-details').textContent(),/ACT-RO-NOREG/);
  await page.evaluate(async()=>{const r=coverageHarness.instances['activity-touch'];r.visual.destroy();await r.visual.queue;r.element.remove();});console.log('PASS Activity touch: milestone selection and no-registration record Details.');
}
module.exports={COVERAGE_ROLES,ACTIVITY_ROLES,ROLE_CONTRACT,activityRows,activityChecks,activityTouchChecks};
