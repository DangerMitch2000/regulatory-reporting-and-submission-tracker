/* One interaction suite for source Visual and the actual packaged runtime. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {dependency}=require('./key-test-tools.cjs');
const {executiveFixtures}=require('./key-demo.cjs');
const artifacts=path.join(__dirname,'key-submissions','verify');
function installHarness(roles){
 const box=document.getElementById('host');let visual;
 window.keyHarness={roles,events:[],requests:[],errors:[],accept:false,
  create(){visual?.destroy();box.replaceChildren();this.events=[];this.requests=[];this.errors=[];const owner=this;
   const host={eventService:{renderingStarted:()=>owner.events.push('start'),renderingFinished:()=>{owner.events.push('finish');document.body.dataset.ready='true';},renderingFailed:(_o,e)=>owner.errors.push(String(e))},fetchMoreData(aggregate){owner.requests.push({aggregate,text:box.textContent});return owner.accept;}};
   visual=window.keyFactory({element:box,host});this.visual=visual;return true;},
  send(rows=[],options={}){const selected=roles.filter(role=>!(options.omit||[]).includes(role));visual.update({type:options.type||2,viewport:{width:options.width||1280,height:options.height||800},operationKind:options.append?1:0,dataViews:options.noDataView?[]:[{metadata:options.segment?{segment:{}}:{},table:{columns:selected.map(role=>({displayName:role,roles:{[role]:true}})),rows:rows.map(row=>selected.map(role=>row[role]??null))}}]});return Promise.resolve(visual.queue);},
  resize(width,height){visual.update({type:4,viewport:{width,height}});return Promise.resolve(visual.queue);},
  snapshot(){return {state:JSON.parse(JSON.stringify(visual.state)),events:[...this.events],requests:[...this.requests],errors:[...this.errors],text:box.textContent};}
 };keyHarness.create();
}
function fixtures(){const base={KeySubmission:'Key Submission',BusinessUnit:'ID',DispatchRequired:true,ROID:'RO-LINK',Product:'Diagnostic product family with a meaningful full product name',Country:'France',Site:'ADK',SubStatus:'Planned',OriginalDispatch:'2026-10-01',LatestDispatch:'2026-10-10'};return [
 {...base,SubID:'KEY-D',Product:'Alpha diagnostic product',LatestDispatch:'2026-12-01'},
 {...base,SubID:'KEY-D',Product:'Additional Alpha product',Country:'Portugal',Site:'ADJ',LatestDispatch:'2026-12-01'},
 {...base,SubID:'KEY-S',Product:'Beta submission product',ActualDispatch:'2026-11-15',LatestSubmission:'2026-12-12',SubStatus:'In Progress'},
 {...base,SubID:'KEY-A',Product:'Gamma approval product',ActualDispatch:'2026-10-10',ActualSubmission:'2026-10-20',LatestSubmission:'2026-10-19',LatestApproval:'2026-12-22',Country:'Germany',SubStatus:'Sent To Health Authority'},
 {...base,SubID:'KEY-OK',Product:'Approved product',ActualDispatch:'2026-10-01',ActualSubmission:'2026-10-15',ActualApproval:'2026-12-01',LatestApproval:'2026-11-30',SubStatus:'Completed'},
 {...base,SubID:'KEY-NODATE',Product:'Date needed product',ActualDispatch:'2026-11-12',LatestSubmission:null,Site:'AJG'},
 {...base,SubID:'KEY-REVIEW',Product:'Review date evidence',ActualDispatch:'2026-10-01',ActualSubmission:'bad date',ActualApproval:'2026-12-01',Site:'AJG'},
 {...base,SubID:'EXCLUDED-NONKEY',KeySubmission:'Non-Key Submission'}, {...base,SubID:'EXCLUDED-BU',BusinessUnit:'CMI'}, {...base,SubID:'EXCLUDED-YEAR',ActualDispatch:'2027-01-01'}, {...base,SubID:'EXCLUDED-INVALID',LatestDispatch:'invalid'}, {...base,SubID:'',LatestDispatch:'2026-01-01'}];}
async function runSuite(page,url,{packaged=false}={}){
 const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:'))external.push(r.url());});await page.clock.setFixedTime(new Date('2026-12-03T12:00:00Z'));await page.goto(url);
 const root=page.locator('#host'),records=root.locator('.record'),toggle=root.getByTestId('presentation-toggle');
 const send=(rows,options={})=>page.evaluate(({rows,options})=>keyHarness.send(rows,options),{rows,options});
 const openExecutive=async(rows=fixtures(),options={})=>{await page.evaluate(()=>keyHarness.create());await send(rows,options);};
 const reset=async(rows=fixtures(),options={})=>{
  await openExecutive(rows,options);
  if(await root.getByTestId('cards-toggle').count())await root.getByTestId('cards-toggle').click();
 };
 const resize=(width,height)=>page.evaluate(({width,height})=>keyHarness.resize(width,height),{width,height});
 const snapshot=()=>page.evaluate(()=>keyHarness.snapshot());
 const summary=async key=>Number((await root.getByTestId('summary-'+key).locator('strong').innerText()).replaceAll(',',''));
 const rowIds=()=>root.locator('.record').evaluateAll(nodes=>nodes.map(n=>n.dataset.recordId));
 const explore=async()=>{if(await toggle.innerText()==='Explore')await toggle.click();};
 const presentation=async()=>{if(await toggle.innerText()==='Presentation')await toggle.click();};
 const screenshot=async name=>root.screenshot({path:path.join(artifacts,(packaged?'key-package-':'key-')+name+'.png')});
 async function checkLayout(label){const b=await root.evaluate(box=>{const r=box.querySelector('.keyView'),t=box.querySelector('.tableWrap'),table=t?.querySelector('table');return {width:r.clientWidth,scrollWidth:r.scrollWidth,wrapWidth:t?.clientWidth,tableWidth:table?.getBoundingClientRect().width};});assert(b.scrollWidth<=b.width+2,label+' root overflow '+JSON.stringify(b));if(b.tableWidth)assert(b.tableWidth<=b.wrapWidth+2,label+' table overflow '+JSON.stringify(b));}
 async function checkGrid(label){const layout=await root.evaluate(box=>{const r=box.querySelector('.keyView').getBoundingClientRect(),f=box.querySelector('footer').getBoundingClientRect();return {root:{x:r.x,y:r.y,right:r.right,bottom:r.bottom},footerTop:f.top,cards:[...box.querySelectorAll('.key-card')].map(n=>{const b=n.getBoundingClientRect();return {id:n.dataset.recordId,x:b.x,y:b.y,right:b.right,bottom:b.bottom,children:[...n.querySelectorAll('.product-cell,.record,.country,.milestone')].map(c=>{const z=c.getBoundingClientRect();return {class:c.className,x:z.x,y:z.y,right:z.right,bottom:z.bottom};}),font:parseFloat(getComputedStyle(n.querySelector('.record')).fontSize)};})};});for(const card of layout.cards){assert(card.x>=layout.root.x&&card.right<=layout.root.right+1,label+' card exceeds width '+card.id);assert(card.y>=layout.root.y&&card.bottom<=layout.footerTop+1,label+' card extends past page '+card.id);assert(card.font>=14,label+' preserves readable product size');for(const c of card.children){assert(c.x>=card.x-1&&c.right<=card.right+1&&c.y>=card.y-1&&c.bottom<=card.bottom+1,label+' content clipped in '+card.id+': '+JSON.stringify(c));}}for(let a=0;a<layout.cards.length;a++)for(let b=a+1;b<layout.cards.length;b++){const x=layout.cards[a],y=layout.cards[b];assert(x.right<=y.x+1||y.right<=x.x+1||x.bottom<=y.y+1||y.bottom<=x.y+1,label+' cards overlap '+x.id+'/'+y.id);}}
 const executive=root.locator('.keyView.is-executive'),panelRows=executive.locator('.exec-group'),tiles=executive.locator('button.exec-tile');
 const panelData=executiveFixtures(),showExecutive=root.getByTestId('executive-toggle');
 const tileIds=(scope=tiles)=>scope.evaluateAll(nodes=>nodes.flatMap(el=>JSON.parse(el.dataset.recordIds)).sort());
 const tile=id=>executive.locator('button.exec-tile[data-record-id="'+id+'"]');
 const grouped=id=>executive.locator('button.exec-tile[data-record-ids*="'+id+'"]');
 const picker=executive.locator('.exec-picker'),choices=picker.locator('button.exec-choice');
 const highlight=executive.locator('.exec-highlight:visible');
 const sampleIds=Array.from({length:24},(_,i)=>'SUB-DEMO-'+String(i+1).padStart(3,'0'));
 const repeated=[
  {name:'Ireland',code:'IRL',ids:sampleIds.slice(0,2)},
  {name:'Canada',code:'CAN',ids:sampleIds.slice(17,20)}
 ];
 async function checkPanel(width,height,theme){
  const label=width+'×'+height+' '+theme;
  assert.equal(await executive.getAttribute('data-theme'),theme,label);
  assert.equal(await executive.getByTestId('exec-total').innerText(),'24',label+' distinct key submissions');
  assert.equal(await executive.getByTestId('exec-approved').innerText(),'13',label+' approved submissions');
  assert.equal(await executive.getByTestId('exec-planned').innerText(),'8',label+' 2027 targets');
  assert.equal(await executive.getByTestId('exec-dispatch').innerText(),'1',label+' next dispatch');
  assert.equal(await executive.getByTestId('exec-submission').innerText(),'1',label+' next submission');
  assert.deepEqual(await tileIds(),sampleIds,label+' each distinct submission included once, including repeated markets');
  assert.equal(await tiles.count(),21,label+' combines the Ireland pair and Canada triple within their product groups');
  const groupSizes=await panelRows.evaluateAll(nodes=>nodes.map(n=>[...n.querySelectorAll('button.exec-tile')].flatMap(b=>JSON.parse(b.dataset.recordIds)).length).sort((a,b)=>b-a));
  assert.deepEqual(groupSizes,[7,5,4,4,2,1,1],label+' seven product groups');
  for(const {name,code,ids} of repeated){
   const button=grouped(ids[0]);
   assert.deepEqual(await tileIds(button),ids,label+' groups matching '+name+' records only');
   assert.equal(await button.getAttribute('data-record-id'),null,'Combined control must not select a single ID');
   const caption=(await button.innerText()).replace(/\s/g,'');
   assert.ok([name,code].some(place=>caption===place+'×'+ids.length),label+' grouped market label '+caption);
   if(caption.startsWith(code))assert.ok((await button.getAttribute('title')||'').includes(name),label+' full market on hover');
   if(name==='Canada')assert.equal(caption,'Canada×3',label+' full name fits on the short row');
  }
  for(const [kind,count] of Object.entries({approved:13,plan:8,later:1,review:0})){
   assert.equal((await tileIds(executive.locator('button.exec-tile[data-kind="'+kind+'"]'))).length,count,label+' '+kind);
  }
  if(width===600){
   assert.equal(await highlight.count(),1,label+' live highlight');
   const headline=await highlight.innerText();
   for(const pattern of [/Canada/i,/\b3\b/,/Q4/i])assert.match(headline,pattern,label+' Canada Q4 highlight');
  }
  const text=await executive.innerText();
  assert.match(text,/14\s*markets/i);
  for(const year of ['2026','2027','2028'])assert.ok(text.includes(year),label+' missing year '+year);
  assert.doesNotMatch(text,/Scarborough|overdue|days late|due in 30 days|54%/i);
  const quarters=await executive.locator('.exec-facts .exec-quarter').allInnerTexts();
  assert.deepEqual(quarters.map(q=>q.replace(/\s/g,'')),['Q13','Q21','Q31','Q43'],label+' targets by quarter');
  assert.equal(await executive.locator('.exec-facts').isVisible(),true,label+' live highlights');
  assert.equal(await executive.locator('input,select,.record,.checks,.page-button').count(),0,label+' excludes operational controls');
  const overflow=await executive.evaluate(view=>{
   const frame=view.getBoundingClientRect();
   return [view,...view.querySelectorAll('.exec-metrics,.exec-group,.exec-tile,.exec-facts,.exec-highlight')].filter(el=>{
    if(getComputedStyle(el).display==='none')return false;
    const b=el.getBoundingClientRect();
    return b.width<=0||b.height<=0||b.left<frame.left-1||b.top<frame.top-1||b.right>frame.right+1||b.bottom>frame.bottom+1||
      el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1;
   }).map(el=>[el.className,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
  });
  assert.deepEqual(overflow,[],label+' panel fits without scrolling');
 }
 await openExecutive(panelData);
 assert.equal(await executive.count(),1,'Wide visuals also open with Executive');
 assert.equal(await toggle.innerText(),'Explore');
 for(const [width,height] of [[470,520],[600,660],[720,780]]){
  await openExecutive(panelData,{width,height});await checkPanel(width,height,'light');
  if(width===600){
   await page.mouse.move(1100,900);
   await screenshot('executive-panel');
   for(const {ids} of repeated){
    const button=grouped(ids[0]);
    await button.click();
    assert.equal(await picker.isVisible(),true,'Selecting a combined market opens the choices');
    assert.deepEqual(await choices.evaluateAll(nodes=>nodes.map(n=>n.dataset.recordId).sort()),ids);
    await page.keyboard.press('Escape');
    assert.equal(await picker.isVisible(),false);
    assert.equal(await button.evaluate(n=>n===document.activeElement),true,'Escape restores grouped focus from the choices');
   }
   for(const id of [...repeated.flatMap(r=>r.ids),'SUB-DEMO-023']){
    const button=grouped(id);
    await button.click();
    if(id==='SUB-DEMO-023')assert.equal(await picker.isVisible(),false,'A single record opens directly');
    else await picker.locator('button.exec-choice[data-record-id="'+id+'"]').click();
    const detail=await root.getByRole('dialog',{name:'Submission details'}).innerText();
    assert.ok(detail.includes(id),'Tile opens the correct submission');
    if(id==='SUB-DEMO-001')assert.match(detail,/Additional diagnostic assay/);
    if(id==='SUB-DEMO-023')assert.match(detail,/19 Apr 2028/);
    await page.keyboard.press('Escape');
    assert.equal(await root.getByRole('dialog').count(),0);
    assert.equal(await picker.isVisible(),false,'Details close directly to the panel');
    assert.equal(await button.evaluate(n=>n===document.activeElement),true,'Escape restores the originating single or grouped tile');
   }
  }
 }
 await root.getByTestId('cards-toggle').click();
 assert.equal(await executive.count(),0);
 assert.ok(await records.count()>0,'Cards opens the product list');
 await showExecutive.click();await checkPanel(720,780,'light');
 await explore();
 await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('dark');
 await showExecutive.click();
 await resize(470,520);await checkPanel(470,520,'dark');
 await send(panelData,{width:600,height:660});await checkPanel(600,660,'dark');
 await resize(720,780);await checkPanel(720,780,'dark');
 await explore();
 await root.getByRole('combobox',{name:'Site',exact:true}).selectOption('ADK');
 await showExecutive.click();
 assert.equal(await executive.getByTestId('exec-total').innerText(),'7','Executive follows the selected site');
 assert.equal(await executive.getByTestId('exec-approved').innerText(),'4','Site approvals count each submission once');
 assert.equal(await executive.getByTestId('exec-planned').innerText(),'2');
 assert.equal(await panelRows.count(),4,'One selected site spans four product groups');
 assert.deepEqual(await tileIds(),[1,2,4,8,13,16,22].map(i=>sampleIds[i-1]));
 await explore();
 await root.getByRole('combobox',{name:'Country',exact:true}).selectOption('Ireland');
 await showExecutive.click();
 assert.deepEqual(await tileIds(),sampleIds.slice(0,2),'Two different IDs with matching market, product, site and date both remain visible');
 assert.equal(await tiles.count(),1,'One combined market control');
 assert.equal((await tiles.innerText()).replace(/\s/g,''),'Ireland×2','Show the full name when space permits');
 assert.equal(await highlight.count(),0,'An approval-only selection has no planned market highlight');
 assert.equal(await executive.getByTestId('exec-total').innerText(),'2');
 assert.equal(await executive.getByTestId('exec-approved').innerText(),'2');
 await openExecutive([],{width:470,height:520});
 assert.match(await executive.innerText(),/No key submissions/);
 await openExecutive();
 assert.equal(await executive.getByTestId('exec-total').innerText(),'6','Executive counts all matching distinct IDs');
 assert.equal(await executive.getByTestId('exec-approved').innerText(),'1','Invalid actual evidence cannot masquerade as approval in Executive');
 assert.equal(await tile('KEY-REVIEW').getAttribute('data-kind'),'review');
 await reset();assert.equal(await toggle.innerText(),'Explore');assert.equal(await root.getByRole('searchbox').count(),0,'Presentation hides input controls');assert.equal(await root.locator('.checks:visible').count(),0,'Presentation hides diagnostics');assert.equal(await root.locator('.keyView').getAttribute('data-theme'),'light');assert.match(await root.locator('.scope').innerText(),/2026/);assert.match(await root.innerText(),/02 Dec 2026/,'Reference date is yesterday');
 assert.equal(await summary('total'),6);assert.equal(await summary('overdue'),1);assert.equal(await summary('due30'),2);assert.equal(await summary('approved'),1,'Invalid actual evidence cannot masquerade as approval');assert.equal(await records.count(),6);assert.doesNotMatch((await rowIds()).join(' '),/EXCLUDED-/);await checkLayout('Full slide');await screenshot('presentation-sample');
 await explore();assert.equal(await root.locator('.tableWrap th').count(),6,'Wide Explore view shows all milestone columns');for(const name of ['Site','Country','Stage','Attention','Sort by','Dispatch required','Theme'])assert.equal(await root.getByRole('combobox',{name,exact:true}).isVisible(),true,name+' control');assert.equal(await root.getByRole('searchbox',{name:'Search key submissions'}).isVisible(),true);
 await root.getByTestId('summary-overdue').click();assert.deepEqual(await rowIds(),['KEY-D']);assert.equal(await summary('total'),6);await presentation();assert.match(await root.locator('.scope').innerText(),/overdue/i,'Hidden filters remain disclosed on slides');assert.equal(await records.count(),1);
 await explore();await root.getByRole('combobox',{name:'Attention',exact:true}).selectOption('all');await root.getByRole('combobox',{name:'Country',exact:true}).selectOption('Portugal');assert.deepEqual(await rowIds(),['KEY-D']);assert.equal(await summary('total'),1);await root.locator('.record').click();assert.match(await root.getByRole('dialog',{name:'Submission details'}).innerText(),/Additional Alpha product/);assert.match(await root.getByRole('dialog').innerText(),/Portugal/);await page.keyboard.press('Escape');assert.equal(await root.getByRole('dialog').count(),0);
 await root.getByRole('combobox',{name:'Country',exact:true}).selectOption('all');await root.getByRole('combobox',{name:'Site',exact:true}).selectOption('AJG');assert.deepEqual((await rowIds()).sort(),['KEY-NODATE','KEY-REVIEW']);await root.getByRole('combobox',{name:'Site',exact:true}).selectOption('all');await root.getByRole('combobox',{name:'Stage',exact:true}).selectOption('approval');assert.deepEqual(await rowIds(),['KEY-A']);await root.getByRole('combobox',{name:'Stage',exact:true}).selectOption('all');
 const search=root.getByRole('searchbox',{name:'Search key submissions'});await search.pressSequentially('KEY-S');assert.equal(await search.inputValue(),'KEY-S');assert.equal(await search.evaluate(n=>n===document.activeElement),true,'Search focus survives redraw');assert.deepEqual(await rowIds(),['KEY-S']);await search.fill('');
 const sorter=root.getByRole('combobox',{name:'Sort by',exact:true}),options=await sorter.locator('option').evaluateAll(nodes=>nodes.map(n=>({value:n.value,text:n.textContent}))),idSort=options.find(o=>/id|submission/i.test(o.text)&&!/date|milestone/i.test(o.text));assert.ok(idSort,'ID sort exists');await sorter.selectOption(idSort.value);assert.deepEqual(await rowIds(),['KEY-A','KEY-D','KEY-NODATE','KEY-OK','KEY-REVIEW','KEY-S'].slice(0,await records.count()));await sorter.selectOption('next-desc');assert.deepEqual((await rowIds()).slice(0,3),['KEY-A','KEY-S','KEY-D']);await root.getByRole('button',{name:'Sort by next milestone',exact:true}).click();assert.deepEqual((await rowIds()).slice(0,3),['KEY-D','KEY-S','KEY-A']);await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('dark');await presentation();assert.equal(await root.locator('.keyView').getAttribute('data-theme'),'dark');await screenshot('presentation-dark');
 const twentyFour=Array.from({length:24},(_,i)=>({...fixtures()[[0,2,3,4,5,6][i%6]],SubID:'SLIDE-'+String(i+1).padStart(3,'0'),Product:'Diagnostic product family '+(i+1)+' with full product name',Country:i%2?'France':'Germany',Site:i%6===0?'Abbott Diagnostics Scarborough, Inc.':i%3===0?'ADJ':'ADK'}));await reset(twentyFour,{width:1200,height:760});assert.equal(await records.count(),24,'All 24 key submissions fit on a full slide');assert.equal(await summary('total'),24);assert.match(await root.getByTestId('page-range').innerText(),/1–24 of 24.*Page 1 of 1/);assert.equal(await root.getByRole('button',{name:'Next ›',exact:true}).isDisabled(),true);assert.equal(await root.locator('.presentation-grid').getAttribute('data-columns'),'3');assert.equal(await root.locator('.key-card .site-badge').count(),24,'Each presentation record highlights its site');assert.equal(await root.locator('.site-badge[title="Site: Abbott Diagnostics Scarborough, Inc."]').count(),4,'Full site stays accessible');await checkLayout('24-record slide');await checkGrid('24-record slide');await screenshot('presentation-wide');await resize(1200,722);await checkGrid('Minimum card height');
 const twentyFive=[...twentyFour,{...twentyFour[0],SubID:'SLIDE-025'}];await reset(twentyFive,{width:1200,height:760});const seen=[];for(let pageIndex=0;pageIndex<10;pageIndex++){seen.push(...await rowIds());await checkGrid('Pagination '+pageIndex);if(await root.getByRole('button',{name:'Next ›',exact:true}).isDisabled())break;await root.getByRole('button',{name:'Next ›',exact:true}).click();}assert.equal(seen.length,25,'Pagination renders every record exactly once');assert.equal(new Set(seen).size,25);assert.deepEqual([...seen].sort(),twentyFive.map(r=>r.SubID).sort());
 const many=Array.from({length:49},(_,i)=>({...fixtures()[0],SubID:'PAGE-'+String(i+1).padStart(3,'0'),Product:'A long diagnostic product name that stays readable on the slide '+i,Country:i%2?'France':'Germany',LatestDispatch:'2026-12-01'}));await reset(many,{width:1200,height:760});const wideCount=await records.count();assert(wideCount>=24&&wideCount<49,'Adaptive page uses available height');await root.getByRole('button',{name:'Next ›',exact:true}).click();const pageBefore=(await snapshot()).state.page;assert.equal(pageBefore,1);const firstId=(await rowIds())[0];await root.locator('.record').first().click();assert.equal(await root.getByRole('dialog').isVisible(),true);assert.match(await root.getByRole('dialog').innerText(),new RegExp(firstId));await page.keyboard.press('Escape');assert.equal((await snapshot()).state.page,pageBefore);assert.equal(await root.locator('.record[data-record-id="'+firstId+'"]').evaluate(n=>n===document.activeElement),true,'Closing details restores record focus');await resize(1200,760);assert.equal((await snapshot()).state.page,pageBefore);
 await resize(500,650);const compactCount=await records.count();assert(compactCount>=3&&compactCount<wideCount,'Compact pages reduce row count instead of text size');await checkLayout('Compact slide');await checkGrid('Compact slide');await screenshot('presentation-compact');const last=await records.last().boundingBox(),box=await root.locator('.keyView').boundingBox();assert(last.y+last.height<=box.y+box.height,'Last row fits in slide panel');await root.locator('.record').first().click();await screenshot('details-compact');await page.keyboard.press('Tab');assert.equal(await root.getByRole('button',{name:'Close details',exact:true}).evaluate(n=>n===document.activeElement),true,'Details traps keyboard focus');const detailScroll=await root.getByRole('dialog').evaluate(n=>{n.scrollTop=180;return n.scrollTop;});assert(detailScroll>0,'Compact details can scroll');await resize(500,650);assert.equal(await root.getByRole('dialog').evaluate(n=>n.scrollTop),detailScroll,'Resize preserves details scroll position');await page.keyboard.press('Escape');assert.equal(await root.getByRole('dialog').count(),0);
 await explore();assert.equal(await root.locator('.tableWrap th').count(),3,'Compact Explore table has three columns');await root.getByRole('searchbox').fill('PAGE-049');assert.equal(await records.count(),1);assert.equal((await snapshot()).state.page,0);await root.getByRole('searchbox').fill('');await root.getByRole('combobox',{name:'Theme',exact:true}).selectOption('dark');await send(many,{width:500,height:650});assert.equal(await root.locator('.keyView').getAttribute('data-theme'),'dark');assert.equal(await toggle.innerText(),'Presentation');
 const alternative={...fixtures()[0],SubID:'NO-DISPATCH',DispatchRequired:false,OriginalDispatch:null,LatestDispatch:null,LatestSubmission:'2026-12-12'};await reset([alternative]);assert.equal(await summary('total'),1);await explore();await root.getByRole('combobox',{name:'Dispatch required',exact:true}).selectOption('false');await root.locator('.record').click();assert.match(await root.getByRole('dialog').innerText(),/alternative year reference|dispatch not required/i);await screenshot('dispatch-details');await page.keyboard.press('Escape');await send([alternative],{omit:['DispatchRequired']});assert.equal(await records.count(),0);await root.getByRole('combobox',{name:'Dispatch required',exact:true}).selectOption('unmapped');assert.equal(await records.count(),0);
 await reset(fixtures(),{omit:['KeySubmission']});assert.match(await root.locator('.notice').innerText(),/KeySubmission/);assert.equal(await records.count(),0);await reset([]);assert.equal(await summary('total'),0);assert.equal(await records.count(),0);assert.equal(await root.getByRole('button',{name:'Next ›',exact:true}).isDisabled(),true);await reset(fixtures(),{segment:true});const partial=await snapshot();assert.match(partial.text,/partial|limited/i);assert.equal(partial.requests.length,1);assert.equal(partial.requests[0].aggregate,true);assert.match(partial.requests[0].text,/KEY-D|Key Submissions/);assert.deepEqual(partial.errors,[]);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('PASS '+(packaged?'packaged':'source')+': grouped executive panel, submission tiles, annual and quarterly targets, site filters and theme fit, presentation modes, distinct summaries, filters/search/sort, 24-record slide and complete pagination, adaptive compact pages, milestone evidence, Details/Escape/focus, optional mapping, partial data and no external requests.');
}
async function run({packaged}={}){fs.mkdirSync(artifacts,{recursive:true});const {roles}=await import('./key-submissions.logic.js');let script,css;
 if(packaged){script='window.powerbi={};\n'+packaged.content.js+'\nwindow.keyFactory=o=>window.powerbi.visuals.plugins['+JSON.stringify(packaged.visual.guid)+'].create(o);';css=packaged.content.css;}
 else{await dependency('esbuild').build({absWorkingDir:__dirname,stdin:{contents:"import {Visual} from './key-submissions/src/visual.ts';window.keyFactory=o=>new Visual(o);",resolveDir:__dirname,sourcefile:'key-browser-harness.ts',loader:'ts'},bundle:true,outfile:path.join(artifacts,'refresh-harness.js'),loader:{'.less':'css'},format:'iife',platform:'browser',target:'es2022'});script=fs.readFileSync(path.join(artifacts,'refresh-harness.js'),'utf8');css=fs.readFileSync(path.join(artifacts,'refresh-harness.css'),'utf8');}
 script+='\n('+installHarness.toString()+')('+JSON.stringify(roles)+');';const html='<!doctype html><html lang="en"><meta charset="utf-8"><title>Key Submissions validation</title><style>body{margin:0;background:#eaf0f8}#host{width:max-content}'+css+'</style><div id="host"></div><script src="/harness.js"></script></html>';
 const server=http.createServer((req,res)=>{if(req.url==='/harness.js')res.writeHead(200,{'Content-Type':'text/javascript'}).end(script);else if(req.url==='/')res.writeHead(200,{'Content-Type':'text/html'}).end(html);else if(req.url==='/demo.html')res.writeHead(200,{'Content-Type':'text/html'}).end(fs.readFileSync(path.join(__dirname,'key-preview.html')));else res.writeHead(404).end();});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{const channel=process.env.TRACKER_BROWSER_CHANNEL||(process.platform==='win32'?'msedge':undefined);browser=await dependency('@playwright/test').chromium.launch({headless:true,...(channel?{channel}:{})});const page=await browser.newPage({viewport:{width:1440,height:1050},timezoneId:'Europe/Dublin'});await runSuite(page,'http://127.0.0.1:'+server.address().port+'/',{packaged:!!packaged});if(!packaged){await page.goto('http://127.0.0.1:'+server.address().port+'/demo.html');assert.equal(await page.getByTestId('presentation-toggle').innerText(),'Explore');assert.equal(await page.getByTestId('exec-total').innerText(),'24','Standalone demo opens with all 24 in Executive');await page.getByTestId('cards-toggle').click();await page.waitForFunction(()=>document.querySelectorAll('.record').length===24);assert.equal(await page.locator('.record').count(),24,'Standalone demo shows all 24 records on its full slide');await page.getByTestId('presentation-toggle').click();await page.getByRole('searchbox').fill('SUB-DEMO-001');assert.equal(await page.locator('.record').count(),1);await page.locator('.record').click();assert.match(await page.getByRole('dialog').innerText(),/Additional diagnostic assay/);await page.keyboard.press('Escape');}}
 finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
}
module.exports={run,runSuite,fixtures};if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1;});
