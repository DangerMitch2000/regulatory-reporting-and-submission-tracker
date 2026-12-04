import fields from './fields.json' with {type:'json'};
import dateFormat from './tracker/date-format.js';
import responses from './tracker/assessment-responses.js';
import dispatchFlags from './tracker/dispatch-required.js';
import {compare,filterRows,dueOrder} from './table-tools.mjs';
import {DEFAULT_EVENT_SUBTYPES,filterValue,selectionValues,buildEventIndex,eventSubtypeMatches,eventFilterOptions,eventContextsForRows,linkedSubmissionContext} from './event-context.mjs';
export {DEFAULT_EVENT_SUBTYPES,BLANK_EVENT_SUBTYPE,linkedSubmissionContext} from './event-context.mjs';
export const roles=fields.map(f=>f.name),names=Object.fromEntries(fields.map(f=>[f.name,f.displayName]));
export const dates=fields.filter(f=>f.description.startsWith('Date column')).map(f=>f.name);
export const text=v=>v==null?'':String(v).trim(),norm=v=>text(v).toLowerCase(),unique=v=>[...new Set(v.filter(x=>x!==null&&x!==undefined&&x!==''))];
const countryName=v=>text(v).replace(/\s+/g,' '),countryNorm=v=>countryName(v).toLocaleLowerCase('en');
const DAY=86400000,vals=(rs,f)=>unique(rs.map(r=>text(r[f]))),key=(...xs)=>JSON.stringify(xs);
const inactive=new Set(['inactive','archived','withdrawn','canceled','cancelled','deferred','cancelled state','inactive state']);
const approvedStates=new Set(['health authority approved','conditionally approved']);
const submittedStates=new Set(['completed','ha received','sent to health authority','rejected']);
export const GROUPINGS={change:{field:'ChangeID',state:'ChangeStatus',label:'Change ID',singular:'change',plural:'changes',created:'ChangeCreated'},event:{field:'EventName',state:'EventState',label:'Event',singular:'event',plural:'events',created:null},application:{field:'AppID',state:'AppStatus',label:'Application',singular:'application',plural:'applications',created:'AppCreated'},ro:{field:'ROID',state:'ROStatus',label:'RO',singular:'RO',plural:'ROs',created:'ROCreated'},submission:{field:'SubID',state:'SubStatus',label:'Submission',singular:'submission',plural:'submissions',created:'SubCreated'},registration:{field:'RegistrationID',state:'RegistrationState',label:'Registration',singular:'registration',plural:'registrations',created:null}};
const LEAF_GROUPINGS=new Set(['ro','submission','registration']);
const EMPTY_SELECTION=Object.freeze([]),TOP_FILTERS=['site','product','unit','region','country','status'];
export const DEFAULT_STATE={groupBy:'event',site:EMPTY_SELECTION,product:EMPTY_SELECTION,unit:EMPTY_SELECTION,region:EMPTY_SELECTION,country:EMPTY_SELECTION,status:EMPTY_SELECTION,catalogCodes:EMPTY_SELECTION,eventSubtypes:DEFAULT_EVENT_SUBTYPES,search:'',view:'attention',queue:'all',includeInactive:false,sort:'due',direction:'desc',columnFilters:{}};
/** Preserve display values while accepting the previous scalar filter state. */
export function topFilterValues(value){return unique((Array.isArray(value)?value:value instanceof Set?[...value]:value&&value!=='all'?[value]:[]).map(text).filter(Boolean));}
export function topFilterMapped(model,key){
 const fieldMap={site:['Manufacturer','RegistrationManufacturingSite'],product:['Product'],unit:['BusinessUnit'],region:['CommercialRegion'],country:model.groupBy==='change'?['Country','ExpectedResponseCountry','AssessmentCountry','RegistrationCountry']:model.groupBy==='registration'?['RegistrationCountry','Country']:['Country'],status:[model.grouping.state],catalogCodes:['CatalogNumber'],eventSubtypes:['EventSubtype']};
 return (fieldMap[key]||[]).some(field=>model.mapped.has(field));
}
export const MISSING_REGION='__not_recorded__';
export const regionValue=row=>text(row.CommercialRegion)||MISSING_REGION;
export const RECORD_FIELDS={change:'ChangeID',event:'EventName',application:'AppID',ro:'ROID',submission:'SubID',registration:'RegistrationID'};
export function recordCounts(rows){return Object.fromEntries(Object.entries(RECORD_FIELDS).map(([k,f])=>[k,vals(rows,f).length]));}
export function relatedItems(rows){
 const labels={application:'Apps',ro:'ROs',submission:'Subs',registration:'Regs'},longLabels={application:'Applications',ro:'ROs',submission:'Submissions',registration:'Registrations'};
 const ids=Object.fromEntries(Object.keys(labels).map(k=>[k,vals(rows,RECORD_FIELDS[k]).sort((a,b)=>compare(a,b,'asc'))]));
 const counts=Object.fromEntries(Object.entries(ids).map(([k,values])=>[k,values.length])),changeIDs=vals(rows,'ChangeID').sort((a,b)=>compare(a,b,'asc'));
 const label=Object.entries(labels).map(([k,label])=>counts[k]+' '+label).join(' · ');
 const detail=[...Object.entries(longLabels).map(([k,label])=>label+': '+(ids[k].join(', ')||'Not recorded')),'Change IDs: '+(changeIDs.join(', ')||'Not recorded')].join('\n');
 const search=[label,...Object.entries(longLabels).map(([k,label])=>counts[k]+' '+label),detail].join(' ');
 return {ids,counts,changeIDs,total:Object.values(counts).reduce((a,b)=>a+b,0),label,detail,search};
}
export function previousDay(now=new Date()) {const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return Date.UTC(+parts.year,+parts.month-1,+parts.day)-DAY;}
export function formatDate(value){return Number.isFinite(value)?dateFormat.format(value):'Not recorded';}
/** The two planning fields also use the verified day/month/year source format. */
export function parsePlanningDate(value){
 const input=text(value),match=input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/);
 if(!match)return dateFormat.parse(input);
 if(+match[4]>23||+match[5]>59||+match[6]>59)return NaN;
 // Delegate calendar validation to the strict existing parser. Discard the
 // verified time only after checking it: these business targets are dates.
 return dateFormat.parse(match[3]+'-'+match[2].padStart(2,'0')+'-'+match[1].padStart(2,'0'));
}
export function dateField(rs,f,asOf,actual=false){
 const raw=vals(rs,f);if(!raw.length)return {kind:'missing',value:null,label:'Not recorded',raw};
 const parser=['ChangePlannedImplementation','EventPlannedCompletion'].includes(f)?parsePlanningDate:dateFormat.parse,parsed=raw.map(v=>parser(v));
 if(parsed.some(v=>!Number.isFinite(v)))return {kind:'invalid',value:null,label:'Invalid / unrecognized date format',raw};
 if(parsed.some(v=>new Date(v).getUTCFullYear()>2100||new Date(v).getUTCFullYear()<1900))return {kind:'invalid',value:null,label:'Outside 1900–2100',raw};
 if(unique(parsed).length>1)return {kind:'conflict',value:null,label:'Conflicting dates',raw};
 if(actual&&parsed[0]>asOf)return {kind:'future',value:null,label:'After the as-of day',raw};
 return {kind:'dated',value:parsed[0],label:formatDate(parsed[0]),raw};
}
/** Keep both business dates explicit; fallback changes sorting, never the source meaning. */
export function planningDates(implementation,eventCompletion){
 const items=[['ChangePlannedImplementation','Change implementation',implementation],['EventPlannedCompletion','Event planned completion',eventCompletion]].map(([field,sourceLabel,date])=>{
  const d=date||{kind:'missing',value:null,label:'Not recorded',raw:[]};
  const values=unique((d.raw||[]).map(raw=>{const parsed=parsePlanningDate(raw),year=Number.isFinite(parsed)?new Date(parsed).getUTCFullYear():NaN;return year>=1900&&year<=2100?formatDate(parsed):raw;}));
  return {...d,field,sourceLabel,values};
 });
 const usable=items.find(item=>item.kind==='dated');
 return {items,value:usable?.value??null,field:usable?.field??null,search:items.map(item=>[item.sourceLabel,item.label,...item.values,...item.raw].join(' ')).join(' ')};
}
export function safeURL(v){try{const s=text(v);if(!s||/[\s\\\u0000-\u001f]/.test(s))return null;const u=new URL(s);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function mapTable(table){const mapped=new Map();for(const [i,c]of (table?.columns||[]).entries())for(const r of roles)if(c.roles?.[r]){if(mapped.has(r))throw Error('Map only one field to '+r);mapped.set(r,i);}const rows=(table?.rows||[]).map(v=>Object.fromEntries([...mapped].map(([r,i])=>[r,v[i] instanceof Date?(Number.isFinite(v[i].valueOf())?v[i].toISOString():'Invalid Date'):v[i]])));return {rows,mappedFields:[...mapped.keys()],missing:Object.values(GROUPINGS).some(g=>mapped.has(g.field))?[]:['ChangeID, EventName, AppID, ROID, SubID or RegistrationID']};}
function group(rs,field){const out=new Map();for(const r of rs){const id=text(r[field]);if(!id)continue;if(!out.has(id))out.set(id,[]);out.get(id).push(r);}return out;}
function scalar(rs,f){const values=vals(rs,f),normalized=unique(values.map(norm));return {values,value:normalized.length===1?normalized[0]:'',label:values.join(' / ')||'Not recorded',conflict:normalized.length>1};}
// Country display labels must not turn equivalent source spellings into a new country key.
function countryScalar(rs,f){const values=unique(rs.map(r=>countryName(r[f]))),normalized=unique(values.map(countryNorm));return {values,value:normalized.length===1?normalized[0]:'',label:(normalized.length===1?values[0]:values.join(' / '))||'Not recorded',conflict:normalized.length>1};}
function target(rs,latest,original,asOf){const d=dateField(rs,latest,asOf);return {...(d.kind==='missing'?dateField(rs,original,asOf):d),field:d.kind==='missing'?original:latest};}
function submission(id,rs,model){
 const {asOf}=model,issues=[],add=s=>{if(!issues.includes(s))issues.push(s);};
 const s=scalar(rs,'SubStatus'),ro=scalar(rs,'ROStatus'),app=scalar(rs,'AppStatus'),country=countryScalar(rs,'Country');
 for(const [label,x]of [['Submission state',s],['RO state',ro],['Application state',app]])if(x.conflict)add(label+' has conflicting values');
 if(country.conflict||!country.value)add('Submission country missing or conflicting');
 if(vals(rs,'ROID').length>1||vals(rs,'AppID').length>1)add('Submission links to conflicting applications or ROs');
 const incompletePath=LEAF_GROUPINGS.has(model.groupBy)&&(vals(rs,'ROID').length!==1||vals(rs,'AppID').length!==1||!rs.some(r=>text(r.ROID)&&text(r.AppID)));
 if(incompletePath)add('Submission application / RO path is missing or conflicting');
 const missingOwnState=model.groupBy==='submission'&&!s.value&&!s.conflict||model.groupBy==='ro'&&!ro.value&&!ro.conflict;
 if(missingOwnState)add((model.groupBy==='ro'?'RO':'Submission')+' state not recorded');
 const flag=dispatchFlags.resolve(rs.map(r=>r.DispatchRequired),model.mapped.has('DispatchRequired'));
 const actual={dispatch:dateField(rs,'ActualDispatch',asOf,true),submission:dateField(rs,'ActualSubmission',asOf,true),approval:dateField(rs,'ActualApproval',asOf,true)};
 const plans={dispatch:target(rs,'LatestDispatch','OriginalDispatch',asOf),submission:target(rs,'LatestSubmission','OriginalSubmission',asOf),approval:target(rs,'LatestApproval','OriginalApproval',asOf)};
 for(const [name,d]of Object.entries(actual))if(!['dated','missing'].includes(d.kind))add('Actual '+name+': '+d.label);
 for(const [name,d]of Object.entries(plans))if(!['dated','missing'].includes(d.kind))add('Planned '+name+': '+d.label);
 for(const [a,b]of [['dispatch','submission'],['submission','approval']])if(actual[a].kind==='dated'&&actual[b].kind==='dated'&&actual[a].value>actual[b].value)add('Actual '+a+' is later than actual '+b);
 const regIDs=vals(rs,'RegistrationID'),regEvidence=[];
 for(const rid of regIDs){const rr=model.registrations.get(rid)||[],state=scalar(rr,'RegistrationState'),rc=countryScalar(rr,'RegistrationCountry'),rro=vals(rr,'ROID');
  if(state.conflict){add('Registration '+rid+' has conflicting states');continue;}
  if(!['approved','conditionally approved'].includes(state.value))continue;
  if(rc.conflict||(rc.value&&country.value&&rc.value!==country.value)){add('Registration '+rid+' country does not match submission');continue;}
  if(rro.length!==1||!vals(rs,'ROID').includes(rro[0])){add('Registration '+rid+' needs RO link review');continue;}
  const ids=vals(rr,'SubID');if(ids.length!==1||ids[0]!==id){add('Registration '+rid+' has an ambiguous submission link');continue;}
  regEvidence.push(rid);
 }
 const excluded=[s.value,ro.value,app.value].some(v=>inactive.has(v));
 const linkIssue=model.groupBy==='change'&&rs.some(r=>text(r.ChangeQMS)&&text(r.EventQMS)&&norm(r.ChangeQMS)!==norm(r.EventQMS));if(linkIssue)add('Change and event QMS references do not match');
 const ambiguous=s.conflict||ro.conflict||app.conflict||country.conflict||!country.value||vals(rs,'ROID').length>1||vals(rs,'AppID').length>1||linkIssue||incompletePath||missingOwnState;
 const approved=!ambiguous&&(actual.approval.kind==='dated'||approvedStates.has(ro.value)||regEvidence.length>0);
 const sent=!ambiguous&&(approved||actual.submission.kind==='dated'||submittedStates.has(s.value));
 const rejected=s.value==='rejected'||ro.value==='rejected';
 let stage='review',due=null,action='Review source data',evidence='';
 if(excluded){stage='excluded';action='Review inactive / withdrawn record';}
 else if(ambiguous){action='Resolve record links or country';}
 else if(rejected&&!approved){stage='rejected';action='Review health authority rejection';add('Health authority rejection requires follow-up');}
 else if(approved){stage='complete';action='Country approval evidence recorded';evidence=actual.approval.kind==='dated'?'Actual approval '+actual.approval.label:approvedStates.has(ro.value)?'RO state: '+ro.label:'Registration approved: '+regEvidence.join(', ');}
 else if(sent){stage='approval';due=plans.approval.value;action='Follow up authority approval';evidence=actual.submission.kind==='dated'?'Actual submission '+actual.submission.label:'Submission state: '+s.label;if(!Number.isFinite(due))add('Approval target not recorded or unusable');}
 else if(actual.submission.kind!=='missing'||actual.approval.kind!=='missing'){action='Review actual milestone dates';}
 else if(actual.dispatch.kind==='dated'||flag.value===false){stage='submission';due=plans.submission.value;action='Submit to health authority';evidence=actual.dispatch.kind==='dated'?'Internal dispatch '+actual.dispatch.label:'Dispatch explicitly not required';if(!Number.isFinite(due))add('Submission target not recorded or unusable');}
 else if(actual.dispatch.kind!=='missing'){action='Review actual dispatch date';}
 else if(flag.value===true){stage='dispatch';due=plans.dispatch.value;action='Complete internal dispatch';evidence='Dispatch required; no actual dispatch date';if(!Number.isFinite(due))add('Dispatch target not recorded or unusable');}
 else {action='Confirm dispatch requirement';add('Dispatch required: '+flag.label);}
 const overdue=Number.isFinite(due)&&due<asOf,daysLate=overdue?Math.round((asOf-due)/DAY):0;
 return {id,rows:rs,state:s.label,roState:ro.label,appState:app.label,country:country.value,countryLabel:country.label,flag,actual,plans,stage,due,overdue,daysLate,action,evidence,issues,excluded,approved,sent,regEvidence};
}
function makeCountry(name){return {key:countryNorm(name)||'?',name:countryName(name)||'Country not recorded',requirements:[],submissions:[],roItems:[],registrationItems:[],roIDs:[],rows:[],issues:[],pending:false};}
function roWithoutSubmission(id,rows,model){
 const ro=scalar(rows,'ROStatus'),app=scalar(rows,'AppStatus'),country=countryScalar(rows,'Country'),issues=[];
 if(ro.conflict||app.conflict||country.conflict||!country.value||vals(rows,'AppID').length!==1)issues.push('RO country, application link or state needs review');
 const excluded=inactive.has(ro.value)||inactive.has(app.value),approved=!excluded&&!issues.length&&approvedStates.has(ro.value);
 if(!approved&&!excluded)issues.push('No linked submission delivered for RO '+id);
 return {id,state:ro.label,country:country.value,countryLabel:country.label,approved,excluded,sent:approved,stage:excluded?'excluded':approved?'complete':'review',action:excluded?'Inactive / withdrawn RO':approved?'Country approval evidence recorded':'Review RO without a linked submission',evidence:approved?'RO state: '+ro.label:'RO '+id,issues,overdue:false,daysLate:0,due:null};
}
/** Registrations have their own approval state; linked filing progress is context. */
function registrationRecord(id,rs,model){
 const state=scalar(rs,'RegistrationState'),ownCountry=countryScalar(rs,'RegistrationCountry'),country=ownCountry.values.length?ownCountry:countryScalar(rs,'Country'),issues=[],linkIssues=[];
 if(state.conflict)issues.push('Registration has conflicting states');
 if(!state.value&&!state.conflict)issues.push('Registration state not recorded');
 if(country.conflict||!country.value)issues.push('Registration country missing or conflicting');
 const apps=vals(rs,'AppID'),ros=vals(rs,'ROID'),subs=vals(rs,'SubID');
 const path=apps.length===1&&ros.length===1&&subs.length===1&&rs.some(r=>text(r.AppID)&&text(r.ROID)&&text(r.SubID));
 if(!path)linkIssues.push('Registration application / RO / submission path is missing or conflicting');
 const linkedSubmission=path?model.submissions.get(subs[0]):null;
 if(linkedSubmission?.issues.length)linkIssues.push('Linked submission needs review: '+linkedSubmission.issues.join('; '));
 const linkedCountry=countryScalar(rs,'Country');
 if(ownCountry.value&&linkedCountry.value&&ownCountry.value!==linkedCountry.value)linkIssues.push('Registration country differs from the linked application country');
 if(linkedSubmission?.excluded)linkIssues.push('Linked submission or upstream record is inactive / withdrawn');
 const excluded=inactive.has(state.value),approved=!excluded&&!state.conflict&&['approved','conditionally approved'].includes(state.value);
 let stage='review',due=null,action='Review registration state and linked evidence',evidence='Registration state: '+state.label;
 if(excluded){stage='excluded';action='Review inactive / withdrawn registration';}
 else if(approved){stage='complete';action='Registration approval evidence recorded';}
 else if(!issues.length&&!linkIssues.length&&linkedSubmission){
  if(linkedSubmission.approved){action='Review registration state after linked approval';linkIssues.push('Linked filing has approval evidence but the registration is not in an approved state');}
  else {stage=linkedSubmission.stage;due=linkedSubmission.due;action=linkedSubmission.action;evidence='Linked submission '+linkedSubmission.id+': '+linkedSubmission.evidence;}
 }
 const overdue=Number.isFinite(due)&&due<model.asOf;
 return {id,rows:rs,state:state.label,country:country.value,countryLabel:country.label,countryField:ownCountry.values.length?'RegistrationCountry':'Country',approved,excluded,sent:approved,stage,due,action,evidence,issues,linkIssues,overdue,daysLate:overdue?Math.round((model.asOf-due)/DAY):0,linkedSubmission,dates:{start:dateField(rs,'RegistrationStart',model.asOf),end:dateField(rs,'RegistrationEnd',model.asOf)}};
}
function finishCountry(c,change,model){
 const allSubs=[...c.submissions,...c.roItems,...c.registrationItems];let usable=allSubs.filter(s=>!s.excluded);
 c.excluded=allSubs.length>0?!usable.length:c.rows.length>0&&c.rows.every(r=>model.rowExcluded.get(r));
 c.pending=c.requirements.some(e=>e.hasExpected&&!e.returned&&!e.issue);
 if(c.pending)usable=usable.filter(s=>!c.roItems.includes(s)||s.stage!=='review'||s.issues.some(i=>!i.startsWith('No linked submission delivered')));
 for(const e of c.requirements)if(e.issue)c.issues.push(e.issue);
 if(c.key==='?')c.issues.push('Country not recorded');
 if(!usable.length&&!c.pending&&!c.excluded)c.issues.push('No linked submission delivered for this country');
 const pending=c.requirements.filter(e=>e.hasExpected&&!e.returned&&!e.issue).map(e=>({...e,due:dateField(e.records,'ChangeResponseDue',model.asOf)}));
 if(pending.some(e=>e.due.kind!=='dated'))c.issues.push('Assessment response due date missing or unusable');
 if(c.pending&&usable.some(s=>s.sent||s.approved))c.issues.push('Submission evidence exists but expected assessment response is missing');
 c.complete=usable.length>0&&usable.every(s=>s.approved)&&!c.pending&&!c.issues.length&&!usable.some(s=>s.issues.length);
 c.candidates=usable.map(s=>({stage:s.stage,due:s.due,action:s.action,overdue:s.overdue,daysLate:s.daysLate,issues:s.issues,...(c.registrationItems.includes(s)?{registration:s}:c.roItems.includes(s)?{ro:s}:{sub:s}),evidence:s.evidence}));
 for(const e of pending)c.candidates.push({stage:'assessment',due:e.due.value,action:'Follow up assessment response',overdue:e.due.value!==null&&e.due.value<model.asOf,daysLate:e.due.value!==null?Math.max(0,Math.round((model.asOf-e.due.value)/DAY)):0,issues:[],evidence:'Expected response '+(e.expectedID||e.country)+' for '+e.change+' has not been matched'});
 if(c.issues.length)c.candidates.push({stage:'review',due:null,action:c.issues[0],overdue:false,daysLate:0,issues:c.issues,evidence:''});
 if(!c.candidates.length){const record=c.excluded&&c.registrationItems.length===1?{registration:c.registrationItems[0]}:c.excluded&&c.roItems.length===1?{ro:c.roItems[0]}:{};c.candidates.push({stage:c.excluded?'excluded':'review',due:null,action:c.excluded?'Inactive / withdrawn work':'Review source links',issues:c.issues,overdue:false,daysLate:0,...record});}
 c.issues=unique([...c.issues,...usable.flatMap(s=>s.issues)]);
 c.attention=c.issues.length>0||c.candidates.some(x=>x.overdue||x.stage==='rejected');
 c.requirementIDs=unique(c.requirements.map(e=>e.expectedID));return c;
}
export function analyze(rows,options={}){
 const groupBy=GROUPINGS[options.groupBy]?options.groupBy:'change',grouping=GROUPINGS[groupBy];
 const asOf=options.asOf??previousDay(),mapped=new Set(options.mappedFields||roles),model={asOf,mapped,rows,groupBy,grouping,missing:[],changes:[],submissions:new Map(),registrations:group(rows,'RegistrationID'),eventIndex:buildEventIndex(rows)};
 for(const [id,rs]of group(rows,'SubID'))model.submissions.set(id,submission(id,rs,model));
 model.registrationRecords=groupBy==='registration'?new Map([...model.registrations].map(([id,rs])=>[id,registrationRecord(id,rs,model)])):new Map();
 const roGroups=group(rows,'ROID'),roRecords=new Map([...roGroups].map(([id,rs])=>[id,roWithoutSubmission(id,rs,model)])),appStates=new Map([...group(rows,'AppID')].map(([id,rs])=>[id,scalar(rs,'AppStatus')]));
 // Exclusion belongs to the canonical record. Filtering individual membership
 // rows would hide the inactive side of a conflicting state from the diagram.
 model.rowExcluded=new Map(rows.map(r=>{const sub=model.submissions.get(text(r.SubID)),ro=roRecords.get(text(r.ROID)),app=appStates.get(text(r.AppID)),registration=model.registrationRecords.get(text(r.RegistrationID));return [r,groupBy==='registration'&&registration?registration.excluded:sub?sub.excluded:ro?ro.excluded:inactive.has(app?app.value:norm(r.AppStatus))];}));
 for(const [id,rs]of group(rows,grouping.field)){
  const status=scalar(rs,grouping.state),change={id,groupBy,grouping,rows:rs,status:status.label,statusKey:status.value,closed:['closed','canceled','cancelled','closed state','cancelled state','inactive state','inactive','archived','withdrawn',...(!LEAF_GROUPINGS.has(groupBy)?['completed']:[])].includes(status.value),issues:[],countries:[],project:vals(rs,'ChangeProjectID'),qms:vals(rs,groupBy==='change'?'ChangeQMS':'EventQMS'),products:vals(rs,'Product'),sites:unique([...vals(rs,'Manufacturer'),...vals(rs,'RegistrationManufacturingSite')]),units:vals(rs,'BusinessUnit'),implementation:dateField(rs,'ChangePlannedImplementation',asOf),eventCompletion:dateField(rs,'EventPlannedCompletion',asOf),created:dateField(rs,grouping.created,asOf)};
  change.planningDates=planningDates(change.implementation,change.eventCompletion);
  if(status.conflict)change.issues.push('Conflicting '+grouping.singular+' states');
  const countries=new Map(),countryNamesByRow=new Map(),get=name=>{const k=countryNorm(name)||'?';if(!countries.has(k))countries.set(k,makeCountry(name));return countries.get(k);},assign=(r,c)=>{c.rows.push(r);countryNamesByRow.set(r,c.key==='?'?'':c.name);};
  if(groupBy==='registration'){
   const registration=model.registrationRecords.get(id),c=get(registration.country?registration.countryLabel:'');change.registration=registration;change.issues.push(...registration.linkIssues);c.registrationItems.push(registration);for(const r of rs)assign(r,c);
  }else{
  for(const [sid,subRows] of group(rs,'SubID')){const sub=model.submissions.get(sid),c=get(sub.country?sub.countryLabel:'');c.submissions.push(sub);for(const r of subRows)assign(r,c);}
  for(const [rid,rr]of group(rs,'ROID')){
   const ro=roRecords.get(rid),subIDs=vals(rr,'SubID');
   if(!subIDs.length){const c=get(ro.country?ro.countryLabel:'');c.roIDs.push(rid);c.roItems.push(ro);for(const r of rr)assign(r,c);continue;}
   // The RO follows its canonical filing country. Re-reading only this parent's
   // partial membership rows could create a second, falsely certain country.
   const buckets=new Map();for(const id of subIDs){const sub=model.submissions.get(id),c=get(sub.country?sub.countryLabel:'');buckets.set(c.key,c);if(!c.roIDs.includes(rid))c.roIDs.push(rid);}
   for(const r of rr)if(!text(r.SubID)){const c=buckets.size===1?[...buckets.values()][0]:buckets.get(countryNorm(r.Country))||get('');if(!c.roIDs.includes(rid))c.roIDs.push(rid);assign(r,c);}
  }
  for(const r of rs)if(!text(r.SubID)&&!text(r.ROID)){const name=text(r.Country)||(groupBy==='change'?(text(r.ExpectedResponseCountry)||text(r.AssessmentCountry)||text(r.RegistrationCountry)):'');assign(r,get(name));}
  }
  // Keep the original rows intact for source Details while exposing the same
  // country assignment to scoping and the interactive relationship diagram.
  change.countryForRow=r=>countryNamesByRow.get(r)??'';
  for(const e0 of LEAF_GROUPINGS.has(groupBy)?[]:responses.resolve(rs)){const e={...e0,countryKey:countryNorm(e0.countryKey)};if(groupBy!=='change'&&!countries.has(e.countryKey))continue;const responseCountries=unique(e.responses.map(r=>countryNorm(r.AssessmentCountry)).filter(Boolean));if(e.returned&&responseCountries.some(n=>n!==e.countryKey)){e.issue='Response country conflicts with expected country';e.returned=false;}const c=get(e.countryKey?e.country:'');c.requirements.push(e);}
  if(!countries.size)get('');
  const expectedCount=scalar(rs,'ChangeResponseCount');const n=Number(expectedCount.value);
  if(!LEAF_GROUPINGS.has(groupBy)&&(expectedCount.conflict||expectedCount.value&&(!Number.isInteger(n)||n<0)))change.issues.push('Invalid / conflicting source response count');
  change.countries=[...countries.values()].map(c=>finishCountry(c,change,model));
  if(change.closed&&change.countries.some(c=>!c.complete&&!c.excluded))change.issues.push('Source '+grouping.singular+' is closed / inactive but linked country work is incomplete');
  model.changes.push(change);
 }
 model.missing=rows.filter(r=>!text(r[grouping.field]));
 model.coverage=recordCounts(rows);
 model.missingApplications=vals(model.missing,'AppID').length;
 const countryOptions=new Map();for(const c of model.changes)for(const country of c.countries)if(!countryOptions.has(country.key))countryOptions.set(country.key,country.name);
 model.options={sites:unique(model.changes.flatMap(c=>c.sites)).sort(),products:unique(model.changes.flatMap(c=>c.products)).sort(),units:unique(model.changes.flatMap(c=>c.units)).sort(),regions:unique(model.changes.flatMap(c=>c.rows.map(regionValue))).sort(),countries:[...countryOptions.values()].sort(),statuses:unique(model.changes.map(c=>c.status)).sort(),...eventFilterOptions(rows,model.eventIndex,{catalogMapped:mapped.has('CatalogNumber'),subtypeMapped:mapped.has('EventSubtype')})};return model;
}
export const queueDefinitions=[['assessment','Awaiting assessment'],['dispatch','Overdue internal dispatch'],['submission','Overdue authority submission'],['approval','Awaiting approval']];
export const mainColumns=[
 {key:'record',value:c=>c.id,search:c=>[c.id,...c.products,...c.sites,c.status,...c.project,...c.qms,...(c.eventDescriptions||[]),...(c.eventQMS||[]),...(c.catalogCodes||[])].join(' ')},
 {key:'description',value:c=>(c.eventDescriptions||[]).join(' · '),search:c=>(c.eventDescriptions||[]).join(' ')},
 {key:'qms',value:c=>(c.eventQMS||[]).join(' · '),search:c=>(c.eventQMS||[]).join(' ')},
 {key:'progress',value:c=>c.total?c.done/c.total:null,search:c=>`${c.done}/${c.total} ${c.done} / ${c.total} ${c.countries.map(x=>x.name).join(' ')}`},
 {key:'due',value:c=>c.next?.due??null,search:c=>c.next?.due!=null?formatDate(c.next.due)+(c.next.overdue?' overdue '+c.next.daysLate+' days':' upcoming'):'Not recorded'},
 {key:'action',value:c=>c.next?.action||'',search:c=>[c.next?.action,c.next?.country,...c.issues].join(' ')},
 {key:'related',value:c=>c.related.total,search:c=>c.related.search},
 {key:'implementation',value:c=>c.planningDates.value,search:c=>c.planningDates.search}
];
function queueMatch(c,q){if(q==='assessment')return c.pending&&!c.excluded;return c.candidates.some(x=>x.stage===q&&(['dispatch','submission'].includes(q)?x.overdue:true));}
/** Select event memberships while retaining canonical record date/state evidence. */
function subtypeScope(change,model,selected){
 if(!model.mapped.has('EventSubtype')||!selected.size)return change;
 const rows=change.rows.filter(row=>eventSubtypeMatches(row,model.eventIndex,selected));
 if(!rows.length)return null;if(rows.length===change.rows.length)return change;
 const accepted=new Set(rows),requirements=(LEAF_GROUPINGS.has(model.groupBy)?[]:responses.resolve(rows)).map(e0=>{const e={...e0,countryKey:countryNorm(e0.countryKey)};const responseCountries=unique(e.responses.map(r=>countryNorm(r.AssessmentCountry)).filter(Boolean));if(e.returned&&responseCountries.some(n=>n!==e.countryKey)){e.issue='Response country conflicts with expected country';e.returned=false;}return e;});
 const scoped={...change,rows,project:vals(rows,'ChangeProjectID'),qms:vals(rows,change.groupBy==='change'?'ChangeQMS':'EventQMS'),products:vals(rows,'Product'),sites:unique([...vals(rows,'Manufacturer'),...vals(rows,'RegistrationManufacturingSite')]),units:vals(rows,'BusinessUnit'),implementation:dateField(rows,'ChangePlannedImplementation',model.asOf),eventCompletion:dateField(rows,'EventPlannedCompletion',model.asOf)};
 scoped.planningDates=planningDates(scoped.implementation,scoped.eventCompletion);
 scoped.countries=change.countries.map(country=>{
  const membership=country.rows.filter(row=>accepted.has(row)),reqs=requirements.filter(e=>(e.countryKey||'?')===country.key);
  if(!membership.length&&!reqs.length)return null;
  const subIDs=new Set(vals(membership,'SubID')),roIDs=new Set(vals(membership,'ROID')),regIDs=new Set(vals(membership,'RegistrationID'));
  return finishCountry({...makeCountry(country.name),key:country.key,rows:membership,requirements:reqs,submissions:country.submissions.filter(s=>subIDs.has(s.id)),roItems:country.roItems.filter(ro=>roIDs.has(ro.id)),registrationItems:country.registrationItems.filter(reg=>regIDs.has(reg.id)),roIDs:[...roIDs]},scoped,model);
 }).filter(Boolean);
 return scoped;
}
function regionCountry(country,change,model,regions){
 if(!regions.size)return country;
 const rows=country.rows.filter(r=>regions.has(regionValue(r)));if(!rows.length)return null;
 const subIDs=new Set(vals(rows,'SubID')),roIDs=new Set(vals(rows,'ROID')),regIDs=new Set(vals(rows,'RegistrationID'));
 // Keep canonical evidence from all delivered rows. Region selects memberships,
 // not which state/date values are allowed to resolve the record.
 return finishCountry({...makeCountry(country.name),key:country.key,rows,requirements:country.requirements,submissions:country.submissions.filter(s=>subIDs.has(s.id)),roItems:country.roItems.filter(r=>roIDs.has(r.id)),registrationItems:country.registrationItems.filter(reg=>regIDs.has(reg.id)),roIDs:[...roIDs]},change,model);
}
function scopedRecordRows(change,countries,model,state,regions){
 const countryKeys=new Set(countries.map(x=>x.key));
 return change.rows.filter(r=>(!regions.size||regions.has(regionValue(r)))&&countryKeys.has(countryNorm(change.countryForRow(r))||'?')&&(state.includeInactive||!model.rowExcluded.get(r)));
}
// Search the delivered identity/context within the current country and region
// scope. A match selects the whole parent; it never trims its country evidence.
const SEARCH_FIELDS=['ChangeID','EventName','AppID','ROID','SubID','RegistrationID','RegistrationNumber','Product','Manufacturer','RegistrationManufacturingSite','CatalogNumber','RegistrationSKU','BusinessUnit','CommercialRegion','ChangeProjectID','ChangeQMS','EventQMS','EventDescription','EventSubtype','ChangeStatus','EventState','AppStatus','ROStatus','SubStatus','RegistrationState'];
const searchText=value=>norm(value).replace(/\s+/g,' ');
function searchMatches(change,terms,model){
 if(!terms.length)return true;
 // Source rows remain stable between filter/typing operations. Each analyze()
 // creates a new model, so refreshing in-place rows cannot reuse stale text.
 const cache=model.searchRows||(model.searchRows=new WeakMap());
 const values=[searchText(change.id),searchText(change.status),...(change.eventContexts||[]).flatMap(event=>[event.id,...event.descriptions,...event.qms,...event.subtypes].map(searchText)),...change.countries.map(c=>searchText(c.name)),...change.scopedRows.map(row=>{
  if(!cache.has(row))cache.set(row,SEARCH_FIELDS.filter(field=>!LEAF_GROUPINGS.has(model.groupBy)||!['EventDescription','EventQMS'].includes(field)).map(field=>searchText(row[field])).filter(Boolean).join('\n'));
  return cache.get(row);
 })];
 return terms.every(term=>values.some(value=>value.includes(term)));
}
export function derive(model,state={}){
 state={...DEFAULT_STATE,...state};
 for(const field of TOP_FILTERS)state[field]=topFilterValues(state[field]);
 const selections=Object.fromEntries(TOP_FILTERS.map(field=>[field,new Set(topFilterMapped(model,field)?state[field].map(value=>field==='country'?countryNorm(value):value):[])]));
 const siteFields=['Manufacturer','RegistrationManufacturingSite'].filter(field=>model.mapped.has(field));
 const subtypes=new Set(selectionValues(state.eventSubtypes)),catalogs=new Set(model.mapped.has('CatalogNumber')?selectionValues(state.catalogCodes):[]);
 const searchTerms=unique(searchText(state.search).split(' ').filter(Boolean));
 const matched=model.changes.map(c=>subtypeScope(c,model,subtypes)).filter(c=>c&&(!selections.status.size||selections.status.has(c.status))&&c.rows.some(r=>(!selections.site.size||siteFields.some(field=>selections.site.has(text(r[field]))))&&(!selections.product.size||selections.product.has(text(r.Product)))&&(!selections.unit.size||selections.unit.has(text(r.BusinessUnit)))&&(!catalogs.size||catalogs.has(filterValue(r.CatalogNumber)))));
 const changes=filterRows(matched.map(c=>{
  const countries=c.countries.map(x=>regionCountry(x,c,model,selections.region)).filter(x=>x&&(!selections.country.size||selections.country.has(countryNorm(x.name)))&&(state.includeInactive||!x.excluded));
  const eligible=!c.closed||state.includeInactive,flags=Object.fromEntries(queueDefinitions.map(([k])=>[k,eligible&&countries.some(x=>queueMatch(x,k))]));
  const candidates=countries.flatMap(x=>x.candidates.map(a=>({...a,country:x.name,countryKey:x.key}))).filter(a=>state.queue==='all'||a.stage===state.queue);
  candidates.sort((a,b)=>dueOrder(a,b,state.sort==='due'?state.direction:'desc'));
  const next=candidates.find(x=>!['complete','excluded'].includes(x.stage))||candidates[0]||null;
  const attention=c.issues.length>0||countries.some(x=>x.attention),done=countries.filter(x=>x.complete).length;
  const scopedRows=scopedRecordRows(c,countries,model,state,selections.region),related=relatedItems(scopedRows),eventContexts=eventContextsForRows(scopedRows,model.eventIndex,model.groupBy),eventQMS=unique(eventContexts.flatMap(event=>event.qms));
  return {...c,...(LEAF_GROUPINGS.has(model.groupBy)?{qms:eventQMS}:{}),countries,flags,next,attention,done,total:countries.length,scopedRows,related,eventContexts,eventDescriptions:unique(eventContexts.flatMap(event=>event.descriptions)),eventQMS,eventSubtypes:unique(eventContexts.flatMap(event=>event.subtypes)),catalogCodes:vals(scopedRows,'CatalogNumber'),scopeNote:'Country progress for the matching '+model.grouping.singular};
 }).filter(c=>c.total>0&&searchMatches(c,searchTerms,model)),mainColumns,state.columnFilters);
 const counts=Object.fromEntries(queueDefinitions.map(([k])=>[k,changes.filter(c=>c.flags[k]).length]));
 const shown=changes.filter(c=>(state.view==='all'||c.attention)&&(state.queue==='all'||c.flags[state.queue]));
 const column=mainColumns.find(c=>c.key===state.sort)||mainColumns.find(c=>c.key==='due');
 shown.sort((a,b)=>(state.sort==='due'?dueOrder(a.next||{due:null},b.next||{due:null},state.direction):compare(column.value(a),column.value(b),state.direction))||a.id.localeCompare(b.id));
 const countRows=shown.flatMap(c=>c.scopedRows);
 return {changes,shown,counts,attention:changes.filter(c=>c.attention).length,active:changes.filter(c=>!c.closed).length,closed:changes.filter(c=>c.closed).length,visibleCoverage:recordCounts(countRows),missing:model.missing,options:model.options,state};
}
const csvCell=v=>'"'+(/^[=+@\-\t\r]/.test(text(v))?"'":'')+String(v??'').replaceAll('"','""')+'"';
export function toCsv(changes,groupBy=changes[0]?.groupBy||'change'){
 const grouping=GROUPINGS[groupBy]||GROUPINGS.change,header=[groupBy==='change'?'Change ID':grouping.label+' ID',grouping.label+' state','Country','Stage','Next action','Due date','Days overdue','Submission ID','Submission state','RO ID','Evidence','Review notes','Commercial regions','Planned implementation date','Related items','Linked Change IDs','Related application IDs','Related RO IDs','Related submission IDs','Related registration IDs','Event planned completion date','Event IDs','Event subtypes','Event descriptions','Event QMS references','Catalog codes'],lines=[header];
 for(const c of changes){
  const related=c.related||relatedItems(c.rows||[]),regions=unique((c.scopedRows||c.rows||[]).map(regionValue)).map(r=>r===MISSING_REGION?'Not recorded':r).join('; '),extra=[regions,c.implementation?.label||'Not recorded',related.label,related.changeIDs.join('; '),...['application','ro','submission','registration'].map(k=>related.ids[k].join('; '))];
  for(const co of c.countries)for(const a of co.candidates){
   // Export filing descriptions only through the same complete, country-scoped
   // paths used by submission Details, not through a shared application alone.
   const context=a.sub?linkedSubmissionContext({...c,scopedRows:co.rows},a.sub.id):(c.eventContexts||[]).filter(event=>co.rows.some(row=>text(row.EventName)===event.id));
   const eventFields=[context.map(event=>event.id).join('; '),...['subtypes','descriptions','qms'].map(field=>unique(context.flatMap(event=>event[field])).join('; ')),(c.catalogCodes||[]).join('; ')];
   lines.push([c.id,c.status,co.name,a.stage,a.action,a.due===null?'':formatDate(a.due),a.daysLate,a.sub?.id||'',a.sub?.state||'',a.ro?.id||'',a.evidence||'',[...c.issues,...co.issues].join('; '),...extra,c.eventCompletion?.label||'Not recorded',...eventFields]);
  }
 }
 return lines.map(r=>r.map(csvCell).join(',')).join('\r\n');
}
