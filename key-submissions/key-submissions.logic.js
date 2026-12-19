import * as dispatchRequired from '../shared/dispatch-required.js';
const dispatch=dispatchRequired.default||dispatchRequired;
export const dispatchOptions=dispatch.options;
export const roles=['SubID','ROID','KeySubmission','BusinessUnit','Product','Country','Site','SubStatus','OriginalDispatch','LatestDispatch','ActualDispatch','LatestSubmission','ActualSubmission','LatestApproval','ActualApproval','DispatchRequired'];
export const dateRoles=roles.slice(8,15);
const clean=v=>String(v??'').trim();
export const isKey=v=>/^key submissions?$/.test(clean(v).toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' '));
export function day(v){if(v==null||v==='')return null;let y,m,d;if(v instanceof Date){if(!Number.isFinite(+v))return NaN;y=v.getUTCFullYear();m=v.getUTCMonth()+1;d=v.getUTCDate();}else {const s=clean(v),a=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);if(!a||s.includes('T')&&!Number.isFinite(Date.parse(s)))return NaN;[,y,m,d]=a.map(Number);}const n=Date.UTC(y,m-1,d),dt=new Date(n);return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?n:NaN;}
export function mapTable(table){const indices={},missing=[];for(const role of roles){const matches=(table?.columns||[]).flatMap((c,i)=>c.roles?.[role]?[i]:[]);if(matches.length>1)throw Error('Map only one column to '+role);if(matches.length)indices[role]=matches[0];}for(const k of ['SubID','KeySubmission','BusinessUnit'])if(indices[k]===undefined)missing.push(k);if(!dateRoles.some(k=>indices[k]!==undefined))missing.push('a dispatch, submission or approval date');return {missing,dispatchMapped:indices.DispatchRequired!==undefined,rows:(table?.rows||[]).map(row=>Object.fromEntries(roles.map(k=>[k,indices[k]===undefined?null:row[indices[k]]])))};}
export function collect(rows,{dispatchFilter='all',dispatchMapped=true}={}){
 const groups=new Map();let unidentified=0;for(const r of rows){const id=clean(r.SubID);if(!id){if(isKey(r.KeySubmission)&&clean(r.BusinessUnit).toUpperCase()==='ID')unidentified++;continue;}if(!groups.has(id))groups.set(id,[]);groups.get(id).push(r);}
 const records=[],excluded=[],undated=[],outside=[],qualifying=[];
 for(const [id,list]of groups){if(!list.some(r=>isKey(r.KeySubmission))||!list.some(r=>clean(r.BusinessUnit).toUpperCase()==='ID'))continue;const required=dispatch.resolve(list.map(r=>r.DispatchRequired),dispatchMapped);if(!dispatch.matches(required,dispatchFilter))continue;qualifying.push(id);
  const values=k=>[...new Set(list.map(r=>clean(r[k])).filter(Boolean))].sort();const dates={},issues=[];
  for(const k of dateRoles){const vals=list.map(r=>day(r[k])),valid=[...new Set(vals.filter(v=>v!==null&&Number.isFinite(v)))];const issue=vals.some(Number.isNaN)||valid.length>1;dates[k]={value:issue?null:valid[0]??null,issue};if(issue)issues.push(k);}
  let chosen,source;for(const k of ['ActualDispatch','LatestDispatch','OriginalDispatch']){if(dates[k].issue||dates[k].value!==null){chosen=dates[k];source=k;break;}}
  let alternativeScope=false;if(!chosen&&required.value===false){for(const k of ['ActualSubmission','LatestSubmission','ActualApproval','LatestApproval'])if(dates[k].issue||dates[k].value!==null){chosen=dates[k];source=k;alternativeScope=true;break;}}
  if(chosen?.issue){excluded.push({id,reason:'Conflicting or invalid '+source});continue;}if(!chosen){undated.push(id);continue;}if(new Date(chosen.value).getUTCFullYear()!==2026){outside.push(id);continue;}
  let next='Dispatch',target=dates.LatestDispatch.value??dates.OriginalDispatch.value,complete=false;
  if(required.value===false||dates.ActualDispatch.value!==null){next='Submission';target=dates.LatestSubmission.value;if(dates.ActualSubmission.value!==null){next='Approval';target=dates.LatestApproval.value;}}
  if(dates.ActualApproval.value!==null){next='Approved';target=dates.ActualApproval.value;complete=true;}
  if(dates.ActualDispatch.issue||dates.ActualSubmission.issue||dates.ActualApproval.issue){next='Check dates';target=null;complete=false;}
  if(next==='Dispatch'&&dates.LatestDispatch.issue)target=null;
  const statuses=values('SubStatus'),status=statuses.length===1?statuses[0]:statuses.length?'Multiple statuses':'Not provided';
  records.push({id,ros:values('ROID'),products:values('Product'),countries:values('Country'),sites:values('Site'),status,statuses,next,target,complete,dates,issues,scopeDate:chosen.value,scopeSource:source,alternativeScope,dispatchRequired:required});
 }
 records.sort((a,b)=>Number(a.complete)-Number(b.complete)||(a.target??Infinity)-(b.target??Infinity)||a.id.localeCompare(b.id));
 return {records,excluded,undated,outside,qualifying,unidentified};
}
const DAY=86400000;
export const stageOptions=Object.freeze([{key:'all',label:'All milestones'},{key:'dispatch',label:'Dispatch'},{key:'submission',label:'Submission'},{key:'approval',label:'Approval'},{key:'approved',label:'Approved'},{key:'review',label:'Check dates'}]);
export const attentionOptions=Object.freeze([{key:'all',label:'All'},{key:'overdue',label:'Overdue'},{key:'due30',label:'Due within 30 days'},{key:'approved',label:'Approved'},{key:'review',label:'Needs review'}]);
export const sortOptions=Object.freeze([{key:'next',label:'Next date: earliest first'},{key:'next-desc',label:'Next date: latest first'},{key:'id',label:'Submission ID'},{key:'product',label:'Product'},{key:'country',label:'Country'},{key:'status',label:'Submission state'}]);
export function referenceDay(now=new Date()){
 const date=now instanceof Date?now:new Date(now);
 if(!Number.isFinite(+date))throw Error('A valid current date is required.');
 return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-DAY;
}
export function describeNext(record,{now,asOf=referenceDay(now)}={}){
 if(!Number.isFinite(asOf))throw Error('A valid reference day is required.');
 const stage=({Dispatch:'dispatch',Submission:'submission',Approval:'approval',Approved:'approved','Check dates':'review'})[record.next]||'review';
 const pending=['dispatch','submission','approval'].includes(stage),approved=stage==='approved';
 const dated=Number.isFinite(record.target),days=dated?Math.round((record.target-asOf)/DAY):null;
 const overdue=pending&&dated&&days<0,due30=pending&&dated&&days>=0&&days<=30,missingTarget=pending&&!dated;
 const review=stage==='review'||!!record.issues?.length||record.dispatchRequired?.key==='review'||missingTarget;
 let kind,label;
 if(stage==='review'){kind='review';label='Check dates';}
 else if(approved){kind='approved';label='Approval recorded';}
 else if(missingTarget){kind='missing';label='Target not provided';}
 else if(overdue){kind='overdue';label=Math.abs(days)+' '+(days===-1?'day':'days')+' overdue';}
 else if(days===0){kind='due';label='Due on reference date';}
 else if(due30){kind='due';label='Due in '+days+' '+(days===1?'day':'days');}
 else {kind='upcoming';label='Upcoming';}
 return {stage,kind,label,days,overdue,due30,approved,review,missingTarget,asOf};
}
function selectedValues(value){return new Set((value instanceof Set?[...value]:Array.isArray(value)?value:value?[value]:[]).map(v=>clean(v).toLowerCase()).filter(v=>v&&v!=='all'));}
function matchesSelection(values,selected){return !selected.size||(values||[]).some(value=>selected.has(clean(value).toLowerCase()));}
function scopeRows(records,{query='',country='',site='',status='',stage='all'}={}){
 const q=clean(query).toLowerCase(),countries=selectedValues(country),sites=selectedValues(site),statuses=selectedValues(status),stages=selectedValues(stage);
 return records.filter(r=>[r.id,...r.ros,...r.products,...r.countries,...r.sites,r.status].join(' ').toLowerCase().includes(q)&&matchesSelection(r.countries,countries)&&matchesSelection(r.sites,sites)&&matchesSelection([r.status,...(r.statuses||[])],statuses)&&(!stages.size||stages.has(({Dispatch:'dispatch',Submission:'submission',Approval:'approval',Approved:'approved','Check dates':'review'})[r.next]||'review')));
}
function byAttention(records,attention,context){return ['overdue','due30','approved','review'].includes(attention)?records.filter(record=>describeNext(record,context)[attention]):records;}
export function filterRows(records,options={}){
 const context={asOf:options.asOf??referenceDay(options.now)};
 return byAttention(scopeRows(records,options),options.attention||'all',context);
}
export function summarizeRows(records,options={}){
 const context={asOf:options.asOf??referenceDay(options.now)},summary={total:records.length,overdue:0,due30:0,approved:0,review:0};
 for(const record of records){const next=describeNext(record,context);for(const key of ['overdue','due30','approved','review'])if(next[key])summary[key]++;}
 return summary;
}
export function sortRows(records,{sort='next',direction='asc'}={}){
 const descending=sort==='next-desc'||direction==='desc',field=sort==='next-desc'?'next':sort;
 const sign=descending?-1:1,compareText=(a,b)=>clean(a).localeCompare(clean(b),undefined,{sensitivity:'base'});
 return [...records].sort((a,b)=>{
  let value=0;
  if(field==='next'){
   value=Number(a.next==='Approved')-Number(b.next==='Approved');
   if(!value){const ad=Number.isFinite(a.target),bd=Number.isFinite(b.target);value=Number(!ad)-Number(!bd);if(!value&&ad&&bd)value=sign*(a.target-b.target);}
  }else if(field==='product')value=sign*compareText(a.products?.[0],b.products?.[0]);
  else if(field==='country')value=sign*compareText(a.countries?.[0],b.countries?.[0]);
  else if(field==='status')value=sign*compareText(a.status,b.status);
  else value=sign*compareText(a.id,b.id);
  return value||a.id.localeCompare(b.id);
 });
}
export function selectPage(records,options={}){
 const {page=0,size=10}=options,asOf=options.asOf??referenceDay(options.now),baseMatches=scopeRows(records,options);
 const summary=summarizeRows(baseMatches,{asOf}),matches=sortRows(byAttention(baseMatches,options.attention||'all',{asOf}),options);
 const pageSize=Number.isFinite(size)?Math.max(1,Math.floor(size)):10,pages=Math.max(1,Math.ceil(matches.length/pageSize));
 const index=Math.min(Math.max(0,Number.isFinite(page)?Math.floor(page):0),pages-1);
 return {matches,baseMatches,summary,asOf,page:index,pages,size:pageSize,rows:matches.slice(index*pageSize,(index+1)*pageSize)};
}

export function siteCode(value){
 const site=clean(value).toUpperCase().replace(/\s+/g,' ');
 return /^(?:ABBOTT DIAGNOSTICS SCARBOROUGH,? INC\.?|SCARBOROUGH|SCR\s*[-–·]\s*SCARBOROUGH)$/.test(site)?'SCR':site;
}

// Offline country names, ISO codes and aliases from registration-map/geography.json
// (Natural Earth 1:50m Admin 0 Countries v5.1.1). Keep only named ISO3 markets.
// Each entry contains ISO3, ISO2, name, numeric ID and optional aliases.
const marketNames = [
 ["AFG","AF","Afghanistan","004","Islamic State of Afghanistan"],
 ["ALA","AX","Åland","248","Åland Islands"],
 ["ALB","AL","Albania","008","Republic of Albania"],
 ["DZA","DZ","Algeria","012","People's Democratic Republic of Algeria"],
 ["ASM","AS","American Samoa","016"],
 ["AND","AD","Andorra","020","Principality of Andorra"],
 ["AGO","AO","Angola","024","People's Republic of Angola"],
 ["AIA","AI","Anguilla","660"],
 ["ATG","AG","Antigua and Barbuda","028","Antigua and Barb."],
 ["ARG","AR","Argentina","032","Argentine Republic"],
 ["ARM","AM","Armenia","051","Republic of Armenia"],
 ["ABW","AW","Aruba","533"],
 ["AUS","AU","Australia","036","Commonwealth of Australia"],
 ["AUT","AT","Austria","040","Republic of Austria"],
 ["AZE","AZ","Azerbaijan","031","Republic of Azerbaijan"],
 ["BHR","BH","Bahrain","048","Kingdom of Bahrain"],
 ["BGD","BD","Bangladesh","050","People's Republic of Bangladesh"],
 ["BRB","BB","Barbados","052"],
 ["BLR","BY","Belarus","112","Republic of Belarus"],
 ["BEL","BE","Belgium","056","Kingdom of Belgium"],
 ["BLZ","BZ","Belize","084"],
 ["BEN","BJ","Benin","204","Republic of Benin"],
 ["BMU","BM","Bermuda","060","The Bermudas or Somers Isles"],
 ["BTN","BT","Bhutan","064","Kingdom of Bhutan"],
 ["BOL","BO","Bolivia","068","Plurinational State of Bolivia","Bolivia (Plurinational State of)"],
 ["BIH","BA","Bosnia and Herzegovina","070","Bosnia and Herz."],
 ["BWA","BW","Botswana","072","Republic of Botswana"],
 ["BRA","BR","Brazil","076","Federative Republic of Brazil"],
 ["IOT","IO","British Indian Ocean Territory","086","Br. Indian Ocean Ter."],
 ["VGB","VG","British Virgin Islands","092","British Virgin Is."],
 ["BRN","BN","Brunei","096","Brunei Darussalam","Negara Brunei Darussalam"],
 ["BGR","BG","Bulgaria","100","Republic of Bulgaria"],
 ["BFA","BF","Burkina Faso","854"],
 ["BDI","BI","Burundi","108","Republic of Burundi"],
 ["KHM","KH","Cambodia","116","Kingdom of Cambodia"],
 ["CMR","CM","Cameroon","120","Republic of Cameroon"],
 ["CAN","CA","Canada","124"],
 ["CPV","CV","Cape Verde","132","Cabo Verde","Republic of Cabo Verde","Cape Verde Islands"],
 ["CYM","KY","Cayman Islands","136","Cayman Is."],
 ["CAF","CF","Central African Republic","140","Central African Rep."],
 ["TCD","TD","Chad","148","Republic of Chad"],
 ["CHL","CL","Chile","152","Republic of Chile"],
 ["COL","CO","Colombia","170","Republic of Colombia"],
 ["COM","KM","Comoros","174","Union of the Comoros"],
 ["COK","CK","Cook Islands","184","Cook Is.","Cook Islands (the) (NZ)"],
 ["CRI","CR","Costa Rica","188","Republic of Costa Rica"],
 ["HRV","HR","Croatia","191","Republic of Croatia"],
 ["CUB","CU","Cuba","192","Republic of Cuba"],
 ["CUW","CW","Curaçao","531"],
 ["CYP","CY","Cyprus","196","Republic of Cyprus"],
 ["CZE","CZ","Czech Republic","203","Czechia","Česko","Czechia/Czech Republic"],
 ["COD","CD","Democratic Republic of the Congo","180","Dem. Rep. Congo","Congo, Democratic Republic of the","Congo (the Democratic Republic of the)","Congo (Democratic Republic of the)","Congo (the Democratic Republic of the)/Democratic Republic of the Congo","Congo (the Democratic Republic of the)/Democratic Republic of Congo"],
 ["DNK","DK","Denmark","208","Kingdom of Denmark"],
 ["DJI","DJ","Djibouti","262","Republic of Djibouti"],
 ["DMA","DM","Dominica","212","Commonwealth of Dominica"],
 ["DOM","DO","Dominican Republic","214","Dominican Rep.","Dominican Republic (the)"],
 ["TLS","TL","East Timor","626","Timor-Leste","Democratic Republic of Timor-Leste"],
 ["ECU","EC","Ecuador","218","Republic of Ecuador"],
 ["EGY","EG","Egypt","818","Arab Republic of Egypt"],
 ["SLV","SV","El Salvador","222","Republic of El Salvador"],
 ["GNQ","GQ","Equatorial Guinea","226","Eq. Guinea","Republic of Equatorial Guinea"],
 ["ERI","ER","Eritrea","232","State of Eritrea"],
 ["EST","EE","Estonia","233","Republic of Estonia"],
 ["SWZ","SZ","Eswatini","748","Kingdom of eSwatini","Swaziland"],
 ["ETH","ET","Ethiopia","231","Federal Democratic Republic of Ethiopia"],
 ["FLK","FK","Falkland Islands","238","Falkland Is.","Falkland Islands / Malvinas","Falkland Islands (Islas Malvinas)","Islas Malvinas"],
 ["FRO","FO","Faroe Islands","234","Faeroe Is.","Faeroe Islands","Føroyar Is. (Faeroe Is.)"],
 ["FSM","FM","Federated States of Micronesia","583","Micronesia","Micronesia, Federated States of"],
 ["FJI","FJ","Fiji","242","Republic of Fiji"],
 ["FIN","FI","Finland","246","Republic of Finland"],
 ["FRA","FR","France","250","French Republic"],
 ["PYF","PF","French Polynesia","258","Fr. Polynesia"],
 ["ATF","TF","French Southern and Antarctic Lands","260","Fr. S. Antarctic Lands","Territory of the French Southern and Antarctic Lands"],
 ["GAB","GA","Gabon","266","Gabonese Republic"],
 ["GEO","GE","Georgia","268"],
 ["DEU","DE","Germany","276","Federal Republic of Germany"],
 ["GHA","GH","Ghana","288","Republic of Ghana"],
 ["GRC","GR","Greece","300","Hellenic Republic"],
 ["GRL","GL","Greenland","304"],
 ["GRD","GD","Grenada","308"],
 ["GUM","GU","Guam","316","Territory of Guam"],
 ["GTM","GT","Guatemala","320","Republic of Guatemala"],
 ["GGY","GG","Guernsey","831","Bailiwick of Guernsey"],
 ["GIN","GN","Guinea","324","Republic of Guinea"],
 ["GNB","GW","Guinea-Bissau","624","Republic of Guinea-Bissau"],
 ["GUY","GY","Guyana","328","Co-operative Republic of Guyana"],
 ["HTI","HT","Haiti","332","Republic of Haiti"],
 ["HMD","HM","Heard Island and McDonald Islands","334","Heard I. and McDonald Is.","Heard I. and McDonald Islands","Territory of Heard Island and McDonald Islands"],
 ["HND","HN","Honduras","340","Republic of Honduras"],
 ["HKG","HK","Hong Kong","344","Hong Kong S.A.R.","Hong Kong Special Administrative Region, PRC"],
 ["HUN","HU","Hungary","348","Republic of Hungary"],
 ["ISL","IS","Iceland","352","Republic of Iceland"],
 ["IND","IN","India","356","Republic of India"],
 ["IDN","ID","Indonesia","360","Republic of Indonesia"],
 ["IRN","IR","Iran","364","Islamic Republic of Iran","Iran (Islamic Republic of)"],
 ["IRQ","IQ","Iraq","368","Republic of Iraq"],
 ["IRL","IE","Ireland","372"],
 ["IMN","IM","Isle of Man","833"],
 ["ISR","IL","Israel","376","State of Israel"],
 ["ITA","IT","Italy","380","Italian Republic"],
 ["CIV","CI","Ivory Coast","384","Côte d'Ivoire","Republic of Ivory Coast","Cote D'ivoire"],
 ["JAM","JM","Jamaica","388"],
 ["JPN","JP","Japan","392"],
 ["JEY","JE","Jersey","832","Bailiwick of Jersey"],
 ["JOR","JO","Jordan","400","Hashemite Kingdom of Jordan"],
 ["KAZ","KZ","Kazakhstan","398","Republic of Kazakhstan"],
 ["KEN","KE","Kenya","404","Republic of Kenya"],
 ["KIR","KI","Kiribati","296","Republic of Kiribati"],
 ["KWT","KW","Kuwait","414","State of Kuwait"],
 ["KGZ","KG","Kyrgyzstan","417","Kyrgyz Republic"],
 ["LAO","LA","Laos","418","Lao PDR","Lao People's Democratic Republic","Lao People's Democratic Republic (the)/Laos","Lao People’s Democratic Republic (the)/Laos"],
 ["LVA","LV","Latvia","428","Republic of Latvia"],
 ["LBN","LB","Lebanon","422","Lebanese Republic"],
 ["LSO","LS","Lesotho","426","Kingdom of Lesotho"],
 ["LBR","LR","Liberia","430","Republic of Liberia"],
 ["LBY","LY","Libya","434"],
 ["LIE","LI","Liechtenstein","438","Principality of Liechtenstein"],
 ["LTU","LT","Lithuania","440","Republic of Lithuania"],
 ["LUX","LU","Luxembourg","442","Grand Duchy of Luxembourg"],
 ["MAC","MO","Macau","446","Macao","Macao S.A.R","Macao Special Administrative Region, PRC"],
 ["MDG","MG","Madagascar","450","Republic of Madagascar"],
 ["MWI","MW","Malawi","454","Republic of Malawi"],
 ["MYS","MY","Malaysia","458"],
 ["MDV","MV","Maldives","462","Republic of Maldives"],
 ["MLI","ML","Mali","466","Republic of Mali"],
 ["MLT","MT","Malta","470","Republic of Malta"],
 ["MHL","MH","Marshall Islands","584","Marshall Is.","Republic of the Marshall Islands"],
 ["MRT","MR","Mauritania","478","Islamic Republic of Mauritania"],
 ["MUS","MU","Mauritius","480","Republic of Mauritius"],
 ["MEX","MX","Mexico","484","United Mexican States"],
 ["MDA","MD","Moldova","498","Republic of Moldova"],
 ["MCO","MC","Monaco","492","Principality of Monaco"],
 ["MNG","MN","Mongolia","496"],
 ["MNE","ME","Montenegro","499"],
 ["MSR","MS","Montserrat","500"],
 ["MAR","MA","Morocco","504","Kingdom of Morocco"],
 ["MOZ","MZ","Mozambique","508","Republic of Mozambique"],
 ["MMR","MM","Myanmar","104","Republic of the Union of Myanmar","Burma","Myanmar/Burma"],
 ["NAM","NA","Namibia","516","Republic of Namibia"],
 ["NRU","NR","Nauru","520","Republic of Nauru"],
 ["NPL","NP","Nepal","524"],
 ["NLD","NL","Netherlands","528","Kingdom of the Netherlands"],
 ["NCL","NC","New Caledonia","540"],
 ["NZL","NZ","New Zealand","554"],
 ["NIC","NI","Nicaragua","558","Republic of Nicaragua"],
 ["NER","NE","Niger","562","Republic of Niger"],
 ["NGA","NG","Nigeria","566","Federal Republic of Nigeria"],
 ["NIU","NU","Niue","570"],
 ["NFK","NF","Norfolk Island","574","Territory of Norfolk Island"],
 ["PRK","KP","North Korea","408","Dem. Rep. Korea","Democratic People's Republic of Korea","Korea, North"],
 ["MKD","MK","North Macedonia","807","Republic of North Macedonia","Macedonia"],
 ["MNP","MP","Northern Mariana Islands","580","N. Mariana Is.","Commonwealth of the Northern Mariana Islands","Northern Mariana Islands (the)"],
 ["NOR","NO","Norway","578","Kingdom of Norway"],
 ["OMN","OM","Oman","512","Sultanate of Oman"],
 ["PAK","PK","Pakistan","586","Islamic Republic of Pakistan"],
 ["PLW","PW","Palau","585","Republic of Palau"],
 ["PSE","PS","Palestine","275","West Bank and Gaza"],
 ["PAN","PA","Panama","591","Republic of Panama"],
 ["PNG","PG","Papua New Guinea","598","Independent State of Papua New Guinea"],
 ["PRY","PY","Paraguay","600","Republic of Paraguay"],
 ["CHN","CN","People's Republic of China","156","China"],
 ["PER","PE","Peru","604","Republic of Peru"],
 ["PHL","PH","Philippines","608","Republic of the Philippines","Philippines (the)"],
 ["PCN","PN","Pitcairn Islands","612","Pitcairn Is.","Pitcairn, Henderson, Ducie and Oeno Islands"],
 ["POL","PL","Poland","616","Republic of Poland"],
 ["PRT","PT","Portugal","620","Portuguese Republic"],
 ["PRI","PR","Puerto Rico","630","Commonwealth of Puerto Rico"],
 ["QAT","QA","Qatar","634","State of Qatar"],
 ["COG","CG","Republic of the Congo","178","Congo, Republic of the"],
 ["ROU","RO","Romania","642"],
 ["RUS","RU","Russia","643","Russian Federation","Russian Federation (the)/Russia"],
 ["RWA","RW","Rwanda","646","Republic of Rwanda"],
 ["BLM","BL","Saint Barthélemy","652","St-Barthélemy"],
 ["SHN","SH","Saint Helena","654","Saint Helena, Ascension, and Tristan da Cunha"],
 ["KNA","KN","Saint Kitts and Nevis","659","St. Kitts and Nevis","Federation of Saint Kitts and Nevis"],
 ["LCA","LC","Saint Lucia","662"],
 ["MAF","MF","Saint Martin","663","St-Martin","Saint-Martin (French part)"],
 ["SPM","PM","Saint Pierre and Miquelon","666","St. Pierre and Miquelon"],
 ["VCT","VC","Saint Vincent and the Grenadines","670","St. Vin. and Gren."],
 ["WSM","WS","Samoa","882","Independent State of Samoa"],
 ["SMR","SM","San Marino","674","Republic of San Marino"],
 ["STP","ST","São Tomé and Príncipe","678","Democratic Republic of São Tomé and Principe"],
 ["SAU","SA","Saudi Arabia","682","Kingdom of Saudi Arabia"],
 ["SEN","SN","Senegal","686","Republic of Senegal"],
 ["SRB","RS","Serbia","688","Republic of Serbia"],
 ["SYC","SC","Seychelles","690","Republic of Seychelles"],
 ["SLE","SL","Sierra Leone","694","Republic of Sierra Leone"],
 ["SGP","SG","Singapore","702","Republic of Singapore"],
 ["SXM","SX","Sint Maarten","534","Sint Maarten (Dutch part)"],
 ["SVK","SK","Slovakia","703","Slovak Republic"],
 ["SVN","SI","Slovenia","705","Republic of Slovenia"],
 ["SLB","SB","Solomon Islands","090","Solomon Is."],
 ["SOM","SO","Somalia","706","Federal Republic of Somalia"],
 ["ZAF","ZA","South Africa","710","Republic of South Africa"],
 ["SGS","GS","South Georgia and the South Sandwich Islands","239","S. Geo. and the Is.","South Georgia and the Islands"],
 ["KOR","KR","South Korea","410","Republic of Korea","Korea, South","Korea (the Republic of)","Korea (Republic of)","Korea (the Republic of)/South Korea"],
 ["SSD","SS","South Sudan","728","S. Sudan","Republic of South Sudan"],
 ["ESP","ES","Spain","724","Kingdom of Spain"],
 ["LKA","LK","Sri Lanka","144","Democratic Socialist Republic of Sri Lanka"],
 ["SDN","SD","Sudan","729","Republic of the Sudan"],
 ["SUR","SR","Suriname","740","Republic of Suriname"],
 ["SWE","SE","Sweden","752","Kingdom of Sweden"],
 ["CHE","CH","Switzerland","756","Swiss Confederation"],
 ["SYR","SY","Syria","760","Syrian Arab Republic"],
 ["TWN","TW","Taiwan","158"],
 ["TJK","TJ","Tajikistan","762","Republic of Tajikistan"],
 ["TZA","TZ","Tanzania","834","United Republic of Tanzania","Tanzania, the United Republic of"],
 ["THA","TH","Thailand","764","Kingdom of Thailand"],
 ["BHS","BS","The Bahamas","044","Bahamas","Commonwealth of the Bahamas","Bahamas, The"],
 ["GMB","GM","The Gambia","270","Gambia","Republic of the Gambia","Gambia, The"],
 ["TGO","TG","Togo","768","Togolese Republic"],
 ["TON","TO","Tonga","776","Kingdom of Tonga"],
 ["TTO","TT","Trinidad and Tobago","780","Republic of Trinidad and Tobago"],
 ["TUN","TN","Tunisia","788","Republic of Tunisia"],
 ["TUR","TR","Turkey","792","Republic of Turkey"],
 ["TKM","TM","Turkmenistan","795"],
 ["TCA","TC","Turks and Caicos Islands","796","Turks and Caicos Is."],
 ["TUV","TV","Tuvalu","798"],
 ["UGA","UG","Uganda","800","Republic of Uganda"],
 ["UKR","UA","Ukraine","804"],
 ["ARE","AE","United Arab Emirates","784","United Arab Emirates (the)"],
 ["GBR","GB","United Kingdom","826","United Kingdom of Great Britain and Northern Ireland"],
 ["USA","US","United States of America","840","United States"],
 ["VIR","VI","United States Virgin Islands","850","U.S. Virgin Is.","Virgin Islands of the United States"],
 ["URY","UY","Uruguay","858","Oriental Republic of Uruguay"],
 ["UZB","UZ","Uzbekistan","860","Republic of Uzbekistan"],
 ["VUT","VU","Vanuatu","548","Republic of Vanuatu"],
 ["VAT","VA","Vatican City","336","Vatican","State of the Vatican City","Holy See (Vatican City)","Holy See"],
 ["VEN","VE","Venezuela","862","Bolivarian Republic of Venezuela"],
 ["VNM","VN","Vietnam","704","Socialist Republic of Vietnam"],
 ["WLF","WF","Wallis and Futuna","876","Wallis and Futuna Is.","Wallis and Futuna Islands"],
 ["ESH","EH","Western Sahara","732","W. Sahara","Sahrawi Arab Democratic Republic"],
 ["YEM","YE","Yemen","887","Republic of Yemen"],
 ["ZMB","ZM","Zambia","894","Republic of Zambia"],
 ["ZWE","ZW","Zimbabwe","716","Republic of Zimbabwe"]
];
const marketKey = value => {
 const key=clean(value).normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
 return /^\d{1,3}$/.test(key)?key.padStart(3,'0'):key;
};
const marketIndex=new Map();
for(const [code,short,name,number,...aliases] of marketNames){
 for(const value of [code,short,name,number,...aliases]){
  const key=marketKey(value);
  if(!key)continue;
  // Withhold ambiguous mappings rather than assigning the last matching market.
  if(!marketIndex.has(key))marketIndex.set(key,{code,name});
  else if(marketIndex.get(key)?.code!==code)marketIndex.set(key,null);
 }
}
for(const [code,...labels] of [
 ['EU','European Union','European Union (EU - Multicountry)','EU Multicountry'],
 ['WHO','WHO (Multi-country)']
]){
 for(const name of [code,...labels])marketIndex.set(marketKey(name),{code,name:labels[0],group:true});
}
function tileMarket(record,markets){
 const unique=new Map();
 for(const raw of record.countries){
  const key=marketKey(raw);
  if(!key||/^(?:not recorded|not provided|unknown|n\/a|unassigned|[-–—])$/.test(key))continue;
  const entry=marketIndex.get(key);
  if(entry&&!entry.group)markets.add(entry.code);
  unique.set(entry?.code||'raw:'+key,entry||{code:'?',name:raw});
 }
 if(!unique.size)return {code:'—',market:'Not recorded'};
 const entries=[...unique.values()];
 return {
  code:entries.length===1?entries[0].code:'+'+entries.length,
  market:entries.map(entry=>entry.name).join(', ')
 };
}

// Use the same first product as Cards. collect() sorts the distinct source labels
// before choosing any display group. Its full original lists remain in Details.
function executiveProduct(record){
 const product=clean(record.products[0]).replace(/\s+/g,' ');
 if(!product)return 'Product not recorded';
 if(/^(?:Determine|Detrmine)\b/i.test(product))return 'Determine';
 if(/^Clearview\s+PBP2a\b/i.test(product))return 'Clearview PBP2a';
 if(/^Bioline\b/i.test(product))return 'Bioline';
 if(/^CheckNOW\b/i.test(product))return 'CheckNOW';
 if(/^Antenatal Care\b/i.test(product))return 'Antenatal Care';
 if(/^Chase Buffer\b/i.test(product))return 'Chase Buffer';
 if(/^ABON rapid tests?\b/i.test(product)||
    (/\bABON\b/i.test(product)&&/\b(?:rapid test|antigen detection test|tri[- ]line)\b/i.test(product)))return 'ABON rapid tests';
 return product;
}

const tileOrder={approved:0,plan:1,later:2,early:3,review:4};
// selectPage().matches is the entire filtered cohort, already distinct by ID.
export function executiveSummary(records){
 const groups=new Map(),markets=new Set();
 const result={total:records.length,marketCount:0,groups:[],approved:0,planned:0,later:0,early:0,review:0,quarters:[0,0,0,0]};
 for(const record of records){
  const label=executiveProduct(record),key=label.toLowerCase();
  if(!groups.has(key))groups.set(key,{label,tiles:[]});
  const date=Number.isFinite(record.target)?new Date(record.target):null;
  const year=date?date.getUTCFullYear():null;
  const quarter=date?Math.floor(date.getUTCMonth()/3)+1:null;
  let kind='review';
  if(record.next==='Approved'&&date)kind='approved';
  else if(record.next==='Approval'&&date)kind=year===2027?'plan':'later';
  else if(record.next==='Submission'||record.next==='Dispatch')kind='early';
  if(kind==='plan'){
   result.planned++;
   result.quarters[quarter-1]++;
  }else result[kind]++;
  groups.get(key).tiles.push({record,...tileMarket(record,markets),kind,year,quarter});
 }
 result.marketCount=markets.size;
 const approvedCount=group=>group.tiles.filter(t=>t.kind==='approved').length;
 result.groups=[...groups.values()].sort((a,b)=>b.tiles.length-a.tiles.length||approvedCount(b)-approvedCount(a)||a.label.localeCompare(b.label,'en'));
 for(const group of result.groups){
  group.tiles.sort((a,b)=>tileOrder[a.kind]-tileOrder[b.kind]||
   (a.record.target??Infinity)-(b.record.target??Infinity)||a.record.id.localeCompare(b.record.id,'en'));
 }
 return result;
}

// Keep the source market spelling in the underlying records. The shorter
// country names here are aliases in the same offline market catalogue.
const marketLabels=new Map(marketNames.map(([code,,name])=>[code,name]));
marketLabels.set('CHN','China');
marketLabels.set('USA','United States');

export function executiveMarkets(stats){
 const groups=[],seen=new Set(),counts=stats.quarters.map(()=>new Map());
 for(const group of stats.groups){
  const markets=[],clusters=new Map();
  for(const tile of group.tiles){
   const {record,code,kind,year,quarter}=tile;
   if(seen.has(record.id))continue;
   seen.add(record.id);
   const stage=record.next,national=marketLabels.has(code);
   const label=national?marketLabels.get(code):tile.market;
   // Unknown years, group geographies and unresolved countries stay singular.
   const key=national&&year!==null?[code,kind,stage,year].join('|'):null;
   let market=key&&clusters.get(key);
   if(!market){
    market={label,code,kind,stage,year,tiles:[]};
    markets.push(market);
    if(key)clusters.set(key,market);
   }
   market.tiles.push(tile);
   if(national&&kind==='plan'&&stage==='Approval'&&year===2027){
    const bucket=counts[quarter-1];
    bucket.set(label,(bucket.get(label)||0)+1);
   }
  }
  if(markets.length)groups.push({label:group.label,markets});
 }
 // Use the entire quarter, including unknown and multi-country assignments.
 // Rank by share, then count, then the earliest quarter.
 const candidates=[];
 counts.forEach((bucket,index)=>{
  const total=stats.quarters[index];
  for(const [market,count] of bucket){
   if(count>=2&&count<=total&&3*count>=2*total)candidates.push({market,quarter:index+1,count,total});
  }
 });
 candidates.sort((a,b)=>b.count*a.total-a.count*b.total||b.count-a.count||a.quarter-b.quarter||a.market.localeCompare(b.market,'en'));
 return {groups,highlight:candidates[0]||null};
}
