import {categories,formatDay} from './roadmap-2026.logic.js';

const diagnosticScopes = [
 ['differences','Differences'], ['overviewOnly','Overview only'], ['executiveOnly','Executive only'],
 ['both','Both'], ['neither','Neither'], ['all','All loaded']
];
const diagnosticColumns = [
 ['id','Submission ID'], ['site','Site'], ['ActualDispatch','Actual LM dispatch'], ['LatestDispatch','LBE plan'],
 ['OriginalDispatch','Initial plan'], ['overview','Overview'], ['executive','Executive'], ['reason','Reason']
];
const diagnosticDates = {ActualDispatch:'Actual LM dispatch',LatestDispatch:'LBE plan',OriginalDispatch:'Initial plan'};
const diagnosticNumber = new Intl.NumberFormat('en-GB');
const diagnosticSort = new Intl.Collator('en-GB',{numeric:true,sensitivity:'base'});
const diagnosticNode = (tag,text,style) => {
 const item=document.createElement(tag);
 if (tag==='button') item.type='button';
 if (text!==undefined) item.textContent=text;
 if (style) item.className=style;
 return item;
};
const diagnosticDay = (record,key) => record?.dates?.[key]?.kind==='date' ? record.dates[key].day : null;
const diagnosticDate = (record,key) => record?.dates?.[key]?.kind==='issue' ? 'Date issue' : formatDay(diagnosticDay(record,key));
const diagnosticIncluded = (record,bucket) => record?.[bucket]==='chart';

// Use the two actual ID sets. Neither report is assumed to be a subset of the other.
export function compareDispatchViews(overview,executive) {
 const byId=new Map();
 const collect=(records,key)=>{
  for (const record of records||[]) {
   const id=String(record.id??'').trim();
   if (!id) continue;
   if (!byId.has(id)) byId.set(id,{id});
   byId.get(id)[key]=record;
  }
 };
 collect(overview.allRecords,'op');
 collect(executive.allRecords,'ex');
 collect(executive.scopedOutSiteRecords,'ex');
 const results={all:{overview:0,executive:0},completed:{overview:0,executive:0}};
 const rows=Array.from(byId.values());
 const completed=(record,inChart)=>{
  const actual=diagnosticDay(record,'ActualDispatch');
  return inChart && record.category===0 && actual!==null && actual<=overview.today && new Date(actual).getUTCFullYear()===overview.year;
 };
 for (const item of rows) {
  const {op,ex}=item;
  const inOp=diagnosticIncluded(op,'coverageBucket'),inEx=diagnosticIncluded(ex,'executiveCoverageBucket');
  const membership=(metric,left,right)=>{
   results[metric].overview+=Number(left);
   results[metric].executive+=Number(right);
   item[metric]=left ? right?'both':'overviewOnly' : right?'executiveOnly':'neither';
  };
  membership('all',inOp,inEx);
  membership('completed',completed(op,inOp),completed(ex,inEx));
  item.source=op||ex;
  item.site=item.source.sites?.join(' / ')||item.source.site||'Unassigned';
 }
 return {rows,results};
}

function diagnosticReason(item,metric,year) {
 const {op,ex,source}=item;
 if (!op) return 'Outside Overview site filter';
 if (!ex) return 'Outside Executive site filter';
 if (ex.executiveCoverageBucket==='scopedOutSite') return ex.scopeReason||'Outside six main sites';
 if (ex.executiveCoverageBucket==='notRequired') return 'Dispatch not required';
 if (ex.executiveCoverageBucket==='review') {
  const reason=ex.reviewReasonCodes?.[0];
  const reasons={
   'missing-plan':'No dispatch or plan date','plan-date-issue':'Invalid or conflicting plan',
   'actual-dispatch-issue':'Invalid or conflicting dispatch','future-actual-dispatch':'Future dispatch date',
   'ActualSubmission-without-dispatch':'Submitted without a dispatch date','ActualApproval-without-dispatch':'Approved without a dispatch date',
   'ActualSubmission-issue-without-dispatch':'Submission date issue','ActualApproval-issue-without-dispatch':'Approval date issue',
   'subStatus-terminal':'Submission state needs review','roStatus-terminal':'RO state needs review',
   'subStatus-conflict':'Conflicting submission states','roStatus-conflict':'Conflicting RO states'
  };
  return reasons[reason]||ex.reviewReasons?.[0]||'Needs review';
 }
 if (op.coverageBucket==='excluded') return 'Invalid or conflicting date';
 if (op.coverageBucket==='undated') return 'No dispatch or plan date';
 if (op.coverageBucket==='outsideYear'||ex.executiveCoverageBucket==='outsideYear') {
  return (op.chosenField==='ActualDispatch'?'Actual dispatch':'Plan')+' outside '+year;
 }
 if (diagnosticDay(source,'ActualDispatch')!==null) {
  if (source.dates?.LatestDispatch?.kind==='issue') return 'Actual used despite LBE issue';
  const lbe=diagnosticDay(source,'LatestDispatch');
  if (lbe===null) return 'Actual used without LBE';
  if (new Date(lbe).getUTCFullYear()!==year) return 'Actual and LBE in different years';
  return 'Actual LM dispatch';
 }
 if (metric==='completed') return 'No actual dispatch';
 if (ex.planField==='OriginalDispatch') return 'Initial plan used · LBE blank';
 if (op.category===2&&ex.category===2) return 'Within seven-day grace period';
 return 'LBE plan used';
}

function diagnosticDetails(item) {
 const {source,op,ex}=item;
 const content=diagnosticNode('div',undefined,'diagnostic-detail');
 const basis=(record,key,day)=>{
  if (!record) return 'Outside site filter';
  const field=record[key];
  return diagnosticDates[field] ? diagnosticDates[field]+' · '+diagnosticDate(record,field) : formatDay(record[day],'No reporting date');
 };
 const opLabel=op?.coverageBucket==='chart'?categories[op.category]:({outsideYear:'Outside selected year',excluded:'Date issue',undated:'Undated'})[op?.coverageBucket];
 const fields=[
  ['Overview group',opLabel||'Outside site filter'],
  ['Executive group',ex?.executiveLabel||'Outside site filter'],
  ['Overview basis',basis(op,'chosenField','chosenDay')],
  ['Executive basis',basis(ex,'reportingField','reportingDay')],
  ['Dispatch required',source.dispatchRequired?.label||'Not recorded'],
  ['Submission state',source.subStatus?.values?.join(' / ')||source.subStatus?.label||'Not recorded'],
  ['RO state',source.roStatus?.values?.join(' / ')||source.roStatus?.label||'Not recorded'],
  ['Actual submission',diagnosticDate(source,'ActualSubmission')],
  ['Actual approval',diagnosticDate(source,'ActualApproval')]
 ];
 if (ex?.graceEndDay!=null && ex.category!==0 && ex.executiveCoverageBucket==='chart') fields.push(['Grace period ends',formatDay(ex.graceEndDay)]);
 for (const label of ex?.reviewReasons||[]) content.append(diagnosticNode('p',label));
 const dl=diagnosticNode('dl');
 for (const [label,value] of fields) {
  const pair=diagnosticNode('div');
  pair.append(diagnosticNode('dt',label),diagnosticNode('dd',value));
  dl.append(pair);
 }
 content.append(dl);
 for (const key of source.dateIssues||[]) {
  const label=diagnosticDates[key]||({ActualSubmission:'Actual submission',ActualApproval:'Actual approval'})[key];
  content.append(diagnosticNode('p',label+' · '+(source.dateValues?.[key]||[]).join(' / ')));
 }
 return content;
}

export function renderDispatchDiagnostics(root,overview,executive,state={},redraw) {
 const {rows,results}=compareDispatchViews(overview,executive);
 const fmt=n=>diagnosticNumber.format(n);
 const make=diagnosticNode;
 const panel=make('section',undefined,'dispatch-diagnostics');
 panel.setAttribute('aria-label','LM dispatch diagnostics');
 const heading=make('div',undefined,'diagnostic-heading');
 heading.append(make('h2','LM dispatch diagnostics · '+overview.year),make('small','Completed requires an actual LM dispatch date by '+formatDay(overview.today)+'.'));
 const summary=make('div',undefined,'diagnostic-summary');
 const metricButtons=new Map();
 for (const [key,label] of [['all','All chart submissions'],['completed','Completed LM dispatches']]) {
  const {overview:left,executive:right}=results[key],net=right-left;
  const button=make('button');
  button.setAttribute('data-diagnostic-metric',key);
  button.setAttribute('data-focus-key','diagnostic-metric-'+key);
  button.setAttribute('data-overview',left);
  button.setAttribute('data-executive',right);
  button.setAttribute('data-net',net);
  button.append(make('strong',label));
  for (const [caption,value] of [['Overview',fmt(left)],['Executive',fmt(right)],['Net change',(net>0?'+':'')+fmt(net)]]) {
   const stat=make('span');
   stat.append(make('small',caption),make('b',value));
   button.append(stat);
  }
  button.onclick=()=>{state.metric=key;state.scope='differences';state.reason='';refresh();};
  metricButtons.set(key,button);summary.append(button);
 }
 const c=overview.coverage;
 const coverage=make('div',undefined,'diagnostic-coverage');
 for (const [label,n] of [['Overview loaded',c.loadedDistinct],['In chart',c.chart],['Outside '+overview.year,c.outsideYear],['Undated',c.undated],['Date issue',c.excluded]]) {
  const pair=make('span',label+' ');pair.append(make('strong',fmt(n)));coverage.append(pair);
 }
 if (c.missingIdRows) coverage.append(make('span',fmt(c.missingIdRows)+' rows without ID · excluded','diagnostic-note'));
 if (rows.length!==c.loadedDistinct) coverage.append(make('span',fmt(rows.length)+' unique IDs across both views'));
 const scopes=make('div',undefined,'diagnostic-scopes'),buttons=new Map();
 for (const [key,label] of diagnosticScopes) {
  const button=make('button',label+' ');button.append(make('strong'));
  button.setAttribute('data-diagnostic-scope',key);button.setAttribute('data-focus-key','diagnostic-scope-'+key);
  button.onclick=()=>{state.scope=key;state.reason='';refresh();};
  scopes.append(button);buttons.set(key,button);
 }
 const toolbar=make('div',undefined,'diagnostic-toolbar');
 const reason=make('select'),search=make('input'),copy=make('button','Copy IDs','copy-ids'),matches=make('span');
 const feedback=make('div',undefined,'copy-status');
 feedback.setAttribute('role','status');matches.setAttribute('role','status');
 reason.setAttribute('data-diagnostic-reason','');reason.setAttribute('aria-label','Filter by reason');reason.setAttribute('data-focus-key','diagnostic-reason');
 search.type='search';search.placeholder='Search ID, site or reason';search.value=state.query||'';
 search.setAttribute('aria-label','Search diagnostic records');search.setAttribute('data-focus-key','diagnostic-search');
 toolbar.append(reason,search,matches,copy);
 const frame=make('div',undefined,'worklist-frame diagnostic-frame');
 frame.setAttribute('data-scroll-key','diagnostic-records');
 const table=make('table'),thead=make('thead'),header=make('tr'),body=make('tbody');
 table.setAttribute('aria-label','Submission comparison');
 thead.append(header);table.append(thead,body);frame.append(table);
 const paging=make('div',undefined,'review-paging'),prev=make('button','Previous'),next=make('button','Next'),range=make('span');
 paging.append(prev,range,next);
 panel.append(heading,summary,coverage,scopes,toolbar,feedback,frame,paging);root.append(panel);
 const pageSize=25;
 let scoped=[],filtered=[];
 state.sort=state.sort||{key:'id',direction:1};
 state.expanded=state.expanded||new Set();
 state.metric=metricButtons.has(state.metric)?state.metric:'all';
 state.scope=buttons.has(state.scope)?state.scope:'differences';
 // Reuse the comparison while typing, sorting and paging, including for large models.
 function refresh(reset=true) {
  for (const [key,button] of metricButtons) button.setAttribute('aria-pressed',String(state.metric===key));
  scoped=[];
  const counts={overviewOnly:0,executiveOnly:0,both:0,neither:0,all:rows.length};
  const reasons=new Map();
  for (const item of rows) {
   const bucket=item[state.metric];
   counts[bucket]++;
   if (state.scope!=='all' && bucket!==state.scope && !(state.scope==='differences'&&(bucket==='overviewOnly'||bucket==='executiveOnly'))) continue;
   item.overview=(bucket==='overviewOnly'||bucket==='both')?'Included':'Excluded';
   item.executive=(bucket==='executiveOnly'||bucket==='both')?'Included':'Excluded';
   item.reason=diagnosticReason(item,state.metric,overview.year);
   reasons.set(item.reason,(reasons.get(item.reason)||0)+1);
   scoped.push(item);
  }
  counts.differences=counts.overviewOnly+counts.executiveOnly;
  for (const [key,button] of buttons) {
   button.setAttribute('aria-pressed',String(state.scope===key));
   button.setAttribute('data-count',counts[key]);button.lastElementChild.textContent=fmt(counts[key]);
  }
  const all=make('option','All reasons');all.value='';reason.replaceChildren(all);
  for (const [name,n] of [...reasons].sort((a,b)=>b[1]-a[1]||diagnosticSort.compare(a[0],b[0]))) {
   const option=make('option',name+' ('+fmt(n)+')');option.value=name;reason.append(option);
  }
  state.reason=reasons.has(state.reason)?state.reason:'';reason.value=state.reason;
  apply(reset);
 }
 function apply(reset=true) {
  const query=search.value.trim().toLowerCase();
  filtered=scoped.filter(item=>(!state.reason||item.reason===state.reason)&&(!query||[item.id,item.site,item.reason].some(value=>value.toLowerCase().includes(query))));
  const {key,direction}=state.sort;
  const value=item=>diagnosticDates[key]?diagnosticDay(item.source,key):item[key];
  filtered.sort((a,b)=>{
   const av=value(a),bv=value(b);
   if ((av==null)!==(bv==null)) return av==null?1:-1;
   const cmp=typeof av==='number'?av-bv:diagnosticSort.compare(av,bv);
   return direction*cmp||diagnosticSort.compare(a.id,b.id);
  });
  if (reset) state.page=0;
  for (const th of header.children) {
   const active=th.getAttribute('data-column')===key;
   th.setAttribute('aria-sort',active?(direction===1?'ascending':'descending'):'none');
   th.firstElementChild.textContent=th.getAttribute('data-label')+(active?(direction===1?' ↑':' ↓'):'');
  }
  matches.textContent=fmt(filtered.length)+(filtered.length===1?' submission':' submissions');
  feedback.replaceChildren();copy.disabled=!filtered.length;
  showPage(reset);
 }
 function showPage(reset=true) {
  state.page=Math.max(0,Math.min(state.page||0,Math.ceil(filtered.length/pageSize)-1));
  const start=state.page*pageSize,end=Math.min(start+pageSize,filtered.length);
  body.replaceChildren();
  for (const item of filtered.slice(start,end)) {
   const row=make('tr');row.setAttribute('data-submission-id',item.id);
   const expanded=state.expanded.has(item.id);
   for (const [key,label] of diagnosticColumns) {
    const cell=make('td');cell.setAttribute('data-label',label);
    if (key==='id') {
     const button=make('button',(expanded?'▾ ':'▸ ')+item.id,'record-toggle');
     button.setAttribute('aria-expanded',String(expanded));
     button.setAttribute('aria-label',(expanded?'Hide':'Show')+' details for '+item.id);
     button.setAttribute('data-focus-key','diagnostic-id-'+item.id);
     button.onclick=()=>{
      if (expanded) state.expanded.delete(item.id);else state.expanded.add(item.id);
      const top=frame.scrollTop,left=frame.scrollLeft,index=row.sectionRowIndex;
      showPage(false);
      body.rows[index]?.querySelector('button')?.focus({preventScroll:true});frame.scrollTop=top;frame.scrollLeft=left;
     };
     cell.append(button);
    } else if (diagnosticDates[key]) cell.textContent=diagnosticDate(item.source,key);
    else if (key==='overview'||key==='executive') {
     const tag=make('span',item[key]);tag.setAttribute('data-included',String(item[key]==='Included'));cell.append(tag);
    } else cell.textContent=item[key];
    row.append(cell);
   }
   body.append(row);
   if (expanded) {
    const detail=make('tr'),cell=make('td');
    detail.setAttribute('data-detail-for',item.id);cell.colSpan=diagnosticColumns.length;cell.append(diagnosticDetails(item));detail.append(cell);body.append(detail);
   }
  }
  if (!filtered.length) {
   const row=make('tr'),cell=make('td',!rows.length?'No identified submissions for these filters.':state.scope==='differences'&&!scoped.length?'Both views include the same submission IDs for this measure.':'No matching submissions.');
   cell.colSpan=diagnosticColumns.length;row.append(cell);body.append(row);
  }
  if (reset) frame.scrollTop=0;
  prev.disabled=!start;next.disabled=end>=filtered.length;
  range.textContent=end?fmt(start+1)+'–'+fmt(end)+' of '+fmt(filtered.length):'0 records';
 }
 for (const [key,label] of diagnosticColumns) {
  const th=make('th'),button=make('button',label);
  th.scope='col';th.setAttribute('data-column',key);th.setAttribute('data-label',label);
  button.setAttribute('aria-label','Sort by '+label);
  button.onclick=()=>{state.sort={key,direction:state.sort.key===key?-state.sort.direction:1};apply();};
  th.append(button);header.append(th);
 }
 prev.onclick=()=>{state.page--;showPage();};next.onclick=()=>{state.page++;showPage();};
 search.oninput=()=>{state.query=search.value;apply();};
 reason.onchange=()=>{state.reason=reason.value;apply();};
 copy.onclick=async()=>{
  const ids=filtered.map(item=>item.id).join('\n'),count=filtered.length;
  try {
   if (!globalThis.navigator?.clipboard?.writeText) throw Error('Clipboard unavailable');
   await navigator.clipboard.writeText(ids);
   feedback.replaceChildren(make('span',fmt(count)+' IDs copied.'));
  } catch {
   const box=make('textarea',undefined,'copy-fallback');box.readOnly=true;box.value=ids;
   box.setAttribute('aria-label','Submission IDs to copy');
   feedback.replaceChildren(make('span','Select and copy the matching IDs.'),box);box.focus({preventScroll:true});box.select();
  }
 };
 refresh(false);
}
