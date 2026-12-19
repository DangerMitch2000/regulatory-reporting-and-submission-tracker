const fs=require('node:fs'),path=require('node:path'),esbuild=require('./key-submissions/node_modules/esbuild');
const sample=`const rows=[];
for(const [Site,size,approved] of [['ADK',7,4],['SCR',5,3],['ADJ',4,2],['ABO',3,2],['AJG',3,1],['ARDG',2,1]]){
 for(let pos=0;pos<size;pos++){
  const i=rows.length,n=String(i+1).padStart(3,'0'),done=pos<approved;
  rows.push({
   SubID:'SUB-DEMO-'+n,ROID:'RO-DEMO-'+n,KeySubmission:'Key Submissions',BusinessUnit:'ID',DispatchRequired:i%6!==0,
   Product:['Rapid diagnostic assay for infectious disease screening','Molecular diagnostic panel and laboratory kit','Portable diagnostic reader and connected accessories','Immunoassay test for professional laboratory use'][i%4]+' '+(i+1),
   Country:['France','Germany','Mexico','Mozambique','Ireland','Thailand'][i%6],Site,
   SubStatus:done?'Completed':i===23?'Planned':i===21?'In Progress':'Sent To Health Authority',
   OriginalDispatch:i%6===0?null:'2026-01-08',LatestDispatch:i%6===0?null:i===23?'2026-12-16':'2026-01-09',
   ActualDispatch:i%6===0||i===23?null:'2026-01-08',LatestSubmission:i===21?'2026-12-01':'2026-02-01',
   ActualSubmission:i===21||i===23?null:'2026-01-28',LatestApproval:done?'2026-11-18':'2027-02-01',
   ActualApproval:done?'2026-'+String(3+i%8).padStart(2,'0')+'-12':null
  });
 }
}
rows.push({...rows[0],Product:'Additional diagnostic assay',Country:'Portugal'});rows.push({...rows[1],SubID:'NON-KEY',KeySubmission:'Non-Key Submissions'});rows.push({...rows[1],SubID:'OTHER-BU',BusinessUnit:'CMI'});rows.push({...rows[1],SubID:'OTHER-YEAR',ActualDispatch:'2027-01-01'});`;
const app=`import {render} from './key-submissions.ui.js';${sample}
const root=document.getElementById('host');let state={query:'',page:0,selected:null,dispatchFilter:'all',presentation:true,theme:'light'};
function draw(previousSelected=null){const active=document.activeElement,focusKey=root.contains(active)?active.getAttribute('data-focus-key'):null,cursor=active?.type==='search'?active.selectionStart:null;
const view=render(root,rows,{state,synthetic:true,now:new Date('2026-12-03T12:00:00Z'),viewport:{width:root.clientWidth,height:root.clientHeight},onChange:patch=>{const selected=state.selected;state={...state,...patch};draw(selected)}});if(view)state.page=view.page;
if(!state.selected){const target=previousSelected?[...root.querySelectorAll('button[data-record-id]')].find(n=>n.getAttribute('data-record-id')===previousSelected):focusKey?[...root.querySelectorAll('[data-focus-key]')].find(n=>n.getAttribute('data-focus-key')===focusKey):null;target?.focus({preventScroll:true});if(target?.type==='search'&&cursor!==null)target.setSelectionRange(cursor,cursor);}}
new ResizeObserver(()=>draw()).observe(root);draw();`;
const code=esbuild.buildSync({absWorkingDir:__dirname,stdin:{contents:app,resolveDir:__dirname,sourcefile:'key-demo-entry.js'},bundle:true,write:false,format:'iife',platform:'browser',minify:false}).outputFiles[0].text.replace(/\r\n/g,'\n');
const css=fs.readFileSync(path.join(__dirname,'key-submissions.css'),'utf8').replace(/\r\n/g,'\n');
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Key Submissions 2026 — fictional presentation demo</title><style>'+css+'body{margin:0;padding:20px;background:#eaf0f8;font:14px "Wallace Sans","Segoe UI",Arial,sans-serif}#host{width:min(1200px,100%);height:760px;margin:auto;box-shadow:0 8px 30px #192e4820;border-radius:8px;overflow:hidden}@media(max-width:600px){body{padding:8px}#host{height:680px}}#host.is-executive{width:min(600px,100%);height:660px}</style><div id="host"></div><script>'+code.replaceAll('</script','<\\/script')+'</script></html>';
fs.writeFileSync(path.join(__dirname,'key-preview.html'),html);
console.log('Generated executive-first Key Submissions demo.');
