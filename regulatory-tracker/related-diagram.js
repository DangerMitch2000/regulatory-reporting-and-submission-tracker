(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.regulatoryRelatedDiagram=api;})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const PAGE_SIZE=16,EDGE_LIMIT=1800,NS='http://www.w3.org/2000/svg';let instance=0;
 const text=value=>value==null?'':String(value),fallbackColumns=[['change','Change IDs'],['event','Events'],['application','Applications'],['ro','ROs'],['submission','Submissions'],['registration','Registrations']];
 function mount(container,options={}){
  const doc=container.ownerDocument,win=doc.defaultView,uid='tracker-related-'+(++instance),make=(tag,content,cls)=>{const item=doc.createElement(tag);if(content!==undefined)item.textContent=content;if(cls)item.className=cls;return item;};
  let graph={nodes:[],links:[]},nodes=new Map(),scopeKey=null,selectedKey='',theme='dark',viewMode='diagram',query='',pages=new Map(),destroyed=false,raf=0,visibleNodes=new Map(),trace={nodeKeys:new Set(),edgeKeys:new Set()};
  const section=make('details',undefined,'tracker-related');section.dataset.relatedSection='';
  const summary=make('summary','Related items');summary.setAttribute('aria-controls',uid+'-body');section.append(summary);
  const body=make('div',undefined,'tracker-related-body');body.id=uid+'-body';section.append(body);
  const toolbar=make('div',undefined,'tracker-related-toolbar'),modes=make('div',undefined,'tracker-related-modes');modes.setAttribute('role','group');modes.setAttribute('aria-label','Related items view');
  const diagramButton=button('Diagram'),listButton=button('List');diagramButton.dataset.relatedView='diagram';listButton.dataset.relatedView='list';modes.append(diagramButton,listButton);
  const searchLabel=make('label',undefined,'tracker-related-search'),searchText=make('span','Find ID'),search=make('input');search.type='search';search.placeholder='Find ID';search.dataset.relatedSearch='';search.setAttribute('aria-label','Find a related record ID or state');searchLabel.append(searchText,search);
  const clear=button('Clear selection');clear.dataset.relatedClear='';toolbar.append(modes,searchLabel,clear);body.append(toolbar);
  const selection=make('div',undefined,'tracker-related-selection');selection.dataset.relatedSelection='';selection.setAttribute('aria-live','polite');body.append(selection);
  const frame=make('div',undefined,'tracker-related-frame');frame.tabIndex=0;frame.setAttribute('role','region');frame.setAttribute('aria-label','Related record diagram; scroll horizontally to see all six record types');
  const canvas=make('div',undefined,'tracker-related-canvas'),svg=doc.createElementNS(NS,'svg');svg.dataset.relatedLinks='';svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  const grid=make('div',undefined,'tracker-related-grid');canvas.append(svg,grid);frame.append(canvas);body.append(frame);
  const note=make('p','Lines show confirmed links. Missing links stay separate.','tracker-related-note');note.dataset.relatedNote='';body.append(note);container.append(section);

  function button(label){const item=make('button',label);item.type='button';return item;}
  function color(node){if(typeof options.resolveColor==='function')return options.resolveColor(node,theme);return node[theme==='light'?'light':'dark']||node.color||'var(--text-secondary)';}
  function columns(){const source=Array.isArray(graph.columns)&&graph.columns.length?graph.columns:fallbackColumns.map(([kind,label])=>({kind,label}));return source.map(column=>({...column,kind:column.kind||column.type,nodes:Array.isArray(column.nodes)?column.nodes:graph.nodes.filter(node=>(node.kind||node.type)===(column.kind||column.type))}));}
  function requestEdges(){if(destroyed)return;if(raf)win.cancelAnimationFrame(raf);raf=win.requestAnimationFrame(()=>{raf=0;drawEdges();});}
  function focusToken(){const active=doc.activeElement;if(!active||!section.contains(active))return null;if(active.dataset.relatedNode)return ['node',active.dataset.relatedNode];if(active.dataset.relatedPage)return ['page',active.dataset.kind,active.dataset.relatedPage];return null;}
  function restoreFocus(token){if(!token)return;const target=token[0]==='node'?visibleNodes.get(token[1]):[...grid.querySelectorAll('[data-related-page]')].find(item=>item.dataset.kind===token[1]&&item.dataset.relatedPage===token[2]);if(target&&!target.disabled)target.focus({preventScroll:true});else frame.focus({preventScroll:true});}
  function updateTrace(){
   trace={nodeKeys:new Set(selectedKey?[selectedKey]:[]),edgeKeys:new Set()};
   if(selectedKey&&typeof graph.trace==='function'){const result=graph.trace(selectedKey);if(result){trace={nodeKeys:new Set(result.nodeKeys||[]),edgeKeys:new Set(result.edgeKeys||[])};trace.nodeKeys.add(selectedKey);}}
   for(const [key,item] of visibleNodes){item.setAttribute('aria-pressed',String(key===selectedKey));item.classList.toggle('is-selected',key===selectedKey);item.classList.toggle('is-linked',!!selectedKey&&trace.nodeKeys.has(key)&&key!==selectedKey);}
  }
  function select(key){selectedKey=nodes.has(key)?key:'';updateTrace();renderSelection();requestEdges();if(typeof options.onSelect==='function')options.onSelect(nodes.get(selectedKey)||null);}
  function renderSelection(){
   selection.replaceChildren();clear.disabled=!selectedKey;const node=nodes.get(selectedKey);
   if(!node){selection.append(make('span','Select a record to highlight its links.','tracker-related-prompt'));return;}
   const identity=make('div',undefined,'tracker-related-selected-identity'),dot=make('span',undefined,'tracker-related-state-dot');dot.style.setProperty('--related-state',color(node));dot.setAttribute('aria-hidden','true');
   const label=make('strong',node.label||node.id),state=make('span',node.state||'Not recorded','tracker-related-selected-state');identity.append(dot,label,state);selection.append(identity);
   const actions=make('div',undefined,'tracker-related-actions');
   if(node.canOpenDetails&&typeof options.onOpenDetails==='function'){const open=button('Open details');open.dataset.relatedOpenDetails='';open.onclick=()=>options.onOpenDetails(node);actions.append(open);}
   if(node.url&&!node.urlIssue&&(typeof options.onOpenSource==='function'||typeof options.onOpen==='function')){const open=button('Open record');open.dataset.relatedOpenRecord='';open.onclick=()=>(options.onOpenSource||options.onOpen)(node);actions.append(open);}
   if(actions.childElementCount)selection.append(actions);
   const issues=[...new Set([...(node.linkIssues||[]),node.urlIssue].filter(Boolean).map(text))];
   if(issues.length){const warning=make('span',issues.join(' · '),'tracker-related-warning');warning.dataset.relatedIssues='';selection.append(warning);}
  }
  function renderColumns(){
   const active=focusToken(),scrollTop=frame.scrollTop,scrollLeft=frame.scrollLeft;visibleNodes=new Map();grid.replaceChildren();
   const needle=query.trim().toLocaleLowerCase();
   for(const column of columns()){
    const all=column.nodes,matching=needle?all.filter(node=>[node.id,node.label,node.state].some(value=>text(value).toLocaleLowerCase().includes(needle))):all,total=matching.length,last=Math.max(0,Math.ceil(total/PAGE_SIZE)-1),page=Math.min(pages.get(column.kind)||0,last);pages.set(column.kind,page);
    const col=make('section',undefined,'tracker-related-column');col.dataset.kind=column.kind;const heading=make('h4');heading.id=uid+'-'+column.kind+'-heading';heading.append(make('span',column.label||column.kind),make('span',String(all.length),'tracker-related-count'));col.setAttribute('aria-labelledby',heading.id);col.append(heading);
    const list=make('div',undefined,'tracker-related-nodes');
    for(const node of matching.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE)){
     const item=button('');item.className='tracker-related-node';item.dataset.relatedNode=node.key;item.dataset.kind=node.kind||node.type;item.style.setProperty('--related-state',color(node));item.setAttribute('aria-pressed',String(node.key===selectedKey));
     const dot=make('span',undefined,'tracker-related-state-dot');dot.setAttribute('aria-hidden','true');const label=make('span',node.label||node.id,'tracker-related-node-label');item.append(dot,label);
     const messages=[node.label||node.id,node.state||'Not recorded',...(node.linkIssues||[])].filter(Boolean);item.title=messages.join(' · ');item.setAttribute('aria-label',messages.join('. '));
     if(viewMode==='list')item.append(make('span',node.state||'Not recorded','tracker-related-list-state'));item.onclick=()=>select(node.key);list.append(item);visibleNodes.set(node.key,item);
    }
    if(!matching.length)list.append(make('span',needle&&all.length?'No matches':'Not recorded','tracker-related-empty'));col.append(list);
    const pager=make('div',undefined,'tracker-related-pager'),range=make('span',total?((page*PAGE_SIZE+1)+'–'+Math.min((page+1)*PAGE_SIZE,total)+' / '+total):'0');range.dataset.relatedRange='';
    if(total>PAGE_SIZE){for(const [direction,label,delta] of [['prev','Previous',-1],['next','Next',1]]){const move=button(direction==='prev'?'‹':'›');move.dataset.relatedPage=direction;move.dataset.kind=column.kind;move.setAttribute('aria-label',label+' '+(column.label||column.kind));move.disabled=direction==='prev'?page===0:page===last;move.onclick=()=>{pages.set(column.kind,page+delta);renderColumns();};pager.append(move);}pager.insertBefore(range,pager.lastChild);}
    else pager.append(range);col.append(pager);grid.append(col);
   }
   frame.dataset.relatedMode=viewMode;diagramButton.setAttribute('aria-pressed',String(viewMode==='diagram'));listButton.setAttribute('aria-pressed',String(viewMode==='list'));svg.hidden=viewMode!=='diagram';
   frame.setAttribute('aria-label',viewMode==='diagram'?'Related record diagram; scroll horizontally to see all six record types':'Related records by type; scroll horizontally to see all six record types');
   frame.scrollTop=scrollTop;frame.scrollLeft=scrollLeft;updateTrace();restoreFocus(active);requestEdges();
  }
  function drawEdges(){
   svg.replaceChildren();if(destroyed||!section.open||viewMode!=='diagram')return;
   const origin=canvas.getBoundingClientRect();if(!origin.width||!origin.height)return;
   const width=canvas.offsetWidth,height=canvas.offsetHeight,scaleX=origin.width/width,scaleY=origin.height/height;svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));svg.setAttribute('viewBox','0 0 '+width+' '+height);
   let drawn=0,omitted=0;const sourceLinks=graph.links||graph.edges||[],edgeKey=edge=>edge.key||edge.source+'→'+edge.target,links=selectedKey?[...sourceLinks.filter(edge=>trace.edgeKeys.has(edgeKey(edge))),...sourceLinks.filter(edge=>!trace.edgeKeys.has(edgeKey(edge)))]:sourceLinks;
   for(const edge of links){const from=visibleNodes.get(edge.source),to=visibleNodes.get(edge.target);if(!from||!to)continue;if(drawn>=EDGE_LIMIT){omitted++;continue;}
    const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),x1=(a.right-origin.left)/scaleX,y1=(a.top+a.height/2-origin.top)/scaleY,x2=(b.left-origin.left)/scaleX,y2=(b.top+b.height/2-origin.top)/scaleY,dx=Math.max(10,(x2-x1)*.48),path=doc.createElementNS(NS,'path'),key=edge.key||edge.source+'→'+edge.target;
    path.dataset.relatedEdge=key;path.setAttribute('d','M'+x1+','+y1+' C'+(x1+dx)+','+y1+' '+(x2-dx)+','+y2+' '+x2+','+y2);path.classList.toggle('is-linked',!!selectedKey&&trace.edgeKeys.has(key));svg.append(path);drawn++;
   }
   const hiddenLinked=selectedKey?[...trace.nodeKeys].filter(key=>!visibleNodes.has(key)).length:0;
   note.textContent=omitted?'Some lines are hidden; selected links are shown first. Use List to inspect records.':hiddenLinked?hiddenLinked+' linked record'+(hiddenLinked===1?' is':'s are')+' on another page or outside the search.':'Lines show confirmed links. Missing links stay separate.';
  }
  diagramButton.onclick=()=>{viewMode='diagram';renderColumns();};listButton.onclick=()=>{viewMode='list';renderColumns();};clear.onclick=()=>select('');search.oninput=()=>{query=search.value;pages.clear();renderColumns();};
  const onToggle=()=>{if(section.open)requestEdges();};section.addEventListener('toggle',onToggle);
  const observer=typeof win.ResizeObserver==='function'?new win.ResizeObserver(requestEdges):null;observer?.observe(frame);observer?.observe(grid);
  function update(next,settings={}){
   if(destroyed)return;graph=next||{nodes:[],links:[]};if(!Array.isArray(graph.nodes))graph={...graph,nodes:(graph.columns||[]).flatMap(column=>column.nodes||[])};nodes=new Map(graph.nodes.map(node=>[node.key,node]));theme=settings.theme||theme;
   const nextScope=settings.scopeKey===undefined?scopeKey:settings.scopeKey,changed=nextScope!==scopeKey;
   if(changed){scopeKey=nextScope;pages.clear();query='';search.value='';selectedKey=nodes.has(settings.selectedKey)?settings.selectedKey:'';frame.scrollTop=0;frame.scrollLeft=0;}
   else if(!nodes.has(selectedKey))selectedKey=nodes.has(settings.selectedKey)?settings.selectedKey:'';
   if(selectedKey&&(changed||!visibleNodes.size)){const node=nodes.get(selectedKey),column=columns().find(item=>item.kind===(node.kind||node.type));if(column)pages.set(column.kind,Math.max(0,Math.floor(column.nodes.findIndex(item=>item.key===selectedKey)/PAGE_SIZE)));}
   summary.textContent='Related items · '+graph.nodes.length+' records';section.dataset.relatedTheme=theme;section.hidden=!graph.nodes.length;renderColumns();renderSelection();
  }
  return {update,destroy(){destroyed=true;if(raf)win.cancelAnimationFrame(raf);observer?.disconnect();section.removeEventListener('toggle',onToggle);section.remove();},getState(){return {open:section.open,selectedKey,view:viewMode,query,pages:Object.fromEntries(pages)};}};
 }
 return {mount,PAGE_SIZE};
});
