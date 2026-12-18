// Executive presentation renderer. Every displayed count comes from the same
// supplied summary; this module does not classify dates or allocate records.
const monthNames=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fallbackColours=['#008c68','#ef8b22','#2389e8','#697b94'];
const number=value=>Number.isFinite(Number(value))?Math.max(0,Number(value)):0;
const count=value=>number(value).toLocaleString('en-GB');
const node=(tag,text,className)=>{const item=document.createElement(tag);if(text!==undefined)item.textContent=String(text);if(className)item.className=className;return item;};
const shape=(tag,attributes={})=>{const item=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value]of Object.entries(attributes))item.setAttribute(key,String(value));return item;};
function calendarLabel(day){const date=new Date(day);return Number.isFinite(+date)?date.getUTCDate()+' '+monthNames[date.getUTCMonth()]+' '+date.getUTCFullYear():'';}
function activate(item,label,selection,onSelect){
 item.setAttribute('aria-label',label);
 if(typeof onSelect!=='function')return;
 item.setAttribute('role','button');item.setAttribute('tabindex','0');
 item.addEventListener('click',()=>onSelect(selection));
 item.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelect(selection);}});
}
function clickButton(text,className,label,selection,onSelect){
 const item=node(typeof onSelect==='function'?'button':'span',text,className);if(item.tagName==='BUTTON'){item.type='button';item.setAttribute('aria-label',label);item.addEventListener('click',()=>onSelect(selection));}return item;
}
function titleFor(item,text){const title=shape('title');title.textContent=text;item.append(title);}
function stackBar(site,categories,onSelect){
 const stack=node('div',undefined,'exec-site-stack');stack.setAttribute('aria-label',site.label+': '+count(site.total)+' planned dispatches');
 categories.forEach(({category,index})=>{const value=number(site.totals?.[index]);if(!value)return;const segment=clickButton('', 'exec-site-segment',site.label+' · '+category.label+': '+count(value),{scope:'chart',site:site.key,category:index},onSelect);segment.style.width=(value/Math.max(1,number(site.total))*100)+'%';segment.style.background=category.color||fallbackColours[index%fallbackColours.length];segment.title=category.label+': '+count(value);stack.append(segment);});
 if(!number(site.total))stack.classList.add('exec-empty-stack');return stack;
}
function renderSites(parent,summary,categories,onSelect){
 const sites=summary.sites||[],section=node('section',undefined,'exec-sites');section.setAttribute('aria-label','Site contribution');
 const heading=node('div',undefined,'exec-sites-heading');heading.append(node('h3','Across '+count(summary.siteCount)+' '+(number(summary.siteCount)===1?'site':'sites')),node('span','Planned dispatches'));section.append(heading);
 if(!sites.length){section.append(node('p','No sites in the selected plan.','exec-empty-sites'));parent.append(section);return;}
 const mainCodes=['ABO','ADJ','ADK','AJG','ARDG','SCR'];
 const codeFor=site=>String(site.shortLabel||site.label||'').trim().match(/^(ABO|ADJ|ADK|AJG|ARDG|SCR)(?:\b|\s|·)/i)?.[1]?.toUpperCase();
 const preferred=sites.filter(site=>mainCodes.includes(codeFor(site))).sort((a,b)=>mainCodes.indexOf(codeFor(a))-mainCodes.indexOf(codeFor(b)));
 const primary=(preferred.length?preferred:sites).slice(0,6),primaryKeys=new Set(primary.map(site=>site.key)),remaining=sites.filter(site=>!primaryKeys.has(site.key));
 const grid=node('div',undefined,'exec-site-grid');grid.style.setProperty('--exec-site-columns',String(Math.max(1,primary.length)));
 primary.forEach(site=>{const card=node('div',undefined,'exec-site');card.setAttribute('data-executive-site',site.key);card.setAttribute('data-site',site.key);card.setAttribute('data-total',String(number(site.total)));const shortLabel=site.shortLabel||site.label||'Unassigned';const label=clickButton(shortLabel,'exec-site-label',site.label+': '+count(site.total)+' planned dispatches',{scope:'chart',site:site.key},onSelect);label.title=site.label||shortLabel;const total=clickButton(count(site.total),'exec-site-total',site.label+': '+count(site.total)+' planned dispatches',{scope:'chart',site:site.key},onSelect);total.setAttribute('data-executive-site-total',String(number(site.total)));card.append(label,total,stackBar(site,categories,onSelect));if(shortLabel!==site.label)card.append(node('span',site.label,'exec-site-full-label'));grid.append(card);});
 section.append(grid);
 if(remaining.length){const other=node('div',undefined,'exec-additional-sites');other.setAttribute('aria-label','Additional site allocations');remaining.forEach(site=>{const button=clickButton((site.shortLabel||site.label)+': '+count(site.total),'exec-additional-site',site.label+': '+count(site.total)+' planned dispatches',{scope:'chart',site:site.key},onSelect);button.setAttribute('data-site',site.key);button.setAttribute('data-total',String(number(site.total)));button.title=(site.label||'Unassigned')+' — included in the chart total';other.append(button);});section.append(other);}
 parent.append(section);
}
function niceCeiling(max){if(max<=4)return 4;const rough=max/4,magnitude=10**Math.floor(Math.log10(rough));const step=[1,2,2.5,4,5,10].map(value=>value*magnitude).find(value=>value>=rough)||magnitude*10;return step*4;}
function drawChart(container,summary,categories,onSelect){
 const width=Math.max(360,container.clientWidth||850),height=Math.max(180,container.clientHeight||340),font=width<620?12:width<920?14:16;
 const left=width<620?35:44,right=8,top=font+18,bottom=font+22,plotWidth=width-left-right,plotHeight=Math.max(90,height-top-bottom),band=plotWidth/12;
 const monthValues=Array.from({length:12},(_,month)=>summary.months?.[month]||[]),totals=monthValues.map(values=>values.reduce((sum,value)=>sum+number(value),0));
 const ceiling=niceCeiling(Math.max(1,...totals)),y=value=>top+plotHeight*(1-number(value)/ceiling),canvas=shape('svg',{viewBox:'0 0 '+width+' '+height,width,height,role:'group','aria-label':summary.year+' planned dispatch months, '+count(summary.total)+' distinct submissions',preserveAspectRatio:'xMidYMid meet'});canvas.classList.add('exec-monthly-svg');
 const text=(x,yValue,value,attrs={})=>{const item=shape('text',{x,y:yValue,'font-size':font,'text-anchor':'middle',...attrs});item.textContent=String(value);item.style.fontSize=font+'px';return item;};
 for(let tick=0;tick<=4;tick++){const value=ceiling*tick/4;canvas.append(shape('line',{x1:left,x2:width-right,y1:y(value),y2:y(value),class:'exec-gridline'}),text(left-8,y(value)+font*.34,Number.isInteger(value)?value:value.toFixed(1),{'text-anchor':'end',class:'exec-axis-label'}));}
 monthValues.forEach((values,month)=>{let base=0;categories.forEach(({category,index})=>{const value=number(values[index]);if(!value)return;const bar=shape('rect',{x:left+month*band+band*.16,y:y(base+value),width:band*.68,height:plotHeight*value/ceiling,fill:category.color||fallbackColours[index%fallbackColours.length],'data-executive-month':month,'data-executive-category':index,'data-month':month,'data-category':index,'data-count':value});const label=monthNames[month]+' '+summary.year+' · '+category.label+': '+count(value);activate(bar,label,{scope:'chart',month,category:index},onSelect);titleFor(bar,label);canvas.append(bar);base+=value;});
 const total=text(left+(month+.5)*band,y(totals[month])-8,count(totals[month]),{class:'exec-month-total','data-executive-month-total':month,'data-month':month,'data-category':'*','data-count':totals[month]});activate(total,monthNames[month]+' '+summary.year+': '+count(totals[month])+' planned dispatches',{scope:'chart',month},onSelect);canvas.append(total,text(left+(month+.5)*band,height-6,monthNames[month],{class:'exec-month-label'}));});
 const average=number(summary.total)/12,averageLine=shape('line',{x1:left,x2:width-right,y1:y(average),y2:y(average),class:'exec-average-line',role:'img','aria-label':summary.year+' average: '+average.toFixed(1)+'. Average monthly dispatch count across the full selected year ('+count(summary.total)+' ÷ 12), including zero months.','data-executive-average':average,'data-value':average});titleFor(averageLine,'Average monthly dispatch count across the full selected year ('+count(summary.total)+' ÷ 12), including zero months.');canvas.append(averageLine);
 canvas.append(shape('line',{x1:left,x2:width-right,y1:y(0),y2:y(0),class:'exec-baseline'}));container.append(canvas);
}
function renderNarrative(parent,summary){
 const panel=node('aside',undefined,'exec-narrative');panel.setAttribute('aria-label','Progress and next-year focus');
 const siteText=number(summary.siteCount)?count(summary.siteCount)+' '+(number(summary.siteCount)===1?'site':'sites'):'the selected scope';
 const sections=[['Progress overview','Consolidated dispatch activity across '+siteText+', with clearer visibility of performance and workload through Power BI.'],[String(Number(summary.year)+1)+' focus','New dashboards are in development to strengthen trend analysis, planning and team follow-up.'],['Key takeaway','A reliable dashboard suite to support consistent reporting and informed decisions in '+String(Number(summary.year)+1)+'.']];
 sections.forEach(([heading,body])=>{const section=node('section');section.append(node('h3',heading),node('p',body));panel.append(section);});parent.append(panel);
}

/** Render the supplied executive summary without changing its cohort or totals.
 * options.contextText is a concise shared-filter label. options.notice and
 * options.synthetic remain visible in screenshots as well as interactive mode.
 */
export function renderExecutive(parent,summary,options={}){
 const onSelect=typeof options.onSelect==='function'?options.onSelect:null,wrapper=node('section',undefined,'executive-overview'+(options.screenshot?' executive-screenshot':''));wrapper.setAttribute('aria-label',summary.year+' LM Dispatch Overview');
 const categories=(summary.categories||[]).map((category,index)=>({category,index})).filter(({index})=>index<3||number(summary.totals?.[index])>0);
 const header=node('div',undefined,'exec-header'),heading=node('div',undefined,'exec-heading'),context=node('p',undefined,'exec-context'),totalContext=clickButton(count(summary.total)+' planned dispatches','exec-total-link','Review all '+count(summary.total)+' planned dispatches',{scope:'chart'},onSelect);totalContext.setAttribute('data-executive-metric','total');totalContext.setAttribute('data-count',String(number(summary.total)));if(options.contextText)context.append(document.createTextNode(options.contextText+' · '));context.append(totalContext);heading.append(node('h1',summary.year+' LM Dispatch Overview'),context);header.append(heading);
 const meta=node('div',undefined,'exec-meta');if(options.synthetic)meta.append(node('span','Illustrative data','exec-example-label'));const dateLabel=calendarLabel(summary.today);if(dateLabel)meta.append(node('span','As of '+dateLabel));if(options.captureControls)meta.append(options.captureControls);header.append(meta);wrapper.append(header);
 const notice=options.notice||summary.partialNotice;if(notice){const status=node('p',notice,'exec-delivery-notice');status.setAttribute('role','status');wrapper.append(status);}
 const metrics=node('div',undefined,'exec-metrics');metrics.setAttribute('aria-label','Dispatch status totals and percentages');
 (summary.categories||[]).slice(0,3).forEach((category,index)=>{const value=number(summary.totals?.[index]),percentage=number(summary.total)?value/number(summary.total)*100:0,key=category.key||['completed','late-in-progress','in-progress'][index],metric=clickButton('','exec-metric',category.label+': '+count(value)+', '+percentage.toFixed(1)+'% of the selected plan',{scope:'chart',category:index},onSelect);metric.setAttribute('data-executive-metric',key);metric.setAttribute('data-count',String(value));metric.setAttribute('data-percentage',String(percentage));metric.style.setProperty('--exec-metric-colour',category.color||fallbackColours[index%fallbackColours.length]);metric.append(node('span',category.label,'exec-metric-label'),node('strong',count(value)),node('span',number(summary.total)?percentage.toFixed(1)+'%':'0%','exec-metric-percentage'));metrics.append(metric);});wrapper.append(metrics);
 const main=node('div',undefined,'exec-main'),chartSection=node('section',undefined,'exec-chart-section'),chartHeading=node('div',undefined,'exec-chart-heading'),chartTitle=node('div');chartTitle.append(node('h2','Monthly dispatch plan'),node('p','By '+(summary.planBasisLabel||'planned dispatch month'),'exec-chart-basis'),node('p',summary.year+' average: '+(number(summary.total)/12).toFixed(1),'exec-average-label'));chartHeading.append(chartTitle);
 const legend=node('div',undefined,'exec-legend');legend.setAttribute('aria-label','Dispatch status legend');categories.forEach(({category,index})=>{const entry=clickButton('','exec-legend-item',category.label+': '+count(summary.totals?.[index]),{scope:'chart',category:index},onSelect),dot=node('i');dot.style.background=category.color||fallbackColours[index%fallbackColours.length];entry.append(dot,node('span',category.label));legend.append(entry);});chartHeading.append(legend);chartSection.append(chartHeading);
 const plot=node('div',undefined,'exec-chart-plot');chartSection.append(plot);main.append(chartSection);renderNarrative(main,summary);wrapper.append(main);renderSites(wrapper,summary,categories,onSelect);
 const footer=node('div',undefined,'exec-footer');footer.append(node('span','Distinct submissions · Planned dispatch month','exec-counting-note'));
 const scopeParts=[];if(number(summary.notRequiredCount))scopeParts.push(count(summary.notRequiredCount)+' dispatch not required');if(number(summary.outsideYearCount))scopeParts.push(count(summary.outsideYearCount)+' outside '+summary.year);if(number(summary.missingIdRows))scopeParts.push(count(summary.missingIdRows)+' rows without ID');if(scopeParts.length)footer.append(node('span',scopeParts.join(' · '),'exec-scope-note'));
 if(number(summary.reviewCount)){const review=clickButton('Review '+count(summary.reviewCount),'exec-review-link',count(summary.reviewCount)+' records need review and are outside the executive chart',{scope:'review'},onSelect);review.setAttribute('data-executive-review-count',String(number(summary.reviewCount)));review.title='Records requiring review are not included in the chart total.';footer.append(review);}wrapper.append(footer);parent.append(wrapper);
 // Size the actual plotting viewport, not a bitmap. The host calls render again
 // on resize; no global listener or detached timer is needed.
 const parentHeight=parent.clientHeight||0;
 if(options.screenshot&&parentHeight){const top=Math.max(0,wrapper.getBoundingClientRect().top-parent.getBoundingClientRect().top);wrapper.style.height=Math.max(440,parentHeight-top)+'px';}
 drawChart(plot,summary,categories,onSelect);
 return wrapper;
}
