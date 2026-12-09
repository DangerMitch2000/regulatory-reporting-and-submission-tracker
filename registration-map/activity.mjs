import { parseDate, names, SITE_DEFINITIONS, siteKeysForRow } from './logic.mjs';

const DAY = 86400000;
const text = value => value == null ? '' : String(value).trim();
const norm = value => text(value).normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();
const flagKey = value => norm(value).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
const compare = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;
const unique = values => [...new Set(values)];
const values = items => unique(items.map(text).filter(Boolean)).sort((a, b) => compare(a, b) || (a < b ? -1 : a > b ? 1 : 0));
const selections = value => new Set(Array.isArray(value) ? value.map(String) : value ? [String(value)] : []);
const MONTHS = Object.freeze(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
const dateLabel = value => {
  if (value == null) return '';
  const date = new Date(value);
  return String(date.getUTCDate()).padStart(2, '0') + ' ' + MONTHS[date.getUTCMonth()] + ' ' + date.getUTCFullYear();
};
const cache = new WeakMap();
const siteViewCache = new WeakMap();
const identityFields = { submission: 'SubID', ro: 'ROID', registration: 'RegistrationID' };
const terminalROStates = new Set(['approved', 'health authority approved', 'conditionally approved', 'withdrawn', 'canceled', 'cancelled', 'rejected', 'archived', 'inactive']);
// These are explicit non-geographic source memberships, never country aliases or
// evidence of national authorization. Preserve raw filter identities and labels.
const ACTIVITY_GROUPS = Object.freeze([
  { key: 'who', label: 'WHO', aliases: ['WHO', 'WHO (Multi-country)'] },
  { key: 'eu', label: 'European Union', aliases: ['EU', 'European Union', 'European Union (EU - Multicountry)', 'EU Multicountry'] }
]);
const activityGroupsByLabel = new Map(ACTIVITY_GROUPS.flatMap(group => group.aliases.map(alias => [norm(alias), group.key])));

function resolveDate(rows, field, mapped, asOf, actual = false, parsedDates = new Map()) {
  if (!mapped.has(field)) return { kind: 'unmapped', value: null, rawValues: [] };
  const parsed = rows.map(row => {
    const value = row[field], key = value instanceof Date ? 'date:' + value.valueOf() : typeof value + ':' + text(value);
    if (!parsedDates.has(key)) parsedDates.set(key, parseDate(value));
    return parsedDates.get(key);
  }).filter(item => item.kind !== 'missing');
  const rawValues = values(parsed.map(item => item.raw));
  if (!parsed.length) return { kind: 'missing', value: null, rawValues };
  const dates = unique(parsed.filter(item => item.kind === 'dated').map(item => item.value));
  const invalid = parsed.some(item => item.kind === 'invalid' || item.year < 1900);
  const sentinel = parsed.some(item => item.year > 2100);
  const kind = invalid ? 'invalid' : sentinel ? 'sentinel' : dates.length > 1 ? 'conflict'
    : actual && dates[0] > asOf ? 'future' : 'dated';
  return { kind, value: kind === 'dated' ? dates[0] : null, rawValues };
}

function resolveText(rows, field, mapped) {
  if (!mapped.has(field)) return { kind: 'unmapped', value: '', values: [] };
  const found = values(rows.map(row => row[field])), keys = unique(found.map(norm));
  return { kind: keys.length > 1 ? 'conflict' : found.length ? 'recorded' : 'missing',
    value: keys.length === 1 ? found[0] : '', values: found };
}

function resolveFlag(rows, field, mapped) {
  if (!mapped.has(field)) return { kind: 'unmapped', value: null, values: [] };
  const found = values(rows.map(row => row[field]));
  const parsed = found.map(value => {
    const key = flagKey(value);
    if (['true', 'yes', 'y', '1', ...(field === 'KeySubmission' ? ['key submission', 'key submissions'] : ['required'])].includes(key)) return true;
    if (['false', 'no', 'n', '0', ...(field === 'KeySubmission' ? ['non key submission', 'non key submissions'] : ['not required'])].includes(key)) return false;
    return null;
  });
  const kind = !found.length ? 'missing' : parsed.includes(null) ? 'invalid' : unique(parsed).length > 1 ? 'conflict' : 'recorded';
  return { kind, value: kind === 'recorded' ? parsed[0] : null, values: found };
}

function activityCountryResolver(countries, mapped) {
  const index = new Map(), byId = new Map(countries.map(country => [String(country.id), country]));
  const countryKey = value => /^\d{1,3}$/.test(text(value)) ? text(value).padStart(3, '0') : norm(value);
  for (const country of countries) for (const value of [country.id, country.name, country.iso2, country.iso3, ...(country.aliases || [])]) {
    const key = countryKey(value); if (!key || ['-99', '-1'].includes(key)) continue;
    if (!index.has(key)) index.set(key, new Set()); index.get(key).add(String(country.id));
  }
  return row => {
    const primary = mapped.has('Country') ? text(row.Country) : '';
    const fallback = mapped.has('RegistrationCountry') ? text(row.RegistrationCountry) : '';
    const raw = primary || fallback, matches = index.get(countryKey(raw));
    const groupKey = activityGroupsByLabel.get(norm(raw)) || null;
    const known = !groupKey && matches?.size === 1 ? [...matches][0] : null;
    return { id: known || (raw ? 'raw:' + norm(raw) : 'unrecorded'), name: known ? byId.get(known).name : raw || 'Not recorded',
      raw, source: primary ? 'Country' : fallback ? 'RegistrationCountry' : '', mapped: !!known, groupKey };
  };
}

function buildIndex(model, asOf) {
  const existing = cache.get(model); if (existing?.asOf === asOf) return existing;
  const mapped = new Set(model.mappedFields || []), resolveCountry = activityCountryResolver(model.countries || [], mapped), parsedDates = new Map();
  const date = (rows, field, actual = false) => resolveDate(rows, field, mapped, asOf, actual, parsedDates);
  const rows = model.rows.map(row => ({ ...row, _activityCountry: resolveCountry(row) }));
  const groups = { submission: new Map(), ro: new Map(), registration: new Map() };
  for (const row of rows) for (const [type, field] of Object.entries(identityFields)) {
    const id = text(row[field]); if (!id) continue;
    if (!groups[type].has(id)) groups[type].set(id, { id, entityType: type, rows: [] });
    groups[type].get(id).rows.push(row);
  }
  for (const entity of groups.submission.values()) Object.assign(entity, {
    actual: date(entity.rows, 'ActualSubmission', true),
    plan: date(entity.rows, 'LatestSubmission'),
    subtype: resolveText(entity.rows, 'SubmissionType', mapped) });
  for (const entity of groups.ro.values()) Object.assign(entity, {
    actual: date(entity.rows, 'ActualApproval', true),
    plan: date(entity.rows, 'LatestApproval'),
    type: resolveText(entity.rows, 'ROType', mapped), state: resolveText(entity.rows, 'ROStatus', mapped),
    keyFlag: resolveFlag(entity.rows, 'KeySubmission', mapped) });
  for (const entity of groups.registration.values()) Object.assign(entity, {
    target: date(entity.rows, 'RegistrationRenewalTarget'),
    required: resolveFlag(entity.rows, 'RegistrationRenewalRequired', mapped),
    state: resolveText(entity.rows, 'RegistrationState', mapped) });
  const countryOptions = new Map(); for (const row of rows) countryOptions.set(row._activityCountry.id, row._activityCountry.name);
  const options = { roTypes: values([...groups.ro.values()].flatMap(entity => entity.type.values)),
    submissionTypes: values([...groups.submission.values()].flatMap(entity => entity.subtype.values)),
    countries: [...countryOptions].map(([id, name]) => ({ id, name })).sort((a, b) => compare(a.name, b.name)),
    products: values(rows.map(row => row.Product || row.ProductID)),
    sites: values(rows.flatMap(row => [row.Manufacturer, row.RegistrationManufacturingSite])), units: values(rows.map(row => row.BusinessUnit)) };
  const years = unique([new Date(asOf).getUTCFullYear(), ...[...groups.submission.values(), ...groups.ro.values()]
    .filter(entity => entity.actual.kind === 'dated').map(entity => new Date(entity.actual.value).getUTCFullYear())]).sort((a, b) => b - a);
  const index = { asOf, mapped, rows, groups, options, years }; cache.set(model, index); return index;
}

/** Activity is counted at submission/RO identity, independently of registration
 * state, expiry or map-only site focus. All dimensions still share one source row. */
export function deriveActivity(model, state = {}, { year, now = model.now } = {}) {
  const reference = parseDate(typeof now === 'number' ? new Date(now) : now);
  if (reference.kind !== 'dated') throw new Error('A valid activity reference date is required.');
  const asOf = reference.value, index = buildIndex(model, asOf), { mapped, groups } = index;
  year = Number(year); if (!Number.isInteger(year) || year < 1900 || year > 2100) year = new Date(asOf).getUTCFullYear();
  const filter = Object.fromEntries(['products', 'sites', 'units', 'countries', 'roTypes', 'submissionTypes'].map(key => [key, selections(state[key])]));
  const query = norm(state.search);
  function matches(row) {
    if (filter.products.size && (mapped.has('Product') || mapped.has('ProductID')) && !filter.products.has(text(row.Product) || text(row.ProductID))) return false;
    if (filter.sites.size && (mapped.has('Manufacturer') || mapped.has('RegistrationManufacturingSite')) && !filter.sites.has(text(row.Manufacturer)) && !filter.sites.has(text(row.RegistrationManufacturingSite))) return false;
    if (filter.units.size && mapped.has('BusinessUnit') && !filter.units.has(text(row.BusinessUnit))) return false;
    if (filter.countries.size && (mapped.has('Country') || mapped.has('RegistrationCountry')) && !filter.countries.has(row._activityCountry.id)) return false;
    if (filter.roTypes.size && mapped.has('ROType')) { const type = groups.ro.get(text(row.ROID))?.type; if (type?.kind !== 'recorded' || ![...filter.roTypes].some(value => norm(value) === norm(type.value))) return false; }
    if (filter.submissionTypes.size && mapped.has('SubmissionType')) { const type = groups.submission.get(text(row.SubID))?.subtype; if (type?.kind !== 'recorded' || ![...filter.submissionTypes].some(value => norm(value) === norm(type.value))) return false; }
    return !query || [row.SubID, row.ROID, row.AppID, row.RegistrationID, row.Product, row.ProductID, row.ProductFamily,
      row.CatalogNumber, row.Country, row.RegistrationCountry, row.Manufacturer, row.RegistrationManufacturingSite,
      row.ROType, row.SubmissionType, row._activityCountry.name].some(value => norm(value).includes(query));
  }
  const scoped = Object.fromEntries(Object.entries(groups).map(([type, entities]) => [type, [...entities.values()]
    .map(entity => ({ entity, rows: entity.rows.filter(matches) })).filter(item => item.rows.length)]));
  const issues = [], issueKeys = new Set(), issuesByEntity = new Map();
  function addIssue(entity, field, info, message) {
    if (['unmapped', 'dated', 'recorded'].includes(info.kind)) return;
    const key = [entity.entityType, entity.id, field, info.kind].join('|'); if (issueKeys.has(key)) return; issueKeys.add(key);
    const issue = { id: entity.id, entityType: entity.entityType, field, kind: info.kind, rawValues: info.rawValues || info.values || [],
      message: message || `${names[field] || field}: ${info.kind === 'missing' ? 'not recorded' : info.kind === 'conflict' ? 'conflicting source values' : info.kind === 'future' ? 'future actual date; not achieved' : info.kind === 'sentinel' ? 'outside supported years 1900–2100' : 'invalid source value'}.` };
    issues.push(issue); const entityKey = entity.entityType + ':' + entity.id;
    if (!issuesByEntity.has(entityKey)) issuesByEntity.set(entityKey, []);
    issuesByEntity.get(entityKey).push(issue);
  }
  const newMetric = requirements => { const missing = requirements.filter(field => !mapped.has(field)); return {
    available: !missing.length, count: missing.length ? null : 0, records: [], missingDateCount: 0, invalidDateCount: 0,
    unavailableReason: missing.length ? 'Map ' + missing.map(field => names[field] || field).join(', ') + '.' : '' }; };
  const metrics = { submissions: newMetric(['SubID', 'ActualSubmission']), approvals: newMetric(['ROID', 'ActualApproval']),
    renewals: newMetric(['ROID', 'ActualApproval', 'ROType']), keySubmissions: newMetric(['SubID', 'ActualSubmission', 'ROID', 'KeySubmission']),
    keyApprovals: newMetric(['ROID', 'ActualApproval', 'KeySubmission']) };
  const upcoming = { keySubmissions: newMetric(['SubID', 'ROID', 'KeySubmission', 'LatestSubmission', 'ActualSubmission']),
    keyApprovals: newMetric(['ROID', 'KeySubmission', 'LatestApproval', 'ActualApproval']),
    renewalsDue90: newMetric(['RegistrationID', 'RegistrationRenewalRequired', 'RegistrationRenewalTarget']) };
  function rowIsKey(row) { return groups.ro.get(text(row.ROID))?.keyFlag.value === true; }
  function candidate(entity, rows, date, dateField) {
    const ros = values(rows.map(row => row.ROID)).map(id => groups.ro.get(id)).filter(Boolean);
    const recordedTypes = values(ros.map(ro => ro.type.value)), states = values(ros.map(ro => ro.state.value));
    const subtypes = values(values(rows.map(row => row.SubID)).flatMap(id => groups.submission.get(id)?.subtype.values || []));
    const countryValues = new Map(rows.map(row => [row._activityCountry.id, row._activityCountry.name]));
    const isKey = ros.some(ro => ro.keyFlag.value === true) ? true : ros.length && ros.every(ro => ro.keyFlag.value === false) ? false : null;
    return { key: entity.entityType + ':' + entity.id, id: entity.id, entityType: entity.entityType, date,
      dateField, dateLabel: dateLabel(date), year: date == null ? null : new Date(date).getUTCFullYear(),
      state: entity.entityType === 'registration' ? entity.state.value || (entity.state.kind === 'conflict' ? 'Conflicting values' : 'Not recorded') : ros.some(ro => ro.state.kind === 'conflict') || states.length > 1 ? 'Conflicting values' : states[0] || 'Not recorded',
      type: entity.entityType === 'submission' ? subtypes.join(' · ') : recordedTypes.join(' · '), roType: recordedTypes.join(' · '),
      submissionTypes: subtypes, isKey, renewal: entity.entityType === 'ro' && entity.type.kind === 'recorded' ? norm(entity.type.value) === 'renewal' : null,
      roContexts: ros.map(ro => ({ id: ro.id, state: ro.state.value || (ro.state.kind === 'conflict' ? 'Conflicting values' : 'Not recorded'),
        type: ro.type.value, isKey: ro.keyFlag.value })),
      roIds: values(rows.map(row => row.ROID)), subIds: values(rows.map(row => row.SubID)), registrationIds: values(rows.map(row => row.RegistrationID)),
      products: values(rows.map(row => row.Product || row.ProductID)), sites: values(rows.flatMap(row => [row.Manufacturer, row.RegistrationManufacturingSite])),
      countries: values([...countryValues.values()]), countryIds: [...countryValues.keys()].sort(compare), rows,
      countryFallback: rows.some(row => row._activityCountry.source === 'RegistrationCountry'),
      daysUntil: date == null ? null : Math.round((date - asOf) / DAY), dateStatus: date == null ? 'missing' : dateField.startsWith('Actual') ? 'achieved' : date < asOf ? 'overdue' : 'upcoming',
      issues: issuesByEntity.get(entity.entityType + ':' + entity.id) || [] };
  }
  function add(metric, record) { if (metric.available) metric.records.push(record); }
  function countDateCoverage(metric, info) { if (info.kind === 'missing') metric.missingDateCount++; else if (!['dated', 'unmapped'].includes(info.kind)) metric.invalidDateCount++; }
  const inYear = info => info.kind === 'dated' && new Date(info.value).getUTCFullYear() === year && info.value <= asOf;
  for (const { entity, rows } of scoped.ro) {
    addIssue(entity, 'ActualApproval', entity.actual);
    if (entity.plan.kind !== 'missing' || entity.keyFlag.value === true && entity.actual.kind === 'missing' && !terminalROStates.has(norm(entity.state.value))) addIssue(entity, 'LatestApproval', entity.plan);
    addIssue(entity, 'ROType', entity.type); addIssue(entity, 'ROStatus', entity.state); addIssue(entity, 'KeySubmission', entity.keyFlag);
    countDateCoverage(metrics.approvals, entity.actual);
    if (norm(entity.type.value) === 'renewal') countDateCoverage(metrics.renewals, entity.actual);
    if (entity.keyFlag.value === true) countDateCoverage(metrics.keyApprovals, entity.actual);
    if (inYear(entity.actual)) {
      const record = candidate(entity, rows, entity.actual.value, 'ActualApproval'); add(metrics.approvals, record);
      if (entity.type.kind === 'recorded' && norm(entity.type.value) === 'renewal') add(metrics.renewals, record);
      if (entity.keyFlag.value === true) add(metrics.keyApprovals, record);
    }
    if (entity.keyFlag.value === true && entity.actual.kind === 'missing' && entity.plan.kind === 'dated' &&
        !terminalROStates.has(norm(entity.state.value)) && entity.state.kind !== 'conflict')
      add(upcoming.keyApprovals, candidate(entity, rows, entity.plan.value, 'LatestApproval'));
  }
  for (const { entity, rows } of scoped.submission) {
    addIssue(entity, 'ActualSubmission', entity.actual); addIssue(entity, 'SubmissionType', entity.subtype);
    const keyRows = rows.filter(rowIsKey); countDateCoverage(metrics.submissions, entity.actual);
    if (keyRows.length) countDateCoverage(metrics.keySubmissions, entity.actual);
    if (inYear(entity.actual)) {
      add(metrics.submissions, candidate(entity, rows, entity.actual.value, 'ActualSubmission'));
      if (keyRows.length) add(metrics.keySubmissions, candidate(entity, keyRows, entity.actual.value, 'ActualSubmission'));
    }
    const unfinishedKeyRows = keyRows.filter(row => { const ro = groups.ro.get(text(row.ROID)); return ro.state.kind !== 'conflict' && !terminalROStates.has(norm(ro.state.value)); });
    if (entity.plan.kind !== 'missing' || unfinishedKeyRows.length && entity.actual.kind === 'missing') addIssue(entity, 'LatestSubmission', entity.plan);
    if (unfinishedKeyRows.length && entity.actual.kind === 'missing' && entity.plan.kind === 'dated')
      add(upcoming.keySubmissions, candidate(entity, unfinishedKeyRows, entity.plan.value, 'LatestSubmission'));
  }
  for (const { entity, rows } of scoped.registration) {
    addIssue(entity, 'RegistrationRenewalRequired', entity.required);
    if (entity.required.value === true) {
      addIssue(entity, 'RegistrationRenewalTarget', entity.target); countDateCoverage(upcoming.renewalsDue90, entity.target);
      if (entity.target.kind === 'dated' && entity.target.value >= asOf && entity.target.value <= asOf + 90 * DAY)
        add(upcoming.renewalsDue90, candidate(entity, rows, entity.target.value, 'RegistrationRenewalTarget'));
    }
  }
  for (const row of index.rows.filter(matches)) for (const [type, idField, actualField] of [['submission', 'SubID', 'ActualSubmission'], ['ro', 'ROID', 'ActualApproval'], ['registration', 'RegistrationID', 'RegistrationRenewalTarget']]) {
    if (text(row[idField]) || !text(row[actualField])) continue;
    addIssue({ entityType: type, id: 'Source row ' + (row._rowIndex + 1) }, idField, { kind: 'missing' },
      `${names[idField]} not recorded; ${names[actualField]} cannot be counted without its own identifier.`);
  }
  for (const metric of [...Object.values(metrics), ...Object.values(upcoming)]) {
    metric.records.sort((a, b) => a.date - b.date || compare(a.id, b.id));
    if (metric.available) metric.count = metric.records.length;
  }
  return { year, years: unique([year, ...index.years]).sort((a, b) => b - a), asOf, asOfLabel: dateLabel(asOf),
    metrics, upcoming, options: index.options, issues, mappedFields: [...mapped],
    scopeNote: 'Activity uses application Country, with Registration country only when Country is blank. Registration-state, expiry and map site-focus filters do not apply. Actuals are capped at the reference date; upcoming plans are independent of the selected year.' };
}

/** Preserve canonical identity evidence while projecting display memberships to
 * a particular site/country. Never take the Cartesian product of merged labels. */
function projectActivityRows(record, rows) {
  const roIds = values(rows.map(row => row.ROID)), roIdSet = new Set(roIds);
  const roContexts = (record.roContexts || []).filter(context => roIdSet.has(context.id));
  const states = values(roContexts.map(context => context.state));
  const roTypes = values(roContexts.map(context => context.type));
  const countryValues = new Map(rows.map(row => [row._activityCountry?.id || 'unrecorded', row._activityCountry?.name || 'Not recorded']));
  return { ...record, rows, roIds, roContexts,
    subIds: values(rows.map(row => row.SubID)), registrationIds: values(rows.map(row => row.RegistrationID)),
    products: values(rows.map(row => row.Product || row.ProductID)),
    sites: values(rows.flatMap(row => [row.Manufacturer, row.RegistrationManufacturingSite])),
    countries: values([...countryValues.values()]), countryIds: [...countryValues.keys()].sort(compare),
    countryFallback: rows.some(row => row._activityCountry?.source === 'RegistrationCountry'),
    state: roContexts.length ? states.length === 1 ? states[0] : 'Conflicting values' : record.state,
    roType: roContexts.length ? roTypes.join(' · ') : record.roType,
    isKey: roContexts.some(context => context.isKey === true) ? true
      : roContexts.length && roContexts.every(context => context.isKey === false) ? false : null };
}

/** Aggregate one achieved activity metric using its already filtered source
 * memberships. Shared sites/countries overlap; the overall identity count does not. */
export function deriveActivitySites(activityResult, { metric = 'approvals' } = {}) {
  if (!['submissions', 'approvals', 'renewals', 'keySubmissions', 'keyApprovals'].includes(metric))
    throw new Error('Choose an actual activity metric for the site maps.');
  let cached = siteViewCache.get(activityResult);
  if (cached?.has(metric)) return cached.get(metric);
  if (!cached) { cached = new Map(); siteViewCache.set(activityResult, cached); }
  const entry = activityResult.metrics?.[metric], mapped = new Set(activityResult.mappedFields || []);
  const metricAvailable = !!entry?.available;
  const siteMappingAvailable = mapped.has('Manufacturer') || mapped.has('RegistrationManufacturingSite');
  const countryMappingAvailable = mapped.has('Country') || mapped.has('RegistrationCountry');
  const groupMappingAvailable = countryMappingAvailable;
  const available = metricAvailable && siteMappingAvailable && countryMappingAvailable;
  const definitions = [...SITE_DEFINITIONS,
    { key: 'other', label: 'Other', name: 'Other recorded sites', color: '#94a3b8' },
    { key: 'unassigned', label: 'Unassigned', name: 'No recorded site', color: '#64748b' }];
  const makeGroups = enabled => new Map(ACTIVITY_GROUPS.map(({ key, label }) => [key,
    { key, label, available: enabled, count: enabled ? 0 : null, records: [], recordIds: [] }]));
  const makeBucket = definition => ({ ...definition, available: metricAvailable && siteMappingAvailable,
    count: metricAvailable && siteMappingAvailable ? 0 : null,
    countryCount: available ? 0 : null, unplacedCount: available ? 0 : null,
    groupMappingAvailable: siteMappingAvailable && groupMappingAvailable, groupCount: available ? 0 : null,
    records: [], countries: [], unplacedRecords: [], _countries: new Map(), _groups: makeGroups(available) });
  const sitesByKey = new Map(definitions.map(definition => [definition.key, makeBucket(definition)]));
  const globalCountries = new Map(), unplacedRecords = [], records = metricAvailable ? entry.records : [];
  const globalGroups = makeGroups(metricAvailable && groupMappingAvailable);
  let groupCount = metricAvailable && groupMappingAvailable ? 0 : null;
  function groupCountries(rows) {
    const groups = new Map();
    for (const row of rows) {
      const country = row._activityCountry || { id: 'unrecorded', name: 'Not recorded', mapped: false };
      const membershipKey = country.groupKey ? 'group:' + country.groupKey : country.id;
      if (!groups.has(membershipKey)) groups.set(membershipKey, { country, rows: [] });
      groups.get(membershipKey).rows.push(row);
    }
    return groups;
  }
  function addCountry(target, country, record) {
    if (!target.has(country.id)) target.set(country.id, { id: country.id, name: country.name, count: 0, records: [], recordIds: [] });
    const bucket = target.get(country.id); bucket.records.push(record); bucket.recordIds.push(record.id); bucket.count++;
  }
  function addGroup(target, key, record) {
    const bucket = target.get(key); bucket.records.push(record); bucket.recordIds.push(record.id); bucket.count++;
  }
  for (const record of records) {
    const sourceRows = record.rows || [], countryGroups = groupCountries(sourceRows), siteRows = new Map(), unknownRows = [];
    let hasGroup = false;
    for (const { country, rows } of countryGroups.values()) {
      if (countryMappingAvailable) {
        if (country.groupKey) { addGroup(globalGroups, country.groupKey, projectActivityRows(record, rows)); hasGroup = true; }
        else if (country.mapped) addCountry(globalCountries, country, projectActivityRows(record, rows));
        else unknownRows.push(...rows);
      }
      if (!siteMappingAvailable) continue;
      // Missing site is resolved per record AND country/group: a known site in France
      // cannot fill a blank German membership. Blank duplicates in France do not
      // create a second Unassigned entry when another French row gives the site.
      const hasSite = rows.some(row => siteKeysForRow(row).length);
      for (const row of rows) {
        const keys = siteKeysForRow(row);
        if (!keys.length && !hasSite) keys.push('unassigned');
        for (const key of keys) {
          if (!siteRows.has(key)) siteRows.set(key, []);
          siteRows.get(key).push(row);
        }
      }
    }
    if (hasGroup) groupCount++;
    if (unknownRows.length) unplacedRecords.push(projectActivityRows(record, unknownRows));
    for (const [siteKey, rows] of siteRows) {
      const site = sitesByKey.get(siteKey); site.records.push(projectActivityRows(record, rows));
      if (!countryMappingAvailable) continue;
      const unplaced = [];
      let siteHasGroup = false;
      for (const { country, rows: countryRows } of groupCountries(rows).values()) {
        if (country.groupKey) { addGroup(site._groups, country.groupKey, projectActivityRows(record, countryRows)); siteHasGroup = true; }
        else if (country.mapped) addCountry(site._countries, country, projectActivityRows(record, countryRows));
        else unplaced.push(...countryRows);
      }
      if (siteHasGroup) site.groupCount++;
      if (unplaced.length) site.unplacedRecords.push(projectActivityRows(record, unplaced));
    }
  }
  const countryList = buckets => [...buckets.values()].sort((a, b) => compare(a.name, b.name) || compare(a.id, b.id));
  for (const site of sitesByKey.values()) {
    site.countries = countryList(site._countries); delete site._countries;
    site.groups = [...site._groups.values()]; delete site._groups;
    if (site.available) site.count = site.records.length;
    if (available) { site.countryCount = site.countries.length; site.unplacedCount = site.unplacedRecords.length; }
    site.unplaced = { count: site.unplacedCount, records: site.unplacedRecords };
  }
  const countries = countryList(globalCountries);
  const unplacedCount = metricAvailable && countryMappingAvailable ? unplacedRecords.length : null;
  const missing = [!metricAvailable ? entry?.unavailableReason || 'Map the required activity fields.' : '',
    !siteMappingAvailable ? 'Map Legal manufacturer or Registration manufacturing site for site maps.' : '',
    !countryMappingAvailable ? 'Map Country or Registration country to place activity on the map.' : ''].filter(Boolean);
  const result = { year: activityResult.year, metric, available, metricAvailable, siteMappingAvailable, countryMappingAvailable, groupMappingAvailable,
    unavailableReason: missing.join(' '), count: metricAvailable ? entry.count : null, records,
    countryCount: metricAvailable && countryMappingAvailable ? countries.length : null, countries,
    groupCount, groups: [...globalGroups.values()],
    unplacedCount, unplacedRecords, unplaced: { count: unplacedCount, records: unplacedRecords },
    sites: SITE_DEFINITIONS.map(site => sitesByKey.get(site.key)), other: sitesByKey.get('other'), unassigned: sitesByKey.get('unassigned') };
  cached.set(metric, result); return result;
}
