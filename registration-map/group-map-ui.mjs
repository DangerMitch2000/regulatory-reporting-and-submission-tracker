import euGeometry from './eu-geometry.json';

const NS='http://www.w3.org/2000/svg';
const fmt=value=>Number(value||0).toLocaleString('en-GB');

// Decorative geography follows the map, while SVG callouts keep a readable
// physical size in both a large zoomable map and the six compact site maps.
export function mountGroupMap(world,{geometryRoot=world,onSelect,getTransform=()=>({zoom:1,tx:0,ty:0})}={}){
 const doc=world.ownerDocument;
 const svg=(tag,attrs={})=>{const n=doc.createElementNS(NS,tag);for(const [key,value]of Object.entries(attrs))n.setAttribute(key,String(value));return n;};
 const outline=svg('path',{d:euGeometry.path,'data-map-eu-outline':'','data-member-count':euGeometry.memberCodes.length,'data-members':euGeometry.memberCodes.join(' '),'aria-hidden':'true','pointer-events':'none'});outline.classList.add('map-group-eu-outline');outline.toggleAttribute('hidden',true);geometryRoot.append(outline);
 const leader=svg('line',{'data-map-group-leader':'','aria-hidden':'true','pointer-events':'none'});leader.classList.add('map-group-leader');leader.toggleAttribute('hidden',true);world.append(leader);
 const controls=svg('svg',{role:'group','aria-label':'Grouped map records',preserveAspectRatio:'xMinYMid meet','data-map-group-controls':''});controls.classList.add('map-group-controls');controls.toggleAttribute('hidden',true);world.after(controls);
 const callouts=new Map();let entries=[],options={unit:'registrations',kind:'coverage',context:''},disposed=false;
 for(const key of ['eu','who']){const g=svg('g',{role:'button',tabindex:-1,'data-map-group':key,'aria-disabled':'true'});g.classList.add('map-group-callout');const rect=svg('rect',{x:0,y:0,rx:5}),title=svg('title'),label=svg('text',{'dominant-baseline':'middle'});g.append(rect,title);
  if(key==='who'){const icon=svg('g',{'aria-hidden':'true'});icon.classList.add('map-group-globe');icon.append(svg('circle',{cx:6.5,cy:6.5,r:6}),svg('ellipse',{cx:6.5,cy:6.5,rx:2.5,ry:6}),svg('line',{x1:.5,y1:6.5,x2:12.5,y2:6.5}));g.append(icon);}
  g.append(label);g.addEventListener('pointerdown',event=>event.stopPropagation());const activate=event=>{event.stopPropagation();if(g.getAttribute('aria-disabled')==='true')return;if(event.type==='keydown'){if(!['Enter',' '].includes(event.key))return;event.preventDefault();}onSelect?.(key);};g.addEventListener('click',activate);g.addEventListener('keydown',activate);world.append(g);callouts.set(key,{g,rect,title,label});
 }
 function resize(){if(disposed)return;const box=world.getBoundingClientRect(),scale=Math.min(box.width/1000,box.height/520);if(!Number.isFinite(scale)||scale<=0){controls.toggleAttribute('hidden',true);return;}const transform=getTransform()||{},zoom=transform.zoom||1,tx=transform.tx||0,ty=transform.ty||0,coarse=doc.defaultView.matchMedia?.('(pointer:coarse)').matches,height=coarse?44:28,pad=8,edge=8/scale;
  const compact=!!euGeometry.compactPath&&scale*1000*zoom<600,detail=compact?'compact':'full';if(outline.dataset.detail!==detail){outline.setAttribute('d',compact?euGeometry.compactPath:euGeometry.path);outline.dataset.detail=detail;}
  const guideTop=outline.hasAttribute('hidden')?null:outline.getBBox().y*zoom+ty,row=coarse||world.matches('.map-mini-world,.map-activity-mini-world')||scale*1000<360||(guideTop!=null&&guideTop-(height+4)/scale<edge),layout=row?'row':'overlay';
  // Touch targets must not cover the geography. Keep the same focusable
  // controls in a separate row, leaving the national SVG and pan math intact.
  world.dataset.mapGroupLayout=layout;controls.dataset.mapGroupLayout=layout;controls.toggleAttribute('hidden',!row);leader.toggleAttribute('hidden',row||!(entries.find(group=>group.key==='eu')?.count>0));
  if(row){const hostScale=world.clientWidth?box.width/world.clientWidth:1;controls.style.height=height/hostScale+'px';controls.setAttribute('viewBox','0 0 '+box.width+' '+height);}
  let nextX=0;const target=row?controls:world,active=doc.activeElement;
  for(const [key,view]of callouts){const icon=key==='who'?20:0,width=Math.max(coarse?75:58,Math.ceil(view.label.getComputedTextLength()||view.label.textContent.length*7)+pad*2+icon);view.rect.setAttribute('width',width);view.rect.setAttribute('height',height);view.label.setAttribute('x',pad+icon);view.label.setAttribute('y',height/2);view.g.querySelector('.map-group-globe')?.setAttribute('transform','translate('+pad+' '+((height-13)/2)+')');let x,y;
   if(view.g.parentNode!==target){target.append(view.g);if(active===view.g)view.g.focus({preventScroll:true});}
   if(row){view.g.setAttribute('transform','translate('+nextX+' 0)');nextX+=width+8;continue;}
   if(key==='eu'){x=(euGeometry.labelX||580)*zoom+tx-width/(2*scale);y=(euGeometry.labelY||65)*zoom+ty-height/(2*scale);if(guideTop!=null)y=Math.min(y,guideTop-(height+4)/scale);x=Math.max(edge,Math.min(1000-edge-width/scale,x));y=Math.max(edge,Math.min(520-edge-height/scale,y));leader.setAttribute('x1',(euGeometry.anchorX||550)*zoom+tx);leader.setAttribute('y1',(euGeometry.anchorY||160)*zoom+ty);leader.setAttribute('x2',x+width/(2*scale));leader.setAttribute('y2',y+height/scale);}
   else{x=edge;y=520-edge-height/scale;}view.g.setAttribute('transform','translate('+x+' '+y+') scale('+(1/scale)+')');
  }
 }
 function update(groups,{unit='registrations',kind='coverage',context=''}={}){entries=groups||[];options={unit,kind,context};for(const [key,view]of callouts){const entry=entries.find(group=>group.key===key),available=!!entry?.available,count=available?entry.count:null,name=key==='eu'?'EU':'WHO';view.g.dataset.count=count==null?'':String(count);view.g.dataset.available=String(available);view.g.dataset.zero=String(count===0);view.g.setAttribute('aria-disabled',String(!available));view.g.setAttribute('tabindex',available?'0':'-1');view.label.textContent=name+' · '+(count==null?'Not mapped':fmt(count));const description=(context?context+' · ':'')+(entry?.label||name)+' grouped '+kind+': '+(count==null?'Not mapped':fmt(count)+' '+(count===1?unit.replace(/s$/,''):unit))+'. Included in totals; no individual country inferred.'+(key==='eu'?' Solid outline is the current 27-member EU footprint.':'');view.title.textContent=description;view.g.setAttribute('aria-label',description);}
  const active=entries.find(group=>group.key==='eu')?.count>0;outline.toggleAttribute('hidden',!active);leader.toggleAttribute('hidden',!active);resize();
 }
 const Observer=doc.defaultView.ResizeObserver,observer=Observer?new Observer(resize):null;observer?.observe(world);
 return{update,resize,destroy(){disposed=true;observer?.disconnect();outline.remove();leader.remove();for(const view of callouts.values())view.g.remove();callouts.clear();controls.remove();}};
}
