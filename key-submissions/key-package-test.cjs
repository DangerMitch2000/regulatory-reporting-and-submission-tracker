const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {dependency}=require('./key-test-tools.cjs');
(async()=>{
 const dir=path.join(__dirname,'key-submissions','dist'),files=fs.readdirSync(dir).filter(name=>name.endsWith('.1.3.0.0.pbiviz'));assert.equal(files.length,1,'One exact1.3.0.0 package');
 const zip=await dependency('jszip').loadAsync(fs.readFileSync(path.join(dir,files[0]))),manifest=JSON.parse(await zip.file('package.json').async('string')),resource=manifest.resources.find(item=>item.file.endsWith('.pbiviz.json')),pkg=JSON.parse(await zip.file(resource.file).async('string'));
 assert.equal(pkg.visual.guid,'keySubmissionsD153EA00710845949B8E6A103F55F801');assert.equal(pkg.visual.version,'1.3.0.0');assert.equal(pkg.apiVersion,'5.11.0');assert.deepEqual(pkg.capabilities.privileges,[]);assert.equal(pkg.capabilities.suppressDefaultTitle,true);
 const {roles}=await import('./key-submissions.logic.js');assert.equal(roles.length,16);assert.deepEqual(pkg.capabilities.dataRoles.map(role=>role.name),roles);assert.deepEqual(pkg.capabilities.dataViewMappings[0].table.rows.select.map(item=>item.for.in),roles);assert.equal(pkg.capabilities.dataViewMappings[0].table.rows.dataReductionAlgorithm.window.count,30000);
 assert.match(pkg.content.css,/Wallace Sans Light/);assert.match(pkg.content.js,/presentation-toggle/);assert.match(pkg.content.js,/executive-toggle/);assert.match(pkg.content.css,/\.exec-headline/);await require('./key-browser-test.cjs').run({packaged:pkg});console.log('PASS package metadata, preserved identity/16 mappings, offline privileges, suppressed generated title and actual1.3.0.0 runtime.');
})().catch(error=>{console.error(error);process.exitCode=1;});
