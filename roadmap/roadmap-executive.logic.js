// Completed LM dispatches follow the actual dispatch month. Only open work
// uses the planned month. Never infer a dispatch from a downstream milestone.
const calendarDay = 86400000;
export const executiveGraceDays = 7;
export const executiveCategories = [
 {key:'completed',label:'Completed',color:'#23845b'},
 {key:'late-in-progress',label:'Late – In Progress',color:'#c36a12'},
 {key:'in-progress',label:'In Progress',color:'#2875d9'}
];
const mainSites = ['ABO','ADJ','ADK','AJG','ARDG','SCR'];
const clean = value => String(value ?? '').trim().replace(/\s+/g,' ');
const normalize = value => clean(value).toLowerCase();
const siteAliases = new Map(mainSites.map(code => [code.toLowerCase(),code]));
siteAliases.set('abbott diagnostics scarborough, inc.','SCR');

// Match known state labels, not arbitrary words such as "approval" inside
// "Pending approval". A terminal state is a reason to review a missing actual
// date; it never creates that date or proves an on-time dispatch.
const terminalStates = new Set([
 'approved','conditionally approved','health authority approved','authority approved',
 'submission approved','ro approved','submitted','submission submitted','ha received',
 'submitted to health authority','submitted to authority','sent to health authority',
 'sent to authority','distributed','dispatched','completed','complete','done',
 'closed','closed out','cancelled','canceled','withdrawn','inactive','archived',
 'rejected','retired','obsolete','deleted','superseded'
]);
function normalizedState(value) {
 return normalize(value).replace(/[ _-]+/g,' ').replace(/ state$/,'').trim();
}
function terminalEvidence(record) {
 const reasons = [];
 for (const [field,label] of [['subStatus','Submission'],['roStatus','RO']]) {
  const state = record[field];
  if (!state || ['blank','unmapped'].includes(state.kind)) continue;
  const values = Array.isArray(state.values) && state.values.length ? state.values : [state.label];
  const terminal = values.filter(value => terminalStates.has(normalizedState(value)));
  if (terminal.length) reasons.push({code:field+'-terminal',label:label+' state needs dispatch confirmation: '+terminal.join(' / '),field});
  else if (state.kind === 'conflict') reasons.push({code:field+'-conflict',label:label+' states conflict; confirm the dispatch position.',field});
 }
 return reasons;
}
function dateValue(record,field) {
 const date = record.dates?.[field];
 if (!date || date.kind === 'blank') return {kind:'blank'};
 if (date.kind === 'date' && Number.isFinite(date.day) && Number.isFinite(+new Date(date.day))) return {kind:'date',day:date.day};
 return {kind:'issue'};
}
function allocation(record) {
 const sourceNames = Array.isArray(record.sites) ? record.sites : record.siteKey?.startsWith('site:') ? [record.siteKey.slice(5)] : [];
 const names = new Map();
 for (const source of sourceNames) {
  const label = clean(source);
  if (!label) continue;
  const known = siteAliases.get(normalize(label));
  const key = known ? 'site:'+known : 'site:'+normalize(label);
  const candidate = {key,label:known === 'SCR' ? 'SCR · Scarborough' : known || label,shortLabel:known || label,isMainSite:!!known};
  if (!names.has(key) || candidate.label.localeCompare(names.get(key).label) < 0) names.set(key,candidate);
 }
 const associations = [...names.values()].sort((a,b) => a.key.localeCompare(b.key));
 if (!associations.length) return {key:'unassigned',label:'Unassigned',shortLabel:'Unassigned',isNamed:false,isMainSite:false,associations};
 if (associations.length > 1) return {key:'ambiguous',label:'Multiple sites (unallocated)',shortLabel:'Multiple sites',isNamed:false,isMainSite:false,associations};
 return {...associations[0],isNamed:true,associations};
}
function siteOrder(site) {
 const index = mainSites.indexOf(site.shortLabel);
 return index >= 0 ? index : site.isNamed ? mainSites.length : site.key === 'unassigned' ? mainSites.length+1 : mainSites.length+2;
}

// The executive selector uses the same canonical membership as its site cards.
// Filtering raw rows by a single spelling would otherwise drop submissions
// delivered only under another known alias of that same site.
export function executiveSiteFilterKey(value='*') {
 const key = String(value ?? '*');
 if (!key.startsWith('site:')) return key;
 const name = key.slice(5),known = siteAliases.get(normalize(name));
 return 'site:'+(known || normalize(name));
}
function matchesExecutiveSite(site,key) {
 return key === '*' || key === 'unassigned' && !site.associations.length || key === 'ambiguous' && site.associations.length > 1 || site.associations.some(association => association.key === key);
}
export function executiveSiteOptions(baseSummary) {
 const choices = new Map();
 for (const record of baseSummary?.allRecords || []) {
  for (const site of allocation(record).associations) {
   if (!site.isMainSite) continue;
   if (!choices.has(site.key)) choices.set(site.key,{key:site.key,label:site.label,shortLabel:site.shortLabel,ids:new Set()});
   choices.get(site.key).ids.add(String(record.id ?? '').trim());
  }
 }
 return [...choices.values()].sort((a,b) => siteOrder(a)-siteOrder(b)).map(({ids,...site}) => ({...site,count:ids.size}));
}
export function filterExecutiveSiteRows(rows,selection='*') {
 const key = executiveSiteFilterKey(selection);
 if (key === '*') return rows;
 const groups = new Map();
 for (const row of rows) {
  const id = String(row.SubID ?? '').trim();
  if (!id) continue;
  if (!groups.has(id)) groups.set(id,[]);
  groups.get(id).push(row.Site);
 }
 const selected = new Set();
 for (const [id,names] of groups) if (matchesExecutiveSite(allocation({sites:names}),key)) selected.add(id);
 // Select IDs by canonical membership, then keep every association row for
 // those IDs. This preserves conflicting dates, BU values and true multi-sites.
 return rows.filter(row => {
  const id = String(row.SubID ?? '').trim();
  return id ? selected.has(id) : matchesExecutiveSite(allocation({sites:[row.Site]}),key);
 });
}

/**
 * Count the already-filtered, distinct records in baseSummary.allRecords.
 *
 * The actual LM dispatch date establishes both completion and its reporting
 * month, regardless of the quality or year of the plan. For open work, only
 * a blank LBE allows the initial plan to supply the month and grace period.
 * Invalid/conflicting dates stay available for review.
 * Pending work becomes Late – In Progress on day eight after its plan. This
 * is a date-based reporting label for an unconfirmed dispatch, not proof that
 * the physical work is unfinished. Later milestone evidence or terminal
 * states without an actual dispatch stay in review instead of being inferred.
 *
 * Completed means a recorded actual dispatch on or before the as-of date,
 * irrespective of whether it met its plan. It is not an on-time metric.
 *
 * Site cards only include records allocated to exactly one main site.
 * With the Site filter at All, a confirmed LM dispatch without a site
 * contributes to the chart and its drill-through, but never to a site card.
 * The four coverage buckets plus scopedOutSiteCount partition all IDs.
 */
export function summarizeExecutive(baseSummary,{baseline='latest'}={}) {
 const base = baseSummary || {};
 const now = new Date();
 const today = Number.isFinite(base.today) ? base.today : Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
 const year = Number.isInteger(base.year) ? base.year : new Date(today).getUTCFullYear();
 const allSites = !base.siteFilter || base.siteFilter === '*';
 const chosenBaseline = baseline === 'original' ? 'original' : 'latest';
 const preferredPlanField = chosenBaseline === 'original' ? 'OriginalDispatch' : 'LatestDispatch';
 const categories = executiveCategories.map(category => ({...category}));
 const zero = () => categories.map(() => 0);
 const months = Array.from({length:12},zero), totals = zero(), records = [], reviewRecords = [], notRequiredRecords = [], outsideYearRecords = [], allRecords = [], scopedOutSiteRecords = [], sites = new Map(), reasonCounts = new Map();
 const groups = new Map();
 let unidentifiedSummaryRecords = 0, unassignedCount = 0;
 for (const record of base.allRecords || []) {
  const id = String(record.id ?? '').trim();
  if (!id) { unidentifiedSummaryRecords++; continue; }
  if (!groups.has(id)) groups.set(id,[]);
  groups.get(id).push(record);
 }
 const review = (record,reasons) => {
  const item = {...record,category:null,executiveLabel:'Needs review',executiveCoverageBucket:'review',outsideChart:true,
   reviewReasons:reasons.map(reason => reason.label),reviewReasonCodes:reasons.map(reason => reason.code),reviewReasonDetails:reasons};
  reviewRecords.push(item);allRecords.push(item);
  for (const reason of reasons) {
   if (!reasonCounts.has(reason.code)) reasonCounts.set(reason.code,{key:reason.code,label:reason.label,count:0});
   reasonCounts.get(reason.code).count++;
  }
 };
 for (const [id,sourceRecords] of groups) {
  const source = sourceRecords[0], actual = dateValue(source,'ActualDispatch'), site = allocation(source);
  const preferredPlan = dateValue(source,preferredPlanField);
  const fallback = actual.kind === 'blank' && chosenBaseline === 'latest' && preferredPlan.kind === 'blank';
  const planField = fallback ? 'OriginalDispatch' : preferredPlanField;
  const plan = fallback ? dateValue(source,planField) : preferredPlan;
  const planDay = plan.kind === 'date' ? plan.day : null;
  const reportingDay = actual.kind === 'blank' ? planDay : actual.kind === 'date' ? actual.day : null;
  const reportingField = reportingDay === null ? null : actual.kind === 'date' ? 'ActualDispatch' : planField;
  const record = {...source,id,sourceCategory:source.category,sourceMonth:source.month,sourceSiteKey:source.siteKey,sourceSite:source.site,
   sourceCoverageBucket:source.coverageBucket,sourceOutsideChart:source.outsideChart,
   siteKey:site.key,site:site.label,executiveSites:site.associations,
   month:null,category:null,executiveLabel:'',planDay,planField,reportingDay,reportingField,
   graceEndDay:planDay === null ? null : planDay+executiveGraceDays*calendarDay,
   completionGraceEndDay:planDay === null ? null : planDay+executiveGraceDays*calendarDay,
   actualAfterPlan:actual.kind === 'date' && planDay !== null ? actual.day > planDay : null,
   actualAfterGrace:actual.kind === 'date' && planDay !== null ? actual.day > planDay+executiveGraceDays*calendarDay : null,
   reviewReasons:[],reviewReasonCodes:[]};
  // Apply the shared activity rules before either site or completion evidence.
  if (source.stateExclusion) {
   review(record,[{code:'inactive-work',label:source.stateExclusion}]);continue;
  }
  const notRequired = source.dispatchRequired?.kind === 'value' && source.dispatchRequired.value === false;
  const completedWithoutSite = allSites && site.key === 'unassigned' && !notRequired &&
   actual.kind === 'date' && actual.day <= today && new Date(actual.day).getUTCFullYear() === year;
  if (!site.isMainSite && !completedWithoutSite) {
   scopedOutSiteRecords.push({...record,executiveLabel:'Outside six-main-site scope',executiveCoverageBucket:'scopedOutSite',outsideChart:true,
    scopeReason:site.key === 'unassigned' ? 'Site not recorded' : site.key === 'ambiguous' ? 'Multiple site associations' : 'Other site'});
   continue;
  }
  // The input contract is already one record per ID. Treat unexpected duplicate
  // summary records as an issue rather than choosing potentially conflicting data.
  if (sourceRecords.length > 1) {review({...record,duplicateSummaryRecords:sourceRecords},[{code:'duplicate-summary-record',label:'Multiple summary records share this submission ID; confirm the source evidence.'}]);continue;}
  if (notRequired) {
   const item = {...record,executiveLabel:'Dispatch not required',executiveCoverageBucket:'notRequired',outsideChart:true};
   notRequiredRecords.push(item);allRecords.push(item);continue;
  }
  if (actual.kind === 'issue') {
   review(record,[{code:'actual-dispatch-issue',label:'Actual dispatch date is invalid or conflicting.',field:'ActualDispatch'}]);continue;
  }
  if (actual.kind === 'date' && actual.day > today) {
   review(record,[{code:'future-actual-dispatch',label:'Actual dispatch date is after the as-of date.',field:'ActualDispatch'}]);continue;
  }
  if (reportingDay !== null && new Date(reportingDay).getUTCFullYear() !== year) {
   const item = {...record,executiveLabel:'Outside selected year',executiveCoverageBucket:'outsideYear',outsideChart:true};
   outsideYearRecords.push(item);allRecords.push(item);continue;
  }
  if (actual.kind === 'blank') {
   const reasons = [];
   if (plan.kind === 'blank') {
    reasons.push({code:'missing-plan',label:fallback ? 'LBE and initial planned dispatch dates are both missing.' : 'Initial planned dispatch date is missing.',field:planField});
   } else if (plan.kind === 'issue') {
    const planName = planField === 'OriginalDispatch' ? 'Initial planned dispatch' : 'LBE planned dispatch';
    reasons.push({code:'plan-date-issue',label:planName+' date is invalid or conflicting.',field:planField});
   }
   for (const [field,label] of [['ActualSubmission','Actual submission'],['ActualApproval','Actual approval']]) {
    const evidence = dateValue(source,field);
    if (evidence.kind === 'date') reasons.push({code:field+'-without-dispatch',label:label+' is recorded without an actual dispatch date.',field});
    else if (evidence.kind === 'issue') reasons.push({code:field+'-issue-without-dispatch',label:label+' date is invalid or conflicting; confirm the missing dispatch date.',field});
   }
   reasons.push(...terminalEvidence(source));
   if (reasons.length) {review(record,reasons);continue;}
  }
  const category = actual.kind === 'date' ? 0 : today > record.graceEndDay ? 1 : 2;
  const month = new Date(reportingDay).getUTCMonth();
  const item = {...record,month,category,executiveLabel:categories[category].label,executiveCoverageBucket:'chart',outsideChart:false};
  records.push(item);allRecords.push(item);months[month][category]++;totals[category]++;
  if (completedWithoutSite) {unassignedCount++;continue;}
  if (!sites.has(site.key)) sites.set(site.key,{...site,totals:zero(),months:Array.from({length:12},zero),total:0});
  const bucket = sites.get(site.key);
  if (site.label.localeCompare(bucket.label) < 0) {bucket.label=site.label;bucket.shortLabel=site.shortLabel;}
  bucket.totals[category]++;bucket.months[month][category]++;bucket.total++;
 }
 const siteList = [...sites.values()].sort((a,b) => siteOrder(a)-siteOrder(b) || a.label.localeCompare(b.label));
 const total = records.length;
 const missingIdRows = (base.missingIdRows ?? base.coverage?.missingIdRows ?? 0)+unidentifiedSummaryRecords;
 const scopedDistinct = groups.size-scopedOutSiteRecords.length;
 const coverage = {loadedDistinct:groups.size,scopedDistinct,scopedOutSite:scopedOutSiteRecords.length,chart:total,review:reviewRecords.length,notRequired:notRequiredRecords.length,outsideYear:outsideYearRecords.length,missingIdRows};
 return {year,today,baseline:chosenBaseline,planField:preferredPlanField,planBasisLabel:chosenBaseline === 'latest' ? 'LBE planned dispatch' : 'Initial planned dispatch',
  graceDays:executiveGraceDays,
  scopeLabel:!allSites ? 'Selected main sites' : unassignedCount ? 'Main sites + completions without site' : 'Six main sites',scopeSiteCodes:[...mainSites],loadedDistinct:groups.size,scopedDistinct,
  categoryNote:'Late – In Progress means the plan plus seven calendar days has passed without confirmed dispatch; it does not prove that the work is unfinished.',
  // onTime is retained only as a legacy consumer alias for category zero. The
  // displayed metric is Completed and must never be described as timeliness.
  categories,totals,months,total,onTime:totals[0],completed:totals[0],lateInProgress:totals[1],inProgress:totals[2],
  siteCount:siteList.filter(site => site.isNamed).length,mainSiteCount:siteList.filter(site => site.isMainSite).length,sites:siteList,
  records,reviewRecords,reviewCount:reviewRecords.length,reviewReasons:[...reasonCounts.values()].sort((a,b) => a.key.localeCompare(b.key)),
  notRequiredRecords,notRequiredCount:notRequiredRecords.length,notRequiredInYearCount:notRequiredRecords.filter(record => record.reportingDay !== null && new Date(record.reportingDay).getUTCFullYear() === year).length,
  outsideYearRecords,outsideYearCount:outsideYearRecords.length,unassignedCount,multipleSiteCount:sites.get('ambiguous')?.total || 0,
  scopedOutSiteRecords,scopedOutSiteCount:scopedOutSiteRecords.length,scopedOutSiteReasonCounts:{unassigned:scopedOutSiteRecords.filter(record=>record.siteKey==='unassigned').length,multiple:scopedOutSiteRecords.filter(record=>record.siteKey==='ambiguous').length,other:scopedOutSiteRecords.filter(record=>!['unassigned','ambiguous'].includes(record.siteKey)).length},
  missingIdRows,allRecords,coverage,sourceCoverage:base.coverage};
}
