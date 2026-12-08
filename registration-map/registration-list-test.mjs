import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, derive, siteEvidence, sortRegistrationRecords, toCsv } from './logic.mjs';

const countries = [{ id: '250', name: 'France', iso2: 'FR', iso3: 'FRA' },
  { id: '276', name: 'Germany', iso2: 'DE', iso3: 'DEU' }];
const row = (changes = {}) => ({ RegistrationID: 'REG-1', RegistrationCountry: 'France',
  RegistrationState: 'Approved', RegistrationStart: '2020-01-01', RegistrationEnd: '2030-12-31',
  Product: 'Product A', ProductFamily: 'Family A', Manufacturer: 'Legal A',
  RegistrationManufacturingSite: 'Factory A', BusinessUnit: 'ID', ...changes });
const model = rows => analyze(rows, { countries, now: '2026-12-08' });
const view = (rows, state = {}) => derive(model(rows), state);
const ids = records => records.map(record => record.id);

test('Site list distinguishes source roles, deduplicates values and preserves canonical evidence', () => {
  const sources = [row(), row(), row({ Product: 'Product B', ProductFamily: 'Family B',
    Manufacturer: 'Legal B', RegistrationManufacturingSite: 'Factory B' })];
  const analyzed = model(sources), unfiltered = derive(analyzed), filtered = derive(analyzed, { products: ['Product A'] });
  assert.deepEqual(siteEvidence(unfiltered.records[0]), { legal: ['Legal A', 'Legal B'],
    registration: ['Factory A', 'Factory B'], label: 'Legal: Legal A · Legal B; Reg.: Factory A · Factory B',
    sortValue: 'Factory A | Factory B | Legal A | Legal B' });
  assert.deepEqual(siteEvidence(filtered.records[0]).legal, ['Legal A']);
  assert.deepEqual(siteEvidence(filtered.records[0]).registration, ['Factory A']);
  assert.deepEqual(filtered.records[0].legalSites, ['Legal A', 'Legal B'], 'Details retain full canonical sites');
  assert.deepEqual(filtered.records[0].registrationSites, ['Factory A', 'Factory B']);
  assert.deepEqual(siteEvidence(analyzed.records[0]), siteEvidence(unfiltered.records[0]));
  assert.equal(filtered.kpis.registrations, 1);
  assert.equal(filtered.kpis.sites, 2);
  assert.equal(filtered.countries.find(country => country.id === '250').count, 1);
  assert.match(toCsv(filtered.records), /"Legal A","Factory A"/);
  assert.doesNotMatch(toCsv(filtered.records), /Legal B|Factory B/);
});

test('Site blanks stay blank without guessing from other records or the opposite source role', () => {
  const result = view([row({ Manufacturer: '', RegistrationManufacturingSite: null }),
    row({ RegistrationID: 'REG-2', Manufacturer: 'ADK', RegistrationManufacturingSite: '' }),
    row({ RegistrationID: 'REG-3', Manufacturer: '', RegistrationManufacturingSite: 'ADK' })]);
  assert.deepEqual(siteEvidence(result.records[0]), { legal: [], registration: [], label: 'Not recorded', sortValue: '' });
  assert.equal(siteEvidence(result.records[1]).label, 'Legal: ADK');
  assert.equal(siteEvidence(result.records[2]).label, 'Reg.: ADK');
  assert.deepEqual(siteEvidence({ ...result.records[1], matchingRows: [] }).legal, [], 'An explicitly empty scope never falls back to canonical sites');
});

test('All five list columns sort deterministically without mutating records or filter counts', () => {
  const result = view([row({ RegistrationID: 'REG-10', ProductFamily: 'Family 10', Manufacturer: 'Site 10', RegistrationManufacturingSite: '', RegistrationState: 'Planned', RegistrationEnd: '2028-01-01' }),
    row({ RegistrationID: 'REG-2', ProductFamily: 'Family 2', Manufacturer: 'Site 2', RegistrationManufacturingSite: '', RegistrationEnd: '2029-01-01' }),
    row({ RegistrationID: 'REG-1', ProductFamily: 'Family 2', Manufacturer: 'Site 2', RegistrationManufacturingSite: '', RegistrationEnd: '2030-01-01' })], { states: [] });
  const before = JSON.stringify(result);
  assert.deepEqual(ids(sortRegistrationRecords(result.records)), ['REG-1', 'REG-2', 'REG-10']);
  assert.deepEqual(ids(sortRegistrationRecords(result.records, { key: 'registration', direction: 'desc' })), ['REG-10', 'REG-2', 'REG-1']);
  for (const key of ['productFamilies', 'sites', 'state']) {
    assert.deepEqual(ids(sortRegistrationRecords(result.records, { key })), ['REG-1', 'REG-2', 'REG-10']);
    assert.deepEqual(ids(sortRegistrationRecords(result.records, { key, direction: 'desc' })), ['REG-10', 'REG-1', 'REG-2']);
  }
  assert.deepEqual(ids(sortRegistrationRecords(result.records, { key: 'end' })), ['REG-10', 'REG-2', 'REG-1']);
  assert.deepEqual(ids(sortRegistrationRecords(result.records, { key: 'end', direction: 'desc' })), ['REG-1', 'REG-2', 'REG-10']);
  assert.equal(JSON.stringify(result), before);
  const ordered = sortRegistrationRecords(result.records, { key: 'end' });
  assert.ok(toCsv(ordered).indexOf('REG-10') < toCsv(ordered).indexOf('REG-2'), 'CSV preserves the caller’s sorted list order');
});

test('End dates sort chronologically; missing, invalid, conflicting, sentinel and reversed dates remain last', () => {
  const records = view([row({ RegistrationID: 'REG-5', RegistrationEnd: '2028-02-01' }),
    row({ RegistrationID: 'REG-6', RegistrationEnd: '2027-12-20' }),
    row({ RegistrationID: 'REG-1', RegistrationEnd: '' }),
    row({ RegistrationID: 'REG-2', RegistrationEnd: '2027-02-30' }),
    row({ RegistrationID: 'REG-3', RegistrationEnd: '9999-12-31' }),
    row({ RegistrationID: 'REG-4', RegistrationEnd: '2020-01-01', RegistrationStart: '2021-01-01' }),
    row({ RegistrationID: 'REG-7', RegistrationEnd: '2028-01-01' }),
    row({ RegistrationID: 'REG-7', RegistrationEnd: '2028-02-01' })]).records;
  assert.deepEqual(ids(sortRegistrationRecords(records, { key: 'end' })), ['REG-6', 'REG-5', 'REG-1', 'REG-2', 'REG-3', 'REG-4', 'REG-7']);
  assert.deepEqual(ids(sortRegistrationRecords(records, { key: 'end', direction: 'desc' })), ['REG-5', 'REG-6', 'REG-1', 'REG-2', 'REG-3', 'REG-4', 'REG-7']);
});

test('Missing text values remain last and natural-sort ties use a reproducible exact ID', () => {
  const records = view([row({ RegistrationID: 'REG-2' }), row({ RegistrationID: 'REG-02' }),
    row({ RegistrationID: 'REG-3', ProductFamily: '', Manufacturer: '', RegistrationManufacturingSite: '', RegistrationState: '' })], { states: [] }).records;
  for (const key of ['productFamilies', 'sites', 'state']) for (const direction of ['asc', 'desc']) {
    assert.deepEqual(ids(sortRegistrationRecords(records.slice().reverse(), { key, direction })), ['REG-02', 'REG-2', 'REG-3']);
  }
  const review = view([row({ RegistrationID: null }), row({ RegistrationID: null })]).review;
  assert.deepEqual(sortRegistrationRecords(review.slice().reverse()).map(record => record.key), ['missing:0', 'missing:1']);
});

test('Site sorting follows matching memberships and cannot erase canonical state or date conflicts', () => {
  const result = view([row({ RegistrationID: 'REG-1', Product: 'Keep', Manufacturer: 'Z site', RegistrationManufacturingSite: '' }),
    row({ RegistrationID: 'REG-1', Product: 'Other', Manufacturer: 'A site', RegistrationManufacturingSite: '', RegistrationState: 'Withdrawn', RegistrationEnd: '2028-01-01' }),
    row({ RegistrationID: 'REG-2', Product: 'Keep', Manufacturer: 'M site', RegistrationManufacturingSite: '' })], { products: ['Keep'], states: [] });
  assert.deepEqual(ids(sortRegistrationRecords(result.records, { key: 'sites' })), ['REG-2', 'REG-1']);
  assert.equal(result.records[0].state, 'Conflicting values');
  assert.equal(result.records[0].endKind, 'conflict');
  assert.deepEqual(ids(sortRegistrationRecords(result.records, { key: 'end' })), ['REG-2', 'REG-1']);
  assert.equal(result.kpis.registrations, 2);
});
