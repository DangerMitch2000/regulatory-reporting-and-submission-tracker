(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.regulatoryRelationships=api;})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const KINDS=Object.freeze([
  {kind:'change',field:'ChangeID',stateField:'ChangeStatus',label:'Change IDs',level:-2},
  {kind:'event',field:'EventName',stateField:'EventState',label:'Events',level:-1},
  {kind:'application',field:'AppID',stateField:'AppStatus',urlField:'ApplicationURL',label:'Applications',level:0},
  {kind:'ro',field:'ROID',stateField:'ROStatus',urlField:'RegulatoryObjectiveURL',label:'ROs',level:1},
  {kind:'submission',field:'SubID',stateField:'SubStatus',urlField:'SubmissionURL',label:'Submissions',level:2},
  {kind:'registration',field:'RegistrationID',stateField:'RegistrationState',urlField:'RegistrationURL',label:'Registrations',level:3}
 ].map((kind,index)=>Object.freeze({...kind,type:kind.kind,index})));
 const text=value=>value==null?'':String(value).trim();
 const normalize=value=>text(value).toLowerCase();
 const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
 const order=(a,b)=>collator.compare(a,b)||(a<b?-1:a>b?1:0);
 const graphKey=(kind,id)=>JSON.stringify([kind,text(id)]);
 const edgeKey=(source,target)=>JSON.stringify([source,target]);
 const evidenceCache=new WeakMap();
 const changeLinked=row=>!!(text(row.ChangeID)&&text(row.EventName)&&text(row.EventQMS)&&normalize(row.EventQMS)===normalize(row.ChangeQMS));

 /** Global evidence can withhold a state/link/URL, but never expands graph scope. */
 function analyzeEvidence(rows=[]){
  if(evidenceCache.has(rows))return evidenceCache.get(rows);
  const byKey=new Map();
  for(const row of rows)for(const kind of KINDS){
   const id=text(row[kind.field]);if(!id)continue;
   const key=graphKey(kind.kind,id);
   if(!byKey.has(key))byKey.set(key,{states:new Set(),urls:new Set(),parents:kind.kind==='registration'?{AppID:new Set(),ROID:new Set(),SubID:new Set()}:null});
   const evidence=byKey.get(key),state=text(row[kind.stateField]),url=kind.urlField?text(row[kind.urlField]):'';
   if(state)evidence.states.add(state);if(url)evidence.urls.add(url);
   if(evidence.parents)for(const [field,ids]of Object.entries(evidence.parents)){const value=text(row[field]);if(value)ids.add(value);}
  }
  for(const evidence of byKey.values()){
   evidence.states=[...evidence.states].sort(order);evidence.urls=[...evidence.urls].sort(order);
   evidence.parentConflict=!!evidence.parents&&Object.values(evidence.parents).some(ids=>ids.size>1);
  }
  const result={byKey};evidenceCache.set(rows,result);return result;
 }

 function nodeState(kind,evidence,config){
  const values=evidence?.states||[],keys=[...new Set(values.map(value=>config?.normalize?config.normalize(value):normalize(value)).filter(Boolean))];
  const key=keys.length>1?'conflicting values':keys[0]||'not recorded';
  const canonical=(config?.catalogs?.[kind.stateField]||[]).find(value=>(config?.normalize?config.normalize(value):normalize(value))===key);
  const label=key==='conflicting values'?'Conflicting values':key==='not recorded'?'Not recorded':canonical||values[0];
  const color=config?.colour?.(key)||'#abb4c2';
  return {state:label,stateKey:key,stateValues:[...values],color,dark:config?.dark?.[color]||color,light:config?.light?.[color]||color};
 }

 function buildGraph(rows=[],{evidence=analyzeEvidence(rows),stateConfig,resolveURL,isChangeLinked=changeLinked}={}){
  const byKey=new Map(),edgesByKey=new Map(),pathsByKey=new Map();
  for(const row of rows){
   if(!row||typeof row!=='object')continue;
   const keys=KINDS.map(kind=>{
    const id=text(row[kind.field]);if(!id)return null;
    const key=graphKey(kind.kind,id);let node=byKey.get(key);
    if(!node){
     const global=evidence.byKey.get(key),url=kind.urlField&&resolveURL?resolveURL(global?.urls||[]):{url:null,issue:'',values:[]};
     node={key,kind:kind.kind,type:kind.kind,id,label:id,column:kind.index,level:kind.level,
      ...nodeState(kind,global,stateConfig),url:url.url,urlIssue:url.issue||'',urlValues:url.values||[],linkIssues:new Set(),countries:new Set(),canOpenDetails:false};
     if(global?.parentConflict)node.linkIssues.add('Conflicting parent links in loaded records');
     byKey.set(key,node);
    }
    const country=text(row.Country)||text(row.RegistrationCountry);if(country)node.countries.add(country);
    return key;
   });
   const linked=[];
   for(let i=0;i<keys.length-1;i++){
    const source=keys[i],target=keys[i+1];let allowed=!!source&&!!target;
    if(allowed&&i===0&&!isChangeLinked(row)){
     allowed=false;byKey.get(source).linkIssues.add('Link not confirmed');byKey.get(target).linkIssues.add('Link not confirmed');
    }
    if(allowed&&i===4&&evidence.byKey.get(target)?.parentConflict)allowed=false;
    linked[i]=allowed;
    if(allowed){const key=edgeKey(source,target);if(!edgesByKey.has(key))edgesByKey.set(key,{key,source,target});}
   }
   // Follow each delivered contiguous path. Traversing the aggregated edge graph
   // would cross from one event to another event's RO through a shared application.
   let segment=[];
   const finish=()=>{if(!segment.length)return;const key=JSON.stringify(segment);if(!pathsByKey.has(key))pathsByKey.set(key,{nodeKeys:segment,edgeKeys:segment.slice(1).map((target,i)=>edgeKey(segment[i],target))});segment=[];};
   for(let i=0;i<keys.length;i++){if(!keys[i]){finish();continue;}if(segment.length&&!linked[i-1])finish();segment.push(keys[i]);}finish();
  }
  const nodes=[...byKey.values()].sort((a,b)=>a.column-b.column||order(a.id,b.id));
  for(const node of nodes){node.countries=[...node.countries].sort(order);node.linkIssues=[...node.linkIssues];}
  const rank=new Map(nodes.map((node,i)=>[node.key,i]));
  const edges=[...edgesByKey.values()].sort((a,b)=>rank.get(a.source)-rank.get(b.source)||rank.get(a.target)-rank.get(b.target));
  const paths=[...pathsByKey.values()],pathsByNode=new Map(nodes.map(node=>[node.key,[]]));
  for(const path of paths)for(const key of path.nodeKeys)pathsByNode.get(key).push(path);
  const columns=KINDS.map(kind=>({...kind,nodes:nodes.filter(node=>node.kind===kind.kind)}));
  const graph={nodes,edges,links:edges,columns,byKey,paths,pathsByNode};graph.trace=key=>traceGraph(graph,key);return graph;
 }

 function traceMany(graph,keys){
  const seeds=[...new Set(keys)].filter(key=>graph.byKey.has(key)),nodeKeys=new Set(seeds),edgeKeys=new Set();
  for(const path of new Set(seeds.flatMap(key=>graph.pathsByNode.get(key)||[]))){for(const key of path.nodeKeys)nodeKeys.add(key);for(const key of path.edgeKeys)edgeKeys.add(key);}
  return {nodeKeys,edgeKeys};
 }
 function traceGraph(graph,key){return traceMany(graph,[key]);}
 function graphWindow(graph,{query='',selectedKey='',limitPerColumn=40,pageByKind={}}={}){
  const q=normalize(query),limit=Number.isFinite(limitPerColumn)?Math.max(1,Math.min(200,Math.floor(limitPerColumn))):40;
  const matches=q?graph.nodes.filter(node=>normalize(node.id).includes(q)):[],trace=q?traceMany(graph,matches.map(node=>node.key)):null;
  const columns=graph.columns.map(column=>{
   const all=trace?column.nodes.filter(node=>trace.nodeKeys.has(node.key)):column.nodes,pageCount=Math.max(1,Math.ceil(all.length/limit));
   let page=Math.max(0,Math.min(pageCount-1,Number(pageByKind[column.kind])||0));
   const selectedIndex=selectedKey?all.findIndex(node=>node.key===selectedKey):-1;if(selectedIndex>=0)page=Math.floor(selectedIndex/limit);
   return {...column,nodes:all.slice(page*limit,(page+1)*limit),total:all.length,page,pageCount};
  });
  const nodes=columns.flatMap(column=>column.nodes),shown=new Set(nodes.map(node=>node.key));
  const eligible=trace?graph.edges.filter(edge=>trace.edgeKeys.has(edge.key)):graph.edges;
  const edges=eligible.filter(edge=>shown.has(edge.source)&&shown.has(edge.target));
  return {nodes,edges,links:edges,columns,totalNodes:columns.reduce((sum,column)=>sum+column.total,0),totalEdges:eligible.length,
   hiddenNodeCount:columns.reduce((sum,column)=>sum+column.total-column.nodes.length,0),hiddenEdgeCount:eligible.length-edges.length,matchCount:matches.length};
 }
 return {KINDS,graphKey,analyzeEvidence,buildGraph,traceGraph,graphWindow};
});
