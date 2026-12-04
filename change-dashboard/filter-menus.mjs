// Keep filter menus in the visual's coordinate system. The original select
// remains the value store, labelled control and source of change events.
let nextMenuID=0;
export function mountFilterMenus(root){
 const doc=root.ownerDocument,win=doc.defaultView,selector='.cd-filters select';
 const menuID='cd-filter-menu-'+(++nextMenuID);
 let trigger=null,anchor=null,menu=null,list=null,search=null,options=[],shown=[],active=-1,destroyed=false,draft=new Set(),all=false,multi=false,navigating=false,applyButton=null,selectionNote=null,allButton=null;
 const insideSelect=target=>{const direct=target?.closest?.(selector);if(direct)return direct;const button=target?.closest?.('[data-multi-trigger]');return button?.closest('label')?.querySelector('select[multiple]');};
 const control=select=>select?.multiple?select.closest('label')?.querySelector('[data-multi-trigger]')||select:select;
 const eligible=target=>{const el=insideSelect(target);return el&&root.contains(el)&&!el.disabled?el:null;};
 function enhance(){for(const el of root.querySelectorAll(selector)){const n=control(el);n.setAttribute('aria-haspopup','listbox');n.setAttribute('aria-expanded',String(el===trigger));}}
 function close({restoreFocus=false}={}){
  const previous=anchor;
  if(previous){previous.setAttribute('aria-expanded','false');previous.removeAttribute('aria-controls');}
  menu?.remove();trigger=null;anchor=null;menu=null;list=null;search=null;options=[];shown=[];active=-1;draft=new Set();all=false;multi=false;navigating=false;applyButton=null;selectionNote=null;allButton=null;
  if(restoreFocus&&previous?.isConnected&&!previous.disabled)previous.focus({preventScroll:true});
 }
 function clippingBounds(parent){
  const bounds={left:0,top:0,right:win.innerWidth,bottom:win.innerHeight};
  for(let el=parent;el&&el!==doc.documentElement;el=el.parentElement){
   const style=win.getComputedStyle(el),rect=el.getBoundingClientRect();
   const sx=el.offsetWidth?rect.width/el.offsetWidth:1,sy=el.offsetHeight?rect.height/el.offsetHeight:1;
   if(/auto|scroll|hidden|clip/.test(style.overflowX)){bounds.left=Math.max(bounds.left,rect.left+el.clientLeft*sx);bounds.right=Math.min(bounds.right,rect.left+(el.clientLeft+el.clientWidth)*sx);}
   if(/auto|scroll|hidden|clip/.test(style.overflowY)){bounds.top=Math.max(bounds.top,rect.top+el.clientTop*sy);bounds.bottom=Math.min(bounds.bottom,rect.top+(el.clientTop+el.clientHeight)*sy);}
  }
  return bounds;
 }
 function position(){
  if(!trigger?.isConnected||!anchor?.isConnected||!menu)return close();
  const parent=menu.parentElement,p=parent.getBoundingClientRect(),a=anchor.getBoundingClientRect();
  const sx=p.width/parent.offsetWidth||1,sy=p.height/parent.offsetHeight||1,b=clippingBounds(parent);
  const insetX=4*sx,gap=4*sy;
  if(a.bottom<=b.top||a.top>=b.bottom||b.right-b.left<30||b.bottom-b.top<30)return close();
  const w=Math.min(Math.max(anchor.offsetWidth,multi?310:280),(b.right-b.left-2*insetX)/sx);
  const left=Math.max(b.left+insetX,Math.min(a.left,b.right-insetX-w*sx));
  menu.style.width=w+'px';
  // Touch-sized search/tools/actions need more room than the old fixed 180px
  // threshold. Reserve the measured controls and one readable option.
  const chrome=[...menu.children].filter(child=>child!==list).reduce((sum,child)=>{const style=win.getComputedStyle(child);return sum+child.getBoundingClientRect().height/sy+(parseFloat(style.marginTop)||0)+(parseFloat(style.marginBottom)||0);},menu.clientTop*2);
  const optionHeight=list?.firstElementChild?.getBoundingClientRect().height/sy||32,listStyle=win.getComputedStyle(list);
  const minimum=Math.min(360,Math.max(180,chrome+optionHeight+(parseFloat(listStyle.paddingTop)||0)+(parseFloat(listStyle.paddingBottom)||0)));
  const below=Math.max(0,(b.bottom-a.bottom-gap)/sy),above=Math.max(0,(a.top-b.top-gap)/sy);
  const upwards=below<minimum&&above>below,overlay=Math.max(above,below)<minimum;
  const available=overlay?(b.bottom-b.top-2*gap)/sy:upwards?above:below,maxHeight=Math.max(0,Math.min(360,available));
  menu.style.maxHeight=maxHeight+'px';
  menu.dataset.scrollBody=String(maxHeight<chrome+optionHeight);
  menu.style.left=((left-p.left)/sx-parent.clientLeft+parent.scrollLeft)+'px';
  // When neither side fits, overlap the trigger inside the visible host instead
  // of clipping Apply/Cancel or scrolling the report to make space.
  const top=overlay?Math.max(b.top+gap,Math.min(a.bottom+gap,b.bottom-gap-maxHeight*sy)):upwards?a.top-gap:a.bottom+gap;
  menu.style.top=(top-p.top)/sy-parent.clientTop+parent.scrollTop+'px';
  menu.style.transform=!overlay&&upwards?'translateY(-100%)':'';
  menu.dataset.direction=overlay?'overlay':upwards?'up':'down';
 }
 function setActive(index){
  active=shown.length?Math.max(0,Math.min(index,shown.length-1)):-1;
  for(const item of list?.querySelectorAll('[role=option]')||[])item.dataset.active=String(Number(item.dataset.index)===active);
  const item=active>=0?list?.querySelector('[data-index="'+active+'"]'):null;
  if(item){search.setAttribute('aria-activedescendant',item.id);const top=item.offsetTop-list.offsetTop,bottom=top+item.offsetHeight;if(top<list.scrollTop)list.scrollTop=top;else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;}
  else search?.removeAttribute('aria-activedescendant');
 }
 function updateSelection(){
  if(!multi)return;
  allButton?.setAttribute('aria-pressed',String(all));
  if(applyButton)applyButton.disabled=!all&&!draft.size;
  if(selectionNote)selectionNote.textContent=all?'All values':draft.size?draft.size+' selected':'Choose values or All';
 }
 function draw({preserveActive=false}={}){
  const priorValue=preserveActive&&shown[active]?.value;
  const query=search.value.trim().toLocaleLowerCase();
  shown=options.filter(o=>!query||o.text.toLocaleLowerCase().includes(query));
  list.replaceChildren();
  for(const [index,option] of shown.entries()){
   const item=doc.createElement('div');item.className='cd-filter-option';item.id=menuID+'-option-'+index;
   item.setAttribute('role','option');item.setAttribute('aria-selected',String(multi?!all&&draft.has(option.value):option.value===trigger.value));
   item.dataset.index=String(index);item.title=option.text;
   if(multi){const check=doc.createElement('span');check.className='cd-filter-check';check.setAttribute('aria-hidden','true');check.textContent=!all&&draft.has(option.value)?'✓':'';item.append(check,doc.createTextNode(option.text));}else item.textContent=option.text;list.append(item);
  }
  if(!shown.length){const empty=doc.createElement('div');empty.className='cd-filter-empty';empty.setAttribute('role','status');empty.textContent='No matching values';list.append(empty);}
  // Constrain width/height before revealing the active option: on a fresh menu
  // the unconstrained list would otherwise appear to fit every option.
  updateSelection();position();if(menu)setActive(Math.max(0,shown.findIndex(o=>o.value===(priorValue||trigger.value))));
 }
 function choose(index){
  const option=shown[index],el=trigger;if(!option||!el)return;
  if(multi){all=false;if(draft.has(option.value))draft.delete(option.value);else draft.add(option.value);active=index;draw({preserveActive:true});search?.focus({preventScroll:true});return;}
  const changed=el.value!==option.value;el.value=option.value;close({restoreFocus:true});
  if(changed)el.dispatchEvent(new win.Event('change',{bubbles:true}));
 }
 function apply(){
  const el=trigger;if(!el||!multi||(!all&&!draft.size))return;
  const before=[...el.selectedOptions].map(o=>o.value).sort(),values=all?[]:[...draft].sort();
  for(const option of el.options)option.selected=values.includes(option.value);
  const changed=JSON.stringify(before)!==JSON.stringify(values);close({restoreFocus:true});
  if(changed)el.dispatchEvent(new win.Event('change',{bubbles:true}));
 }
 function open(el,typed=''){
  close();if(destroyed||el.disabled)return;
  trigger=el;anchor=control(el);multi=el.multiple;draft=new Set([...el.selectedOptions].map(o=>o.value));all=multi&&!draft.size;options=[...el.options].filter(o=>!o.disabled&&!o.hidden).map(o=>({value:o.value,text:o.label||o.textContent||o.value}));
  const label=el.getAttribute('aria-label')||el.labels?.[0]?.firstChild?.textContent?.trim()||'Filter';
  menu=doc.createElement('div');menu.className='cd-filter-menu';menu.dataset.filterMenu=el.dataset.filter||'group';
  search=doc.createElement('input');search.type='text';search.className='cd-filter-search';search.placeholder='Search values…';search.autocomplete='off';
  search.setAttribute('role','combobox');search.setAttribute('aria-label','Search '+label);search.setAttribute('aria-expanded','true');search.setAttribute('aria-autocomplete','list');search.setAttribute('aria-controls',menuID);
  list=doc.createElement('div');list.className='cd-filter-options';list.id=menuID;list.setAttribute('role','listbox');list.setAttribute('aria-label',label);
  if(multi)list.setAttribute('aria-multiselectable','true');
  menu.append(search);
  if(multi){
   menu.classList.add('cd-filter-menu-multiple');
   const tools=doc.createElement('div');tools.className='cd-filter-multi-tools';allButton=doc.createElement('button');allButton.type='button';allButton.dataset.filterAction='all';allButton.textContent='All values';allButton.setAttribute('aria-label','All '+label+' values');const clear=doc.createElement('button');clear.type='button';clear.dataset.filterAction='clear';clear.textContent='Clear selection';selectionNote=doc.createElement('span');selectionNote.className='cd-filter-selection-note';selectionNote.setAttribute('role','status');tools.append(allButton,clear,selectionNote);menu.append(tools);
  }
  menu.append(list);
  if(multi){const actions=doc.createElement('div');actions.className='cd-filter-multi-actions';const cancel=doc.createElement('button');cancel.type='button';cancel.dataset.filterAction='cancel';cancel.textContent='Cancel';applyButton=doc.createElement('button');applyButton.type='button';applyButton.dataset.filterAction='apply';applyButton.textContent='Apply';applyButton.setAttribute('aria-label','Apply '+label+' filter');actions.append(cancel,applyButton);menu.append(actions);}
  el.closest('.cd-filters').append(menu);anchor.setAttribute('aria-expanded','true');anchor.setAttribute('aria-controls',menuID);
  search.value=typed;draw();search?.focus({preventScroll:true});
 }
 function pointer(event){
  const el=eligible(event.target);if(!el)return;
  if(event.button!==undefined&&event.button!==0)return;
  event.preventDefault();event.stopPropagation();
  // Prevent the browser's select popup on both pointerdown and mousedown.
  // The click handler opens exactly one in-visual menu.
  control(el).focus({preventScroll:true});
 }
 function click(event){
  const el=eligible(event.target);
  if(el){event.preventDefault();event.stopPropagation();if(trigger===el)close({restoreFocus:true});else open(el);return;}
  if(menu?.contains(event.target)){
   event.stopPropagation();const action=event.target.closest('[data-filter-action]');if(action){event.preventDefault();if(action.dataset.filterAction==='apply')apply();else if(action.dataset.filterAction==='cancel')close({restoreFocus:true});else{all=action.dataset.filterAction==='all';draft.clear();draw({preserveActive:true});}return;}const option=event.target.closest('[role=option]');if(option){event.preventDefault();choose(Number(option.dataset.index));}
  }
 }
 function key(event){
  const el=eligible(event.target);
  if(el){
   if(event.key==='Tab')return;
   if(event.key==='Escape'){event.preventDefault();close({restoreFocus:true});return;}
   if(['ArrowDown','ArrowUp','Home','End','Enter',' ','F4','PageDown','PageUp'].includes(event.key)||(!event.ctrlKey&&!event.metaKey&&!event.altKey&&event.key.length===1)){
    event.preventDefault();event.stopPropagation();const typed=event.key.length===1&&event.key!==' '?event.key:'';open(el,typed);
    if(event.key==='Home')setActive(0);else if(event.key==='End')setActive(shown.length-1);return;
   }
  }
  if(!menu?.contains(event.target))return;
  if(event.key==='Tab'){if(!multi)close({restoreFocus:true});return;}
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close({restoreFocus:true});return;}
  if(event.target.closest('button'))return;
  if(multi&&event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();event.stopPropagation();apply();return;}
  if(multi&&event.key===' '&&navigating){event.preventDefault();event.stopPropagation();choose(active);return;}
  if(['ArrowDown','ArrowUp','Home','End','PageDown','PageUp','Enter'].includes(event.key)){
   event.preventDefault();event.stopPropagation();
   if(event.key==='Enter')choose(active);
   else {navigating=true;setActive(event.key==='Home'?0:event.key==='End'?shown.length-1:active+(event.key==='ArrowDown'?1:event.key==='ArrowUp'?-1:event.key==='PageDown'?10:-10));}
  }
 }
 function input(event){if(event.target===search){event.stopPropagation();navigating=false;draw();}}
 function outside(event){if(menu&&!menu.contains(event.target)&&!anchor?.contains(event.target))close();}
 function focus(event){if(menu&&!menu.contains(event.target)&&!anchor?.contains(event.target))close();}
 function scroll(event){if(menu&&!menu.contains(event.target))close();}
 function nativeChange(event){if(event.target===search)event.stopPropagation();else if(event.target===trigger)close();}
 const observer=new win.MutationObserver(()=>{if(trigger&&!trigger.isConnected)close();enhance();});observer.observe(root,{childList:true,subtree:true});enhance();
 root.addEventListener('pointerdown',pointer,true);root.addEventListener('mousedown',pointer,true);root.addEventListener('click',click,true);root.addEventListener('keydown',key,true);root.addEventListener('input',input,true);root.addEventListener('change',nativeChange,true);
 doc.addEventListener('pointerdown',outside,true);doc.addEventListener('focusin',focus,true);doc.addEventListener('scroll',scroll,true);win.addEventListener('resize',close);
 return {close,destroy(){if(destroyed)return;destroyed=true;close();observer.disconnect();root.removeEventListener('pointerdown',pointer,true);root.removeEventListener('mousedown',pointer,true);root.removeEventListener('click',click,true);root.removeEventListener('keydown',key,true);root.removeEventListener('input',input,true);root.removeEventListener('change',nativeChange,true);doc.removeEventListener('pointerdown',outside,true);doc.removeEventListener('focusin',focus,true);doc.removeEventListener('scroll',scroll,true);win.removeEventListener('resize',close);for(const el of root.querySelectorAll(selector)){const n=control(el);n.removeAttribute('aria-haspopup');n.removeAttribute('aria-expanded');n.removeAttribute('aria-controls');}}};
}
