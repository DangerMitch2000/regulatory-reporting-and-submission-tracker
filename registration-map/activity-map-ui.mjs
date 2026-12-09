import geography from './geography.json';

const NS='http://www.w3.org/2000/svg';
const fmt=value=>Number(value||0).toLocaleString('en-GB');

// Keep the six sets of offline geometry alive while filters, metrics or the
// record table change. Only country counts, fills and accessible names update.
export function mountActivityMap(root,{onDrill}={}){
 const doc=root.ownerDocument,views=new Map();let data=null,unit='ROs';
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const svg=(tag,attrs={})=>{const n=doc.createElementNS(NS,tag);for(const [key,value]of Object.entries(attrs))n.setAttribute(key,String(value));return n;};
 const button=(text,action)=>{const n=el('button',text);n.type='button';n.onclick=action;return n;};
 const hint=el('p',null,'map-activity-map-hint map-muted'),grid=el('div',null,'map-activity-site-grid'),tools=el('div',null,'map-activity-map-tools');
 grid.setAttribute('aria-label','Activity across six sites');root.append(hint,grid,tools);
 function ensure(){if(views.size||!data)return;for(const site of data.sites){
  const card=el('section',null,'map-activity-site-card');card.dataset.siteKey=site.key;card.style.setProperty('--activity-site-color',site.color);card.setAttribute('aria-label',site.name+' activity');
  const heading=el('h3'),select=button(site.key==='SCR'?'SCR · Scarborough':site.label,()=>onDrill?.({siteKey:site.key,countryId:null,unplaced:false}));select.dataset.activitySite=site.key;heading.append(select);const counts=el('p',null,'map-activity-site-counts');
  const globe=svg('svg',{viewBox:'0 0 1000 520',role:'group','aria-label':site.label+' activity by country',preserveAspectRatio:'xMidYMid meet'});globe.classList.add('map-activity-mini-world');card.append(heading,counts,globe);grid.append(card);
  const targets=new Map();for(const country of geography.countries){const id=String(country.id),p=svg('path',{d:country.path,role:'button',tabindex:-1,'data-activity-site-country':id,'data-count':0,'aria-disabled':'true'});p.classList.add('map-activity-country');const title=svg('title');p.append(title);globe.append(p);const activate=event=>{if(p.getAttribute('aria-disabled')==='true')return;if(event.type==='keydown'){if(!['Enter',' '].includes(event.key))return;event.preventDefault();}onDrill?.({siteKey:site.key,countryId:id,unplaced:false});};p.onclick=activate;p.onkeydown=activate;const target={p,title,country};
   const bounds=p.getBBox();if((bounds.width<6||bounds.height<5)&&Number.isFinite(country.cx)&&Number.isFinite(country.cy)){const dot=svg('circle',{cx:country.cx,cy:country.cy,r:4,role:'button',tabindex:-1,'data-activity-site-country':id,'aria-disabled':'true'});dot.classList.add('map-activity-country-dot');dot.onclick=activate;dot.onkeydown=activate;globe.append(dot);target.dot=dot;}
   targets.set(id,target);
  }views.set(site.key,{card,select,counts,targets});
 }}
 function update(next,{recordUnit='ROs'}={}){data=next;unit=recordUnit;ensure();hint.hidden=!!data.available;hint.textContent=data.available?'':data.unavailableReason||'Map site and country fields to show activity by country.';
  for(const site of data.sites){const view=views.get(site.key),countries=new Map(site.countries.map(country=>[String(country.id),country]));view.card.dataset.count=site.count==null?'':String(site.count);view.card.dataset.countryCount=site.countryCount==null?'':String(site.countryCount);view.card.dataset.available=String(site.available);view.select.disabled=!site.available;view.select.title=site.name+' · '+(site.count==null?'Not mapped':fmt(site.count)+' '+unit);view.select.setAttribute('aria-label','Show '+view.select.title);view.counts.replaceChildren(el('strong',site.count==null?'Not mapped':fmt(site.count)),el('span',site.count==null?'':' '+unit+' · '),el('span',site.countryCount==null?'Countries not mapped':fmt(site.countryCount)+' '+(site.countryCount===1?'country':'countries')));
   for(const [id,target]of view.targets){const count=countries.get(id)?.count||0,label=site.label+' · '+target.country.name+': '+fmt(count)+' '+unit;for(const node of [target.p,target.dot].filter(Boolean)){node.dataset.count=String(count);node.setAttribute('aria-label',label);node.setAttribute('aria-disabled',String(!count));node.setAttribute('tabindex',count?'0':'-1');node.style.pointerEvents=count?'auto':'none';}target.title.textContent=label;if(target.dot)target.dot.toggleAttribute('hidden',!count);}
  }
  tools.replaceChildren();for(const site of [data.other,data.unassigned]){const select=button(site.label+' · '+(site.count==null?'Not mapped':fmt(site.count)),()=>onDrill?.({siteKey:site.key,countryId:null,unplaced:false}));select.dataset.activitySite=site.key;select.dataset.count=site.count==null?'':String(site.count);select.disabled=!site.available;select.title=site.name||site.label;tools.append(select);}const unplaced=button('Unplaced · '+(data.unplaced.count==null?'Not mapped':fmt(data.unplaced.count)),()=>onDrill?.({siteKey:null,countryId:null,unplaced:true}));unplaced.dataset.activityUnplaced='all';unplaced.dataset.count=data.unplaced.count==null?'':String(data.unplaced.count);unplaced.disabled=data.unplaced.count==null;unplaced.title='Inspect records whose country is blank or has no matching area in this map.';tools.append(unplaced);
 }
 return{update,destroy(){views.clear();root.replaceChildren();}};
}
