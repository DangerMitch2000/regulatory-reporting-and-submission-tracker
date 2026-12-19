import * as dispatchRequired from '../shared/dispatch-required.js';
const dispatch=dispatchRequired.default||dispatchRequired;
export const dispatchOptions=dispatch.options;
export const roles=['SubID','ROID','KeySubmission','BusinessUnit','Product','Country','Site','SubStatus','OriginalDispatch','LatestDispatch','ActualDispatch','LatestSubmission','ActualSubmission','LatestApproval','ActualApproval','DispatchRequired'];
export const dateRoles=roles.slice(8,15);
const clean=v=>String(v??'').trim();
export const isKey=v=>/^key submissions?$/.test(clean(v).toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' '));
export function day(v){if(v==null||v==='')return null;let y,m,d;if(v instanceof Date){if(!Number.isFinite(+v))return NaN;y=v.getUTCFullYear();m=v.getUTCMonth()+1;d=v.getUTCDate();}else {const s=clean(v),a=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);if(!a||s.includes('T')&&!Number.isFinite(Date.parse(s)))return NaN;[,y,m,d]=a.map(Number);}const n=Date.UTC(y,m-1,d),dt=new Date(n);return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?n:NaN;}
export function mapTable(table){const indices={},missing=[];for(const role of roles){const matches=(table?.columns||[]).flatMap((c,i)=>c.roles?.[role]?[i]:[]);if(matches.length>1)throw Error('Map only one column to '+role);if(matches.length)indices[role]=matches[0];}for(const k of ['SubID','KeySubmission','BusinessUnit'])if(indices[k]===undefined)missing.push(k);if(!dateRoles.some(k=>indices[k]!==undefined))missing.push('a dispatch, submission or approval date');return {missing,dispatchMapped:indices.DispatchRequired!==undefined,rows:(table?.rows||[]).map(row=>Object.fromEntries(roles.map(k=>[k,indices[k]===undefined?null:row[indices[k]]])))};}
export function collect(rows,{dispatchFilter='all',dispatchMapped=true}={}){
 const groups=new Map();let unidentified=0;for(const r of rows){const id=clean(r.SubID);if(!id){if(isKey(r.KeySubmission)&&clean(r.BusinessUnit).toUpperCase()==='ID')unidentified++;continue;}if(!groups.has(id))groups.set(id,[]);groups.get(id).push(r);}
 const records=[],excluded=[],undated=[],outside=[],qualifying=[];
 for(const [id,list]of groups){if(!list.some(r=>isKey(r.KeySubmission))||!list.some(r=>clean(r.BusinessUnit).toUpperCase()==='ID'))continue;const required=dispatch.resolve(list.map(r=>r.DispatchRequired),dispatchMapped);if(!dispatch.matches(required,dispatchFilter))continue;qualifying.push(id);
  const values=k=>[...new Set(list.map(r=>clean(r[k])).filter(Boolean))].sort();const dates={},issues=[];
  for(const k of dateRoles){const vals=list.map(r=>day(r[k])),valid=[...new Set(vals.filter(v=>v!==null&&Number.isFinite(v)))];const issue=vals.some(Number.isNaN)||valid.length>1;dates[k]={value:issue?null:valid[0]??null,issue};if(issue)issues.push(k);}
  let chosen,source;for(const k of ['ActualDispatch','LatestDispatch','OriginalDispatch']){if(dates[k].issue||dates[k].value!==null){chosen=dates[k];source=k;break;}}
  let alternativeScope=false;if(!chosen&&required.value===false){for(const k of ['ActualSubmission','LatestSubmission','ActualApproval','LatestApproval'])if(dates[k].issue||dates[k].value!==null){chosen=dates[k];source=k;alternativeScope=true;break;}}
  if(chosen?.issue){excluded.push({id,reason:'Conflicting or invalid '+source});continue;}if(!chosen){undated.push(id);continue;}if(new Date(chosen.value).getUTCFullYear()!==2026){outside.push(id);continue;}
  let next='Dispatch',target=dates.LatestDispatch.value??dates.OriginalDispatch.value,complete=false;
  if(required.value===false||dates.ActualDispatch.value!==null){next='Submission';target=dates.LatestSubmission.value;if(dates.ActualSubmission.value!==null){next='Approval';target=dates.LatestApproval.value;}}
  if(dates.ActualApproval.value!==null){next='Approved';target=dates.ActualApproval.value;complete=true;}
  if(dates.ActualDispatch.issue||dates.ActualSubmission.issue||dates.ActualApproval.issue){next='Check dates';target=null;complete=false;}
  if(next==='Dispatch'&&dates.LatestDispatch.issue)target=null;
  const statuses=values('SubStatus'),status=statuses.length===1?statuses[0]:statuses.length?'Multiple statuses':'Not provided';
  records.push({id,ros:values('ROID'),products:values('Product'),countries:values('Country'),sites:values('Site'),status,statuses,next,target,complete,dates,issues,scopeDate:chosen.value,scopeSource:source,alternativeScope,dispatchRequired:required});
 }
 records.sort((a,b)=>Number(a.complete)-Number(b.complete)||(a.target??Infinity)-(b.target??Infinity)||a.id.localeCompare(b.id));
 return {records,excluded,undated,outside,qualifying,unidentified};
}
const DAY=86400000;
export const stageOptions=Object.freeze([{key:'all',label:'All milestones'},{key:'dispatch',label:'Dispatch'},{key:'submission',label:'Submission'},{key:'approval',label:'Approval'},{key:'approved',label:'Approved'},{key:'review',label:'Check dates'}]);
export const attentionOptions=Object.freeze([{key:'all',label:'All'},{key:'overdue',label:'Overdue'},{key:'due30',label:'Due within 30 days'},{key:'approved',label:'Approved'},{key:'review',label:'Needs review'}]);
export const sortOptions=Object.freeze([{key:'next',label:'Next date: earliest first'},{key:'next-desc',label:'Next date: latest first'},{key:'id',label:'Submission ID'},{key:'product',label:'Product'},{key:'country',label:'Country'},{key:'status',label:'Submission state'}]);
export function referenceDay(now=new Date()){
 const date=now instanceof Date?now:new Date(now);
 if(!Number.isFinite(+date))throw Error('A valid current date is required.');
 return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-DAY;
}
export function describeNext(record,{now,asOf=referenceDay(now)}={}){
 if(!Number.isFinite(asOf))throw Error('A valid reference day is required.');
 const stage=({Dispatch:'dispatch',Submission:'submission',Approval:'approval',Approved:'approved','Check dates':'review'})[record.next]||'review';
 const pending=['dispatch','submission','approval'].includes(stage),approved=stage==='approved';
 const dated=Number.isFinite(record.target),days=dated?Math.round((record.target-asOf)/DAY):null;
 const overdue=pending&&dated&&days<0,due30=pending&&dated&&days>=0&&days<=30,missingTarget=pending&&!dated;
 const review=stage==='review'||!!record.issues?.length||record.dispatchRequired?.key==='review'||missingTarget;
 let kind,label;
 if(stage==='review'){kind='review';label='Check dates';}
 else if(approved){kind='approved';label='Approval recorded';}
 else if(missingTarget){kind='missing';label='Target not provided';}
 else if(overdue){kind='overdue';label=Math.abs(days)+' '+(days===-1?'day':'days')+' overdue';}
 else if(days===0){kind='due';label='Due on reference date';}
 else if(due30){kind='due';label='Due in '+days+' '+(days===1?'day':'days');}
 else {kind='upcoming';label='Upcoming';}
 return {stage,kind,label,days,overdue,due30,approved,review,missingTarget,asOf};
}
function selectedValues(value){return new Set((value instanceof Set?[...value]:Array.isArray(value)?value:value?[value]:[]).map(v=>clean(v).toLowerCase()).filter(v=>v&&v!=='all'));}
function matchesSelection(values,selected){return !selected.size||(values||[]).some(value=>selected.has(clean(value).toLowerCase()));}
function scopeRows(records,{query='',country='',site='',status='',stage='all'}={}){
 const q=clean(query).toLowerCase(),countries=selectedValues(country),sites=selectedValues(site),statuses=selectedValues(status),stages=selectedValues(stage);
 return records.filter(r=>[r.id,...r.ros,...r.products,...r.countries,...r.sites,r.status].join(' ').toLowerCase().includes(q)&&matchesSelection(r.countries,countries)&&matchesSelection(r.sites,sites)&&matchesSelection([r.status,...(r.statuses||[])],statuses)&&(!stages.size||stages.has(({Dispatch:'dispatch',Submission:'submission',Approval:'approval',Approved:'approved','Check dates':'review'})[r.next]||'review')));
}
function byAttention(records,attention,context){return ['overdue','due30','approved','review'].includes(attention)?records.filter(record=>describeNext(record,context)[attention]):records;}
export function filterRows(records,options={}){
 const context={asOf:options.asOf??referenceDay(options.now)};
 return byAttention(scopeRows(records,options),options.attention||'all',context);
}
export function summarizeRows(records,options={}){
 const context={asOf:options.asOf??referenceDay(options.now)},summary={total:records.length,overdue:0,due30:0,approved:0,review:0};
 for(const record of records){const next=describeNext(record,context);for(const key of ['overdue','due30','approved','review'])if(next[key])summary[key]++;}
 return summary;
}
export function sortRows(records,{sort='next',direction='asc'}={}){
 const descending=sort==='next-desc'||direction==='desc',field=sort==='next-desc'?'next':sort;
 const sign=descending?-1:1,compareText=(a,b)=>clean(a).localeCompare(clean(b),undefined,{sensitivity:'base'});
 return [...records].sort((a,b)=>{
  let value=0;
  if(field==='next'){
   value=Number(a.next==='Approved')-Number(b.next==='Approved');
   if(!value){const ad=Number.isFinite(a.target),bd=Number.isFinite(b.target);value=Number(!ad)-Number(!bd);if(!value&&ad&&bd)value=sign*(a.target-b.target);}
  }else if(field==='product')value=sign*compareText(a.products?.[0],b.products?.[0]);
  else if(field==='country')value=sign*compareText(a.countries?.[0],b.countries?.[0]);
  else if(field==='status')value=sign*compareText(a.status,b.status);
  else value=sign*compareText(a.id,b.id);
  return value||a.id.localeCompare(b.id);
 });
}
export function selectPage(records,options={}){
 const {page=0,size=10}=options,asOf=options.asOf??referenceDay(options.now),baseMatches=scopeRows(records,options);
 const summary=summarizeRows(baseMatches,{asOf}),matches=sortRows(byAttention(baseMatches,options.attention||'all',{asOf}),options);
 const pageSize=Number.isFinite(size)?Math.max(1,Math.floor(size)):10,pages=Math.max(1,Math.ceil(matches.length/pageSize));
 const index=Math.min(Math.max(0,Number.isFinite(page)?Math.floor(page):0),pages-1);
 return {matches,baseMatches,summary,asOf,page:index,pages,size:pageSize,rows:matches.slice(index*pageSize,(index+1)*pageSize)};
}

const executiveSites = new Set(['ABO','ADJ','ADK','AJG','ARDG','SCR']);
export function siteCode(value){
 const site=clean(value).toUpperCase().replace(/\s+/g,' ');
 return /^(?:ABBOTT DIAGNOSTICS SCARBOROUGH,? INC\.?|SCARBOROUGH|SCR\s*[-–·]\s*SCARBOROUGH)$/.test(site)?'SCR':site;
}

// The input is the full filtered list of distinct submissions, before pagination.
export function executiveSummary(records){
 const sites=new Map(),months=new Map();
 let approved=0,awaiting=0;
 for(const record of records){
  if(record.next==='Approved'){
   approved++;
   const month=new Date(record.target).toISOString().slice(0,7);
   months.set(month,(months.get(month)||0)+1);
  }else if(record.next==='Approval')awaiting++;
  const codes=new Set(record.sites.map(siteCode).filter(Boolean));
  if(codes.size!==1)continue;
  const [site]=codes;
  if(!executiveSites.has(site))continue;
  if(!sites.has(site))sites.set(site,{site,total:0,approved:0});
  const group=sites.get(site);
  group.total++;
  if(record.next==='Approved')group.approved++;
 }
 const peak=Math.max(0,...months.values());
 const peakMonths=[...months.keys()].filter(key=>months.get(key)===peak).sort();
 return {total:records.length,approved,awaiting,peak,peakMonths,
  sites:[...sites.values()].sort((a,b)=>b.total-a.total||a.site.localeCompare(b.site))};
}
