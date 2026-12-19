// Fictional data shared by the standalone preview and packaged browser tests.
function executiveFixtures(){
 const groups=[
  ['Acute panel',[
   ['Ireland','2026-03-11'],['Ireland','2026-03-11'],['Germany','2026-07-12'],
   ['France','2027-01-19'],['Spain','2027-02-10'],['Italy','2027-03-16'],['Portugal','submission']]],
  ['Viral screen',[
   ['Netherlands','2026-04-14'],['Poland','2026-04-20'],['Denmark','2026-06-03'],
   ['Sweden','2026-08-21'],['Belgium','2026-09-16']]],
  ['Rapid assay',[
   ['France','2026-05-06'],['Spain','2026-06-15'],['Ireland','2026-08-05'],['Australia','2027-08-18']]],
  ['Sample kit',[
   ['New Zealand','2027-04-22'],['Canada','2027-11-04'],['Canada','2027-11-04'],['Canada','2027-11-04']]],
  ['Test reader',[['Germany','2026-11-13'],['Italy','dispatch']]],
  ['Control pack',[['Sweden','2028-04-19']]],
  ['Buffer kit',[['Sweden','2026-10-29']]]
 ];
 const rows=[];
 for(const [Product,items] of groups)for(const [Country,milestone] of items){
  const index=rows.length+1,n=String(index).padStart(3,'0');
  const dispatched=milestone!=='dispatch',submitted=dispatched&&milestone!=='submission',done=milestone.startsWith('2026-');
  const Site=[1,2,4,8,13,16,22].includes(index)?'ADK':['SCR','ADJ','ABO','AJG','ARDG'][index%5];
  rows.push({
   SubID:'SUB-DEMO-'+n,ROID:'RO-DEMO-'+n,KeySubmission:'Key Submissions',BusinessUnit:'ID',DispatchRequired:true,
   Product,Country,Site,SubStatus:done?'Completed':submitted?'Sent To Health Authority':dispatched?'In Progress':'Planned',
   OriginalDispatch:'2026-01-08',LatestDispatch:dispatched?'2026-01-09':'2026-11-20',
   ActualDispatch:dispatched?'2026-01-08':null,LatestSubmission:submitted?'2026-02-01':'2026-12-15',
   ActualSubmission:submitted?'2026-01-28':null,LatestApproval:submitted?milestone:null,
   ActualApproval:done?milestone:null
  });
 }
 return [...rows,{...rows[0],Product:'Additional diagnostic assay'},{...rows.at(-1)},
  {...rows[1],SubID:'NON-KEY',KeySubmission:'Non-Key Submissions'},
  {...rows[1],SubID:'OTHER-BU',BusinessUnit:'CMI'},
  {...rows[1],SubID:'OTHER-YEAR',ActualDispatch:'2027-01-01'}];
}
module.exports={executiveFixtures};
if(require.main===module){
const fs=require('node:fs'),path=require('node:path'),esbuild=require('./key-submissions/node_modules/esbuild');
const app=`import {render} from './key-submissions.ui.js';const rows=${JSON.stringify(executiveFixtures())};
const root=document.getElementById('host');let state={query:'',page:0,selected:null,dispatchFilter:'all',presentation:true,theme:'light'};
function draw(previousSelected=null){const active=document.activeElement,focusKey=root.contains(active)?active.getAttribute('data-focus-key'):null,cursor=active?.type==='search'?active.selectionStart:null;
const view=render(root,rows,{state,synthetic:true,now:new Date('2026-12-03T12:00:00Z'),viewport:{width:root.clientWidth,height:root.clientHeight},onChange:patch=>{const selected=state.selected;state={...state,...patch};draw(selected)}});if(view)state.page=view.page;
if(!state.selected){const target=previousSelected?[...root.querySelectorAll('button[data-record-id],button[data-record-ids]')].find(n=>n.getAttribute('data-record-id')===previousSelected||JSON.parse(n.dataset.recordIds||'[]').includes(previousSelected)):focusKey?[...root.querySelectorAll('[data-focus-key]')].find(n=>n.getAttribute('data-focus-key')===focusKey):null;target?.focus({preventScroll:true});if(target?.type==='search'&&cursor!==null)target.setSelectionRange(cursor,cursor);}}
new ResizeObserver(()=>draw()).observe(root);draw();`;
const code=esbuild.buildSync({absWorkingDir:__dirname,stdin:{contents:app,resolveDir:__dirname,sourcefile:'key-demo-entry.js'},bundle:true,write:false,format:'iife',platform:'browser',minify:false}).outputFiles[0].text.replace(/\r\n/g,'\n');
const css=fs.readFileSync(path.join(__dirname,'key-submissions.css'),'utf8').replace(/\r\n/g,'\n');
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Key Submissions 2026 — fictional presentation demo</title><style>'+css+'body{margin:0;padding:20px;background:#eaf0f8;font:14px "Wallace Sans","Segoe UI",Arial,sans-serif}#host{width:min(1200px,100%);height:760px;margin:auto;box-shadow:0 8px 30px #192e4820;border-radius:8px;overflow:hidden}@media(max-width:600px){body{padding:8px}#host{height:680px}}#host.is-executive{width:min(600px,100%);height:660px}</style><div id="host"></div><script>'+code.replaceAll('</script','<\\/script')+'</script></html>';
fs.writeFileSync(path.join(__dirname,'key-preview.html'),html);
console.log('Generated grouped Key Submissions demo.');
}
