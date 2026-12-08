import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_NAMES, analyze, deriveActivity } from './logic.mjs';

const countries = [{ id: '250', name: 'France', iso2: 'FR', iso3: 'FRA' }, { id: '276', name: 'Germany', iso2: 'DE', iso3: 'DEU' }];
const now = '2026-12-08';
const row = (changes = {}) => ({ ...Object.fromEntries(FIELD_NAMES.map(field => [field, null])),
  SubID: 'S1', ROID: 'R1', RegistrationID: 'G1', Country: 'France', RegistrationCountry: 'Germany',
  Product: 'Product A', ProductFamily: 'Family A', Manufacturer: 'ABO', BusinessUnit: 'ID',
  ActualSubmission: '2026-04-02', ActualApproval: '2026-06-03', ROType: 'Renewal', SubmissionType: 'Initial',
  KeySubmission: 'Key Submission', ROStatus: 'Health Authority Approved', RegistrationState: 'Expired',
  RegistrationEnd: '2020-01-01', RegistrationRenewalRequired: 'Yes', RegistrationRenewalTarget: '2027-01-15',
  LatestSubmission: '2026-03-01', LatestApproval: '2026-05-01', ...changes });
const model = (rows, extra = {}) => analyze(rows, { countries, now, ...extra });
const activity = (rows, state = {}, options = {}, extra = {}) => deriveActivity(model(rows, extra), state, { year: 2026, ...options });
const counts = result => Object.fromEntries(Object.entries(result.metrics).map(([key, metric]) => [key, metric.count]));

test('Activity appends ten roles without changing the existing nineteen field identities/order', () => {
  assert.deepEqual(FIELD_NAMES.slice(0, 19), ['RegistrationID', 'RegistrationCountry', 'RegistrationState', 'RegistrationStart',
    'RegistrationEnd', 'RegistrationNumber', 'Product', 'ProductID', 'Manufacturer', 'RegistrationManufacturingSite', 'BusinessUnit',
    'Country', 'AppID', 'ROID', 'SubID', 'CatalogNumber', 'RegistrationURL', 'RegistrationHolder', 'ProductFamily']);
  assert.deepEqual(FIELD_NAMES.slice(19), ['KeySubmission', 'ActualSubmission', 'ActualApproval', 'ROStatus', 'ROType',
    'SubmissionType', 'RegistrationRenewalRequired', 'RegistrationRenewalTarget', 'LatestSubmission', 'LatestApproval']);
});

test('Sub/RO identities count independently of joined registrations, current states and map-only filters', () => {
  const result = activity([row(), row(), row({ RegistrationID: 'G2', CatalogNumber: 'CODE2' }),
    row({ SubID: 'S2', RegistrationID: null, ROStatus: 'Archived' })], { states: ['Approved'], expiry: 'next90', siteFocus: 'ADJ' });
  assert.deepEqual(counts(result), { submissions: 2, approvals: 1, renewals: 1, keySubmissions: 2, keyApprovals: 1 });
  assert.equal(result.upcoming.renewalsDue90.count, 2);
  assert.equal(result.metrics.approvals.records[0].state, 'Conflicting values');
  assert.equal(result.metrics.approvals.records[0].dateStatus, 'achieved');
  assert.ok(result.issues.some(issue => issue.field === 'ROStatus' && issue.kind === 'conflict'));
});

test('RO-only and submission-only source records remain eligible without a registration', () => {
  const result = activity([row({ RegistrationID: null }), row({ RegistrationID: null, SubID: null, ROID: 'RO-ONLY' }),
    row({ RegistrationID: null, ROID: null, SubID: 'SUB-ONLY', ActualApproval: null, KeySubmission: null })]);
  assert.deepEqual(counts(result), { submissions: 2, approvals: 2, renewals: 2, keySubmissions: 1, keyApprovals: 2 });
  assert.equal(result.upcoming.renewalsDue90.count, 0);
  assert.ok(result.issues.some(issue => issue.field === 'SubID'));
  assert.ok(result.issues.some(issue => issue.field === 'RegistrationID'));
});

test('Annual actuals use their own date year and reference cutoff, never plans or registration dates', () => {
  const result = activity([row({ ActualSubmission: '2025-12-31', ActualApproval: '2026-01-01' }),
    row({ SubID: 'S2', ROID: 'R2', ActualSubmission: '2026-12-08', ActualApproval: '2026-12-09' }),
    row({ SubID: 'S3', ROID: 'R3', ActualSubmission: null, ActualApproval: null, RegistrationStart: '2026-01-01' })]);
  assert.equal(result.metrics.submissions.count, 1); assert.equal(result.metrics.approvals.count, 1);
  assert.equal(result.metrics.submissions.missingDateCount, 1); assert.equal(result.metrics.approvals.invalidDateCount, 1);
  assert.ok(result.issues.some(issue => issue.id === 'R2' && issue.kind === 'future'));
  assert.deepEqual(result.years, [2026, 2025]);
  const earlier = activity([row({ ActualSubmission: '2025-12-31', ActualApproval: '2026-01-01', ROStatus: 'Archived' })], {}, { year: 2025 });
  assert.equal(earlier.metrics.submissions.count, 1); assert.equal(earlier.metrics.approvals.count, 0);
  assert.equal(activity([row()], {}, { year: 2027 }).metrics.approvals.count, 0);
});

test('Activity and reference dates always use three-letter months, including September', () => {
  const result = activity([row({ ActualSubmission: '2026-09-06', ActualApproval: '2026-09-07' })], {}, { now: '2026-09-08' });
  assert.equal(result.metrics.submissions.records[0].dateLabel, '06 Sep 2026');
  assert.equal(result.metrics.approvals.records[0].dateLabel, '07 Sep 2026');
  assert.equal(result.asOfLabel, '08 Sep 2026');
});

test('Global actual date conflicts stay withheld after product filters hide conflicting membership rows', () => {
  const result = activity([row(), row({ Product: 'Hidden', ActualSubmission: '2026-04-03', ActualApproval: '2026-06-04' })], { products: ['Product A'] });
  assert.equal(result.metrics.submissions.count, 0); assert.equal(result.metrics.approvals.count, 0);
  assert.equal(result.metrics.submissions.invalidDateCount, 1); assert.equal(result.metrics.approvals.invalidDateCount, 1);
  assert.equal(result.upcoming.keySubmissions.count, 0); assert.equal(result.upcoming.keyApprovals.count, 0);
  assert.ok(result.issues.some(issue => issue.field === 'ActualSubmission' && issue.kind === 'conflict'));
});

test('Invalid, sentinel, historical outside-range and future actual dates become neither achieved nor unfinished', () => {
  for (const date of ['2026-02-30', 'bad', '9999-12-31', '1800-01-01', '2027-01-01']) {
    const result = activity([row({ ActualSubmission: date, ActualApproval: date, ROStatus: 'In Progress' })]);
    assert.equal(result.metrics.submissions.count, 0, date); assert.equal(result.metrics.approvals.count, 0, date);
    assert.equal(result.metrics.submissions.invalidDateCount, 1); assert.equal(result.metrics.approvals.invalidDateCount, 1);
    assert.equal(result.upcoming.keySubmissions.count, 0); assert.equal(result.upcoming.keyApprovals.count, 0);
  }
});

test('Renewal requires canonical explicit Global RO type, never Submission type or renewal-required flag', () => {
  assert.equal(activity([row({ ROType: 'Variation', SubmissionType: 'Renewal' })]).metrics.renewals.count, 0);
  assert.equal(activity([row({ ROType: ' renewal ' })]).metrics.renewals.count, 1);
  const blank = activity([row({ ROType: '' })]); assert.equal(blank.metrics.renewals.count, 0);
  assert.ok(blank.issues.some(issue => issue.field === 'ROType' && issue.kind === 'missing'));
  const conflict = activity([row(), row({ Product: 'Hidden', ROType: 'Variation' })], { products: ['Product A'] });
  assert.equal(conflict.metrics.approvals.count, 1); assert.equal(conflict.metrics.renewals.count, 0);
  assert.ok(conflict.issues.some(issue => issue.field === 'ROType' && issue.kind === 'conflict'));
});

test('Key flags resolve globally per RO and key submission eligibility follows only matching RO associations', () => {
  for (const flag of ['Key Submission', 'key_submissions', true, 'Yes', 1]) assert.equal(activity([row({ KeySubmission: flag })]).metrics.keyApprovals.count, 1);
  for (const flag of ['Non-Key Submission', false, 'No', 0, '', 'not sure']) assert.equal(activity([row({ KeySubmission: flag })]).metrics.keyApprovals.count, 0);
  const conflict = activity([row(), row({ Product: 'Hidden', KeySubmission: 'Non-Key Submission' })], { products: ['Product A'] });
  assert.equal(conflict.metrics.submissions.count, 1); assert.equal(conflict.metrics.keySubmissions.count, 0); assert.equal(conflict.metrics.keyApprovals.count, 0);
  assert.ok(conflict.issues.some(issue => issue.field === 'KeySubmission' && issue.kind === 'conflict'));
  const sharedSub = [row(), row({ ROID: 'R2', Product: 'Product B', KeySubmission: 'Non-Key Submission' })];
  assert.equal(activity(sharedSub, { products: ['Product B'] }).metrics.keySubmissions.count, 0);
  assert.deepEqual(activity(sharedSub).metrics.keySubmissions.records[0].products, ['Product A']);
  assert.equal(activity([row({ ROID: null })]).metrics.keySubmissions.count, 0);
});

test('Dimensions intersect source rows; application Country takes precedence with raw unknowns still filterable', () => {
  const rows = [row(), row({ Product: 'Product B', Manufacturer: 'ADJ', BusinessUnit: 'CMI', Country: 'Germany' })];
  assert.equal(activity(rows, { products: ['Product A'], sites: ['ADJ'] }).metrics.approvals.count, 0);
  assert.equal(activity(rows, { products: ['Product A'], units: ['CMI'] }).metrics.approvals.count, 0);
  assert.equal(activity([row()], { countries: ['276'] }).metrics.approvals.count, 0);
  const result = activity(rows, { products: ['Product B'], sites: ['ADJ'], units: ['CMI'], countries: ['276'] });
  assert.equal(result.metrics.approvals.count, 1);
  assert.deepEqual(result.metrics.approvals.records[0].sites, ['ADJ']); assert.deepEqual(result.metrics.approvals.records[0].countries, ['Germany']);
  assert.equal(activity([row({ Country: '' })], { countries: ['276'] }).metrics.approvals.records[0].countryFallback, true);
  const raw = activity([row({ Country: 'WHO markets' })], { countries: ['raw:who markets'] });
  assert.equal(raw.metrics.approvals.count, 1);
  assert.ok(raw.options.countries.some(country => country.id === 'raw:who markets' && country.name === 'WHO markets'));
});

test('Type filters use canonical identity types without changing site/country membership semantics', () => {
  const rows = [row(), row({ SubID: 'S2', ROID: 'R2', ROType: 'Variation', SubmissionType: 'Renewal', Manufacturer: 'ADJ' })];
  assert.equal(activity(rows, { roTypes: ['Renewal'], submissionTypes: ['Initial'] }).metrics.approvals.count, 1);
  assert.equal(activity(rows, { roTypes: ['Renewal'], submissionTypes: ['Renewal'] }).metrics.approvals.count, 0);
  assert.equal(activity(rows, { roTypes: ['Renewal', 'Variation'] }).metrics.approvals.count, 2);
  assert.equal(activity([row(), row({ ROType: 'Variation' })], { roTypes: ['Renewal'] }).metrics.approvals.count, 0);
});

test('Unmapped metrics are unavailable; mapped missing actuals show explicit missing-date review', () => {
  const mappedFields = FIELD_NAMES.filter(field => !['ActualSubmission', 'ActualApproval', 'ROType', 'RegistrationRenewalTarget'].includes(field));
  const missingMapping = activity([row()], {}, {}, { mappedFields });
  for (const metric of Object.values(missingMapping.metrics)) { assert.equal(metric.available, false); assert.equal(metric.count, null); assert.ok(metric.unavailableReason); }
  for (const metric of Object.values(missingMapping.upcoming)) { assert.equal(metric.available, false); assert.equal(metric.count, null); }
  const missingValue = activity([row({ ActualSubmission: null, ActualApproval: null })]);
  assert.equal(missingValue.metrics.approvals.available, true); assert.equal(missingValue.metrics.approvals.count, 0);
  assert.equal(missingValue.metrics.approvals.missingDateCount, 1);
  assert.ok(missingValue.issues.some(issue => issue.field === 'ActualApproval' && issue.kind === 'missing'));
  const typeUnmapped = activity([row()], {}, {}, { mappedFields: FIELD_NAMES.filter(field => field !== 'ROType') });
  assert.equal(typeUnmapped.metrics.approvals.count, 1); assert.equal(typeUnmapped.metrics.renewals.count, null);
});

test('Unfinished key LBE milestones preserve plans independently of actual year and suppress terminal work', () => {
  const open = row({ ActualSubmission: null, ActualApproval: null, ROStatus: 'In Progress', LatestSubmission: '2026-12-01', LatestApproval: '2027-03-01' });
  const result = activity([open], {}, { year: 2025 });
  assert.equal(result.upcoming.keySubmissions.count, 1); assert.equal(result.upcoming.keyApprovals.count, 1);
  assert.equal(result.upcoming.keySubmissions.records[0].dateStatus, 'overdue'); assert.equal(result.upcoming.keyApprovals.records[0].dateStatus, 'upcoming');
  assert.equal(result.metrics.submissions.count, 0);
  for (const ROStatus of ['Health Authority Approved', 'Approved', 'Archived', 'Withdrawn']) {
    const closed = activity([{ ...open, ROStatus }]);
    assert.equal(closed.upcoming.keySubmissions.count, 0); assert.equal(closed.upcoming.keyApprovals.count, 0);
  }
  assert.equal(activity([open, { ...open, LatestApproval: '2027-04-01' }]).upcoming.keyApprovals.count, 0);
  const completed = activity([row({ LatestSubmission: null, LatestApproval: null })]);
  assert.ok(!completed.issues.some(issue => ['LatestSubmission', 'LatestApproval'].includes(issue.field)), 'Missing unused plans are not review noise');
});

test('Renewal targets count distinct registrations due today through ninety days without proving completed renewal', () => {
  const day = days => new Date(Date.parse(now) + days * 86400000).toISOString().slice(0, 10);
  const result = activity([row({ RegistrationRenewalTarget: day(0) }), row({ RegistrationRenewalTarget: day(0) }),
    row({ RegistrationID: 'G2', RegistrationRenewalTarget: day(90) }), row({ RegistrationID: 'G3', RegistrationRenewalTarget: day(91) }),
    row({ RegistrationID: 'G4', RegistrationRenewalTarget: day(-1) }), row({ RegistrationID: 'G5', RegistrationRenewalRequired: 'No' })]);
  assert.equal(result.upcoming.renewalsDue90.count, 2);
  assert.deepEqual(result.upcoming.renewalsDue90.records.map(record => record.id), ['G1', 'G2']);
  const conflict = activity([row(), row({ RegistrationRenewalRequired: 'No' })]);
  assert.equal(conflict.upcoming.renewalsDue90.count, 0);
  assert.ok(conflict.issues.some(issue => issue.field === 'RegistrationRenewalRequired' && issue.kind === 'conflict'));
});

test('Cached global resolution preserves source data and fresh dimension/reference-date scope', () => {
  const rows = [row(), row({ Product: 'Product B', Manufacturer: 'ADJ' })], original = JSON.stringify(rows), analyzed = model(rows);
  assert.deepEqual(deriveActivity(analyzed, { products: ['Product A'] }).metrics.approvals.records[0].products, ['Product A']);
  assert.deepEqual(deriveActivity(analyzed, { products: ['Product B'] }).metrics.approvals.records[0].products, ['Product B']);
  assert.equal(JSON.stringify(rows), original);
  assert.equal(deriveActivity(analyzed, {}, { now: '2026-05-01' }).metrics.approvals.count, 0);
});
