const nodeAssert=require('node:assert/strict');
const nodePath=require('node:path');

// Run against the same Visual host for source and the actual extracted PBIVIZ.
// Every record is synthetic; the fixtures deliberately cross dates and sites.
module.exports=async function checkExecutive({page,assert=nodeAssert,path=nodePath,dir,scope=page,mode='source'}){
 const originalTime=await page.evaluate(()=>Date.now());
 await page.clock.setFixedTime(new Date('2026-12-18T12:00:00Z'));
 const root=scope.locator('.roadmap2026'),executive=()=>scope.locator('.executive-overview');
 const choose=(name,value)=>scope.getByRole('combobox',{name,exact:true}).selectOption(value);
 const send=(rows,segment=false,omit=[])=>page.evaluate(({rows,segment,omit})=>window.__roadmapTest.send(rows,segment,window.__roadmapTest.roles.filter(role=>!omit.includes(role))),{rows,segment,omit});
 const resize=(width,height)=>page.evaluate(({width,height})=>window.__roadmapTest.resize(width,height),{width,height});
 const row=(SubID,patch={})=>({SubID,OriginalDispatch:'2026-01-01',LatestDispatch:'2026-12-10',Site:'ABO',BusinessUnit:'ID',SubStatus:'In Progress',ROStatus:'In Progress',DispatchRequired:true,...patch});
 const fixture=[
  row('EXEC-ON-LBE',{OriginalDispatch:'2026-01-01',LatestDispatch:'2026-02-01',ActualDispatch:'2026-01-28'}),
  row('EXEC-LATE',{LatestDispatch:'2026-11-01',Site:'ADJ'}),
  row('EXEC-PENDING-DAY7',{LatestDispatch:'2026-12-11',Site:'ADK'}),
  row('EXEC-PENDING-DAY8',{LatestDispatch:'2026-12-10',Site:'AJG'}),
  row('EXEC-FUTURE-PLAN',{LatestDispatch:'2026-12-31',Site:'ARDG'}),
  row('EXEC-COMPLETED-LATE',{LatestDispatch:'2026-01-01',ActualDispatch:'2026-01-20',Site:'ADK'}),
  row('EXEC-COMPLETED-DAY7',{LatestDispatch:'2026-06-01',ActualDispatch:'2026-06-08',Site:'AJG'}),
  row('EXEC-COMPLETED-DAY8',{LatestDispatch:'2026-06-01',ActualDispatch:'2026-06-09',Site:'ARDG'}),
  row('EXEC-SCR',{LatestDispatch:'2026-03-01',ActualDispatch:'2026-03-01',Site:'Abbott Diagnostics Scarborough, Inc.'}),
  row('EXEC-SCR',{LatestDispatch:'2026-03-01',ActualDispatch:'2026-03-01',Site:'SCR'}),
  row('EXEC-UNASSIGNED',{LatestDispatch:'2026-04-01',ActualDispatch:'2026-04-01',Site:null}),
  row('EXEC-MULTISITE',{LatestDispatch:'2026-05-01',ActualDispatch:'2026-05-01',Site:'ABO'}),
  row('EXEC-MULTISITE',{LatestDispatch:'2026-05-01',ActualDispatch:'2026-05-01',Site:'ADJ'}),
  row('EXEC-OTHER-SITE',{LatestDispatch:'2026-06-01',ActualDispatch:'2026-06-01',Site:'Other site'}),
  row('EXEC-PLAN-YEAR',{LatestDispatch:'2026-01-02',ActualDispatch:'2025-12-30'}),
  row('EXEC-NO-LBE',{LatestDispatch:null,OriginalDispatch:'2026-07-01',ActualDispatch:'2026-07-01',SubStatus:'Completed'}),
  row('EXEC-BAD-ACTUAL',{ActualDispatch:'not a date'}),
  row('EXEC-FUTURE-ACTUAL',{LatestDispatch:'2026-12-30',ActualDispatch:'2026-12-20'}),
  row('EXEC-STATUS-NO-ACTUAL',{SubStatus:'Completed'}),
  row('EXEC-EVIDENCE-NO-ACTUAL',{ActualSubmission:'2026-12-12'}),
  row('EXEC-RO-APPROVAL',{ActualApproval:'2026-12-12',ROStatus:'Health Authority Approved'}),
  row('EXEC-CONFLICT',{LatestDispatch:'2026-01-01'}),row('EXEC-CONFLICT',{LatestDispatch:'2026-02-01'}),
  row('EXEC-NOT-REQUIRED',{LatestDispatch:'2026-08-01',ActualDispatch:'2026-08-01',DispatchRequired:false}),
  row('EXEC-OTHER-YEAR',{LatestDispatch:'2027-01-01'}),
  row('EXEC-OTHER-UNIT',{ActualDispatch:'2026-12-10',BusinessUnit:'CMI'}),
  row('',{LatestDispatch:'2026-01-01'})
 ];
 const completedIDs=['EXEC-ON-LBE','EXEC-COMPLETED-LATE','EXEC-COMPLETED-DAY7','EXEC-COMPLETED-DAY8','EXEC-SCR','EXEC-NO-LBE','EXEC-UNASSIGNED'];
 const chartIDs=[...completedIDs,'EXEC-LATE','EXEC-PENDING-DAY7','EXEC-PENDING-DAY8','EXEC-FUTURE-PLAN'];
 const reviewIDs=['EXEC-RO-APPROVAL','EXEC-BAD-ACTUAL','EXEC-FUTURE-ACTUAL','EXEC-STATUS-NO-ACTUAL','EXEC-EVIDENCE-NO-ACTUAL','EXEC-CONFLICT'];
 const worklist=()=>scope.locator('.executive-worklist'),records=()=>worklist().locator('tbody tr[data-submission-id]');
 const ids=()=>records().evaluateAll(rows=>rows.map(item=>item.dataset.submissionId));
 const expectIDs=async(expected,label)=>assert.deepEqual((await ids()).sort(),expected.slice().sort(),label);
 const close=async()=>{if(await worklist().count())await worklist().getByRole('button',{name:'Close worklist',exact:true}).click();};
 const metric=async(name)=>executive().locator('[data-executive-metric="'+name+'"]').evaluate(item=>Number((item.querySelector('strong')?.textContent||item.textContent).match(/[\d,]+/)?.[0]?.replaceAll(',','')));
 const chartTotals=()=>executive().locator('.exec-monthly-svg rect[data-count]').evaluateAll(nodes=>{
  const categories=[0,0,0],months=Array.from({length:12},()=>0);
  for(const item of nodes){const value=Number(item.dataset.count),category=Number(item.dataset.category??item.dataset.executiveCategory),month=Number(item.dataset.month??item.dataset.executiveMonth);categories[category]=(categories[category]||0)+value;months[month]+=value;}
  return {categories,months,total:categories.reduce((sum,value)=>sum+value,0)};
 });
 const siteTotal=()=>executive().locator('[data-executive-site-total]').evaluateAll(nodes=>nodes.reduce((sum,item)=>sum+Number(item.getAttribute('data-executive-site-total')),0));
 const capture=async(name)=>{if(dir)await root.screenshot({path:path.join(dir,'roadmap-executive-'+mode+'-'+name+'.png')});};
 const subtitle=async()=>(await executive().locator('.exec-context').textContent()).replace(/\s+/g,' ').trim();
 const checkHighlights=async(width,label)=>{
  const layout=await executive().evaluate(panel=>{
   const main=panel.querySelector('.exec-main').getBoundingClientRect();
   const chart=panel.querySelector('.exec-chart-plot').getBoundingClientRect();
   const side=panel.querySelector('.exec-narrative'),rail=side.getBoundingClientRect();
   const stats=[...side.querySelectorAll('[data-exec-stat]')];
   const errors=[];
   const fits=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
   const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
   const blocks=[...side.querySelectorAll('h3,p,[data-exec-stat]')].filter(el=>el.getClientRects().length);
   for(const stat of stats){
    const key=stat.dataset.execStat,box=stat.getBoundingClientRect();
    if(!fits(box,rail)||!fits(box,main))errors.push(key+' extends outside the sidebar');
    if(blocks.some(el=>el!==stat&&!stat.contains(el)&&overlaps(box,el.getBoundingClientRect())))errors.push(key+' overlaps another block');
    const parts=[...stat.querySelectorAll('strong,.exec-stat-caption,.exec-stat-unit')];
    if(parts.length!==3)errors.push(key+' requires value, caption and unit');
    for(const node of [stat,...parts]){
     const rect=node.getBoundingClientRect(),css=getComputedStyle(node);
     if(!rect.width||!rect.height||css.visibility!=='visible'||Number(css.opacity)===0||!node.textContent.trim())errors.push(key+' is hidden or empty');
     if(!fits(rect,box)||node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1)errors.push(key+' text clipped');
    }
    if(parts.some((el,i)=>parts.slice(i+1).some(other=>overlaps(el.getBoundingClientRect(),other.getBoundingClientRect()))))errors.push(key+' label and value overlap');
   }
   return {keys:stats.map(el=>el.dataset.execStat),errors,chartShare:chart.width/main.width,gap:rail.left-chart.right};
  });
  assert.deepEqual(layout.keys,['month','quarter','site'],label+' shows all completion highlights');
  assert.deepEqual(layout.errors,[],label+' highlights fit at '+width);
  if(width>=1280){
   assert.ok(layout.chartShare>=.75,label+' chart covers at least three quarters of the main row at '+width+' ('+layout.chartShare+')');
   assert.ok(layout.gap>=0&&layout.gap<=24,label+' sidebar begins within 24 pixels of the chart at '+width+' ('+layout.gap+')');
  }
 };

 assert.equal(await scope.getByRole('combobox',{name:'View',exact:true}).inputValue(),'executive','new visual opens its Executive view');
 assert.equal(await scope.getByRole('combobox',{name:'Business unit',exact:true}).inputValue(),'"ID"','Executive preserves ID default');
 assert.equal(await scope.getByRole('combobox',{name:'Theme',exact:true}).inputValue(),'dark','existing Dark preference remains the default');
 const appFields=['AppID','AppStatus'];
 assert.deepEqual(await page.evaluate(()=>window.__roadmapTest.roles),['SubID','OriginalDispatch','LatestDispatch','ActualDispatch','ActualSubmission','ActualApproval','Site','BusinessUnit','SubStatus','ROStatus','DispatchRequired',...appFields],'application fields follow the original eleven mappings');
 await send(fixture.flatMap(item=>[item,item]),false,appFields);await choose('Year','2026');await choose('Site','*');await choose('Dispatch required','all');
 assert.match(await executive().locator('h1').innerText(),/2026 LM Dispatch Overview/i);
 assert.match(await executive().locator('.exec-total-link').innerText(),/11 submissions/i);
 assert.equal(await subtitle(),'Business unit: ID · 11 submissions','all-site subtitle keeps only the unit and total');
 assert.doesNotMatch(await executive().innerText(),/Main sites \+ completions without site/i);
 assert.match(await executive().innerText(),/18 Dec 2026/);
 assert.match(await executive().locator('.exec-chart-basis').innerText(),/actual.*LBE.*initial/i);
 assert.deepEqual(await chartTotals(),{categories:[7,2,2],months:[2,0,1,1,0,2,1,0,0,0,1,3],total:11},'actual LM dates include April blank-site completion, pending work follows the seven-day rule');
 assert.match(await executive().locator('.exec-average-label').innerText(),/2026 average: 0\.9/,'annual average includes all twelve calendar months');
 assert.ok(Math.abs(Number(await executive().locator('[data-executive-average]').getAttribute('data-value'))-11/12)<1e-10,'average line uses the exact total divided by twelve');
 assert.equal(await metric('completed'),7,'headline counts confirmed dispatches even after plan or with a blank site');
 assert.equal(await executive().locator('.exec-metrics [data-executive-metric]').count(),3,'compact summary shows each of the three dispatch categories');
 const expectedMetrics=[['completed',7],['late-in-progress',2],['in-progress',2]];
 for(const [key,value]of expectedMetrics){
  const percentage=value/chartIDs.length*100,item=executive().locator('[data-executive-metric="'+key+'"]');
  assert.equal(await metric(key),value,'visible summary count matches chart for '+key);
  assert.equal(Number(await item.getAttribute('data-count')),value,'summary count matches chart for '+key);
  assert.equal(Number(await item.getAttribute('data-percentage')),percentage,'summary percentage uses chart cohort for '+key);
  assert.ok((await item.innerText()).includes(percentage.toFixed(1)+'%'),'category percentage remains visible');
 }
 assert.equal(await executive().locator('[data-executive-metric="sites"]').count(),0,'redundant sites KPI does not take chart space');
 assert.doesNotMatch(await executive().innerText(),/Contributing sites/,'redundant contributing-sites headline is removed');
 assert.equal(await executive().locator('.exec-site').count(),6,'all six main site cards remain visible');
 assert.equal(await siteTotal(),10,'site cards exclude the confirmed completion without a recorded site');
 assert.equal(Number(await executive().locator('[data-executive-review-count]').getAttribute('data-executive-review-count')),reviewIDs.length,'exceptions are kept separate from chart records');
 const labels=await executive().locator('.exec-legend-item').allTextContents();
 assert.deepEqual(labels.map(label=>label.trim()),['Completed','Late – In Progress','In Progress']);
 assert.doesNotMatch(await executive().innerText(),/On Time|Completed after plan/,'completed dispatches are not described as an unverified timeliness measure');
 assert.doesNotMatch(await executive().innerText(),/A year of shared delivery|One shared team effort/,'discarded slogans are absent');
 assert.deepEqual(await executive().locator('[data-exec-stat]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.execStat,n.dataset.count,n.dataset.leaders])),[['month','2','Jan,Jun'],['quarter','3','Q1,Q2'],['site','2','ABO']]);
 assert.match(await executive().innerText(),/2027 focus/);assert.match(await executive().innerText(),/New dashboards/);

 await executive().locator('[data-executive-metric="total"]').click();await expectIDs(chartIDs,'annual total includes a blank-site completion exactly once');
 await executive().getByRole('button',{name:'Completed: 7',exact:true}).click();await expectIDs(completedIDs,'completed legend drills into all confirmed actual dispatches regardless of timing');
 await executive().locator('.exec-monthly-svg rect[data-month="3"][data-category="0"]').click();await expectIDs(['EXEC-UNASSIGNED'],'April drill-through contains the blank-site completion');
 await executive().locator('.exec-monthly-svg rect[data-month="0"][data-category="0"]').click();await expectIDs(['EXEC-ON-LBE','EXEC-COMPLETED-LATE'],'January includes January actuals with a February plan and excludes previous-year actuals with January plans');
 await executive().locator('.exec-monthly-svg rect[data-month="6"][data-category="0"]').click();await expectIDs(['EXEC-NO-LBE'],'a missing LBE does not hide a confirmed dispatch');
 await executive().locator('.exec-metrics [data-executive-metric="late-in-progress"]').click();await expectIDs(['EXEC-LATE','EXEC-PENDING-DAY8'],'compact late summary drills into its exact category');
 await executive().locator('.exec-metrics [data-executive-metric="in-progress"]').click();await expectIDs(['EXEC-PENDING-DAY7','EXEC-FUTURE-PLAN'],'compact in-progress summary drills into its exact category');
 await executive().locator('.exec-monthly-svg rect[data-month="11"][data-category="1"]').click();await expectIDs(['EXEC-PENDING-DAY8'],'pending becomes late on day 8');
 await executive().locator('.exec-monthly-svg rect[data-month="11"][data-category="2"]').focus();await page.keyboard.press('Enter');await expectIDs(['EXEC-PENDING-DAY7','EXEC-FUTURE-PLAN'],'pending day 7 remains In Progress and keyboard drill works');
 await executive().locator('.exec-monthly-svg [data-month="5"][data-category="*"]').click();await expectIDs(['EXEC-COMPLETED-DAY7','EXEC-COMPLETED-DAY8'],'month drill includes both confirmed completions and excludes other sites');
 const scarborough=executive().locator('.exec-site').filter({hasText:'SCR'});assert.equal(await scarborough.count(),1,'two SCR aliases produce one site card');
 await scarborough.locator('.exec-site-total').click();await expectIDs(['EXEC-SCR'],'SCR aliases count once');
 assert.equal(await executive().locator('.exec-additional-site').count(),0,'no additional site tile on the executive slide');
 assert.doesNotMatch(await executive().innerText(),/Unassigned|Multiple sites|Other site/,'the slide only shows the six assigned site cards');
 await executive().locator('[data-executive-review-count]').click();await expectIDs(reviewIDs,'review keeps conflicting plans, future or invalid actuals and contradictory evidence including an RO approval without dispatch');
 await close();

 // Worklist interactions affect exact records and retain source evidence.
 await executive().locator('[data-executive-metric="total"]').click();
 await worklist().getByRole('button',{name:'Sort by Site',exact:true}).click();
 await worklist().getByRole('button',{name:'Sort by Submission ID',exact:true}).click();
 const ordered=await ids();assert.deepEqual(ordered,ordered.slice().sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})));
 await worklist().getByRole('button',{name:'Sort by Submission ID',exact:true}).click();assert.deepEqual(await ids(),ordered.slice().reverse());
 const search=worklist().getByRole('searchbox',{name:'Search executive records',exact:true});await search.fill('EXEC-ON-LBE');await expectIDs(['EXEC-ON-LBE'],'search narrows executive records');
 await worklist().getByRole('button',{name:'Show details for EXEC-ON-LBE',exact:true}).click();
 const details=worklist().locator('[data-detail-for="EXEC-ON-LBE"]');
 for(const date of [/1 Jan 2026/,/1 Feb 2026/,/28 Jan 2026/])assert.match(await details.innerText(),date,'source initial/LBE/actual dates remain available');
 await page.evaluate(()=>{window.executiveCopies=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.executiveCopies.push(text)}});});
 await worklist().getByRole('button',{name:'Copy IDs',exact:true}).click();assert.equal(await page.evaluate(()=>window.executiveCopies.at(-1)),'EXEC-ON-LBE');
 await search.fill('');await expectIDs(chartIDs,'cleared search restores all executive IDs');await close();

 // The aligned chart and its details must agree with the Executive ID sets.
 const chartScope=scope.getByRole('combobox',{name:'Chart scope',exact:true});
 const operationalIDs=()=>scope.locator('.submission-worklist tbody tr[data-submission-id]').evaluateAll(rows=>rows.map(item=>item.dataset.submissionId).sort());
 await choose('View','overview');
 assert.equal(await chartScope.inputValue(),'aligned','Overview defaults to Executive membership');
 assert.equal(await scope.getByRole('checkbox',{name:'Include inferred dispatches'}).count(),0,'inference is not offered for aligned dispatches');
 await scope.locator('.chart-total').click();
 assert.deepEqual(await operationalIDs(),chartIDs.slice().sort(),'Overview includes the blank-site completion and uses exactly the eleven executive dispatches');
 await scope.locator('.category-summary button[data-category="0"]').click();
 assert.deepEqual(await operationalIDs(),completedIDs.slice().sort(),'aligned confirmed drill-through contains the same IDs in both views');
 await scope.locator('.category-summary button[data-category="1"]').click();
 assert.deepEqual(await operationalIDs(),['EXEC-FUTURE-PLAN','EXEC-PENDING-DAY7'],'aligned open category keeps day seven within grace');
 await scope.locator('.category-summary button[data-category="2"]').click();
 assert.deepEqual(await operationalIDs(),['EXEC-LATE','EXEC-PENDING-DAY8'],'aligned overdue category starts on day eight');
 await choose('View','status');
 assert.equal(await chartScope.inputValue(),'aligned');
 await choose('Status review scope','all');
 assert.deepEqual(await operationalIDs(),chartIDs.slice().sort(),'Status review uses the same aligned chart population');
 await choose('View','overview');
 // Inference is operational evidence only and must not invent executive actuals.
 await choose('Chart scope','full');
 await scope.getByRole('checkbox',{name:'Include inferred dispatches',exact:true}).check();
 await choose('View','executive');
 assert.deepEqual((await chartTotals()).categories,[7,2,2]);
 await choose('View','overview');
 assert.equal(await chartScope.inputValue(),'full','operational selection survives an Executive visit');
 await scope.getByRole('checkbox',{name:'Include inferred dispatches',exact:true}).uncheck();
 await choose('View','executive');
 await choose('Business unit','*');assert.equal((await chartTotals()).total,12,'shared BU filters apply to executive cohort');await choose('Business unit','"ID"');
 await choose('Site','site:ABO');
 assert.equal(await subtitle(),'Business unit: ID · Site: ABO · 2 submissions','named site selection remains in the subtitle');
 await executive().locator('[data-executive-metric="total"]').click();await expectIDs(['EXEC-ON-LBE','EXEC-NO-LBE'],'executive site filtering does not reallocate multi-site submissions');await close();await choose('Site','*');
 // Different submissions can use different spellings of the same site. The
 // top filter must select the same union as the combined Scarborough card.
 const scrFixture=[row('SCR-CODE-ONLY',{LatestDispatch:'2026-03-01',ActualDispatch:'2026-03-01',Site:'SCR'}),row('SCR-LONG-ONLY',{LatestDispatch:'2026-03-01',ActualDispatch:'2026-03-01',Site:'Abbott Diagnostics Scarborough, Inc.'})];
 await send(scrFixture);
 const siteOptions=await scope.getByRole('combobox',{name:'Site',exact:true}).locator('option').evaluateAll(nodes=>nodes.map(item=>({value:item.value,label:item.textContent})));
 assert.equal(siteOptions.filter(item=>/SCR|Scarborough/i.test(item.label)).length,1,'top Site filter combines Scarborough aliases into one option');
 await choose('Site','site:SCR');assert.equal((await chartTotals()).total,2,'SCR filter includes separate IDs under either alias');
 await executive().locator('[data-executive-metric="total"]').click();await expectIDs(['SCR-CODE-ONLY','SCR-LONG-ONLY'],'SCR filter includes both separate alias-only IDs');await close();
 await scarborough.locator('.exec-site-total').click();await expectIDs(['SCR-CODE-ONLY','SCR-LONG-ONLY'],'SCR filter and card have identical membership');await close();
 await choose('View','overview');assert.equal(await scope.getByRole('combobox',{name:'Site',exact:true}).inputValue(),'*','operational site selection remains independent from the executive filter');await choose('Site','site:SCR');await scope.locator('.chart-total').click();
 assert.deepEqual(await scope.locator('.submission-worklist tbody tr[data-submission-id]').evaluateAll(rows=>rows.map(item=>item.dataset.submissionId)),['SCR-CODE-ONLY'],'operational Overview keeps its original raw-site filter semantics');
 await choose('View','executive');assert.equal(await scope.getByRole('combobox',{name:'Site',exact:true}).inputValue(),'site:SCR');assert.equal((await chartTotals()).total,2,'returning to Executive restores the canonical SCR union');
 await choose('Site','*');await send(fixture);
 await choose('View','overview');assert.equal(await scope.getByRole('combobox',{name:'Site',exact:true}).inputValue(),'site:SCR','operational raw-site choice survives an executive visit');await choose('Site','*');assert.equal(await scope.locator('.overview-chart').count(),1,'original operational Overview remains available');
 await scope.locator('.chart-total').click();
 const fullIDs=await operationalIDs();
 for(const id of ['EXEC-UNASSIGNED','EXEC-MULTISITE','EXEC-OTHER-SITE'])assert.ok(fullIDs.includes(id),'operational Overview retains '+id);
 await choose('View','status');assert.equal(await scope.locator('.status-chart').count(),1,'operational Status review remains available');await choose('View','executive');

 // Both themes and screenshot mode use the same cohort, with no slide scrolling.
 for(const theme of ['light','dark']){
  await choose('Theme',theme);
  const paints=await executive().evaluate(element=>[...element.querySelectorAll('.exec-legend-item')].map((item,index)=>({legend:getComputedStyle(item.querySelector('i')).backgroundColor,bar:getComputedStyle(element.querySelector('.exec-monthly-svg rect[data-category="'+index+'"]')).fill})));
  for(const paint of paints)assert.equal(paint.bar,paint.legend,theme+' chart and legend use matching category colours');
  for(const [width,height]of [[1600,900],[1440,810],[1280,720],[1024,768],[800,650]]){
   await page.setViewportSize({width:Math.max(width+40,900),height:Math.max(height+80,800)});await resize(width,height);
   const normal=await root.evaluate(element=>({client:element.clientWidth,scroll:element.scrollWidth}));assert.ok(normal.scroll<=normal.client+1,theme+' executive root does not overflow horizontally at '+width);
   assert.equal((await chartTotals()).total,11);
   await checkHighlights(width,theme+' interactive');
   const typography=await executive().evaluate(element=>({body:getComputedStyle(element).fontFamily,title:getComputedStyle(element.querySelector('h1')).fontFamily,weight:getComputedStyle(element.querySelector('h1')).fontWeight}));
   assert.match(typography.body,/Wallace Sans/);assert.match(typography.title,/Wallace Sans Light/);assert.equal(typography.weight,'300');
   await scope.getByRole('button',{name:'Screenshot mode',exact:true}).click();
   // The exit control stays available by keyboard and never covers the date.
   assert.equal(await scope.getByRole('combobox',{name:'Theme',exact:true}).count(),0,'theme is selected before entering screenshot mode');
   const exitCapture=scope.locator('.executive-capture-toolbar button');await exitCapture.focus();
   const captureControls=await executive().evaluate(element=>{const toolbar=element.querySelector('.executive-capture-toolbar'),date=[...element.querySelectorAll('.exec-meta>span')].find(item=>item.textContent.startsWith('As of '));const a=toolbar.getBoundingClientRect(),b=date.getBoundingClientRect();return {position:getComputedStyle(toolbar).position,overlap:!(a.bottom<=b.top||a.top>=b.bottom||a.right<=b.left||a.left>=b.right)};});
   assert.equal(captureControls.overlap,false,'focused exit button does not cover the reporting date');
   await root.focus();
   await page.mouse.move(0,0);
   await page.waitForFunction(()=>{const toolbar=document.querySelector('.executive-capture-toolbar');return !toolbar||Number(getComputedStyle(toolbar).opacity)<=.01;});
   assert.equal(await executive().getAttribute('class').then(value=>value.includes('executive-screenshot')),true);
   assert.equal(await subtitle(),'Business unit: ID · 11 submissions','presentation has the concise all-site subtitle');
   await checkHighlights(width,theme+' presentation');
   assert.equal(await root.locator('.dispatch-diagnostics,[data-diagnostic-scope],.exec-review-link,.exec-scope-note').count(),0,'diagnostics stay off the presentation slide');
   assert.equal((await chartTotals()).total,11,'screenshot keeps the same executive cohort');assert.equal(await siteTotal(),10);
   assert.deepEqual(await executive().locator('.exec-metrics [data-percentage]').evaluateAll(items=>items.map(item=>[Number(item.dataset.count),Number(item.dataset.percentage)])),expectedMetrics.map(([,value])=>[value,value/chartIDs.length*100]),'screenshot summary uses the same counts and percentages as the chart');
   const geometry=await root.evaluate(element=>{const panel=element.querySelector('.executive-overview'),header=panel.querySelector('.exec-header'),metrics=panel.querySelector('.exec-metrics'),chart=panel.querySelector('.exec-chart-plot'),svg=panel.querySelector('.exec-monthly-svg'),bounds=element.getBoundingClientRect(),pb=panel.getBoundingClientRect(),cb=chart.getBoundingClientRect(),sb=svg.getBoundingClientRect();return {width:element.clientWidth,scrollWidth:element.scrollWidth,height:element.clientHeight,scrollHeight:element.scrollHeight,headerHeight:header.getBoundingClientRect().height,metricsHeight:metrics.getBoundingClientRect().height,panelBottom:pb.bottom-bounds.top,plotWidth:cb.width,plotHeight:cb.height,svgWidth:sb.width,svgHeight:sb.height};});
   assert.ok(geometry.scrollWidth<=geometry.width+1,'screenshot fits horizontally: '+JSON.stringify(geometry));
   if(width>=1440){assert.ok(geometry.scrollHeight<=geometry.height+2,'16:9 screenshot fits vertically: '+JSON.stringify(geometry));assert.ok(geometry.headerHeight<=geometry.height*.16&&geometry.metricsHeight<=70,'compact header and category row preserve chart space: '+JSON.stringify(geometry));assert.ok(geometry.plotHeight>=geometry.height*.35,'large monthly plot keeps useful height: '+JSON.stringify(geometry));}
   assert.ok(geometry.svgWidth<=geometry.plotWidth+2&&geometry.svgHeight<=geometry.plotHeight+2,'SVG stays inside its allocated plotting area');
   await capture(theme+'-'+width+'x'+height);
   await root.focus();await page.keyboard.press('Escape');
   assert.equal(await scope.getByRole('combobox',{name:'View',exact:true}).inputValue(),'executive');assert.equal(await scope.getByRole('combobox',{name:'Theme',exact:true}).inputValue(),theme);
  }
 }

 // A synthetic example of the reported totals, not a reconstruction of the live data.
 // Multiple sites and approval evidence are deliberately assigned here to test ID-level
 // reconciliation. The Overview population must stay intact for comparison.
 const ardg=(id,change={})=>row(id,{Site:'ARDG',...change});
 const series=(n,prefix,build)=>Array.from({length:n},(_,i)=>ardg(prefix+String(i).padStart(3,'0'),build(i)));
 const completed=series(59,'LM-DONE-',i=>({
  ActualDispatch:'2026-03-01',LatestDispatch:i===0?null:i===1?'2025-12-01':i===2?'2027-01-03':'2026-02-01',OriginalDispatch:null
 }));
 const synthetic=[
  ...completed,...completed.slice(-3).map(item=>({...item,Site:'ADJ'})),
  ...series(9,'LM-OPEN-',i=>({LatestDispatch:i===0?null:'2026-12-23',OriginalDispatch:'2026-12-24'})),
  ...series(13,'LM-PAST-',i=>i<6?{ActualApproval:'2026-12-14',ROStatus:'Health Authority Approved'}:
   i===6||i===7?{LatestDispatch:null,OriginalDispatch:i===6?'2026-12-10':'2026-12-11'}:{}),
  ...series(215,'LM-OUT-',()=>({LatestDispatch:'2026-01-06',ActualDispatch:'2025-12-23'})),
  ...series(227,'LM-NODATE-',()=>({OriginalDispatch:null,LatestDispatch:null})),
  ardg(''),row('LM-DIFFERENT-SITE',{Site:'ADK',ActualDispatch:'2026-03-01'})
 ];
 await resize(1440,810);await send(synthetic);await choose('Site','site:ARDG');
 assert.deepEqual(await chartTotals(),{categories:[56,6,10],months:[0,0,56,0,0,0,0,0,0,0,0,16],total:72},'completed uses actual month even with absent or cross-year plans; blank LBE on open work uses the initial plan');
 await executive().locator('.exec-metrics [data-executive-metric="in-progress"]').click();
 await expectIDs([...synthetic.filter(item=>item.SubID.startsWith('LM-OPEN-')).map(item=>item.SubID),'LM-PAST-007'],'day seven of the initial plan grace period is still in progress');
 await executive().locator('.exec-metrics [data-executive-metric="late-in-progress"]').click();
 await expectIDs(['LM-PAST-006','LM-PAST-008','LM-PAST-009','LM-PAST-010','LM-PAST-011','LM-PAST-012'],'day eight of the initial plan grace period is late');
 await close();
 await choose('Year','2025');assert.equal(await metric('completed'),215,'prior-year actual LM dispatches follow the selected actual year even with a later LBE');
 await choose('Year','2026');await choose('View','overview');
 assert.equal(await scope.getByRole('combobox',{name:'Site',exact:true}).inputValue(),'site:ARDG','shared main site survives a switch to Overview');
 assert.match(await root.locator('.chart-total').innerText(),/\b81\b/,'Overview includes the selected main site association even when it is shared');
 await choose('View','diagnostics');
 const panel=root.locator('.dispatch-diagnostics'),metricButton=key=>panel.locator('[data-diagnostic-metric="'+key+'"]'),scopeButton=key=>panel.locator('[data-diagnostic-scope="'+key+'"]');
 const diagnosticsIDs=()=>panel.locator('tbody [data-submission-id]').evaluateAll(nodes=>nodes.map(item=>item.dataset.submissionId).sort());
 const compareCounts=async(key,expected)=>assert.deepEqual(await metricButton(key).evaluate(item=>[Number(item.dataset.overview),Number(item.dataset.executive),Number(item.dataset.net)]),expected,'Diagnostics compares '+key+' records for exactly the selected site and year');
 assert.equal(await panel.count(),1);assert.equal(await scope.getByRole('button',{name:'Screenshot mode',exact:true}).count(),0,'Diagnostics has no slide capture action');
 await compareCounts('all',[81,72,-9]);await compareCounts('completed',[59,56,-3]);
 for(const [name,value]of Object.entries({differences:9,overviewOnly:9,executiveOnly:0,both:72,neither:442,all:523})){
  assert.equal(await scopeButton(name).getAttribute('data-count'),String(value),'Diagnostics scope '+name);
 }
 for(const n of [523,81,215,227])assert.ok((await panel.locator('.diagnostic-coverage').innerText()).includes(String(n)),'loaded count breakdown includes '+n);
 const overlapping=completed.slice(-3).map(item=>item.SubID);
 assert.deepEqual(await diagnosticsIDs(),[...overlapping,...synthetic.filter(item=>item.ActualApproval).map(item=>item.SubID)].sort(),'all and only differing IDs appear initially');
 const reasons=panel.locator('[data-diagnostic-reason]');
 await reasons.selectOption('Multiple site associations');
 assert.deepEqual(await diagnosticsIDs(),overlapping,'filtering by reason isolates multi-site exceptions');
 await reasons.selectOption('');
 await panel.getByRole('button',{name:'Sort by Submission ID',exact:true}).click();
 assert.equal(await panel.locator('tbody tr[data-submission-id]').first().getAttribute('data-submission-id'),'LM-PAST-005','descending sort targets the diagnostic record list');
 await panel.getByRole('button',{name:'Sort by Submission ID',exact:true}).click();
 await metricButton('completed').click();await scopeButton('overviewOnly').click();
 assert.deepEqual(await diagnosticsIDs(),overlapping,'completed comparison excludes approvals without a dispatch');
 await metricButton('all').click();await scopeButton('differences').click();
 const query=panel.getByRole('searchbox',{name:'Search diagnostic records',exact:true});await query.fill('LM-PAST-000');
 assert.deepEqual(await diagnosticsIDs(),['LM-PAST-000'],'search isolates one differing submission');
 await panel.locator('[data-submission-id="LM-PAST-000"] .record-toggle').click();
 const evidence=panel.locator('[data-detail-for="LM-PAST-000"]');
 assert.match(await evidence.innerText(),/Health Authority Approved/i);assert.match(await evidence.innerText(),/14 Dec 2026/);
 await panel.locator('.copy-ids').click();assert.equal(await page.evaluate(()=>window.executiveCopies.at(-1)),'LM-PAST-000','copy respects diagnostic search');
 await query.fill('');await scopeButton('neither').click();
 const firstPage=await diagnosticsIDs();assert.ok(firstPage.length>0&&firstPage.length<442,'diagnostic records are paginated');
 await panel.getByRole('button',{name:'Next',exact:true}).click();
 assert.ok((await diagnosticsIDs()).every(id=>!firstPage.includes(id)),'paging displays a disjoint set of records');
 await query.fill('LM-NODATE-000');assert.deepEqual(await diagnosticsIDs(),['LM-NODATE-000'],'the undated population remains inspectable');
 await query.fill('');await scopeButton('differences').click();
 for(const width of [1440,800,400]){
  await resize(width,740);
  assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Diagnostics confines any table overflow to its own frame at '+width);
  if(width===1440)await capture('diagnostics');
 }
 await resize(1440,800);await choose('View','executive');
 assert.equal((await chartTotals()).total,72,'returning from Diagnostics preserves the selected ARDG scope');
 await choose('Site','*');

 // State exclusions take priority over an actual dispatch and blank-site inclusion.
 // Use more than a page of duplicated rows to validate the reason totals and drill.
 const dispatched={ActualDispatch:'2026-03-01',AppID:'APP-LIVE',AppStatus:'Active'};
 const inactive=series(27,'STATE-OFF-',()=>({...dispatched,SubStatus:'Inactive'}));
 const excluded=[
  ...inactive,ardg('STATE-WITHDRAWN',{...dispatched,Site:null,SubStatus:'Withdrawn'}),
  ardg('STATE-INACTIVE-OPEN',{SubStatus:'Inactive'}),ardg('STATE-WITHDRAWN-OPEN',{SubStatus:'Withdrawn'}),
  ardg('STATE-APP',{AppID:'APP-STOPPED',AppStatus:'Inactive'}),
  ardg('STATE-SHARED-APP',{AppID:'APP-STOPPED',AppStatus:null})
 ];
 const active=[ardg('KEPT-ASSIGNED',{...dispatched,AppID:'APP-HISTORICAL',AppStatus:'Inactive'}),ardg('KEPT-BLANK',{...dispatched,Site:null}),ardg('KEPT-OPEN',{LatestDispatch:'2026-12-30'})];
 const retained=active.map(item=>item.SubID).sort();
 const stateFixture=[...active,...excluded].flatMap(item=>[item,item]);
 await send(stateFixture);
 assert.deepEqual((await chartTotals()).categories,[2,0,1],'exclude inactive and withdrawn submissions, keep confirmed LM dispatches despite later parent status');
 assert.equal(await siteTotal(),2,'an active completion without site is in the chart only');
 await executive().locator('[data-executive-metric="total"]').click();await expectIDs(retained,'Executive state exclusions');await close();
 await choose('View','overview');
 for(const selection of ['aligned','full']){
  await choose('Chart scope',selection);await scope.locator('.chart-total').click();
  assert.deepEqual(await operationalIDs(),retained,selection+' excludes the same inactive and withdrawn records');
  await choose('View','status');await choose('Status review scope','all');
  assert.deepEqual(await operationalIDs(),retained,'status review excludes inactive and withdrawn records in '+selection);
  await choose('View','overview');
 }
 await choose('View','diagnostics');
 await compareCounts('all',[3,3,0]);await compareCounts('completed',[2,2,0]);
 assert.equal(await scopeButton('stateExcluded').getAttribute('data-count'),String(excluded.length),'state exclusions are distinct submission IDs');
 await scopeButton('stateExcluded').click();
 const mostCommon=panel.locator('.diagnostic-reasons button[data-diagnostic-top-reason]').first();
 assert.equal(await mostCommon.getAttribute('data-count'),'28','reason count is calculated before paging');
 await mostCommon.click();
 const inactivePage=await diagnosticsIDs();
 assert.ok(inactivePage.length>0&&inactivePage.length<28&&inactivePage.every(id=>id.startsWith('STATE-OFF-')||id==='STATE-INACTIVE-OPEN'),'reason button filters the paginated worklist');
 await reasons.selectOption('');await query.fill('APP-STOPPED');
 assert.deepEqual(await diagnosticsIDs(),['STATE-APP','STATE-SHARED-APP'],'an inactive application state on a separate row is respected for a linked submission');
 await panel.locator('[data-submission-id="STATE-APP"] .record-toggle').click();
 const appDetail=panel.locator('[data-detail-for="STATE-APP"]');
 assert.match(await appDetail.innerText(),/APP-STOPPED/);assert.match(await appDetail.innerText(),/Inactive/i);
 await choose('View','executive');
 await send(stateFixture,false,appFields);
 await executive().locator('[data-executive-metric="total"]').click();
 await expectIDs([...retained,'STATE-APP','STATE-SHARED-APP'],'without application fields, only recorded submission states can exclude work');await close();

 // An honest empty or partial scope is not silently broadened to all data.
 await send([row('NO-ID',{BusinessUnit:'CMI'})]);assert.equal((await chartTotals()).total,0);assert.equal(await scope.getByRole('combobox',{name:'Business unit',exact:true}).inputValue(),'"ID"');
 assert.deepEqual(await executive().locator('.exec-metrics [data-percentage]').evaluateAll(items=>items.map(item=>[Number(item.dataset.count),Number(item.dataset.percentage)])),[[0,0],[0,0],[0,0]],'empty cohort has zero counts and percentages');assert.doesNotMatch(await executive().locator('.exec-metrics').innerText(),/NaN|Infinity/);for(const item of await executive().locator('.exec-metrics [data-percentage]').all())assert.match(await item.innerText(),/0(?:\.0)?%/,'empty percentage is shown as zero');
 await send([row('NO-LBE-MAPPING',{ActualDispatch:'2026-01-01',OriginalDispatch:null})],false,['LatestDispatch']);assert.equal(await metric('completed'),1,'an actual LM dispatch needs no LBE field or initial plan');
 await send([row('ONLY-COMPLETED',{LatestDispatch:'2026-01-01',ActualDispatch:'2026-01-01'})]);assert.equal(await executive().locator('.exec-legend-item').count(),3,'the three requested categories remain consistent with zero pending counts');
 await send(fixture,true);assert.match(await executive().locator('[role="status"]').innerText(),/delivered|partial|limited/i);await scope.getByRole('button',{name:'Screenshot mode',exact:true}).click();assert.match(await executive().locator('[role="status"]').innerText(),/delivered|partial|limited/i);await root.focus();await page.keyboard.press('Escape');
 const many=Array.from({length:67},(_,index)=>row('EXEC-PAGE-'+String(index).padStart(3,'0')));
 await send(many.flatMap(item=>[item,item]));await executive().locator('[data-executive-metric="total"]').click();
 assert.equal((await ids()).length,30,'executive worklist is paged');
 await worklist().getByRole('button',{name:'Next',exact:true}).click();assert.equal((await ids()).length,30);
 await worklist().getByRole('button',{name:'Next',exact:true}).click();assert.equal((await ids()).length,7);
 await worklist().getByRole('button',{name:'Copy IDs',exact:true}).click();assert.deepEqual((await page.evaluate(()=>window.executiveCopies.at(-1))).split('\n').sort(),many.map(item=>item.SubID),'copy covers the whole filtered result, not only the current page');
 await worklist().getByRole('searchbox',{name:'Search executive records',exact:true}).fill('EXEC-PAGE-06');assert.equal((await ids()).length,7,'search resets stale paging');
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}));
 await worklist().getByRole('button',{name:'Copy IDs',exact:true}).click();assert.equal(await worklist().getByRole('textbox',{name:'Submission IDs to copy',exact:true}).inputValue().then(value=>value.split('\n').length),7,'manual copy fallback retains the selected result');
 await close();
 const elapsed=await page.evaluate(()=>{const api=window.__roadmapTest;const rows=Array.from({length:10000},(_,index)=>({SubID:'EXEC-STRESS-'+String(index).padStart(5,'0'),LatestDispatch:'2026-11-01',BusinessUnit:'ID',Site:['ABO','ADJ','ADK','AJG','ARDG','SCR'][index%6],DispatchRequired:true,SubStatus:'In Progress',ROStatus:'In Progress'}));const start=performance.now();api.send(rows.flatMap(item=>[item,item,item]));return performance.now()-start;});
 assert.equal((await chartTotals()).total,10000,'large executive cohorts remain distinct');assert.equal(await siteTotal(),10000);
 await executive().locator('[data-executive-metric="total"]').click();assert.equal((await ids()).length,30,'large executive drill keeps DOM paged');assert.ok(await root.locator('*').count()<5000,'large executive result does not render ten thousand record rows');assert.ok(elapsed<10000,'10,000 executive submissions render within ten seconds ('+Math.round(elapsed)+'ms)');await close();
 await send(fixture);await resize(1440,800);await choose('Theme','dark');await page.clock.setFixedTime(new Date(originalTime));
 console.log('PASS ('+mode+'): Executive default; actual LM dispatch dates, LBE with initial fallback and grace period; reconciliation by submission; exact drill IDs and review evidence; SCR aliases; both themes, Wallace font stack and responsive screenshots; optional fields and partial delivery; 10,000 distinct / 30,000 joined executive rows ('+Math.round(elapsed)+'ms).');
 return {mode,chart:chartIDs.length,review:reviewIDs.length,completed:completedIDs.length};
};
