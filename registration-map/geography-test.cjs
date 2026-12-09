'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const file = path.join(__dirname, 'geography.json');
const bytes = fs.readFileSync(file);
const map = JSON.parse(bytes);
const countries = map.countries;
const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
assert.equal(map.width, 1000);
assert.equal(map.height, 520);
assert.equal(countries.length, 241, 'All pinned source features except Antarctica must survive');
assert(bytes.length < 1_000_000, 'Geography must remain a compact offline asset');
assert.equal(map.source.revision, '9380cca83db5f9aef52d5e762765100745f84b27');
assert.equal(map.source.sha256, '3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb');
assert(map.source.url.includes(map.source.revision), 'Source must use an immutable revision');
assert.equal(map.source.license, 'Public domain');
const identityGeometry=countries.map(country=>Object.fromEntries(['id','name','iso2','iso3','path','cx','cy'].map(key=>[key,country[key]])));
assert.equal(createHash('sha256').update(JSON.stringify(identityGeometry)).digest('hex'),'b8fd7a60d89a69234ce276e24e0f13e9de3fb7c6dbbbaad0a384cf4a4092d45a','Country alias corrections must preserve every country identity, polygon and anchor');

const ids = new Set(), names = new Set(), codeOwners = new Map(), nameOwners = new Map();
let pathPoints = 0;
for (const country of countries) {
  const context = `${country.name} (${country.id})`;
  assert.match(country.id, /^(\d{3}|NE-[A-Z]{3})$/, context);
  assert(!ids.has(country.id), `Duplicate ID ${context}`);
  ids.add(country.id);
  assert.equal(typeof country.name, 'string');
  assert(country.name.trim().length > 0);
  assert(!names.has(country.name), `Duplicate display name ${context}`);
  names.add(country.name);
  assert.match(country.iso2, /^([A-Z]{2})?$/, context);
  assert.match(country.iso3, /^([A-Z]{3})?$/, context);
  for (const code of [country.iso2, country.iso3].filter(Boolean)) {
    assert(!codeOwners.has(code), `Ambiguous code ${code}: ${context} / ${codeOwners.get(code)}`);
    codeOwners.set(code, country.id);
  }
  assert(Array.isArray(country.aliases), context);
  for (const label of [country.name, country.iso2, country.iso3, ...country.aliases].filter(Boolean)) {
    assert.equal(typeof label, 'string');
    const key = normalize(label);
    assert(key, context);
    assert(!nameOwners.has(key) || nameOwners.get(key) === country.id, `Ambiguous alias ${label}: ${context}`);
    nameOwners.set(key, country.id);
  }
  for (const coordinate of ['cx', 'cy']) assert(Number.isFinite(country[coordinate]), `${context} ${coordinate}`);
  assert(country.cx >= 0 && country.cx <= map.width, `Anchor outside viewBox: ${context}`);
  assert(country.cy >= 0 && country.cy <= map.height, `Anchor outside viewBox: ${context}`);
  assert.match(country.path, /^M[\d.,MLZ-]+Z$/, `Empty or invalid path: ${context}`);
  const coordinates = [...country.path.matchAll(/[ML](-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)];
  assert(coordinates.length >= 3, `No polygon coordinates: ${context}`);
  pathPoints += coordinates.length;
  const rebuilt = coordinates.map(match => match[0]).join('');
  assert.equal(rebuilt, country.path.replaceAll('Z', ''), `Unparsed SVG path command: ${context}`);
  for (const match of coordinates) {
    const [x, y] = [+match[1], +match[2]];
    assert(Number.isFinite(x) && Number.isFinite(y), `Nonfinite polygon: ${context}`);
    assert(x >= 0 && x <= map.width && y >= 0 && y <= map.height, `Polygon outside viewBox: ${context}`);
    assert(/^\d+(?:\.\d)?$/.test(match[1]) && /^\d+(?:\.\d)?$/.test(match[2]), `Path precision regression: ${context}`);
  }
}

const byCode = code => countries.find(country => country.iso2 === code);
for (const code of ['SG', 'MT', 'BH', 'AD', 'MC', 'SM', 'VA', 'LI', 'NR', 'TV', 'MV', 'MH', 'PW', 'KI', 'SC', 'MU', 'BB', 'LC', 'GD', 'KN', 'HK', 'MO']) {
  const country = byCode(code);
  assert(country, `Small country/territory missing: ${code}`);
  assert(country.path && Number.isFinite(country.cx) && Number.isFinite(country.cy), `No small-country hit target: ${code}`);
}
assert.equal(byCode('BH').id, '048', 'Leading zeros in ISO numeric identifiers must survive');
assert.equal(byCode('AU').id, '036');
assert.equal(byCode('FR').iso3, 'FRA', 'France uses source ISO_A3_EH fallback');
assert.equal(byCode('NO').iso3, 'NOR', 'Norway uses source ISO_A3_EH fallback');
assert.equal(byCode('XK').id, 'NE-KOS', 'Do not fabricate Kosovo ISO numeric value');
assert.equal(byCode('XK').iso3, '', 'Do not mislabel a non-ISO code as ISO alpha-3');
assert.equal(byCode('TW').iso3, 'TWN');
assert.notEqual(byCode('TW').id, byCode('CN').id);
assert.notEqual(byCode('HK').id, byCode('CN').id);
assert.notEqual(byCode('KP').id, byCode('KR').id);
assert.notEqual(byCode('CD').id, byCode('CG').id);
for (const alias of ['congo', 'korea', 'virginislands']) assert(!nameOwners.has(alias), `Ambiguous generic name must not resolve: ${alias}`);
for (const id of ['NE-IOA', 'NE-ATC']) {
  const territory = countries.find(country => country.id === id);
  assert(territory);
  assert.equal(territory.iso2, '');
  assert.equal(territory.iso3, '');
}
assert(!countries.some(country => country.name === 'Antarctica'));
assert(pathPoints > 20_000, 'Coastline detail should survive simplification');

// The downloaded input is a build cache, never a runtime asset. If present, verify
// provenance and preserve the exact feature inventory against the pinned source.
const cache = path.resolve(__dirname, '../output/registration-map-geography/ne_50m_admin_0_countries.geojson');
if (fs.existsSync(cache)) {
  const sourceBytes = fs.readFileSync(cache);
  assert.equal(createHash('sha256').update(sourceBytes).digest('hex'), map.source.sha256);
  const source = JSON.parse(sourceBytes);
  assert.equal(source.features.length - 1, countries.length);
  for (const feature of source.features.filter(feature => feature.properties.ADM0_A3 !== 'ATA')) {
    const p = feature.properties;
    const name = p.NAME_EN || p.NAME_LONG || p.ADMIN;
    assert(names.has(name), `Source map feature silently lost: ${name}`);
  }
}
console.log(`Geography checks passed: ${countries.length} features, ${pathPoints} path points, ${bytes.length} bytes; source and small-country identities verified.`);

(async()=>{
  const {FIELD_NAMES,analyze,derive,deriveSiteViews,deriveActivity,deriveActivitySites}=await import('./logic.mjs');
  const {countryAliasCases,countryAliasUnplaced,countryAliasRows}=require('./activity-map-browser-checks.cjs');
  for(const [raw,id]of countryAliasCases)assert.equal(nameOwners.get(normalize(raw)),id,'Exact source label must resolve: '+raw);
  for(const raw of countryAliasUnplaced.filter(Boolean))assert(!nameOwners.has(normalize(raw)),'Never guess a country for '+raw);
  const rows=countryAliasRows(),total=countryAliasCases.length+countryAliasUnplaced.length;
  const model=source=>analyze(source,{countries,now:'2026-11-04',mappedFields:FIELD_NAMES});
  const analyzed=model(rows),coverage=derive(analyzed,{units:['ID']});
  assert.equal(coverage.kpis.registrations,total,'Canonical-name joined duplicates do not inflate registrations');assert.equal(coverage.kpis.countries,7);assert.equal(coverage.kpis.unmappedRegistrations,countryAliasUnplaced.length);
  for(const [i,[,country]]of countryAliasCases.entries()){const record=analyzed.records.find(r=>r.id==='ALIAS-REG-'+(i+1));assert.equal(record.countryStatus,'mapped');assert.deepEqual(record.countryIds,[country],'Alias plus canonical spelling is one country, not a conflict');}
  assert.equal(derive(analyzed,{countries:['410']}).kpis.registrations,3,'Canonical country filters match all three Korean source spellings');
  const siteViews=deriveSiteViews(analyzed,{units:['ID']});for(const key of ['ADK','AJG']){const result=siteViews.sites.find(s=>s.key===key).result;assert.equal(result.kpis.registrations,total);assert.equal(result.kpis.countries,7);assert.equal(result.kpis.unmappedRegistrations,countryAliasUnplaced.length);}
  const activity=deriveActivity(analyzed,{units:['ID']},{year:2026});
  for(const metric of ['submissions','approvals','renewals','keySubmissions','keyApprovals']){
    assert.equal(activity.metrics[metric].count,total,metric+' overall achievements remain distinct and unchanged');
    const mapped=deriveActivitySites(activity,{metric});assert.equal(mapped.count,total);assert.equal(mapped.countryCount,7);assert.equal(mapped.unplacedCount,countryAliasUnplaced.length);
    for(const key of ['ADK','AJG']){const site=mapped.sites.find(s=>s.key===key);assert.equal(site.count,total);assert.equal(site.countryCount,7);assert.equal(site.unplacedCount,countryAliasUnplaced.length);assert.equal(site.countries.find(c=>c.id==='410').count,3);}
  }
  const activityFiltered=deriveActivity(analyzed,{countries:['410']},{year:2026});assert.equal(activityFiltered.metrics.approvals.count,3);assert.equal(deriveActivitySites(activityFiltered).countryCount,1);
  const first=rows[0],countryConflict=model([{...first,Product:'Visible'},{...first,Product:'Hidden',Country:'Germany',RegistrationCountry:'Germany'}]);
  const filteredConflict=derive(countryConflict,{products:['Visible']});assert.equal(filteredConflict.records[0].countryStatus,'conflict');assert.deepEqual(filteredConflict.records[0].countryIds,[],'A corrected alias must not hide a genuine conflicting registration country');assert.equal(filteredConflict.kpis.unmappedRegistrations,1);
  const dateConflict=model([{...first,Product:'Visible'},{...first,Product:'Hidden',Country:'South Korea',RegistrationCountry:'South Korea',ActualApproval:'2026-04-02'}]);
  const conflictActivity=deriveActivity(dateConflict,{products:['Visible'],countries:['410']},{year:2026});assert.equal(conflictActivity.metrics.approvals.count,0,'Filtering one spelling/product cannot hide a canonical RO actual-date conflict');assert.equal(conflictActivity.metrics.submissions.count,1);
  console.log('PASS country aliases: exact source spellings, unchanged geometry/identities, shared Coverage/Activity/site resolution, deduplication, canonical filtering/conflicts and preserved unplaced groups.');
})().catch(error=>{console.error(error);process.exitCode=1;});
