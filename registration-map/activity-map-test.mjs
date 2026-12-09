import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { FIELD_NAMES, SITE_DEFINITIONS, analyze, deriveActivity, deriveActivitySites } from './logic.mjs';

const countries = [{ id: '250', name: 'France', iso2: 'FR', iso3: 'FRA' }, { id: '276', name: 'Germany', iso2: 'DE', iso3: 'DEU' }];
const row = (changes = {}) => ({ ...Object.fromEntries(FIELD_NAMES.map(field => [field, null])),
  RegistrationID: 'G1', ROID: 'R1', SubID: 'S1', Country: 'France', RegistrationCountry: 'Germany',
  Product: 'Alpha', ProductFamily: 'Family A', Manufacturer: 'ADK', BusinessUnit: 'ID',
  RegistrationState: 'Expired', RegistrationEnd: '2020-01-01', ROStatus: 'Archived',
  ActualSubmission: '2026-03-01', ActualApproval: '2026-09-06', ROType: 'Renewal', SubmissionType: 'Initial',
  KeySubmission: 'Key Submission', LatestSubmission: '2026-12-31', LatestApproval: '2027-03-01', ...changes });
const make = (rows, state = {}, options = {}) => deriveActivity(analyze(rows, { countries, now: '2026-12-09', mappedFields: options.mappedFields }), state, { year: options.year ?? 2026 });
const views = (rows, state = {}, options = {}) => deriveActivitySites(make(rows, state, options), { metric: options.metric || 'approvals' });
const site = (result, key) => [...result.sites, result.other, result.unassigned].find(entry => entry.key === key);

test('Site/country maps use exact joined memberships rather than merged sites times merged countries', () => {
  const first = row(), second = row({ Manufacturer: 'ABO', Country: 'Germany', Product: 'Beta', CatalogNumber: 'CODE-B' });
  const result = views([first, { ...first }, second]);
  assert.equal(result.count, 1); assert.equal(result.countryCount, 2);
  assert.deepEqual(site(result, 'ADK').countries.map(country => [country.id, country.count]), [['250', 1]]);
  assert.deepEqual(site(result, 'ABO').countries.map(country => [country.id, country.count]), [['276', 1]]);
  const adkFrance = site(result, 'ADK').countries[0].records[0];
  assert.deepEqual(adkFrance.products, ['Alpha']); assert.deepEqual(adkFrance.sites, ['ADK']);
  assert.deepEqual(adkFrance.countries, ['France']); assert.equal(adkFrance.rows.length, 2);
  assert.ok(adkFrance.rows.every(source => source.Country === 'France' && source.Manufacturer === 'ADK'));
  assert.deepEqual(site(result, 'ABO').countries[0].recordIds, ['R1']);
});

test('Distinct IDs count once per site/country and once overall despite shared countries/sites or duplicate joins', () => {
  const rows = [row({ RegistrationManufacturingSite: 'AJG' }), row({ RegistrationManufacturingSite: 'AJG' }),
    row({ ROID: 'R2', SubID: 'S2', RegistrationID: 'G2', Manufacturer: 'ABO' }),
    row({ ROID: 'R2', SubID: 'S2', RegistrationID: 'G3', Manufacturer: 'ADK' })];
  const result = views(rows);
  assert.equal(result.count, 2); assert.equal(result.countryCount, 1);
  assert.equal(result.countries[0].count, 2);
  assert.equal(site(result, 'ADK').count, 2); assert.equal(site(result, 'AJG').count, 1); assert.equal(site(result, 'ABO').count, 1);
  assert.equal(site(result, 'ADK').countries[0].count, 2);
  assert.deepEqual(result.sites.map(({ key, name, color }) => ({ key, name, color })), SITE_DEFINITIONS.map(({ key, name, color }) => ({ key, name, color })));
});

test('Unassigned is resolved per record and activity country; a known foreign site cannot fill a blank membership', () => {
  const result = views([row(), row({ Manufacturer: null }), row({ Manufacturer: null, Country: 'Germany', Product: 'Unassigned product' })]);
  assert.equal(result.count, 1); assert.equal(site(result, 'ADK').count, 1); assert.equal(result.unassigned.count, 1);
  assert.deepEqual(result.unassigned.countries.map(country => country.id), ['276']);
  assert.deepEqual(result.unassigned.records[0].products, ['Unassigned product']);
  assert.deepEqual(result.unassigned.records[0].sites, []);
  assert.equal(site(result, 'ADK').countries.some(country => country.id === '276'), false);
  assert.equal(result.unassigned.countries.some(country => country.id === '250'), false, 'Blank French duplicate is not an unassigned registration');
});

test('Raw SCR stays Other while exact Scarborough uses SCR; either delivered site role may establish membership', () => {
  const result = views([row({ Manufacturer: 'SCR' }), row({ ROID: 'R2', SubID: 'S2', Manufacturer: 'Abbott Diagnostics Scarborough, Inc.' }),
    row({ ROID: 'R3', SubID: 'S3', Manufacturer: null, RegistrationManufacturingSite: 'ARDG' }),
    row({ ROID: 'R4', SubID: 'S4', Manufacturer: 'Unknown factory' })]);
  assert.equal(result.other.count, 2); assert.equal(site(result, 'SCR').count, 1); assert.equal(site(result, 'ARDG').count, 1);
  assert.deepEqual(site(result, 'SCR').records.map(record => record.id), ['R2']);
});

test('Actual year, global date/type/flag resolution, current states and registration-independent scope remain unchanged', () => {
  const rows = [row({ RegistrationID: null }), row({ ROID: 'R2', SubID: 'S2', ActualApproval: null, ROStatus: 'In Progress' }),
    row({ ROID: 'R3', SubID: 'S3', ActualApproval: '2025-03-01' }),
    row({ ROID: 'R4', SubID: 'S4', ActualApproval: '2026-12-10' }),
    row({ ROID: 'R5', SubID: 'S5', ActualApproval: 'invalid' }),
    row({ ROID: 'R6', SubID: 'S6' }), row({ ROID: 'R6', SubID: 'S6', Product: 'Hidden', ActualApproval: '2026-09-07' })];
  const result = views(rows, { products: ['Alpha'], states: ['Approved'], expiry: 'next90', siteFocus: 'ABO' });
  assert.deepEqual(result.records.map(record => record.id), ['R1']);
  assert.equal(result.count, 1); assert.equal(site(result, 'ADK').count, 1);
  assert.equal(views(rows, {}, { year: 2025 }).count, 1);
  assert.throws(() => deriveActivitySites(make(rows), { metric: 'LatestApproval' }), /actual activity metric/);
});

test('All five actual metrics retain their own identity grain and explicit key/renewal subset scope', () => {
  const rows = [row(), row({ SubID: 'S2' }), row({ ROID: 'R2', SubID: 'S3', ROType: 'Variation', KeySubmission: 'Non-Key Submission' })];
  const activity = make(rows);
  const expected = { submissions: 3, approvals: 2, renewals: 1, keySubmissions: 2, keyApprovals: 1 };
  for (const [metric, count] of Object.entries(expected)) {
    const result = deriveActivitySites(activity, { metric });
    assert.equal(result.count, count, metric); assert.equal(site(result, 'ADK').count, count, metric);
  }
});

test('Country and product/site/unit filters retain same-row intersections and application-country precedence', () => {
  const rows = [row(), row({ Country: 'Germany', Product: 'Beta', Manufacturer: 'ABO', BusinessUnit: 'CMI' })];
  assert.equal(views(rows, { products: ['Alpha'], sites: ['ABO'] }).count, 0);
  assert.equal(views(rows, { products: ['Alpha'], countries: ['276'] }).count, 0);
  assert.equal(views(rows, { products: ['Alpha'], units: ['CMI'] }).count, 0);
  const filtered = views(rows, { products: ['Beta'], sites: ['ABO'], units: ['CMI'], countries: ['276'] });
  assert.equal(filtered.count, 1); assert.equal(site(filtered, 'ADK').count, 0);
  assert.deepEqual(site(filtered, 'ABO').countries.map(country => country.id), ['276']);
  const fallback = views([row({ Country: '' })]);
  assert.deepEqual(site(fallback, 'ADK').countries.map(country => country.id), ['276']);
  assert.equal(site(fallback, 'ADK').records[0].countryFallback, true);
});

test('Unknown and blank countries remain unplaced, distinct and inspectable without fabricating site/country combinations', () => {
  const rows = [row(), row({ Country: 'WHO markets', Product: 'Unknown country product' }),
    row({ ROID: 'R2', SubID: 'S2', Manufacturer: 'ABO', Country: '', RegistrationCountry: '' })];
  const result = views(rows);
  assert.equal(result.count, 2); assert.equal(result.countryCount, 1); assert.equal(result.unplaced.count, 2);
  assert.equal(site(result, 'ADK').unplacedCount, 1); assert.equal(site(result, 'ABO').unplacedCount, 1);
  const unknown = result.unplaced.records.find(record => record.id === 'R1');
  assert.deepEqual(unknown.products, ['Unknown country product']); assert.deepEqual(unknown.countries, ['WHO markets']);
  assert.deepEqual(unknown.countryIds, ['raw:who markets']);
  assert.ok(unknown.rows.every(source => source.Country === 'WHO markets'));
  assert.deepEqual(site(result, 'ADK').countries.map(country => country.name), ['France']);
});

test('Unavailable site/country/date roles differ from mapped-empty source values and keep actual records usable', () => {
  const siteMissing = views([row()], {}, { mappedFields: FIELD_NAMES.filter(field => !['Manufacturer', 'RegistrationManufacturingSite'].includes(field)) });
  assert.equal(siteMissing.available, false); assert.equal(siteMissing.metricAvailable, true); assert.equal(siteMissing.count, 1);
  assert.equal(siteMissing.unassigned.count, null); assert.equal(siteMissing.unassigned.records.length, 0); assert.equal(siteMissing.countryCount, 1);
  const countryMissing = views([row()], {}, { mappedFields: FIELD_NAMES.filter(field => !['Country', 'RegistrationCountry'].includes(field)) });
  assert.equal(countryMissing.available, false); assert.equal(countryMissing.count, 1); assert.equal(site(countryMissing, 'ADK').count, 1);
  assert.equal(countryMissing.countryCount, null); assert.equal(countryMissing.unplaced.count, null); assert.equal(countryMissing.unplaced.records.length, 0);
  const actualMissing = views([row()], {}, { mappedFields: FIELD_NAMES.filter(field => field !== 'ActualApproval') });
  assert.equal(actualMissing.available, false); assert.equal(actualMissing.count, null); assert.equal(site(actualMissing, 'ADK').count, null);
  const mappedBlank = views([row({ Manufacturer: null, Country: null, RegistrationCountry: null })]);
  assert.equal(mappedBlank.available, true); assert.equal(mappedBlank.unassigned.count, 1); assert.equal(mappedBlank.unplaced.count, 1); assert.equal(mappedBlank.countryCount, 0);
  const empty = views([], {}, { mappedFields: FIELD_NAMES });
  assert.equal(empty.available, true); assert.equal(empty.count, 0); assert.equal(empty.countryCount, 0); assert.equal(empty.unassigned.count, 0);
});

test('Drilling a general submission does not label a non-key site/country association as key', () => {
  const rows = [row(), row({ ROID: 'R2', Country: 'Germany', Manufacturer: 'ABO', KeySubmission: 'Non-Key Submission', ROType: 'Variation', ROStatus: 'In Progress' })];
  const activity = make(rows), all = deriveActivitySites(activity, { metric: 'submissions' });
  assert.equal(all.count, 1); assert.equal(site(all, 'ABO').records[0].isKey, false);
  assert.deepEqual(site(all, 'ABO').records[0].roIds, ['R2']); assert.equal(site(all, 'ABO').records[0].state, 'In Progress');
  assert.equal(site(all, 'ABO').records[0].roType, 'Variation');
  const key = deriveActivitySites(activity, { metric: 'keySubmissions' });
  assert.equal(key.count, 1); assert.equal(site(key, 'ABO').count, 0); assert.equal(site(key, 'ADK').count, 1);
});

test('Site aggregation caches by immutable activity result and metric without altering source records', () => {
  const activity = make([row(), row({ Country: 'Germany', Manufacturer: 'ABO' })]), before = JSON.stringify(activity.metrics.approvals.records);
  const first = deriveActivitySites(activity), second = deriveActivitySites(activity);
  assert.equal(first, second);
  assert.notEqual(first, deriveActivitySites(activity, { metric: 'submissions' }));
  assert.equal(JSON.stringify(activity.metrics.approvals.records), before);
  assert.notEqual(first, deriveActivitySites(make([row()], {}, { year: 2025 })));
});

test('64k joined rows aggregate 10k identities by site/country without repeated source analysis', () => {
  const rows = Array.from({ length: 64000 }, (_, index) => {
    const id = index % 10000;
    return row({ ROID: 'R' + id, SubID: 'S' + id, RegistrationID: null,
      Manufacturer: index % 3 ? 'ADK' : 'ABO', Country: index % 3 ? 'France' : 'Germany' });
  });
  const activity = make(rows), start = performance.now(), result = deriveActivitySites(activity), elapsed = performance.now() - start;
  assert.equal(result.count, 10000); assert.equal(result.countryCount, 2);
  assert.equal(site(result, 'ADK').countries.some(country => country.id === '276'), false);
  assert.equal(site(result, 'ABO').countries.some(country => country.id === '250'), false);
  assert.equal(deriveActivitySites(activity), result);
  assert.ok(elapsed < 10000, 'Activity map aggregation exceeded generous10s budget: ' + elapsed.toFixed(0) + 'ms');
});
