(async()=>{
 'use strict';
 const $=id=>document.getElementById(id), chart=$('chart'),status=$('filter-status'),detail=$('selected-details');
 const fields={site:'Manufacturer',product:'Product',country:'Country',type:'SubmissionType',businessUnit:'BusinessUnit'},selected=Object.fromEntries(Object.keys(fields).map(k=>[k,new Set()]));
 selected.businessUnit.add('ID');
 const norm=x=>x==null?'':String(x).trim(),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const presentation=window.regulatoryPresentation;let presentationIndex=new Map();
 const registrations=window.regulatoryRegistrations;let registrationAnalysis=null,catalogIndex=new Map(),orphanCatalogRows=new Map();
 const relationships=window.regulatoryRelationships,relatedDiagram=window.regulatoryRelatedDiagram;
 let relationshipHost=null,relationshipView=null,relationshipCache=null;
 let eventSource=[],relatedIndex=null,sourceRevision=0,hierarchyCache=null; const changes=window.regulatoryChanges;
 let view,rows,queue=Promise.resolve(),detailQuery='',detailPage=0,selectedKey='',timer;const filterBoxes=[];let predictionAnalysis;let predictionFieldsMissing=[];const predictions=window.regulatoryPredictions;
 const quality=window.regulatoryQuality; const qualityUI=window.regulatoryQualityUI; const exportWorklist=window.regulatoryExportWorklist; let qualityMappedFields=null,qualityAnalysis,qualityPanel;
 // Empty/partial deliveries retain the choice. Populated unmapped tables cannot
 // apply the unit filter, so keep their records accessible through All.
 function reconcileBusinessUnit(){if(rows.length&&!(qualityMappedFields?qualityMappedFields.includes('BusinessUnit'):rows.some(row=>Object.prototype.hasOwnProperty.call(row,'BusinessUnit'))))selected.businessUnit.clear();}
 const submissionPeriod=window.regulatorySubmissionPeriod;let submissionDates=new Map(),unidentifiedDates=new Map();
 const dispatchRequired=window.regulatoryDispatchRequired;let dispatchRequirements=new Map();
 const dispatchDetails=window.regulatoryDispatchDetails;let dispatchSummaries=new Map();
 const preparation=window.regulatoryPreparation;let preparationEstimates=new Map();
 const run=fn=>queue=queue.then(fn).catch(error=>{status.textContent='Could not update the chart: '+error.message;console.error(error);});
 const dateFormat=window.regulatoryDateFormat,date=x=>dateFormat.format(x);
 const textWrap=window.regulatoryTextWrap,navigation=window.regulatoryHierarchyNavigation;
 const duration=x=>x==null?'Not recorded / withheld':Math.round(x)+' days';
 document.body.dataset.theme='dark';
 try{
  const [spec,data]=window.__demoBundle?[window.__demoBundle.spec,window.__demoBundle.rows]:await Promise.all(['timeline.json','sample.json'].map(async url=>{const r=await fetch(url+'?v=1.19.0');if(!r.ok)throw Error('Unable to load '+url);return r.json();}));rows=data;reconcileBusinessUnit();preparePredictions();prepareQuality();qualityPanel=qualityUI.mount($('quality-view'),{exportWorklist});
  for(const {key,label} of dispatchRequired.options){const option=el('option',label);option.value=key;$('dispatch-required').append(option);}$('dispatch-required').value='all';$('dispatch-required').onchange=()=>filter();
  const showQuality=enabled=>{$('quality-view').hidden=!enabled;$('timeline-view').hidden=enabled;$('bindings').hidden=enabled;requestLayout();$('timeline-tab').setAttribute('aria-pressed',String(!enabled));$('quality-tab').setAttribute('aria-pressed',String(enabled));$('tooltip').hidden=true;};
  $('quality-tab').onclick=()=>showQuality(true);$('timeline-tab').onclick=()=>showQuality(false);
  // These are genuine Vega HTML input bindings, also included in the Deneb deliverable.
  textWrap.register(vega);
  vega.expressionFunction('trackerHierarchyCounts',navigation.counts);
  view=new vega.View(vega.parse(spec),{renderer:'svg',hover:true}).initialize(chart,$('bindings')).tooltip((h,event,item,value)=>{
   const tip=$('tooltip');if(value==null){tip.hidden=true;return;}tip.replaceChildren();for(const [k,v]of Object.entries(typeof value==='object'?value:{Details:value})){tip.append(el('strong',k+': '),el('span',String(v)),el('br'));}tip.hidden=false;tip.style.left=Math.max(6,Math.min(event.clientX+12,innerWidth-330))+'px';tip.style.top=Math.max(6,Math.min(event.clientY+12,innerHeight-160))+'px';
  });
  const stateLegend=$('state-legend');
  const stateConfig=window.regulatoryStates,stateExcluded=Object.fromEntries(Object.keys(stateConfig.catalogs).map(f=>[f,new Set(f==='AppStatus'?['inactive']:[])]));let stateAnalysis,stateSignature='',stateSource=null,stateOptions,refreshApplicationStateUI=()=>{};
  const includeInactiveApplications=$('include-inactive-applications');
  const syncInactiveApplications=()=>{if(includeInactiveApplications)includeInactiveApplications.checked=!stateExcluded.AppStatus.has('inactive');};
  if(includeInactiveApplications)includeInactiveApplications.onchange=()=>{includeInactiveApplications.checked?stateExcluded.AppStatus.delete('inactive'):stateExcluded.AppStatus.add('inactive');refreshApplicationStateUI();filter();};
  syncInactiveApplications();
  function refreshStateFilters(){
   syncInactiveApplications();
   if(stateSource!==rows){stateSource=rows;stateAnalysis=stateConfig.analyze(rows);stateOptions=Object.fromEntries(Object.entries(stateConfig.catalogs).map(([f,values])=>{const labels=new Map(values.map(v=>[stateConfig.normalize(v),v]));for(const r of rows)if(norm(r[f]))labels.set(stateConfig.normalize(r[f]),labels.get(stateConfig.normalize(r[f]))||norm(r[f]));for(const value of stateAnalysis[f].values())if(!labels.has(value))labels.set(value,value==='not recorded'?'Not recorded':value==='conflicting values'?'Conflicting values':value);return [f,[...labels].sort((a,b)=>a[1].localeCompare(b[1]))];}));}
   const options=stateOptions;
   const signature=JSON.stringify(options);if(signature===stateSignature)return;stateSignature=signature;stateLegend.replaceChildren();
   for(const [field,values]of Object.entries(options)){
    const box=el('details',undefined,'state-filter'),summary=el('summary'),panel=el('div',undefined,'state-options'),actions=el('div',undefined,'filter-actions'),all=el('button','Select all'),none=el('button','Clear');box.dataset.field=field;actions.append(all,none);panel.append(actions);box.append(summary,panel);stateLegend.append(box);
    const update=()=>{const count=values.filter(([k])=>!stateExcluded[field].has(k)).length;summary.textContent=stateConfig.labels[field]+' · '+(count===values.length?'All':count+' selected');if(field==='AppStatus')syncInactiveApplications();};
    for(const [key,label]of values){const wrap=el('label',undefined,'option'),cb=el('input'),sw=el('span',undefined,'state-swatch'),c=stateConfig.colour(key);cb.type='checkbox';cb.value=key;cb.checked=!stateExcluded[field].has(key);sw.dataset.stateColour=c;sw.style.background=(document.body.dataset.theme==='light'?stateConfig.light:stateConfig.dark)[c]||c;wrap.append(cb,sw,el('span',label));panel.append(wrap);cb.onchange=()=>{cb.checked?stateExcluded[field].delete(key):stateExcluded[field].add(key);update();filter();};}
    if(field==='AppStatus')refreshApplicationStateUI=()=>{panel.querySelectorAll('input').forEach(cb=>cb.checked=!stateExcluded.AppStatus.has(cb.value));update();};
    all.onclick=()=>{stateExcluded[field].clear();panel.querySelectorAll('input').forEach(cb=>cb.checked=true);update();filter();};none.onclick=()=>{values.forEach(([key])=>stateExcluded[field].add(key));panel.querySelectorAll('input').forEach(cb=>cb.checked=false);update();filter();};box.ontoggle=()=>{if(box.open)for(const other of stateLegend.querySelectorAll('details'))if(other!==box)other.open=false;};update();
   }
  }
  $('theme-select').onchange=()=>{const mode=$('theme-select').value==='light'?'light':'dark';run(async()=>{document.body.dataset.theme=mode;view.signal('themeMode',mode);await view.runAsync();const colours=view.signal('themeStateColors');for(const sw of stateLegend.querySelectorAll('.state-swatch'))sw.style.background=colours[sw.dataset.stateColour]||sw.dataset.stateColour;const badge=$('detail-body').querySelector('.state-badge'),row=view.data('selectedRow')[0];if(badge&&row)badge.style.color=colours[row.StateColor]||row.StateColor;const title=$('detail-body').querySelector('h2');if(title&&row)title.style.color=colours[row.StateColor]||row.StateColor;if(relationshipView&&relationshipCache)relationshipView.update(relationshipCache.graph,{...relationshipCache.options,theme:mode});});};
  const labelFor=kind=>kind==='site'?'Legal manufacturer site':kind==='businessUnit'?'Business Unit':kind[0].toUpperCase()+kind.slice(1);
  const selectionLabel=kind=>selected[kind].size?(kind==='businessUnit'&&selected[kind].size===1?([...selected[kind]][0]||'(Missing)')+' (1 selected)':selected[kind].size+' selected'):'All';
  for(const [kind,field]of Object.entries(fields)){
   const box=el('details',undefined,'filter'),summary=el('summary',labelFor(kind)+' · '+selectionLabel(kind)),panel=el('div',undefined,'panel'),search=el('input');box.dataset.kind=kind;search.type='search';search.placeholder=kind==='product'?'Type at least 2 characters…':'Search '+labelFor(kind);search.setAttribute('aria-label','Search '+labelFor(kind)+' options');
   const choices=el('div',undefined,'options'),chosen=el('div',undefined,'chosen-options'),help=el('p',undefined,'filter-help'),actions=el('div',undefined,'filter-actions'),all=el('button','Select shown'),clear=el('button','Clear');actions.append(all,clear);panel.append(search,help,chosen,actions,choices);box.append(summary,panel);$('filters').prepend(box);
   let values=[],inputTimer;
   const candidates=()=>rows.filter(r=>kind!=='product'||['businessUnit','site'].every(k=>!selected[k].size||selected[k].has(norm(r[fields[k]]))));
   const refreshValues=()=>{values=[...new Set(candidates().map(r=>norm(r[field])))].sort();};
   const matches=()=>kind==='product'&&search.value.trim().length<2?[]:values.filter(x=>(x||'(Missing)').toLowerCase().includes(search.value.trim().toLowerCase()));
   const shown=()=>matches().slice(0,50);
   const option=(value,target)=>{const label=el('label',undefined,'option'),cb=el('input');cb.type='checkbox';cb.checked=selected[kind].has(value);label.append(cb,el('span',value||'(Missing)'));target.append(label);cb.onchange=()=>{cb.checked?selected[kind].add(value):selected[kind].delete(value);update();draw();};};
   const draw=()=>{choices.replaceChildren();chosen.replaceChildren();if(!box.open)return;const found=matches(),visible=found.slice(0,50),picked=[...selected[kind]];help.textContent=kind==='product'&&search.value.trim().length<2?'Type at least 2 characters to find products.':('Showing '+visible.length+' of '+found.length+' matches. Refine your search for more.');if(picked.length){chosen.append(el('strong',picked.length+' selected'));picked.filter(v=>(v||'(Missing)').toLowerCase().includes(search.value.trim().toLowerCase())).slice(0,50).forEach(v=>option(v,chosen));if(picked.length>50)chosen.append(el('p','First 50 selected shown; search to find others.'));}visible.filter(v=>!selected[kind].has(v)).forEach(v=>option(v,choices));all.disabled=!visible.length;};
   const update=()=>{summary.textContent=labelFor(kind)+' · '+selectionLabel(kind);if(kind==='businessUnit'||kind==='site')filterBoxes.filter(b=>b.kind==='product').forEach(b=>b.refresh());filter();};
   search.oninput=()=>{clearTimeout(inputTimer);inputTimer=setTimeout(draw,140)};all.onclick=()=>{shown().forEach(x=>selected[kind].add(x));draw();update();};clear.onclick=()=>{selected[kind].clear();draw();update();};
   box.ontoggle=()=>{if(box.open){for(const other of $('filters').querySelectorAll('details'))if(other!==box)other.open=false;draw();}else{choices.replaceChildren();chosen.replaceChildren();}};
   box.reset=()=>{selected[kind].clear();search.value='';summary.textContent=labelFor(kind)+' · All';refreshValues();draw();};
   filterBoxes.push({kind,refresh(){summary.textContent=labelFor(kind)+' · '+selectionLabel(kind);refreshValues();draw()},dispose(){clearTimeout(inputTimer)}});refreshValues();
  }
  const dateBox=$('submission-date-filter');dateBox.reset=()=>{$('submission-period').value='all';$('submission-from').value='';$('submission-to').value='';updateDateControl();};
  dateBox.ontoggle=()=>{if(dateBox.open)for(const other of $('filters').querySelectorAll('details'))if(other!==dateBox)other.open=false;};
  $('submission-period').onchange=()=>{updateDateControl();filter();};for(const id of ['submission-from','submission-to'])$(id).onchange=()=>{const input=$(id),parsed=dateFormat.parse(input.value);if(parsed!==null&&Number.isFinite(parsed))input.value=date(parsed);updateDateControl();filter();};
  $('clear-submission-period').onclick=()=>{dateBox.reset();filter();};
  $('reset-filters').onclick=()=>{qualityPanel.reset();$('dispatch-required').value='all';for(const set of Object.values(stateExcluded))set.clear();syncInactiveApplications();stateSignature='';for(const box of $('filters').querySelectorAll('details'))box.reset();filterBoxes.forEach(f=>f.refresh());run(async()=>{view.signal('query','');await view.runAsync();});filter();};
  const resize=new ResizeObserver(entries=>{const {width,height}=entries[0].contentRect;run(()=>{const next={width:Math.max(720,width),height:Math.max(280,height)},previous=view.signal('denebContainer');if(previous.width!==next.width||previous.height!==next.height)return view.signal('denebContainer',next).runAsync();});});resize.observe(chart);
  let pan=null,panFrame=null,panTarget=null,ignorePanClick=false;
  const panDown=e=>{const rect=chart.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;if(e.button!==0||x<=view.signal('left')||x>=view.signal('width')-22||y<view.signal('top')||y>=view.signal('viewBottom')||e.target.closest('.parentBar,.milestone,.connector,.predictionRange,.predictionApproval,.preparationRange,.preparationLabel,.surveyRange,.pin,.parentBarContinuation,.preparationRangeContinuation,.predictionRangeContinuation,.connectorContinuation,.surveyRangeContinuation,.registrationBar,.registrationBarContinuation,.registrationLabel,.registrationMeta,.externalLink,.columnHandle'))return;pan={x:e.clientX,lo:view.signal('xlo'),hi:view.signal('xhi'),width:Math.max(1,view.signal('width')-view.signal('left')),moved:false};chart.setPointerCapture(e.pointerId);};
  const panMove=e=>{if(!pan)return;const dx=e.clientX-pan.x;if(Math.abs(dx)<3&&!pan.moved)return;pan.moved=true;chart.style.cursor='grabbing';panTarget=[pan.lo-dx*(pan.hi-pan.lo)/pan.width,pan.hi-dx*(pan.hi-pan.lo)/pan.width];if(panFrame===null)panFrame=requestAnimationFrame(()=>{panFrame=null;const next=panTarget;run(()=>view.signal('range',next).runAsync());});};
  const panUp=e=>{if(!pan)return;ignorePanClick=pan.moved;pan=null;chart.style.cursor='';if(chart.hasPointerCapture(e.pointerId))chart.releasePointerCapture(e.pointerId);};
  const panClick=e=>{if(ignorePanClick){e.preventDefault();e.stopImmediatePropagation();ignorePanClick=false;}};
  chart.addEventListener('pointerdown',panDown);chart.addEventListener('pointermove',panMove);chart.addEventListener('pointerup',panUp);chart.addEventListener('pointercancel',panUp);chart.addEventListener('click',panClick,true);
  const disposePan=()=>{if(panFrame!==null)cancelAnimationFrame(panFrame);chart.removeEventListener('pointerdown',panDown);chart.removeEventListener('pointermove',panMove);chart.removeEventListener('pointerup',panUp);chart.removeEventListener('pointercancel',panUp);chart.removeEventListener('click',panClick,true);};
  chart.addEventListener('pointerdown',e=>{if(!e.target.closest('input,select'))chart.focus({preventScroll:true});});
  for(const name of ['eventDescending'])view.addSignalListener(name,()=>run(async()=>{await refreshEvents();updateStatus();renderDetails();}));
  view.addSignalListener('query',()=>run(async()=>{await refreshEvents();updateStatus();renderDetails();}));
  for(const name of ['groupBy','eventDescending','selectedKey','query','mode','compareLevel','pinsOnly','pinClick','showRegistrationEnd','sortBy','axisMode'])view.addSignalListener(name,()=>{clearTimeout(timer);timer=setTimeout(()=>{updateStatus();renderDetails();updateControls();},0);});
  view.addSignalListener('detailsRequest',(name,value)=>{if(value>0)run(async()=>{detail.open=true;renderDetails();});});
  view.addSignalListener('externalLinkRequest',(name,value)=>{if(value?.url)openRecordURL(value.url);});
  view.addSignalListener('countNavigateRequest',(name,value)=>{if(value?.key&&Number.isInteger(value.level))run(()=>showCountChildren(value));});
  $('open-record').onclick=()=>{const row=view.data('selectedRow')[0];if(row)openRecordURL(presentationIndex.get(row.key)?.RecordURL);};
  // The separate browser details list has full native caret, paste and selection behaviour.
  $('list-search').oninput=e=>{detailQuery=e.target.value;detailPage=0;renderDetails();};
  $('list-prev').onclick=()=>{detailPage=Math.max(0,detailPage-1);renderDetails();};$('list-next').onclick=()=>{detailPage++;renderDetails();};
  $('copy-details').onclick=async()=>{const row=view.data('selectedRow')[0];if(!row)return;const text=copyBodyText($('detail-body'))+relatedGraphText()+'\n\nFull products\n'+row.ProductInfo.members.map(x=>x.label).join('\n')+'\n\nFull countries\n'+row.CountryInfo.members.map(x=>x.label).join('\n')+'\n\nFull legal manufacturers\n'+row.ManufacturerInfo.members.map(x=>x.label).join('\n')+'\n\nFull catalog associations\nProduct\tCatalog number\tRegistration ID\tRegistration country\tSubmission country\n'+catalogsFor(row).flatMap(g=>g.codes.map(code=>[g.product,code,g.registrationID,g.registrationCountry,g.country].join('\t'))).join('\n');await copy(text,$('copy-status'));};
  $('copy-id').onclick=async()=>{const row=view.data('selectedRow')[0];if(row)await copy(recordID(row),$('copy-status'));};
  $('clear-pins').onclick=()=>run(async()=>{view.change('pinned',vega.changeset().remove(()=>true));await view.runAsync();updateStatus();});
  detail.ontoggle=()=>{document.body.classList.toggle('details-expanded',detail.open);requestLayout();};
  $('expand-details').onclick=()=>{const roomy=document.body.classList.toggle('details-roomy');$('expand-details').textContent=roomy?'Compact Details':'Expand Details';$('expand-details').setAttribute('aria-pressed',String(roomy));requestLayout();};
  let layoutFrame=null;const requestLayout=()=>{if(layoutFrame===null)layoutFrame=requestAnimationFrame(()=>{layoutFrame=null;updateLayout();});};
  const layoutObserver=new ResizeObserver(requestLayout);for(const node of [$('tracker-main'),$('tracker-toolbar'),detail,$('tracker-main').querySelector('footer')].filter(Boolean))layoutObserver.observe(node);window.addEventListener('resize',requestLayout);
  function updateLayout(){const main=$('tracker-main'),host=parseFloat(document.body.style.getPropertyValue('--host-height'))||innerHeight,width=main.clientWidth;document.body.style.setProperty('--ui-font',Math.max(14,Math.min(16,14+(width-900)/500))+'px');const used=chart.getBoundingClientRect().top-document.body.getBoundingClientRect().top+detail.getBoundingClientRect().height+(main.querySelector('footer')?.getBoundingClientRect().height||0)+35;const height=Math.max(280,Math.floor(host-used));if(document.body.style.getPropertyValue('--chart-height')!==height+'px')document.body.style.setProperty('--chart-height',height+'px');}
  function disposeLayout(){layoutObserver.disconnect();if(layoutFrame!==null)cancelAnimationFrame(layoutFrame);window.removeEventListener('resize',requestLayout);relationshipView?.destroy();relationshipView=null;relationshipHost?.remove();relationshipHost=null;relationshipCache=null;}
  updateLayout();
  await filter();$('bindings').append($('clear-pins'));updateControls();
  // POWERBI_MOUNT_READY
  function openRecordURL(url){const result=presentation.launchURL(url,window.regulatoryLaunchUrl);Promise.resolve(result).then(outcome=>{if(!outcome.opened)$('copy-status').textContent=outcome.reason;});}
  async function showCountChildren(request){
   if(view.signal('mode')!=='Hierarchy')return;
   const allowed=new Set();for(const row of view.data('stateMatches'))for(const field of ['key','changeKey','eventKey','appKey','roKey','subKey'])if(row[field])allowed.add(row[field]);
   const available=view.data('displayRows').filter(row=>row.registrationContainer||allowed.has(row.key)),plan=navigation.plan(available,request.key,request.level);
   if(!plan.targetKeys.length)return;
   const expanded=new Set(view.data('expanded').map(row=>row.key)),add=plan.expandKeys.filter(key=>!expanded.has(key)).map(key=>({key}));
   if(add.length)view.change('expanded',vega.changeset().insert(add));
   await view.runAsync();
   const targets=new Set(plan.targetKeys),target=view.data('visible').filter(row=>targets.has(row.key)).sort((a,b)=>a.idx-b.idx)[0];
   if(!target)return;const index=target.idx-1;
   if(plan.targetKeys.length===1){
    view.signal('selectedKey',target.key);await view.runAsync();
    detail.open=true;document.body.classList.add('details-expanded');renderDetails();updateLayout();
    // Resolve the smaller chart viewport before clamping the target row.
    await view.signal('denebContainer',{width:Math.max(720,chart.clientWidth),height:Math.max(280,chart.clientHeight)}).runAsync();
   }
   await view.signal('rowRequest',{pos:index}).runAsync();updateStatus();renderDetails();
  }
  function copyBodyText(node){const clone=node.cloneNode(true);for(const fold of clone.querySelectorAll('details'))fold.open=true;clone.style.position='absolute';clone.style.left='-100000px';clone.style.width='900px';document.body.append(clone);const value=clone.innerText;clone.remove();return value;}
  function preparePredictions(){const opts={now:new Date(),...(qualityMappedFields?{mappedFields:qualityMappedFields}:{})};submissionDates=predictions.resolveSubmissionDates(rows,opts);unidentifiedDates=new Map(rows.filter(row=>!norm(row.SubID)).map(row=>[row,predictions.resolveSubmissionDates([{...row,SubID:'_unidentified_'}],opts).get('_unidentified_')]));predictionAnalysis=predictionFieldsMissing.length?{bySubID:new Map()}:predictions.analyze(rows,opts);refreshDateChoices();}
  function chosenPeriod(){return submissionPeriod.compile({mode:$('submission-period').value,from:$('submission-from').value,to:$('submission-to').value});}
  function updateDateControl(){const p=chosenPeriod();$('submission-custom').hidden=$('submission-period').value!=='custom';$('submission-date-summary').textContent='Submission date · '+p.label;$('submission-date-error').textContent=p.error;$('submission-date-error').hidden=!p.error;for(const id of ['submission-from','submission-to'])$(id).setAttribute('aria-invalid',String(!!p.error));return p;}
  function refreshDateChoices(){const picker=$('submission-period'),previous=picker.value||'all',options=[['all','All dates'],...submissionPeriod.years([...submissionDates.values(),...unidentifiedDates.values()]).map(year=>['year:'+year,String(year)]),['custom','Custom range'],['undated','No usable date']];if(previous.startsWith('year:')&&!options.some(([v])=>v===previous))options.splice(1,0,[previous,previous.slice(5)+' (no matching dates)']);picker.replaceChildren(...options.map(([value,label])=>{const o=el('option',label);o.value=value;return o;}));picker.value=previous;updateDateControl();}
  function dispatchMapped(){return qualityMappedFields?qualityMappedFields.includes('DispatchRequired'):rows.some(row=>Object.prototype.hasOwnProperty.call(row,'DispatchRequired'));}
  function prepareQuality(){const options={now:new Date(),...(qualityMappedFields?{mappedFields:qualityMappedFields}:{})};dispatchRequirements=dispatchRequired.bySubmission(rows,dispatchMapped());dispatchSummaries=dispatchDetails.analyze(rows,options);preparationEstimates=preparation.analyze(rows,{...options,dispatchSummaries});qualityAnalysis=quality.analyze(rows,options);}
  function enriched(row){const q=preparationEstimates.get(norm(row.SubID));const p=predictionAnalysis.bySubID.get(norm(row.SubID));return {...row,LMPrepStart:q?.start??null,LMPrepEnd:q?.end??null,LMPrepLabel:q?.duration??'',LMPrepStatus:q?.status??'unavailable',LMPrepAnchor:q?.anchor??'',PredictionDate:p?.predictedDate??null,PredictionLow:p?.rangeStart??null,PredictionHigh:p?.rangeEnd??null,PredictionN:p?.sampleCount??0,PredictionMedian:p?.medianDays??null,PredictionCountry:p?.country??'',PredictionStatus:p?.status??'unavailable',PredictionAnchorDate:p?.anchorDate??null,PredictionAnchorField:p?.anchorField??'',PredictionAnchorLabel:p?.anchorLabel??'',PredictionFromPlan:p?.forecastFromPlan??false};}
  function filter(){return run(async()=>{refreshStateFilters();const period=updateDateControl(),dispatchMode=$('dispatch-required').value||'all',mappedDispatch=dispatchMapped(),memberFilters=Object.entries(fields).filter(([kind])=>selected[kind].size),matching=rows.filter(row=>stateConfig.matches(row,stateAnalysis,stateExcluded)&&memberFilters.every(([kind,field])=>selected[kind].has(norm(row[field])))&&dispatchRequired.matches(dispatchRequirements.get(norm(row.SubID))||dispatchRequired.resolve([row.DispatchRequired],mappedDispatch),dispatchMode)&&submissionPeriod.matches(norm(row.SubID)?submissionDates.get(norm(row.SubID)):unidentifiedDates.get(row),period));view.signal('registrationLayerEnabled',rows.some(r=>norm(r.RegistrationID)));view.change('dataset',vega.changeset().remove(()=>true).insert(matching.map(enriched)));await view.runAsync();eventSource=matching;sourceRevision++;await refreshEvents();qualityPanel.update(qualityAnalysis,matching);detailPage=0;updateStatus();renderDetails();});}
  async function refreshEvents(){
 const signature=sourceRevision+'|'+view.signal('query'),descending=view.signal('eventDescending');
 if(hierarchyCache?.signature===signature){
  if(hierarchyCache.descending!==descending){hierarchyCache.descending=descending;view.change('orderedRows',vega.changeset().remove(()=>true).insert(changes.order(hierarchyCache.all,descending)));await view.runAsync();}
  return;
 }
 const sub=view.data('sub'),apps=view.data('apps'),ros=view.data('ros'),prepared=window.regulatoryEvents.prepare(sub,apps,ros);
 const hierarchySource=view.data('raw');
 relatedIndex=changes.index(hierarchySource,rows);
 const ev=window.regulatoryEvents.build(hierarchySource,sub,apps,ros,prepared),ch=changes.build(hierarchySource,sub,apps,ros,prepared);
 registrationAnalysis=registrations.prepare(hierarchySource,rows);
 const registrationRows=[...registrations.attach(registrationAnalysis,[...apps,...ros,...sub],'Application').registrationRows,...registrations.attach(registrationAnalysis,ev,'Regulatory event').registrationRows,...registrations.attach(registrationAnalysis,ch,'Change initiation').registrationRows];
 const all=[...apps,...ros,...sub,...ev,...ch,...registrationRows];catalogIndex=new Map();orphanCatalogRows=new Map();
 for(const r of registrationRows)if(r.level===3&&r.registrationUnlinked){if(!orphanCatalogRows.has(r.appKey))orphanCatalogRows.set(r.appKey,[]);orphanCatalogRows.get(r.appKey).push(r);}
 const surveys=all.filter(r=>r.level===2).flatMap(r=>{const estimates=changes.submissionSurvey(changes.related(r,relatedIndex),relatedIndex);return estimates.length===1?[{...estimates[0],key:r.key}]:[];});
 const extras=presentation.enrich(all,presentation.analyze(hierarchySource,rows));presentationIndex=new Map(extras.map(r=>[r.key,r]));view.change('presentationRows',vega.changeset().remove(()=>true).insert(extras));
 hierarchyCache={signature,descending,all};
 view.change('eventRows',vega.changeset().remove(()=>true).insert(ev));view.change('changeRows',vega.changeset().remove(()=>true).insert(ch));view.change('orderedRows',vega.changeset().remove(()=>true).insert(changes.order(all,descending)));view.change('surveyRows',vega.changeset().remove(()=>true).insert(surveys));view.change('registrationRows',vega.changeset().remove(()=>true).insert(registrationRows));view.change('membershipRows',vega.changeset().remove(()=>true));await view.runAsync();
 }
  function updateStatus(){const sub=view.data('sub'),roCount=new Set(view.data('ros').map(r=>r.ROID).filter(Boolean)).size,appCount=new Set(view.data('apps').map(r=>r.AppID).filter(Boolean)).size,eventCount=new Set(view.data('eventRows').filter(r=>r.level===-1&&!r.unlinked).map(r=>r.EventName)).size;const regRows=view.data('displayRows').filter(r=>r.level===3),regCount=new Set(regRows.map(r=>r.RegistrationID)).size,unlinked=new Set(regRows.filter(r=>r.registrationUnlinked).map(r=>r.RegistrationID)).size;status.textContent=new Set(view.data('changeRows').filter(r=>r.level===-2&&r.ChangeID).map(r=>r.ChangeID)).size+' change IDs · '+eventCount+' events · '+appCount+' applications · '+roCount+' ROs · '+new Set(sub.map(r=>r.SubID)).size+' submissions · '+regCount+' registrations'+(unlinked?' ('+unlinked+' need link review)':'')+' · '+view.data('pinned').length+' pinned';updateFilterSummary();}
  function updateFilterSummary(){const labels=[];for(const [kind,set]of Object.entries(selected))if(set.size)labels.push(labelFor(kind)+': '+set.size+' selected');for(const [field,set]of Object.entries(stateExcluded))if(set.size)labels.push(stateConfig.labels[field]+': filtered');if($('dispatch-required').value!=='all')labels.push('Dispatch required: '+$('dispatch-required').selectedOptions[0].text);if($('submission-period').value!=='all')labels.push('Submission date: '+chosenPeriod().label);$('active-filter-summary').textContent=labels.length?labels.length+' active':'All records';$('filters-toggle').title=labels.join(' · ')||'All records';}

  function recordID(row){return row.registrationContainer?'Registrations without linked submission':row.level===3?row.RegistrationID:row.level===-2?(row.ChangeID||'Other regulatory events'):row.level===-1?row.EventName:row.level===2?row.SubID:row.level===1?(row.ROID||'RO not recorded'):(row.AppID||'Application not recorded');}
  function relatedRecords(row){return row.level===3?row.RegistrationInfo?.source||[]:row.registrationContainer?registrationAnalysis?.records.flatMap(r=>r.RegistrationInfo.source)||[]:changes.related(row,relatedIndex||eventSource);}
  function relatedGraphRows(row){
   // Registration Details retain full evidence, but graph membership must remain
   // within the displayed source rows and the selected event/change branch.
   if(row.registrationContainer)return [...new Set((orphanCatalogRows.get(row.key)||[]).flatMap(record=>record.RegistrationInfo?.displaySource||[]))];
   if(row.level===3){const source=row.RegistrationInfo?.displaySource||[];return row.registrationUnlinked?source:changes.related({...row,level:2},source);}
   return changes.related(row,relatedIndex||eventSource);
  }
  function relatedTargetContext(source){
   const current=view.data('displayRows'),currentKeys=new Set(current.map(record=>record.key)),byNode=new Map(),seen=new Set();
   const kindsByLevel=new Map(relationships.KINDS.map(kind=>[kind.level,kind]));
   for(const record of [...current,...(hierarchyCache?.all||[])]){
    const kind=kindsByLevel.get(record.level);if(!kind||record.registrationContainer||seen.has(record.key)||!norm(record[kind.field]))continue;seen.add(record.key);
    const key=relationships.graphKey(kind.kind,record[kind.field]);if(!byNode.has(key))byNode.set(key,[]);byNode.get(key).push(record);
   }
   return {currentKeys,byNode,sourceIndex:changes.index(source,[])};
  }
  function relatedTarget(node,source,selected,context=relatedTargetContext(source)){
   const candidates=(context.byNode.get(node.key)||[]).filter(record=>node.kind==='registration'||changes.related(record,context.sourceIndex).length);
   const score=record=>(context.currentKeys.has(record.key)?8:0)+(selected.EventName&&record.EventName===selected.EventName?4:0)+(selected.ChangeID&&record.ChangeID===selected.ChangeID?2:0)+(selected.AppID&&record.AppID===selected.AppID?1:0);
   candidates.sort((a,b)=>score(b)-score(a));const target=candidates[0];if(!target)return null;
   return {key:target.key,groupBy:target.registrationGroup||(target.changeKey?'Change initiation':target.eventKey?'Regulatory event':'Application')};
  }
  function openRelatedDetails(node){run(async()=>{
   const row=view.data('selectedRow')[0];if(!row||!relationshipCache?.graph.byKey.has(node.key))return;
   const target=relatedTarget(node,relatedGraphRows(row),row);if(!target)return;
   if(!view.data('displayRows').some(record=>record.key===target.key)){view.signal('mode','Hierarchy').signal('groupBy',target.groupBy);await view.runAsync();}
   if(!view.data('displayRows').some(record=>record.key===target.key))return;
   view.signal('selectedKey',target.key);await view.runAsync();detail.open=true;renderDetails();
  });}
  function relatedGraphText(){return relationshipCache?'\n\nAll related record IDs\n'+relationshipCache.graph.columns.map(column=>column.label+': '+(column.nodes.map(node=>node.id).join(' · ')||'Not recorded')).join('\n'):'';}
  function renderRelatedDiagram(body,row){
   if(!relationships||!relatedDiagram)return;
   if(!relationshipHost){relationshipHost=el('div',undefined,'tracker-related-host');relationshipView=relatedDiagram.mount(relationshipHost,{onOpenDetails:openRelatedDetails,onOpenSource:node=>openRecordURL(node.url)});}
   body.append(relationshipHost);
   const signature=sourceRevision+'|'+view.signal('query')+'|'+row.key;
   if(relationshipCache?.signature!==signature){
    const source=relatedGraphRows(row),graph=relationships.buildGraph(source,{evidence:relationships.analyzeEvidence(rows),stateConfig,resolveURL:presentation.resolveURL,isChangeLinked:changes.linked}),targets=relatedTargetContext(source);
    for(const node of graph.nodes)node.canOpenDetails=!!relatedTarget(node,source,row,targets);
    const own=!row.registrationContainer&&relationships.KINDS.find(kind=>kind.level===row.level),selected=own&&norm(row[own.field])?relationships.graphKey(own.kind,row[own.field]):'';
    relationshipCache={signature,graph,options:{selectedKey:selected,scopeKey:signature}};
   }
   relationshipView.update(relationshipCache.graph,{...relationshipCache.options,theme:document.body.dataset.theme||'dark'});
  }
  function catalogsFor(row){if(!catalogIndex.has(row.key)){const groups=row.level===3?row.CatalogGroups||[]:row.registrationContainer?(orphanCatalogRows.get(row.key)||[]).flatMap(r=>r.CatalogGroups||[]):registrations.catalogGroups(changes.related(row,relatedIndex));catalogIndex.set(row.key,groups);}return catalogIndex.get(row.key);}
  function catalogEntries(row){const q=detailQuery.trim().toLowerCase();return catalogsFor(row).flatMap(g=>g.codes.map(code=>({...g,code}))).filter(g=>[g.product,g.code,g.country,g.registrationCountry,g.registrationID].join(' ').toLowerCase().includes(q));}
  function renderCatalogs(body,row){
   const groups=catalogsFor(row);if(!groups.length)return;
   const entries=catalogEntries(row),section=el('section',undefined,'catalog-details'),copyButton=el('button','Copy catalog numbers'),copyText=el('textarea'),message=el('p','', 'muted');copyButton.id='copy-catalogs';copyText.id='catalog-copy-text';copyText.readOnly=true;copyText.rows=5;copyText.wrap='off';copyText.spellcheck=false;copyText.hidden=true;copyText.setAttribute('aria-label','Catalog numbers to copy');copyButton.disabled=!entries.length;
   section.append(el('h3','Catalog numbers · '+entries.length+' matching associations'),el('p','Catalog numbers are grouped by the product and registration recorded on each source row. Search using the full membership search below.','muted'),copyButton,message,copyText);
   copyButton.onclick=async()=>{copyText.value=[...new Set(entries.map(e=>e.code))].join('\n');copyText.hidden=false;copyText.focus({preventScroll:true});copyText.select();await copy(copyText.value,message);};
   copyText.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&['a','c'].includes(event.key.toLowerCase()))event.stopPropagation();});
   const table=el('table',undefined,'catalog-table'),thead=el('thead'),tbody=el('tbody'),head=el('tr');for(const label of ['Product','Catalog number','Registration ID','Registration country','Submission country'])head.append(el('th',label));thead.append(head);table.append(thead,tbody);
   for(const g of entries.slice(detailPage*12,detailPage*12+12)){const tr=el('tr');for(const value of [g.product,g.code,g.registrationID,g.registrationCountry,g.country])tr.append(el('td',value||'Not recorded'));tbody.append(tr);}section.append(table);if(!entries.length)section.append(el('p','No catalog numbers match this search.'));body.append(section);
  }
  function renderRegistrationDetails(body,row){
   const section=el('section',undefined,'registration-details');
   if(row.registrationContainer){section.append(el('p','These registrations have a missing or conflicting submission link, or their linked submission is not delivered in this hierarchy. They remain listed and counted as registrations, without creating submission records.'));body.append(section);return;}
   const info=row.RegistrationInfo,grid=el('div',undefined,'registration-grid'),read=field=>info?.values[field]?.join('\n')||'Not recorded',readDate=key=>{const d=info?.dates[key];return Number.isFinite(d?.value)?date(d.value):d?.label||'Not recorded';};
   const columns=[['Registration',[['Registration ID / name',read('RegistrationID')],['Registration number',read('RegistrationNumber')],['Country',read('RegistrationCountry')],['State',read('RegistrationState')],['Start date',readDate('start')],['End date',readDate('end')],['SKU',read('RegistrationSKU')]]],['Manufacturing & scope',[['Registration manufacturing site',read('RegistrationManufacturingSite')],['Legal manufacturer',row.ManufacturerInfo?.detail||'Not recorded'],['Holder',read('RegistrationHolder')],['Health authority',read('RegistrationAuthority')],['Region',read('RegistrationRegion')],['Division',read('RegistrationDivision')],['Product family',read('RegistrationProductFamily')],['Application type',read('RegistrationApplicationType')]]],['Marketing & renewal',[['Marketing status',read('RegistrationMarketingStatus')],['Renewal required',read('RegistrationRenewalRequired')],['Renewal start',readDate('renewalStart')],['Renewal target',readDate('renewalTarget')]]]];
   for(const [title,fields]of columns){const box=el('section'),dl=el('dl');box.append(el('h3',title));for(const [label,value]of fields)dl.append(el('dt',label),el('dd',value));box.append(dl);grid.append(box);}section.append(grid);
   section.append(el('h3','Comments'),el('p',read('RegistrationComments'),'assessment-documentation'));
   const raw=el('details',undefined,'source-values');raw.append(el('summary','Recorded date values'),el('pre',Object.entries({Start:info?.dates.start,End:info?.dates.end,'Renewal start':info?.dates.renewalStart,'Renewal target':info?.dates.renewalTarget}).map(([label,d])=>label+': '+(d?.rawValues.map(value=>dateFormat.recorded(value)).join(' / ')||'Not recorded')).join('\n')));section.append(raw);
   if(row.registrationUnlinked)section.append(el('strong',info?.link.issue||'Linked submission unavailable in this hierarchy','registration-link-warning'));
   const help=el('details',undefined,'source-values');help.append(el('summary','How registration dates are shown'),el('p','Colour follows the recorded registration state. Missing end dates and dates beyond 2100 are shown as continuing intervals, without asserting that the registration has no expiry. Registration dates do not change Fit all or submission processing times.','muted'));section.append(help);body.append(section);
  }
  function updateControls(){for(const binding of $('bindings').children){const name=binding.querySelector('input,select')?.name;if(['compareLevel','axisMode','sortBy','pinsOnly'].includes(name))binding.hidden=view.signal('mode')!=='Compare';if(name==='axisMode')binding.hidden=view.signal('mode')!=='Compare'||view.signal('compareLevel')!==2;if(name==='groupBy')binding.hidden=view.signal('mode')!=='Hierarchy';if(name==='detailQuery')binding.hidden=true;}$('comparison-help').hidden=view.signal('mode')!=='Compare';$('clear-pins').hidden=view.signal('mode')!=='Compare';requestLayout();}
  function renderDetails(){
   const row=view.data('selectedRow')[0],body=$('detail-body'),lists=$('member-lists');body.replaceChildren();lists.replaceChildren();
   if(selectedKey!==view.signal('selectedKey')){selectedKey=view.signal('selectedKey');detailQuery='';$('list-search').value='';detailPage=0;detail.querySelector('.detail-content').scrollTop=0;}
   $('open-record').hidden=true;$('record-link-message').hidden=true;$('copy-id').disabled=!row;$('copy-details').disabled=!row;
   if(!row){relationshipCache=null;$('detail-title').textContent=selectedKey?'Details · selection outside current filters':'Details · select a record name or bar';body.append(el('p','Select a record name or bar for Details. Click a parent bar or use plus/minus to expand or collapse children.'));$('detail-tools').hidden=true;return;}
   $('detail-tools').hidden=false;const id=recordID(row),extra=presentationIndex.get(row.key);$('open-record').hidden=!extra?.RecordURL;if(extra?.RecordURLIssue&&extra.RecordURLIssue!=='Source URL not recorded.'){$('record-link-message').textContent=extra.RecordURLIssue;$('record-link-message').hidden=false;}
   $('detail-title').textContent='Details · '+id+' · '+row.State;
   const heading=el('h2',id),badge=el('span',row.State,'state-badge');badge.style.color=view.signal('themeStateColors')[row.StateColor]||row.StateColor;heading.style.color=view.signal('themeStateColors')[row.StateColor]||row.StateColor;heading.append(badge);body.append(heading);
   renderRelatedDiagram(body,row);
   if(row.level===3||row.registrationContainer)renderRegistrationDetails(body,row);
   if(!row.registrationContainer)renderChangeDetails(body,row);
   if(row.level===-1){body.append(el('p',row.AppCount+' applications · '+row.ROCount+' ROs · '+row.n+' distinct submissions'),el('p','Planned start: '+row.EventStartLabel),el('p','Planned completion: '+row.EventEndLabel),el('p',row.EventPlanNote));}
   if(row.level===2){body.append(el('p',row.SubmissionType,'type-label'));const required=dispatchRequirements.get(norm(row.SubID));body.append(el('p','Dispatch required: '+(required?.label||'Field not mapped'),'dispatch-required-detail'));if(required?.key==='review')body.append(el('p','Recorded requirement values: '+required.values.join(' / '),'prediction-warning'));}
   if(row.level!==3){const relations=el('dl',undefined,'relationships');for(const [label,value]of [['Legal manufacturer',extra?.LegalSites.join(' · ')||row.ManufacturerInfo.detail],['Registration manufacturing sites',extra?.RegistrationSites.join(' · ')],['Countries',row.CountryInfo.detail]]){const field=el('div',undefined,'detail-field');field.append(el('dt',label),el('dd',value||'Not recorded'));relations.append(field);}body.append(relations);}
   if(row.level===2){
    renderPreparation(body,preparationEstimates.get(norm(row.SubID)));
    renderDispatchDetails(body,dispatchSummaries.get(norm(row.SubID)));
    renderPrediction(body,predictionAnalysis.bySubID.get(norm(row.SubID)));
    const more=el('details',undefined,'record-history');more.open=true;more.append(el('summary','All milestone dates and processing history'));body.append(more);
    const table=el('table'),head=el('tr');for(const t of ['Milestone','Original','Latest','Actual'])head.append(el('th',t));table.append(head);
    for(const stage of ['Dispatch','Submission','Approval']){const tr=el('tr');tr.append(el('th',stage));for(const prefix of ['Original','Latest','Actual']){const field=prefix+stage;tr.append(el('td',row[field+'Bad']>0||row[field+'Min']!==row[field+'Max']?'Withheld — see data issues':date(row[field])));}table.append(tr);}more.append(table);
    const endText=row.RegistrationEndBad>0?'Withheld — invalid date':row.RegistrationEndMin!==row.RegistrationEndMax?'Withheld — conflicting dates':(row.RegistrationEnd==null?'No registration end date':date(row.RegistrationEnd));const reg=el('p','Registration start: '+date(row.RegistrationStart)+' · Registration end: '+endText);more.append(view.signal('registrationLayerEnabled')?el('p','Registration validity dates are shown in each registration’s Details.'):reg);
    const metrics=el('table'),tr=el('tr');for(const t of ['Completed duration','Value'])tr.append(el('th',t));metrics.append(tr);for(const [label,value]of [['Dispatch → submission',duration(row.DispatchDays)],['Submission → approval',duration(row.ApprovalDays)],['Current stage waiting time',row.OpenAge?row.OpenAge.replace(/^Open (approval|submission) (\d+)d$/,(_,stage,days)=>'Awaiting '+stage+' · '+days+' days'):'No open stage / not recorded']]){const tr=el('tr');tr.append(el('th',label),el('td',value));metrics.append(tr);}more.append(metrics);
    const variance=el('table'),vh=el('tr');for(const t of ['Actual variance (days)','vs Original','vs Latest'])vh.append(el('th',t));variance.append(vh);for(const stage of ['Dispatch','Submission','Approval']){const tr=el('tr');tr.append(el('th',stage));for(const baseline of ['Original','Latest']){const val=row[stage+baseline+'Variance'];tr.append(el('td',val==null?'Not recorded':(val>0?'+':'')+Math.round(val)));}variance.append(tr);}more.append(variance,el('p','Positive variance means later than the plan. Open age is not a completed duration.','muted'));
   }else if(row.level>=0&&row.level<2&&!row.registrationContainer)body.append(el('p',(row.level===0?row.ROCount+' distinct ROs · ':'')+row.n+' distinct submissions · '+(extra?.RegistrationCount||0)+' distinct registrations'),el('p','Child submission states: '+(row.Breakdown?.label||'No linked submissions')));
   const issues=[...(row.RegistrationInfo?.issues||[])];if(row.level===2){for(const key of ['OriginalDispatch','LatestDispatch','ActualDispatch','OriginalSubmission','LatestSubmission','ActualSubmission','OriginalApproval','LatestApproval','ActualApproval','RegistrationStart','RegistrationEnd']){if(view.signal('registrationLayerEnabled')&&key.startsWith('Registration'))continue;if(row[key+'Bad']>0)issues.push(key+(key==='RegistrationEnd'?': invalid date, withheld from timeline':': invalid input, withheld'));else if(row[key+'Min']!==row[key+'Max'])issues.push(key+': conflicting dates, withheld');else if(row[key+'Valid']>0&&row[key+'Valid']<row.sourceRows)issues.push(key+': some membership rows are blank');}if(row.Reversed)issues.push('Reversed actual processing dates: duration withheld');}if(row.State==='Conflicting values')issues.push('Conflicting own-state values; neutral colour');body.append(el('h3','Data issues'),el('p',issues.length?issues.join(' · '):row.level===3||row.registrationContainer?'No additional registration issues detected.':row.level<2?(row.issues||0)+' withheld milestone fields across children':'No conflicting or invalid milestone values detected.'));
   const groups=[['Products',row.ProductInfo],['Countries',row.CountryInfo],['Legal manufacturers',row.ManufacturerInfo]],q=detailQuery.toLowerCase();let max=1;
   for(const [label,info]of groups){const found=info.members.map(m=>m.label).filter(x=>x.toLowerCase().includes(q));max=Math.max(max,Math.ceil(found.length/12));}
   max=Math.max(max,Math.ceil(catalogEntries(row).length/12));detailPage=Math.min(detailPage,max-1);renderCatalogs(body,row);
   for(const [label,info]of groups){const section=el('section'),found=info.members.map(m=>m.label).filter(x=>x.toLowerCase().includes(q));section.append(el('h3',label+' · '+found.length+' matching'));const ul=el('ul');for(const item of found.slice(detailPage*12,detailPage*12+12))ul.append(el('li',item));if(!ul.children.length)ul.append(el('li','No values on this page'));section.append(ul);lists.append(section);}
   $('list-page').textContent=(detailPage+1)+' / '+max;$('list-prev').disabled=detailPage===0;$('list-next').disabled=detailPage>=max-1;
  }
  function renderChangeDetails(body,row){
 const rs=relatedRecords(row),section=el('section',undefined,'change-details');section.append(el('h3','Change initiation & linked records'));
 const unique=f=>[...new Set(rs.filter(r=>row.level!==-2||!row.ChangeID||!['EventName','AppID','ROID','SubID'].includes(f)||changes.linked(r)).map(r=>norm(r[f])).filter(Boolean))];
 const dateValues=(records,f)=>[...new Set(records.map(r=>r[f]).filter(value=>value!==null&&value!==undefined&&String(value).trim()!=='').map(value=>dateFormat.recorded(value)))];
 if(!relationships||!relatedDiagram){const links=el('div',undefined,'change-links');for(const [label,f]of [['Change IDs','ChangeID'],['Events','EventName'],['Applications','AppID'],['ROs','ROID'],['Submissions','SubID'],['Registrations','RegistrationID']])links.append(el('p',label+': '+(unique(f).join(' · ')||'Not recorded')));section.append(links);}
 if(row.level===0||row.level===1){section.append(el('p','Created: '+(dateValues(rs,row.level===0?'AppCreated':'ROCreated').join(' / ')||'Not recorded')),el('p','Child timeline span: '+date(row.start)+' – '+date(row.end)));}
 const ids=unique('ChangeID');
 for(const id of ids){const evidence=rs.filter(r=>norm(r.ChangeID)===id),dl=el('dl');dl.append(el('dt','Change ID'),el('dd',id));for(const [label,f]of [['Project ID','ChangeProjectID'],['QMS reference','ChangeQMS'],['Status','ChangeStatus'],['Created','ChangeCreated'],['Planned implementation','ChangePlannedImplementation'],['Response due','ChangeResponseDue'],['Response count','ChangeResponseCount']]){const display=['ChangeCreated','ChangePlannedImplementation','ChangeResponseDue'].includes(f)?dateValues(evidence,f):[...new Set(evidence.map(r=>norm(r[f])).filter(Boolean))];dl.append(el('dt',label),el('dd',display.join(' / ')||'Not recorded'));}section.append(dl);}
 if(row.level===-2){section.append(el('p','Planned implementation: '+(row.ChangePlanLabel||'Not recorded')));}
 if(row.level===-2&&row.ChangeID)renderCountryProgress(section,rs,relatedIndex?.assessments.get(row.ChangeID));
 const responseRecords=row.level===2?changes.countryResponses(rs,relatedIndex):rs;
 const keyedParent=row.level!==2&&ids.some(id=>relatedIndex?.assessments.get(id)?.some(e=>e.mode==='identifier'));
 const keyedResponses=keyedParent&&row.level!==-2?ids.flatMap(id=>(relatedIndex?.assessments.get(id)||[]).flatMap(e=>changes.responses.evidence(e,rs.find(r=>r.ChangeID===id)||{}))):[];
 const assessments=new Map();for(const r of (keyedParent?keyedResponses:responseRecords)){if((!changes.linked(r)&&!(row.level===-2&&row.ChangeID===norm(r.ChangeID)))||!norm(r.AssessmentCountry))continue;const k=JSON.stringify([r.ChangeID,r.AssessmentCountry,r.AssessmentMOHFiling,r.AssessmentDocumentation]);assessments.set(k,r);}for(const r of assessments.values()){section.append(el('h4','Assessment · '+r.ChangeID+' · '+r.AssessmentCountry),el('p','MOH filing requirement: '+(norm(r.AssessmentMOHFiling)||'Not recorded')),el('p','Required documentation: '+(norm(r.AssessmentDocumentation)||'Not recorded'),'assessment-documentation'));}
 const estimates=row.level===2?changes.submissionSurvey(rs,relatedIndex):keyedParent?[]:changes.survey(rs);for(const estimate of estimates){section.append(el('h4','Surveyed approval estimate · '+estimate.country),el('p','Change '+estimate.change+' · '+estimate.duration),el('p',estimate.reason||date(estimate.start)+' – '+date(estimate.end)+' · '+estimate.anchorLabel),el('p','Source: '+estimate.source));if(estimate.start!==null&&estimate.anchorLabel!=='Actual submission')section.append(el('p','Forecast based on planned submission.','muted'));}
 if(row.level===2){const approved=window.regulatoryEvents.dateField(rs,'ActualApproval');section.append(el('p','Actual approval: '+approved.label));}
 if(estimates.length>1&&row.level===2)section.append(el('p','Multiple change/country estimates: shown here individually; combined timeline range withheld.'));
 if(!estimates.length&&!keyedParent)section.append(el('p','No matching country assessment timeline recorded.'));
 section.append(el('p','Survey basis: submission to approval; 1 month = 30 days.','muted'));body.append(section);
 }
  function renderCountryProgress(section,records,entries){
 const progress=changes.responses.progress(entries?.[0]?.records||records,{dispatchSummaries,...(entries?{entries}:{})}),box=el('section',undefined,'country-progress');box.append(el('h3','Country progress'));
 box.append(el('p','Progress uses recorded Actual Dispatch Dates across all delivered records for this change. Countries needing attention appear first. The document list describes the required dossier; individual document completion is not recorded.','muted'));
 if(!progress.length){box.append(el('p','No country response records delivered. Map Expected response ID, Expected response country and Response ID (per country) to include countries awaiting a response.'));section.append(box);return;}
 const controls=el('div',undefined,'country-progress-controls'),search=el('input'),order=el('select'),count=el('span');search.type='search';search.placeholder='Find a country or submission';search.setAttribute('aria-label','Find country progress');order.setAttribute('aria-label','Sort country progress');for(const [value,label]of [['attention','Attention first'],['country','Country A–Z']]){const option=el('option',label);option.value=value;order.append(option);}controls.append(search,order,count);box.append(controls);
 const scroll=el('div',undefined,'country-progress-scroll'),table=el('table'),head=el('thead'),tr=el('tr'),tbody=el('tbody');for(const label of ['Country','Assessment response','Dispatch progress','Attention','Required documentation'])tr.append(el('th',label));head.append(tr);table.append(head,tbody);scroll.append(table);box.append(scroll);section.append(box);
 const draw=()=>{tbody.replaceChildren();const query=search.value.trim().toLowerCase(),shown=progress.filter(p=>(p.country+' '+p.change+' '+p.submissions.map(s=>s.id).join(' ')).toLowerCase().includes(query));if(order.value==='country')shown.sort((a,b)=>a.country.localeCompare(b.country));count.textContent=shown.length+' of '+progress.length+' country assessments';
 for(const p of shown){const row=el('tr');row.dataset.priority=String(p.priority);row.dataset.country=p.country;const country=el('td'),response=el('td'),dispatch=el('td'),attention=el('td'),docs=el('td');country.append(el('strong',p.country));if(p.expectedID||p.responseID)country.append(el('small','Expected ID: '+(p.expectedID||'Not recorded')),el('small','Response ID: '+(p.responseID||'Not recorded')));
 response.append(el('strong',p.response),el('small','Timeline: '+(p.timelines.join(' / ')||'Not recorded')),el('small','MOH filing requirement: '+(p.filing.join(' / ')||'Not recorded')));
 dispatch.append(el('strong',p.submissions.length?p.dispatched+' of '+p.submissions.length+' dispatched':'No linked submission delivered'));
 if(p.submissions.length){const meter=el('progress');meter.max=p.submissions.length;meter.value=p.dispatched;meter.setAttribute('aria-label',p.country+' dispatch progress');dispatch.append(meter);const details=el('details'),summary=el('summary','Linked submissions');details.append(summary);for(const sub of p.submissions){const line=el('div',undefined,'country-submission'),target=view.data('displayRows').find(r=>r.level===2&&r.SubID===sub.id&&(!r.ChangeID||r.ChangeID===p.change));const name=el(target?'button':'span',sub.id);if(target){name.type='button';name.onclick=()=>run(async()=>{view.signal('selectedKey',target.key);await view.runAsync();renderDetails();});}line.append(name,el('span',sub.stage+(sub.date?' · '+sub.date:'')+' · State: '+sub.status));details.append(line);}dispatch.append(details);}
 attention.append(el('strong',p.attention),el('small','Response due: '+p.due));docs.append(el('p',p.docs.join('\n\n')||'Not recorded','assessment-documentation'),el('small',!p.submissions.length?'Dispatch status unavailable':p.dispatched===p.submissions.length?'Dispatch recorded for all linked submissions':'Dispatch recorded for '+p.dispatched+' of '+p.submissions.length+' linked submissions'));row.append(country,response,dispatch,attention,docs);tbody.append(row);}
 };search.oninput=draw;order.onchange=draw;draw();
 }
  function renderPreparation(body,p){
   const section=el('section',undefined,'preparation-card');section.append(el('h3','Estimated LM dossier preparation'));
   if(p?.status==='estimated'){
    const list=el('dl');for(const [label,value]of [['Application standard',p.duration],['Preparation allowance',p.calendarDays+' calendar days (1 month = 30 days)'],['Estimated preparation start',date(p.start)],[p.anchorField==='ActualDispatch'?'Preparation finish / actual dispatch':'Target finish / planned dispatch',date(p.end)],['Basis',p.anchor]])list.append(el('dt',label),el('dd',value));section.append(list);
    section.append(el('p','Standard supplied through the application’s lead-market country relationship. Each submission uses its actual dispatch date when available, otherwise its latest or original dispatch plan.','muted'));
   }else {if(p?.duration)section.append(el('p','Application standard: '+p.duration+' (1 month = 30 calendar days).'));section.append(el('p',p?.reason||'Preparation estimate unavailable.'));}
   section.append(el('p','Estimated duration window only. Actual preparation start and time spent preparing are not recorded.','muted'));body.append(section);
  }
  function renderDispatchDetails(body,summary){
   if(!summary)return;
   const section=el('section',undefined,'dispatch-summary');section.append(el('h3','Dispatch dates & target timing'));
   const dates=el('dl',undefined,'dispatch-dates');
   for(const [label,value]of [['Submission status',summary.status],['Original dispatch plan',summary.dates.OriginalDispatch.label],['Latest dispatch plan',summary.dates.LatestDispatch.label],['Actual dispatch',summary.dates.ActualDispatch.label]])dates.append(el('dt',label),el('dd',value));
   section.append(dates,el('strong',summary.timing,'dispatch-timing'));
   if(summary.note)section.append(el('p',summary.note));
   section.append(el('p','As of '+summary.asOf+' · Calendar days; timestamps ignored.','muted'),el('p','Preparation start: not recorded. Time in preparation is unavailable; record creation dates are not used.','muted'));body.append(section);
  }
  function renderPrediction(body,p){
   const grid=el('div',undefined,'prediction-grid'),record=el('section',undefined,'prediction-card'),estimate=el('section',undefined,'prediction-card estimate'),history=el('section',undefined,'prediction-card');
   record.append(el('h3','Approval record'));const row=view.data('selectedRow')[0],fields=[['Actual submission','ActualSubmission'],['Latest planned submission','LatestSubmission'],['Original planned submission','OriginalSubmission'],['Original approval','OriginalApproval'],['Latest approval','LatestApproval'],['Actual approval','ActualApproval']];
   const dl=el('dl');fields.forEach(([k,f])=>dl.append(el('dt',k),el('dd',qualityMappedFields&&!qualityMappedFields.includes(f)?'Not mapped':row[f+'Bad']>0||row[f+'Min']!==row[f+'Max']?'Withheld — invalid or conflicting':date(row[f]))));record.append(dl);
   const benchmark=p?.status==='benchmark'||p?.selfExcluded;
   estimate.append(el('h3',benchmark?'Historical approval benchmark':p?.forecastFromPlan?'Forecast based on planned submission':'Approval estimate'));
   if(p?.status==='estimated'||p?.status==='benchmark'){estimate.append(el('strong',date(p.predictedDate),'prediction-date'),el('p','Historical middle 50%: '+date(p.rangeStart)+' – '+date(p.rangeEnd)),el('p','Based on '+(p.anchorLabel||'Actual submission')+': '+date(p.anchorDate)),el('p','Median: '+Math.round(p.medianDays)+' days'),el('p',benchmark?'Retrospective comparison using current history, not a forecast made before approval.':p?.forecastFromPlan?'Assumes submission occurs on its planned date. Recorded approval plans stay alongside this forecast.':'Independent historical estimate; recorded approval plans stay alongside it.','prediction-note'));if(p.overdue&&!benchmark)estimate.append(el('p','Historical estimate has passed; this is not a revised future forecast.','prediction-warning'));}
   else estimate.append(el('strong',benchmark?'Benchmark unavailable':'Estimate unavailable'),el('p',predictionFieldsMissing.length?'Map these prediction fields: '+predictionFieldsMissing.join(', '):p?.reason||'Insufficient reliable history or source dates.'));
   history.append(el('h3','Supporting history'),el('p',(p?.country||'Country unavailable')+' · Country-based median'),el('p',(p?.sampleCount??0)+' qualifying submissions'),el('p',(p?.excludedCount??0)+' excluded from completed country history'),el('p','Both actual dates: January 2020 to today'));
   if(!p?.selfExcluded)history.append(el('p','At least 10 qualifying records required.','muted'));
   if(p?.selfExcluded)history.append(el('p','This submission is excluded from its own benchmark. At least 10 other qualifying submissions are required.','prediction-note'));
   if(p?.outlierCount)history.append(el('p',p.outlierCount+' unusually long durations retained; review recommended.','prediction-warning'));
   if(p?.exclusions){const checks=el('details');checks.append(el('summary','Exclusion reasons'));const list=el('ul');p.exclusions.forEach(({label,count})=>{if(count)list.append(el('li',label+': '+count))});list.append(el('li','Reasons can overlap; pending records are excluded because approval is not recorded.'));checks.append(list);history.append(checks);}
   grid.append(record,estimate,history);body.append(grid,el('p','History uses all records delivered to this visual, before its local filters. Power BI report filters and data limits can reduce that history. Historical ranges are not guaranteed forecasts; valid-looking source dates may still be wrong.','muted'));
  }
  async function copy(text,target){try{await navigator.clipboard.writeText(text);target.textContent='Copied';}catch{target.textContent='Clipboard unavailable here. Select the text and use Copy.';}}
 }catch(error){status.textContent='Could not load the demo: '+error.message;console.error(error);}
})();
