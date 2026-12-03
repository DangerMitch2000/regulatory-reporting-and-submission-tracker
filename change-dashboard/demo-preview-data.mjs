import {demoRows,demoAsOf} from './demo-data.mjs';
// Keep regression fixtures stable while showing the optional event fields in the public demo.
const descriptions={
 'DEMO-EVT-101':'Update multilingual carton artwork and instructions for use.',
 'DEMO-EVT-102':'Manufacturing site transfer and process validation.',
 'DEMO-EVT-103':'Assay method specification update for regional registrations.',
 'DEMO-EVT-104':'Packaging material update for local market requirements.'
};
export const previewRows=demoRows.map(row=>({...row,EventSubtype:row.EventName?(row.EventName==='DEMO-EVT-104'?'':'Product Change Assessment'):'',EventDescription:row.EventName?(descriptions[row.EventName]||'Review the linked product change and its country filing requirements.'):'',CatalogNumber:row.CatalogNumber||(row.Manufacturer?'DEMO-CAT-'+row.Manufacturer:'')}));
export {demoAsOf};
