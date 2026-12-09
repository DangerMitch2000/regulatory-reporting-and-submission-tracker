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
  const {countryAliasCases,countryAliasAdditions,countryAliasUnplaced,countryAliasActivityUnplaced,countryAliasRows}=require('./activity-map-browser-checks.cjs');
  for(const [raw,id]of countryAliasCases)assert.equal(nameOwners.get(normalize(raw)),id,'Exact source label must resolve: '+raw);
  for(const raw of countryAliasUnplaced.filter(Boolean))assert(!nameOwners.has(normalize(raw)),'Never guess a country for '+raw);
  const rows=countryAliasRows(),total=countryAliasCases.length+countryAliasUnplaced.length,countryCount=new Set(countryAliasCases.map(([,id])=>id)).size;
  const model=source=>analyze(source,{countries,now:'2026-11-04',mappedFields:FIELD_NAMES});
  const analyzed=model(rows),coverage=derive(analyzed,{units:['ID']});
  assert.equal(coverage.kpis.registrations,total,'Canonical-name joined duplicates do not inflate registrations');assert.equal(coverage.kpis.countries,countryCount);assert.equal(coverage.kpis.unmappedRegistrations,countryAliasActivityUnplaced.length);
  for(const [i,[,country]]of countryAliasCases.entries()){const record=analyzed.records.find(r=>r.id==='ALIAS-REG-'+(i+1));assert.equal(record.countryStatus,'mapped');assert.deepEqual(record.countryIds,[country],'Alias plus canonical spelling is one country, not a conflict');}
  assert.equal(derive(analyzed,{countries:['410']}).kpis.registrations,3,'Canonical country filters match all three Korean source spellings');
  const siteViews=deriveSiteViews(analyzed,{units:['ID']});for(const key of ['ADK','AJG']){const result=siteViews.sites.find(s=>s.key===key).result;assert.equal(result.kpis.registrations,total);assert.equal(result.kpis.countries,countryCount);assert.equal(result.kpis.unmappedRegistrations,countryAliasActivityUnplaced.length);}
  const activity=deriveActivity(analyzed,{units:['ID']},{year:2026});
  const addedNames=new Set(countryAliasAdditions.map(([raw])=>normalize(raw))),withoutNewAliases=countries.map(c=>({...c,aliases:c.aliases.filter(a=>!addedNames.has(normalize(a)))}));
  const beforeAliases=analyze(rows,{countries:withoutNewAliases,now:'2026-11-04',mappedFields:FIELD_NAMES}),oldCoverage=derive(beforeAliases,{units:['ID']});
  assert.equal(oldCoverage.kpis.registrations,coverage.kpis.registrations,'Alias corrections preserve every registration identity');
  assert.equal(oldCoverage.kpis.unmappedRegistrations-coverage.kpis.unmappedRegistrations,countryAliasAdditions.length,'Seven formerly unmatched source spellings leave the unplaced review without losing records');
  for(const [raw,id]of countryAliasAdditions){
    const r={...rows[0],RegistrationCountry:raw,Country:'France'},primary=model([r]);assert.deepEqual(primary.records[0].countryIds,[id],'Registration country takes precedence for '+raw);
    const conflicting=model([{...r,Product:'Visible'},{...r,RegistrationCountry:'Germany',Product:'Hidden'}]),scoped=derive(conflicting,{products:['Visible']});assert.equal(scoped.kpis.unmappedRegistrations,1);assert.equal(scoped.kpis.mappedRegistrations,0,'A newly recognized alias cannot conceal conflicting country evidence');
    const application=deriveActivitySites(deriveActivity(model([{...r,Country:raw,RegistrationCountry:'Germany'}]),{},{year:2026}));assert.deepEqual(application.countries.map(c=>c.id),[id],'Activity country takes precedence for '+raw);
  }
  for(const metric of ['submissions','approvals','renewals','keySubmissions','keyApprovals']){
    assert.equal(activity.metrics[metric].count,total,metric+' overall achievements remain distinct and unchanged');
    const mapped=deriveActivitySites(activity,{metric});assert.equal(mapped.count,total);assert.equal(mapped.countryCount,countryCount);assert.equal(mapped.unplacedCount,countryAliasActivityUnplaced.length);assert.equal(mapped.groups.find(g=>g.key==='who').count,1);assert.equal(mapped.groups.find(g=>g.key==='eu').count,1);
    const previous=deriveActivitySites(deriveActivity(beforeAliases,{units:['ID']},{year:2026}),{metric});assert.equal(previous.count,mapped.count,metric+' overall achievements never change when country aliases improve');assert.equal(previous.unplacedCount-mapped.unplacedCount,countryAliasAdditions.length,metric+' unplaced record count falls by the corrected seven source spellings');
    for(const key of ['ADK','AJG']){const site=mapped.sites.find(s=>s.key===key);assert.equal(site.count,total);assert.equal(site.countryCount,countryCount);assert.equal(site.unplacedCount,countryAliasActivityUnplaced.length);assert.equal(site.countries.find(c=>c.id==='410').count,3);assert.equal(site.groups.find(g=>g.key==='who').count,1);assert.equal(site.groups.find(g=>g.key==='eu').count,1);}
  }
  const activityFiltered=deriveActivity(analyzed,{countries:['410']},{year:2026});assert.equal(activityFiltered.metrics.approvals.count,3);assert.equal(deriveActivitySites(activityFiltered).countryCount,1);
  const first=rows[0],countryConflict=model([{...first,Product:'Visible'},{...first,Product:'Hidden',Country:'Germany',RegistrationCountry:'Germany'}]);
  const filteredConflict=derive(countryConflict,{products:['Visible']});assert.equal(filteredConflict.records[0].countryStatus,'conflict');assert.deepEqual(filteredConflict.records[0].countryIds,[],'A corrected alias must not hide a genuine conflicting registration country');assert.equal(filteredConflict.kpis.unmappedRegistrations,1);
  const dateConflict=model([{...first,Product:'Visible'},{...first,Product:'Hidden',Country:'South Korea',RegistrationCountry:'South Korea',ActualApproval:'2026-04-02'}]);
  const conflictActivity=deriveActivity(dateConflict,{products:['Visible'],countries:['410']},{year:2026});assert.equal(conflictActivity.metrics.approvals.count,0,'Filtering one spelling/product cannot hide a canonical RO actual-date conflict');assert.equal(conflictActivity.metrics.submissions.count,1);
  const {activityGroupRows}=require('./activity-group-browser-checks.cjs');const groupRows=activityGroupRows(),before=JSON.stringify(groupRows),groupModel=model(groupRows);
  const groupActivity=(state={},year=2026,m=groupModel)=>deriveActivity(m,{units:['ID'],...state},{year});
  const group=(view,key)=>view.groups.find(g=>g.key===key),site=(view,key)=>[...view.sites,view.other,view.unassigned].find(s=>s.key===key);
  for(const metric of ['submissions','approvals','renewals','keySubmissions','keyApprovals']){
    const v=deriveActivitySites(groupActivity(),{metric}),prefix=metric==='submissions'||metric==='keySubmissions'?'GROUP-SUB-':'GROUP-RO-';
    assert.equal(v.count,8);assert.equal(v.countryCount,1,'WHO/EU memberships do not invent national coverage');assert.equal(v.groupCount,4,'One record shared across WHO/EU is counted once in group total');assert.equal(v.unplacedCount,4);
    assert.deepEqual(group(v,'who').records.map(r=>r.id).sort(),['SHARED','UNASSIGNED','X'].map(id=>prefix+id));assert.deepEqual(group(v,'eu').records.map(r=>r.id).sort(),['OTHER','UNASSIGNED','X'].map(id=>prefix+id));
    assert.deepEqual(group(site(v,'ADK'),'who').records.map(r=>r.id),[prefix+'SHARED'],'ADK must not borrow WHO from another site on the same record');assert.deepEqual(group(site(v,'ADK'),'eu').records.map(r=>r.id),[prefix+'X']);assert.equal(group(site(v,'ABO'),'eu').count,0);
    assert(group(site(v,'ADK'),'eu').records[0].rows.every(r=>['EU','European Union (EU - Multicountry)'].includes(r.Country)),'Group evidence contains only source rows for that group');
    for(const key of ['who','eu']){const blank=group(v.unassigned,key);assert.equal(blank.count,1);assert(blank.records[0].rows.every(r=>!r.Manufacturer&&!r.RegistrationManufacturingSite),'A known national site cannot fill a blank group membership');}
    assert.equal(group(v.other,'eu').count,1);assert.equal(site(v,'ADK').countries.find(c=>c.id==='250').count,2);assert.equal(v.countries.length,1);
  }
  const previous=deriveActivitySites(groupActivity({},2025));assert.equal(previous.count,1);assert.equal(group(previous,'eu').count,1);assert.equal(group(previous,'who').count,0);
  const product=deriveActivitySites(groupActivity({products:['Alpha']}));assert.equal(group(product,'who').count,2);assert.equal(group(site(product,'ABO'),'who').count,0);assert.equal(group(product,'eu').count,3);
  const rawWho=deriveActivitySites(groupActivity({countries:['raw:who']}));assert.equal(rawWho.count,1,'Raw WHO filter remains distinct from the WHO (Multi-country) source option');assert.equal(group(rawWho,'who').count,1);assert.equal(group(rawWho,'eu').count,0);
  const unavailable=omit=>analyze(groupRows,{countries,now:'2026-11-04',mappedFields:FIELD_NAMES.filter(f=>!omit.includes(f))});
  for(const omit of [['Country','RegistrationCountry'],['ActualApproval']]){const v=deriveActivitySites(groupActivity({},2026,unavailable(omit)));for(const key of ['who','eu']){assert.equal(group(v,key).count,null);assert.equal(group(v,key).available,false);}}
  const noSites=deriveActivitySites(groupActivity({},2026,unavailable(['Manufacturer','RegistrationManufacturingSite'])));assert.equal(group(noSites,'who').count,3);assert.equal(group(site(noSites,'ADK'),'who').count,null);
  const empty=deriveActivitySites(groupActivity({},2026,model([])));assert.equal(group(empty,'who').count,0);assert.equal(group(empty,'eu').count,0);assert.equal(group(empty,'who').available,true);assert.equal(JSON.stringify(groupRows),before,'Grouping preserves every original source row');
  console.log('PASS Activity groups: exact raw aliases, national/group overlap, all metrics, site evidence, Other/Unassigned, eligibility, raw filters and unavailable versus zero.');
  assert.equal(coverage.kpis.groupRegistrations,2);assert.equal(coverage.groups.find(g=>g.key==='who').count,1);assert.equal(coverage.groups.find(g=>g.key==='eu').count,1);
  await require('./coverage-group-browser-checks.cjs').coverageGroupLogicChecks();
  console.log('PASS country aliases: exact source spellings, unchanged geometry/identities, shared Coverage/Activity/site resolution, deduplication, canonical filtering/conflicts and preserved unsupported and ambiguous labels.');
})().catch(error=>{console.error(error);process.exitCode=1;});
