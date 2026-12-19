import {collect,executiveSummary,executiveMarkets,siteCode,selectPage,dateRoles,dispatchOptions,referenceDay,describeNext,stageOptions,attentionOptions,sortOptions} from './key-submissions.logic.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const fmt=n=>!Number.isFinite(n)?'Not provided':new Date(n).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'});
const joined=a=>a?.length?a.join('; '):'Not provided';
const short=a=>a?.length?(a[0]+(a.length>1?' +'+(a.length-1):'')):'Not provided';
const color=s=>/^(completed|approved|ha received)$/i.test(s)?'green':/^(in progress|sent to health authority|distributed|ready for submission)$/i.test(s)?'blue':/^(deferred|on hold.*)$/i.test(s)?'amber':/^(rejected|withdrawn|inactive)$/i.test(s)?'red':'grey';
const unique=values=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
function action(label,fn,cls,key){const b=el('button',label,cls);b.type='button';b.onclick=fn;if(key)b.dataset.focusKey=key;return b;}
function info(dl,label,value){const group=el('div',undefined,'detail-field');group.append(el('dt',label),el('dd',value));dl.append(group);}
function dateText(record,key){return record.dates[key]?.issue?'Check dates':fmt(record.dates[key]?.value);}
function labelFor(options,value){return options.find(option=>option.key===value)?.label||value;}
function milestoneCell(record,stage){
 const cell=el('td',undefined,'history milestone-'+stage.toLowerCase()),actual='Actual'+stage,planned='Latest'+stage;
 const actualDate=record.dates[actual],planDate=record.dates[planned];
 if(actualDate?.issue){cell.append(el('span','Check actual','history-label attention-review'),el('strong','Date conflict'));}
 else if(Number.isFinite(actualDate?.value)){cell.append(el('span','Actual','history-label'),el('strong',fmt(actualDate.value),'history-actual'));}
 else if(stage==='Dispatch'&&record.dispatchRequired.value===false){cell.append(el('span','Dispatch','history-label'),el('strong','Not required'));}
 else {const fallback=stage==='Dispatch'&&!planDate?.issue&&!Number.isFinite(planDate?.value)?record.dates.OriginalDispatch:planDate;cell.append(el('span',fallback===record.dates.OriginalDispatch?'Original plan':'Latest plan','history-label'),el('strong',fallback?.issue?'Check dates':fmt(fallback?.value)));}
 cell.title=stage+': '+['Original','Latest','Actual'].filter(prefix=>record.dates[prefix+stage]).map(prefix=>prefix+' '+dateText(record,prefix+stage)).join(' · ');return cell;
}
function openMarket(root,trigger,group,market,onChange){
 const picker=el('section',undefined,'detailPanel exec-picker');
 picker.setAttribute('role','dialog');
 picker.setAttribute('aria-modal','true');
 picker.setAttribute('aria-label',market.label+' submissions');
 const dismiss=()=>{picker.remove();trigger.focus({preventScroll:true});};
 const head=el('div',undefined,'detail-head');
 const close=action('Close',dismiss,'close','close-markets');
 head.append(el('h2',group+' · '+market.label),close);picker.append(head);
 for(const {record} of market.tiles){
  const button=action('',()=>onChange({selected:record.id}),'exec-choice');
  button.dataset.recordId=record.id;
  const caption=el('span',undefined,'exec-choice-head');
  caption.append(el('strong',record.id),el('span',record.next+' · '+fmt(record.target)));
  button.append(caption,el('span',joined(record.products)));
  picker.append(button);
 }
 picker.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}
  if(e.key==='Tab'){
   const last=picker.lastChild;
   if(e.shiftKey&&document.activeElement===close){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();close.focus();}
  }
 };
 root.append(picker);close.focus({preventScroll:true});
}

function fitMarkets(grid,highlight){
 // Start with full names. Tighten only if needed, then shorten the longest rows.
 const rows=Array.from(grid.children);
 const overflowing=()=>grid.scrollHeight>grid.clientHeight+1;
 const buttons=Array.from(grid.querySelectorAll('.exec-tile'));
 const shorten=button=>{
  if(button.dataset.shortName)button.firstChild.textContent=button.dataset.shortName;
 };
 for(const button of buttons.filter(b=>b.scrollWidth>b.clientWidth+1))shorten(button);
 if(overflowing())grid.classList.add('exec-dense');
 if(overflowing()){
  const wrapped=rows.filter(row=>row.querySelector('.exec-strip').offsetHeight>row.querySelector('.exec-tile').offsetHeight+2);
  for(const row of wrapped){
   for(const button of row.querySelectorAll('button'))shorten(button);
   if(wrapped.length<=12&&!overflowing())break;
  }
 }
 if(!highlight||rows.length<2||overflowing())return;
 // Reserve only genuinely clear space beside the bottom two product rows.
 const box=grid.getBoundingClientRect();
 const tail=rows.slice(-2);
 const left=Math.max(...tail.flatMap(row=>Array.from(row.querySelectorAll('button'),b=>b.getBoundingClientRect().right)));
 const width=Math.min(box.width*.445,box.right-left-box.width*.025);
 if(width<box.width*.34)return;
 const space=box.bottom-tail[0].getBoundingClientRect().top;
 const {market,quarter,count,total}=highlight;
 const card=el('aside',undefined,'exec-highlight');
 card.style.width=Math.floor(width)+'px';
 card.style.height=Math.floor(space-4)+'px';
 const label=el('strong',market);
 const text=count===total?'All '+total:count+' of '+total;
 card.append(label,el('span',text+' Q'+quarter+' 2027 targets'));
 grid.append(card);
 if(card.scrollWidth>card.clientWidth+1||card.scrollHeight>card.clientHeight+1)card.remove();
}

function executivePanel(root,title,scope,records,onChange){
 const stats=executiveSummary(records);
 const total=el('strong',stats.total.toLocaleString('en-US'));
 total.dataset.testid='exec-total';
 title.replaceChildren(total,document.createTextNode(stats.total===1?' Key Submission':' Key Submissions'));
 scope.textContent=stats.marketCount+' '+(stats.marketCount===1?'market':'markets');
 scope.title='Distinct recognised markets across the selected submissions';
 if(!stats.total){
  const empty=el('p','No key submissions match the current filters.','exec-empty');
  empty.setAttribute('role','status');
  root.append(empty);
  return;
 }

 // Keep actuals and future targets separate even when approval years change.
 const tiles=stats.groups.flatMap(group=>group.tiles);
 function yearLabel(kind,otherwise){
  const years=new Set(tiles.filter(t=>t.kind===kind).map(t=>t.year));
  return years.size===1?String([...years][0]):otherwise;
 }
 const metrics=el('section',undefined,'exec-metrics');
 metrics.setAttribute('aria-label','Submission milestones');
 function metric(kind,count,key,label,when,hint){
  const part=el('div',undefined,'exec-stat exec-'+kind);
  const number=el('strong',String(count));
  number.dataset.testid='exec-'+key;
  const name=el('span',label);
  if(when)name.append(el('br'),document.createTextNode(when));
  part.title=hint;part.setAttribute('aria-label',count+' '+hint);
  part.append(number,name);
  metrics.append(part);
 }
 metric('approved',stats.approved,'approved','Approved',yearLabel('approved',''),'submissions with a recorded approval');
 const target=n=>n===1?'target':'targets';
 metric('plan',stats.planned,'planned','2027 approval',target(stats.planned),'submissions with an approval target in 2027');
 if(stats.later)metric('later',stats.later,'other-planned',yearLabel('later','Other')+' approval',target(stats.later),'submissions with an approval target outside 2027');
 const pending=tiles.filter(t=>t.record.next==='Dispatch').length;
 if(pending)metric('dispatch',pending,'dispatch','Awaiting','dispatch','awaiting dispatch');
 if(stats.early-pending)metric('submission',stats.early-pending,'submission','Awaiting','submission','awaiting submission');
 if(stats.review)metric('review',stats.review,'review','Check','dates','submissions needing date review');
 if(metrics.children.length>=6)metrics.classList.add('exec-six');
 root.append(metrics);

 const {groups,highlight}=executiveMarkets(stats);
 const grid=el('div',undefined,'exec-rows');
 grid.setAttribute('role','list');
 grid.setAttribute('aria-label','Submissions by lead product and market. Numbers show grouped submissions.');
 for(const {label,markets} of groups){
  const group=el('div',undefined,'exec-group');
  group.setAttribute('role','listitem');
  const name=el('h2',label,'exec-label');name.title=label+' · '+markets.reduce((n,m)=>n+m.tiles.length,0);
  const strip=el('div',undefined,'exec-strip');
  for(const market of markets){
   const {code,kind,stage,tiles:items}=market;
   const ids=items.map(t=>t.record.id),multiple=ids.length>1;
   const fullName=code.length===3&&code!=='WHO'&&!code.startsWith('+')?market.label:code;
   const style=kind==='early'?stage.toLowerCase():kind;
   const tile=action('',()=>multiple?openMarket(root,tile,label,market,onChange):onChange({selected:ids[0]}),'exec-tile exec-'+style,'exec-record-'+ids[0]);
   tile.append(el('span',fullName));
   if(multiple)tile.append(el('strong','×'+ids.length));
   else tile.dataset.recordId=ids[0];
   tile.dataset.recordIds=JSON.stringify(ids);tile.dataset.kind=kind;tile.dataset.shortName=code;
   const milestone=kind==='review'?'Check dates':stage==='Approved'?'Approved':stage+' target';
   const details=items.map(({record})=>[record.id,joined(record.products),joined(record.countries),milestone+(kind==='review'?'':' · '+fmt(record.target))].join(' · '));
   tile.title=details.join('\n');
   tile.setAttribute('aria-label',multiple?label+' · '+market.label+' · '+ids.length+' submissions · '+milestone:details[0]);
   strip.append(tile);
  }
  group.append(name,strip);
  grid.append(group);
 }
 root.append(grid);
 const facts=el('section',undefined,'exec-facts');
 const heading=el('h2','2027 approval');
 heading.append(el('br'),document.createTextNode('targets'));facts.append(heading);
 stats.quarters.forEach((value,i)=>{
  const stat=el('div',undefined,'exec-quarter');
  stat.append(el('span','Q'+(i+1)),el('b',String(value)));facts.append(stat);
 });
 root.append(facts);
 fitMarkets(grid,highlight);
}

function showDetails(root,view,state,onChange){
 const record=view.matches.find(item=>item.id===state.selected);
 if(record){const panel=el('section',undefined,'detailPanel');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Submission details');
  const detailHead=el('div',undefined,'detail-head'),close=action('Close details',()=>onChange({selected:null}),'close','close-details');detailHead.append(el('h2',record.id),close);panel.append(detailHead,el('p',record.status,'status '+color(record.status)),el('p',joined(record.products),'detail-products'));
  const facts=el('dl',undefined,'detail-facts');for(const [label,value]of [['Countries',joined(record.countries)],['Sites',joined(record.sites)],['Regulatory objectives',joined(record.ros)],['Business unit','ID'],['Key flag','Key Submission'],['Dispatch required',record.dispatchRequired.label]])info(facts,label,value);panel.append(facts);
  const milestones=el('div',undefined,'detail-milestones');for(const stage of ['Dispatch','Submission','Approval']){const card=el('section',undefined,'date-card');card.append(el('h3',stage));const dates=el('dl');for(const prefix of ['Original','Latest','Actual'])if(dateRoles.includes(prefix+stage))info(dates,prefix==='Latest'?'Latest plan':prefix==='Original'?'Original plan':'Actual',dateText(record,prefix+stage));card.append(dates);milestones.append(card);}panel.append(milestones);
  const evidence=el('dl',undefined,'detail-facts detail-evidence');info(evidence,'Next milestone',record.next+' · '+fmt(record.target));info(evidence,'Recorded dispatch flag values',joined(record.dispatchRequired.values));info(evidence,'2026 scope',record.scopeSource+' · '+fmt(record.scopeDate)+(record.alternativeScope?' — alternative year reference; dispatch not required':' — dispatch year reference'));info(evidence,'Date checks',record.issues.length?record.issues.map(key=>key.replace(/([a-z])([A-Z])/g,'$1 $2')).join('; '):'No conflicting or invalid mapped date values');panel.append(evidence);root.append(panel);close.focus();
  panel.onkeydown=e=>{if(e.key==='Tab'){const focusable=[...panel.querySelectorAll('button,input,select,textarea,[tabindex="0"]')];const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};
 }
}
export function render(root,rows,{state={},onChange=(patch)=>{},missing=[],notice='',synthetic=false,dispatchMapped=true,viewport={},now=new Date()}={}){
 const presentation=state.presentation!==false,theme=state.theme==='dark'?'dark':'light',width=viewport.width||root.clientWidth||520,height=viewport.height||root.clientHeight||650,wide=width>=1000,asOf=referenceDay(now);
 const executive=presentation&&state.executive!==false;
 const dispatchFilter=state.dispatchFilter||'all',dispatchLabel=labelFor(dispatchOptions,dispatchFilter);
 root.replaceChildren();root.className='keyView'+(presentation?' is-presentation':' is-explore')+(wide?' is-wide':' is-compact');root.dataset.theme=theme;
 root.onkeydown=e=>{if(e.key==='Escape'&&state.selected){e.preventDefault();e.stopPropagation();onChange({selected:null});}};
 const change=patch=>onChange({...patch,page:0,selected:null});
 const header=el('header'),identity=el('div',undefined,'identity'),title=el('h1','Key Submissions — 2026');
 const scopeParts=['ID','2026','Dispatch required: '+dispatchLabel];
 for(const [key,label,options]of [['site','Site'],['country','Country'],['stage','Stage',stageOptions],['attention','View',attentionOptions]])if(state[key]&&state[key]!=='all')scopeParts.push(label+': '+(options?labelFor(options,state[key]):state[key]));
 if(state.query?.trim())scopeParts.push('Search: “'+state.query.trim()+'”');
 const scope=el('p',scopeParts.join(' · '),'scope');identity.append(title,scope);
 const reference=el('p','Previous-day reference · '+fmt(asOf),'reference');reference.title='Reference date for overdue and upcoming milestones; not a source refresh timestamp.';identity.append(reference);header.append(identity);
 const mode=action(presentation?'Explore':'Presentation',()=>change({presentation:!presentation,executive:false}),'mode-toggle','presentation-toggle');mode.dataset.testid='presentation-toggle';mode.setAttribute('aria-pressed',String(presentation));mode.title=presentation?'Show search, filters and data checks':'Hide controls for a clean presentation view';const navigation=el('nav',undefined,'key-modes');
 navigation.setAttribute('aria-label','Key submission views');
 const alternate=action(executive?'Cards':'Executive',()=>change({presentation:true,executive:!executive}),'mode-toggle','view-switch');
 alternate.dataset.testid=executive?'cards-toggle':'executive-toggle';
 navigation.append(alternate,mode);
 if(executive){
  root.classList.add('is-executive');
  root.style.setProperty('--exec-unit',Math.max(10,Math.min(44,width/30,height/33))+'px');
  title.textContent='Key Submissions';
  scope.textContent='2026 · ID';
  identity.replaceChildren(title,scope);
  const filters=scopeParts.slice(dispatchFilter==='all'?3:2);
  if(filters.length){
   const details=el('p',filters.map(value=>value.startsWith('Site: ')?'Site: '+siteCode(state.site):value).join(' · '),'exec-filter');
   details.title=details.textContent;identity.append(details);
  }
 }
 header.append(navigation);root.append(header);
 if(synthetic)root.append(el('p','Fictional demonstration data','demo'));
 if(notice){const message=el('p',notice,'notice');message.setAttribute('role','status');root.append(message);}
 if(missing.length){root.append(el('p','Add '+missing.join(', ')+' to show the correct key submissions.','notice'));return;}
 const result=collect(rows,{dispatchFilter,dispatchMapped}),initial=selectPage(result.records,{...state,size:10,asOf}),summary=el('div',undefined,'summary');summary.setAttribute('aria-label','Submission summary');
 if(executive){executivePanel(root,title,scope,initial.matches,onChange);showDetails(root,initial,state,onChange);return initial;}
 for(const [key,label,tone]of [['total','Key submissions','neutral'],['overdue','Overdue','red'],['due30','Due in 30 days','amber'],['approved','Approved','green']]){
  const item=presentation?el('div',undefined,'summary-item '+tone):action('',()=>change({attention:key==='total'?'all':key}),'summary-item '+tone,'summary-'+key);
  item.dataset.testid='summary-'+key;item.append(el('strong',String(initial.summary[key])),el('span',label));
  if(!presentation){item.setAttribute('aria-pressed',String((state.attention||'all')===(key==='total'?'all':key)));item.title='Show '+label.toLowerCase();}summary.append(item);
 }
 root.append(summary);
 if(!presentation){
  const controls=el('section',undefined,'controls');controls.setAttribute('aria-label','Explore key submissions');
  const search=el('input');search.type='search';search.placeholder='Search product, country or submission';search.value=state.query||'';search.setAttribute('aria-label','Search key submissions');search.dataset.focusKey='search';search.oninput=()=>change({query:search.value});const searchWrap=el('label','Search','search-control');searchWrap.append(search);controls.append(searchWrap);
  function select(key,label,options,value){const wrap=el('label',label),input=el('select');input.setAttribute('aria-label',label);input.dataset.focusKey=key;for(const option of options){const o=el('option',option.label);o.value=option.key;input.append(o);}input.value=value;input.onchange=()=>key==='theme'?onChange({theme:input.value}):change({[key]:input.value,...(key==='sort'?{direction:'asc'}:{})});wrap.append(input);controls.append(wrap);}
  const allOptions=(values,selected)=>[{key:'all',label:'All'},...unique([...values,...(selected&&selected!=='all'?[selected]:[])]).map(value=>({key:value,label:value}))];
  select('site','Site',allOptions(result.records.flatMap(record=>record.sites),state.site),state.site||'all');select('country','Country',allOptions(result.records.flatMap(record=>record.countries),state.country),state.country||'all');select('stage','Stage',stageOptions,state.stage||'all');select('attention','Attention',attentionOptions,state.attention||'all');select('sort','Sort by',sortOptions,state.sort||'next');select('dispatchFilter','Dispatch required',dispatchOptions,dispatchFilter);select('theme','Theme',[{key:'light',label:'Light'},{key:'dark',label:'Dark'}],theme);
  controls.append(action('Reset view',()=>change({query:'',site:'all',country:'all',stage:'all',attention:'all',sort:'next',direction:'asc',dispatchFilter:'all'}),'reset','reset-view'));root.append(controls);
 }
 const tableNote=el('div',undefined,'table-note'),tally=el('strong',initial.matches.length+' key submissions','tally');
 tableNote.append(tally,el('span',state.attention&&state.attention!=='all'?labelFor(attentionOptions,state.attention)+' · summary includes other attention categories':'One row per submission','table-context'));root.append(tableNote);
 const wrap=el('div',undefined,presentation?'tableWrap presentation-grid':'tableWrap'),table=el('table',undefined,'key-table'),thead=el('thead'),head=el('tr');table.setAttribute('aria-label','Key submissions');
 function heading(label,key,cls){const th=el('th',undefined,cls);th.scope='col';if(!presentation&&key){const selected=(state.sort||'next').replace('-desc','')===key;const desc=state.sort==='next-desc'||state.direction==='desc';const b=action(label+(selected?(desc?' ↓':' ↑'):''),()=>change({sort:key,direction:selected&&!desc?'desc':'asc'}),'sort-heading','sort-'+key);b.setAttribute('aria-label','Sort by '+label.toLowerCase());th.append(b);if(selected)th.setAttribute('aria-sort',desc?'descending':'ascending');}else th.textContent=label;head.append(th);}
 heading('Product / submission','product','product-heading');heading('Country / site','country','country-heading');if(wide){heading('Dispatch',null,'history-heading');heading('Submission',null,'history-heading');heading('Approval',null,'history-heading');}heading('Next milestone','next','next-heading');thead.append(head);table.append(thead);if(!presentation)wrap.append(table);else {wrap.setAttribute('role','list');wrap.setAttribute('aria-label','Key submissions');}root.append(wrap);
 const footer=el('footer'),prev=action('‹ Previous',()=>{},'page-button','previous-page'),next=action('Next ›',()=>{},'page-button','next-page'),range=el('span',undefined,'page-range');range.dataset.testid='page-range';footer.append(prev,range,next);root.append(footer);
 let checks;if(!presentation){checks=el('details',undefined,'checks');checks.append(el('summary','Scope and data checks'),el('p','Only Key Submission records in ID. One row per submission. Year uses actual dispatch, latest planned dispatch, then original plan. Only when dispatch is explicitly False and all dispatch dates are blank, the alternative year reference uses actual submission, latest submission, actual approval, then latest approval. Invalid or conflicting higher-priority dates block fallback. No dispatch date is invented.'));
  checks.append(el('p',result.undated.length+' without a usable year reference · '+result.excluded.length+' excluded for date issues · '+result.outside.length+' outside 2026 · '+result.unidentified+' key ID rows without a submission ID. '+result.records.filter(record=>record.alternativeScope).length+' records use an alternative 2026 reference. Dispatch flag: '+(dispatchMapped?'mapped; blank and review values are not treated as False.':'field not mapped; existing date rules retained.')));
  const issues=el('ul');for(const issue of result.excluded)issues.append(el('li',issue.id+': '+issue.reason));for(const id of result.undated)issues.append(el('li',id+': no usable date for year scope'));checks.append(issues);root.append(checks);
 }
 // Let the visual's actual height choose how many readable rows fit. Text is
 // never made smaller to force a fixed ten rows onto a presentation slide.
 const rootBox=root.getBoundingClientRect(),tableBox=wrap.getBoundingClientRect(),footerHeight=footer.getBoundingClientRect().height||36,checkHeight=checks?(checks.getBoundingClientRect().height||22)+8:0;
 const available=Math.max(64,height-(tableBox.top-rootBox.top)-footerHeight-checkHeight-20-(presentation?0:36)),columns=presentation?(width>=1000?3:width>=660?2:1):1,capacityRows=Math.max(1,Math.min(20,Math.floor((available+(presentation?4:0))/(presentation?68:72)))),size=columns*capacityRows;
 const view=selectPage(result.records,{...state,size,asOf}),body=el('tbody');table.classList.toggle('has-room',view.rows.length===size);table.dataset.pageSize=String(size);wrap.dataset.pageSize=String(size);if(presentation){const gridRows=Math.max(1,Math.ceil(view.rows.length/columns)),cardHeight=Math.max(64,Math.min(86,(available-(gridRows-1)*4)/gridRows));wrap.style.gridTemplateColumns='repeat('+columns+',minmax(0,1fr))';wrap.style.gridTemplateRows='repeat('+gridRows+','+cardHeight+'px)';wrap.classList.toggle('roomy-cards',cardHeight>=82);wrap.dataset.columns=String(columns);}
 for(const record of view.rows){const tr=el(presentation?'article':'tr');tr.dataset.recordId=record.id;if(presentation)tr.setAttribute('role','listitem');const nextInfo=describeNext(record,{asOf});tr.className=(presentation?'key-card ':'')+'row-'+nextInfo.kind;
  const main=el(presentation?'div':'td',undefined,'product-cell'),open=action(short(record.products),()=>onChange({selected:record.id}),'record','record-'+record.id);open.dataset.recordId=record.id;open.setAttribute('aria-label','Details for '+record.id);open.title=record.id+' · '+record.status+'\n'+joined(record.products);main.append(open);
  const meta=el('div',undefined,'record-meta'),dot=el('span',undefined,'dot '+color(record.status));dot.title=record.status;dot.setAttribute('aria-label','State: '+record.status);meta.append(el('span',record.id,'submission-id'),dot,el('span',record.status,'record-state'));meta.title=record.id+' · '+record.status;main.append(meta);
  const context=el(presentation?'div':'td',undefined,'country');const country=el('span',short(record.countries),'country-value');country.title=joined(record.countries);const siteLabel=presentation&&record.sites.length>1?record.sites.length+' sites':short(record.sites),site=el('span',siteLabel,'site-value'+(presentation?' site-badge':''));site.title='Site: '+joined(record.sites);site.setAttribute('aria-label','Site: '+joined(record.sites));context.append(country,site);
  const milestone=el(presentation?'div':'td',undefined,'milestone');milestone.append(el('span',record.next,'next-label'),el('strong',nextInfo.missingTarget?'Date needed':record.next==='Check dates'?'Review dates':fmt(record.target),'next-date'));
  if(nextInfo.label)milestone.append(el('span',presentation&&nextInfo.missingTarget?'Missing target':nextInfo.label,'due-label '+nextInfo.kind));milestone.title=record.next+' · '+fmt(record.target)+' · '+nextInfo.label+(record.issues.length?' · Check '+record.issues.join(', '):'');
  if(presentation){main.append(context,meta);tr.append(main,milestone);wrap.append(tr);}else{tr.append(main,context);if(wide)for(const stage of ['Dispatch','Submission','Approval'])tr.append(milestoneCell(record,stage));tr.append(milestone);body.append(tr);}
 }
 if(!presentation)table.append(body);
 if(!view.rows.length){table.hidden=true;wrap.append(el('p',result.records.length?'No key submissions match these filters.':'No key submissions match ID, the selected dispatch requirement and the 2026 date rules.','empty'));}
 prev.disabled=view.page===0;next.disabled=view.page>=view.pages-1;prev.onclick=()=>onChange({page:view.page-1,selected:null});next.onclick=()=>onChange({page:view.page+1,selected:null});range.textContent=view.matches.length?((view.page*size+1)+'–'+(view.page*size+view.rows.length)+' of '+view.matches.length+' · Page '+(view.page+1)+' of '+view.pages):'0 matches';
 showDetails(root,view,state,onChange);
 return view;
}
