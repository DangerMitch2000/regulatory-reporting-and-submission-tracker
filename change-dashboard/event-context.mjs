/** Event attributes belong to an exact event ID, never a shared application. */
const text=value=>value==null?'':String(value).trim();
export const filterValue=value=>text(value).replace(/\s+/g,' ').toLocaleLowerCase('en');
const distinct=values=>[...new Set(values.map(text).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'})||a.localeCompare(b));
export const BLANK_EVENT_SUBTYPE='__blank__';
export const DEFAULT_EVENT_SUBTYPES=Object.freeze(['product change assessment',BLANK_EVENT_SUBTYPE]);

export function selectionValues(values){
 const input=Array.isArray(values)?values:values instanceof Set?[...values]:values&&values!=='all'?[values]:[];
 return [...new Set(input.map(filterValue).filter(Boolean))];
}
export function buildEventIndex(rows=[]){
 const index=new Map();
 for(const row of rows){const id=text(row.EventName);if(!id)continue;if(!index.has(id))index.set(id,{id,descriptions:[],qms:[],subtypes:[]});const event=index.get(id);event.descriptions.push(row.EventDescription);event.qms.push(row.EventQMS);event.subtypes.push(row.EventSubtype);}
 for(const event of index.values()){event.descriptions=distinct(event.descriptions);event.qms=distinct(event.qms);event.subtypes=distinct(event.subtypes);event.subtypeKeys=[...new Set(event.subtypes.map(filterValue))];}
 return index;
}
/** A blank membership cannot override a recorded subtype on the same event. */
export function eventSubtypeKeys(row,index){
 const event=index.get(text(row.EventName));
 const keys=event?event.subtypeKeys:[filterValue(row.EventSubtype)].filter(Boolean);
 return keys.length?keys:[BLANK_EVENT_SUBTYPE];
}
export function eventSubtypeMatches(row,index,selected=[]){
 const wanted=selected instanceof Set?selected:new Set(selectionValues(selected));
 return !wanted.size||eventSubtypeKeys(row,index).some(key=>wanted.has(key));
}
export function eventFilterOptions(rows,index,{catalogMapped=true,subtypeMapped=true}={}){
 const catalogs=new Map(),types=new Map();
 for(const row of rows){const code=text(row.CatalogNumber);if(code&&!catalogs.has(filterValue(code)))catalogs.set(filterValue(code),code);const event=index.get(text(row.EventName));for(const value of event?.subtypes||[text(row.EventSubtype)])if(value&&!types.has(filterValue(value)))types.set(filterValue(value),value);}
 const options=map=>[...map].map(([value,label])=>({value,label})).sort((a,b)=>a.label.localeCompare(b.label,undefined,{numeric:true,sensitivity:'base'}));
 return {catalogCodes:catalogMapped?options(catalogs):[],eventSubtypes:subtypeMapped?[{value:BLANK_EVENT_SUBTYPE,label:'(Blank)'},...options(types).map(option=>option.value==='product change assessment'?{...option,label:'Product Change Assessment'}:option)]:[]};
}
export function eventContextsForRows(rows,index,groupBy='event'){
 const path={ro:['EventName','AppID','ROID'],submission:['EventName','AppID','ROID','SubID'],registration:['EventName','AppID','ROID','SubID','RegistrationID']}[groupBy];
 const linked=path?rows.filter(row=>path.every(field=>text(row[field]))):rows;
 return distinct(linked.map(row=>row.EventName)).map(id=>index.get(id)).filter(Boolean).map(event=>({id:event.id,descriptions:[...event.descriptions],qms:[...event.qms],subtypes:[...event.subtypes]}));
}
/** Only a complete contiguous delivered path can carry event text to a filing. */
export function linkedSubmissionContext(change,submissionID){
 const id=text(submissionID),rows=change?.scopedRows||[];
 if(!id)return [];
 const events=new Set(rows.filter(row=>text(row.SubID)===id&&['EventName','AppID','ROID'].every(field=>text(row[field]))).map(row=>text(row.EventName)));
 return (change?.eventContexts||[]).filter(event=>events.has(event.id)).map(event=>({id:event.id,descriptions:[...event.descriptions],qms:[...event.qms],subtypes:[...event.subtypes]}));
}
