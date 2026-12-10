const assert=require('node:assert/strict'),s=require('./states');
assert.equal(Object.values(s.catalogs).flat().length,40);
const known=[...new Set(Object.values(s.catalogs).flat().map(s.normalize))];assert.equal(new Set(known.map(s.colour)).size,25,'Related approval, expiry and cancellation labels share lifecycle colours');
const rows=[{AppID:'A',ROID:'R',SubID:'S',AppStatus:'Active',ROStatus:'Planned',SubStatus:'Completed',EventName:'E',EventState:'Planned State'},{AppID:'B',ROID:'R2',SubID:'S2',AppStatus:'Inactive',ROStatus:'In Progress',SubStatus:'Planned'}],a=s.analyze(rows),excluded=Object.fromEntries(Object.keys(s.catalogs).map(f=>[f,new Set()]));
excluded.SubStatus.add('planned');assert.equal(s.matches(rows[0],a,excluded),true,'RO Planned is independent of submission Planned');assert.equal(s.matches(rows[1],a,excluded),false);
const conflicts=s.analyze([...rows,{...rows[0],AppStatus:'Inactive'}]);assert.equal([...conflicts.AppStatus.values()][0],'conflicting values');
assert.notEqual(s.colour('In Progress'),s.colour('Ready For Submission'));assert.notEqual(s.colour('Sent To Health Authority'),s.colour('Distributed'));assert.notEqual(s.colour('Active'),s.colour('Planned'));
assert.deepEqual(s.catalogs.RegistrationState,['Approved','Canceled','Conditionally Approved','Expired','Planned','Rejected','Withdrawn','Not recorded']);
const applicationRows=[
 {AppID:'inactive',ROID:'nested1',SubID:'child1',AppStatus:' InAcTiVe '},
 {AppID:'inactive',ROID:'nested2',SubID:'child2',AppStatus:null},
 {AppID:'inactive-parent',AppStatus:'Inactive'},
 {AppID:'active',SubID:'inactive-submission',AppStatus:'Active',SubStatus:'Inactive'},
 {AppID:'blank',SubID:'blank-state'},
 {AppID:'conflict',SubID:'review',AppStatus:'Active'},
 {AppID:'conflict',SubID:'review',AppStatus:'Inactive'},
 {AppID:'unknown',AppStatus:'Pending verification'},
 {AppID:null,ROID:'unlinked-ro',AppStatus:'Inactive'},
 {AppID:'',SubID:'unlinked-submission',AppStatus:'Active'},
 {EventName:'event-only',AppStatus:'Inactive'},
 {ChangeID:'change-only'}
],applicationAnalysis=s.analyze(applicationRows),applicationDefault=Object.fromEntries(Object.keys(s.catalogs).map(f=>[f,new Set(f==='AppStatus'?['inactive']:[])]));
assert.deepEqual(applicationRows.map(r=>s.matches(r,applicationAnalysis,applicationDefault)),[false,false,false,true,true,true,true,true,true,true,true,true],'Only canonically inactive identified applications and all their children are excluded');
assert.equal(applicationAnalysis.AppStatus.get(JSON.stringify([''])),'not recorded','Orphans never share stray application-state evidence');
applicationDefault.AppStatus.clear();assert.ok(applicationRows.every(r=>s.matches(r,applicationAnalysis,applicationDefault)),'Explicit All preserves every delivered source row');
const changedAnalysis=s.analyze([{...applicationRows[0],AppStatus:'Active'},applicationRows[1]]);applicationDefault.AppStatus.add('inactive');assert.ok(s.matches(applicationRows[1],changedAnalysis,applicationDefault),'Canonical state follows refreshed source evidence instead of stale classification');
console.log('PASS: registration and existing lifecycle options, independent field filtering and whole-entity conflicts.');
