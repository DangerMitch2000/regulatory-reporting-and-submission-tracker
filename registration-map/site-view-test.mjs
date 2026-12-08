import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { FIELD_NAMES, SITE_DEFINITIONS, analyze, derive, deriveSiteViews, siteKeysForRow, siteEvidence, toCsv } from './logic.mjs';

const countries = [{ id: '250', name: 'France', iso2: 'FR', iso3: 'FRA' },
  { id: '276', name: 'Germany', iso2: 'DE', iso3: 'DEU' }];
const scarborough = 'Abbott Diagnostics Scarborough, Inc.';
const row = (changes = {}) => ({ RegistrationID: 'REG-1', RegistrationCountry: 'France',
  RegistrationState: 'Approved', RegistrationStart: '2020-01-01', RegistrationEnd: '2030-12-31',
  Product: 'Product A', ProductFamily: 'Family A', Manufacturer: 'ABO',
  RegistrationManufacturingSite: '', BusinessUnit: 'ID', ...changes });
const model = (rows, options = {}) => analyze(rows, { countries, now: '2026-12-08', ...options });
const allViews = views => [...views.sites, views.other, views.unassigned];
const bucket = (views, key) => allViews(views).find(site => site.key === key).result;
const ids = result => result.records.map(record => record.id);

test('Six stable site identities and colours use exact source names without silently aliasing SCR', () => {
  assert.equal(FIELD_NAMES.length, 29, 'Site views still use the original fields alongside the10 optional Activity roles');
  assert.deepEqual(SITE_DEFINITIONS.map(site => site.key), ['ABO', 'ADJ', 'ADK', 'AJG', 'ARDG', 'SCR']);
  assert.deepEqual(SITE_DEFINITIONS.map(site => site.name), ['ABO', 'ADJ', 'ADK', 'AJG', 'ARDG', scarborough]);
  assert.equal(new Set(SITE_DEFINITIONS.map(site => site.color)).size, 6);
  assert.ok(SITE_DEFINITIONS.every(site => /^#[0-9a-f]{6}$/.test(site.color)));
  assert.deepEqual(siteKeysForRow(row({ Manufacturer: scarborough })), ['SCR']);
  assert.deepEqual(siteKeysForRow(row({ Manufacturer: 'SCR' })), ['other']);
  assert.deepEqual(siteKeysForRow(row({ Manufacturer: ' ABO ', RegistrationManufacturingSite: 'ABO' })), ['ABO']);
  assert.deepEqual(siteKeysForRow(row({ Manufacturer: 'ABO', RegistrationManufacturingSite: 'ADK' })), ['ABO', 'ADK']);
  assert.deepEqual(siteKeysForRow(row({ Manufacturer: 'Unknown 1', RegistrationManufacturingSite: 'Unknown 2' })), ['other']);
});

test('Site views retain shared countries and registrations without inflating base totals', () => {
  const rows = [row({ RegistrationManufacturingSite: 'ADK' }), row({ RegistrationManufacturingSite: 'ADK' }),
    row({ RegistrationID: 'REG-2', Manufacturer: 'ADJ' }),
    row({ RegistrationID: 'REG-3', RegistrationCountry: 'Germany', Manufacturer: scarborough }),
    row({ RegistrationID: 'REG-4', Manufacturer: 'SCR' }),
    row({ RegistrationID: 'REG-5', Manufacturer: null }),
    row({ RegistrationID: 'REG-6' }), row({ RegistrationID: 'REG-6', Manufacturer: null }),
    row({ RegistrationID: 'REG-7', RegistrationCountry: 'Germany', Manufacturer: 'Other factory', RegistrationManufacturingSite: 'ADK' })];
  const analyzed = model(rows), views = deriveSiteViews(analyzed);
  assert.equal(views.available, true);
  assert.equal(views.base.kpis.registrations, 7);
  assert.equal(views.base.kpis.countries, 2);
  assert.deepEqual(allViews(views).map(site => [site.key, site.result.kpis.registrations]),
    [['ABO', 2], ['ADJ', 1], ['ADK', 2], ['AJG', 0], ['ARDG', 0], ['SCR', 1], ['other', 2], ['unassigned', 1]]);
  assert.equal(bucket(views, 'ADK').kpis.countries, 2);
  assert.equal(bucket(views, 'ABO').countries.find(country => country.id === '250').count, 2);
  assert.deepEqual(ids(bucket(views, 'unassigned')), ['REG-5']);
  for (const site of allViews(views)) assert.deepEqual(site.result, derive(analyzed, { siteFocus: site.key }), site.key);
  assert.deepEqual(views.base, derive(analyzed));
});

test('Site focus intersects product, site, unit and country on the same delivered membership row', () => {
  const analyzed = model([row(), row({ Product: 'Product B', ProductFamily: 'Family B', Manufacturer: 'ADJ', BusinessUnit: 'CMI' }),
    row({ RegistrationID: 'REG-2', RegistrationCountry: 'Germany', Manufacturer: 'ADJ' }),
    row({ RegistrationID: 'REG-3', Manufacturer: 'ABO', RegistrationManufacturingSite: 'ADJ' })]);
  assert.deepEqual(ids(derive(analyzed, { siteFocus: 'ADJ', products: ['Product A'], units: ['ID'], countries: ['250'] })), ['REG-3']);
  assert.deepEqual(ids(derive(analyzed, { siteFocus: 'ADJ', sites: ['ABO'] })), ['REG-3'],
    'Different site roles may match in one row, but sibling membership rows cannot cross-join');
  const filters = { products: ['Product A'], units: ['ID'], countries: ['250'], sites: ['ABO'] };
  assert.deepEqual(bucket(deriveSiteViews(analyzed, filters), 'ADJ'), derive(analyzed, { ...filters, siteFocus: 'ADJ' }));
  assert.equal(derive(analyzed, { siteFocus: 'ADJ', search: 'Family B' }).records[0].matchingRows.length, 1);
});

test('Unassigned means no site across otherwise matching rows, including a narrower product scope', () => {
  const analyzed = model([row({ Manufacturer: null }), row({ Product: 'Product B', Manufacturer: 'ADJ' })]);
  assert.equal(derive(analyzed, { siteFocus: 'unassigned' }).kpis.registrations, 0);
  assert.equal(bucket(deriveSiteViews(analyzed), 'unassigned').kpis.registrations, 0);
  const filters = { products: ['Product A'], siteFocus: 'unassigned' };
  assert.deepEqual(ids(derive(analyzed, filters)), ['REG-1']);
  assert.deepEqual(bucket(deriveSiteViews(analyzed, filters), 'unassigned'), derive(analyzed, filters));
  assert.equal(derive(analyzed, { sites: ['ADJ'], siteFocus: 'unassigned' }).kpis.registrations, 0);
});

test('Canonical country/state/date conflicts cannot disappear by focusing one site', () => {
  const analyzed = model([row(), row({ Manufacturer: 'ADJ', RegistrationCountry: 'Germany',
    RegistrationState: 'Withdrawn', RegistrationEnd: '2028-01-01' })]);
  const focused = derive(analyzed, { siteFocus: 'ABO', states: [] });
  assert.equal(focused.kpis.registrations, 1);
  assert.equal(focused.kpis.mappedRegistrations, 0);
  assert.equal(focused.kpis.countries, 0);
  assert.equal(focused.records[0].state, 'Conflicting values');
  assert.equal(focused.records[0].countryStatus, 'conflict');
  assert.equal(focused.records[0].endKind, 'conflict');
  assert.equal(focused.records[0].matchingRows.length, 1);
  assert.equal(derive(analyzed, { siteFocus: 'ABO' }).kpis.registrations, 0, 'Default approval state filter remains active');
  assert.equal(derive(analyzed, { siteFocus: 'ABO' }).review.length, 1, 'Review still spans states');
});

test('Unmapped site roles are unavailable, distinct from mapped sites whose delivered values are blank', () => {
  const source = row({ Manufacturer: null, RegistrationManufacturingSite: null });
  const withoutMapping = model([source], { mappedFields: ['RegistrationID', 'RegistrationCountry', 'RegistrationState'] });
  const unavailable = deriveSiteViews(withoutMapping);
  assert.equal(unavailable.available, false);
  assert.deepEqual(unavailable.mappedFields, []);
  assert.equal(unavailable.base.kpis.registrations, 1);
  assert.ok(allViews(unavailable).every(site => !site.available && site.result.kpis.registrations === 0));
  assert.equal(derive(withoutMapping, { siteFocus: 'ABO' }).kpis.registrations, 1, 'Unmapped focus does not silently erase ordinary coverage');
  const withMapping = deriveSiteViews(model([source], { mappedFields: ['Manufacturer'] }));
  assert.equal(withMapping.available, true);
  assert.deepEqual(withMapping.mappedFields, ['Manufacturer']);
  assert.equal(withMapping.unassigned.result.kpis.registrations, 1);
  const inferred = { ...source }; delete inferred.Manufacturer; delete inferred.RegistrationManufacturingSite;
  assert.equal(deriveSiteViews(model([inferred])).available, false);
  assert.equal(deriveSiteViews(model([], { mappedFields: ['RegistrationManufacturingSite'] })).available, true);
  assert.equal(deriveSiteViews(model([], { mappedFields: [] })).available, false);
});

test('Focused list and CSV use matching memberships while full canonical site evidence remains in Details', () => {
  const analyzed = model([row(), row({ Manufacturer: 'ADJ', Product: 'Product B', ProductFamily: 'Family B', CatalogNumber: 'CODE-B' })]);
  const focused = derive(analyzed, { siteFocus: 'ABO' }), record = focused.records[0];
  assert.deepEqual(record.legalSites, ['ABO', 'ADJ']);
  assert.deepEqual(siteEvidence(record).legal, ['ABO']);
  assert.deepEqual(record.productFamilies, ['Family A']);
  assert.equal(record.matchingRows.length, 1);
  const csv = toCsv(focused.records);
  assert.match(csv, /ABO/);
  assert.doesNotMatch(csv, /ADJ|Product B|Family B|CODE-B/);
});

test('Site views ignore current focus for overview, preserve all other filters and keep missing IDs reviewable', () => {
  const analyzed = model([row(), row({ RegistrationID: 'REG-2', Manufacturer: 'ADJ', RegistrationEnd: '2027-01-01' }),
    row({ RegistrationID: null, Manufacturer: '' })]);
  const overview = deriveSiteViews(analyzed, { siteFocus: 'ABO' });
  assert.equal(overview.base.kpis.registrations, 2);
  assert.equal(bucket(overview, 'ADJ').kpis.registrations, 1);
  assert.equal(overview.unassigned.result.kpis.registrations, 0);
  assert.equal(overview.unassigned.result.review.length, 1);
  assert.equal(overview.unassigned.result.kpis.missingIDRows, 1);
  assert.deepEqual(ids(deriveSiteViews(analyzed, { expiry: 'next90' }).base), ['REG-2']);
  assert.equal(derive(analyzed, { siteFocus: 'stale-site' }).kpis.registrations, 0);
  assert.deepEqual(ids(derive(analyzed, { siteFocus: null })), ['REG-1', 'REG-2']);
  assert.deepEqual(ids(derive(analyzed, { siteFocus: 'all' })), ['REG-1', 'REG-2']);
});

test('Large joined membership sets derive site views without source mutation or repeated registration counting', () => {
  const rows = Array.from({ length: 13000 }, (_, index) => row({ RegistrationID: 'REG-' + Math.floor(index / 10),
    Manufacturer: index % 2 ? 'ABO' : 'ADJ', CatalogNumber: 'CODE-' + index }));
  const sample = JSON.stringify(rows[0]), analyzed = model(rows), start = performance.now();
  const result = deriveSiteViews(analyzed), elapsed = performance.now() - start;
  assert.equal(result.base.kpis.registrations, 1300);
  assert.equal(bucket(result, 'ABO').kpis.registrations, 1300);
  assert.equal(bucket(result, 'ADJ').kpis.registrations, 1300);
  assert.equal(result.unassigned.result.kpis.registrations, 0);
  assert.equal(JSON.stringify(rows[0]), sample);
  assert.ok(elapsed < 10000, 'Site view derivation exceeded generous 10-second regression budget: ' + elapsed.toFixed(0) + ' ms');
});
