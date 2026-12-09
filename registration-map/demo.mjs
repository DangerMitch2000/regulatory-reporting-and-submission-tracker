export function demoRows(asOf=new Date()){
 const today=Date.UTC(asOf.getUTCFullYear(),asOf.getUTCMonth(),asOf.getUTCDate()),day=n=>new Date(today+n*86400000).toISOString().slice(0,10);
 const countries=['Ireland','United Kingdom','France','Germany','Spain','Italy','Poland','Sweden','Norway','Romania','Greece','Portugal','Netherlands','United States','Canada','Mexico','Brazil','Argentina','Chile','Colombia','South Africa','Kenya','Nigeria','Egypt','Morocco','Saudi Arabia','United Arab Emirates','India','China','Japan','South Korea','Thailand','Vietnam','Singapore','Malaysia','Indonesia','Australia','New Zealand','Malta','Bahrain','Philippines','Peru'];
 const sites=['ABO','ADJ','ADK','AJG','ARDG','Abbott Diagnostics Scarborough, Inc.'],products=['Assay Alpha','Diagnostic Beta','Device Gamma','Test Delta'],states=['Approved','Approved','Conditionally Approved','Approved','Planned','Expired','Approved','Withdrawn'];
 const rows=[];let i=0;for(let market=0;market<countries.length;market++)for(let n=0;n<1+(market%9);n++,i++){
  const row={RegistrationID:'REG-DEMO-'+String(i+1).padStart(4,'0'),RegistrationNumber:'DEMO-'+(10000+i),RegistrationCountry:countries[market],RegistrationState:states[i%states.length],RegistrationStart:day(-730-i),RegistrationEnd:i%17===0?'9000-12-31':day(i%8===0?-30:i%5===0?45:420+i),Product:products[i%4],ProductFamily:['Molecular assays','Rapid diagnostics','Diagnostic devices','Laboratory tests'][i%4],ProductID:'PROD-'+(i%4+1),Manufacturer:sites[Math.floor(i/3)%6],RegistrationManufacturingSite:sites[(Math.floor(i/3)+2)%6],BusinessUnit:['ID','CMI','Core Lab'][i%3],Country:countries[market],AppID:'APP-DEMO-'+Math.floor(i/3),ROID:'RO-DEMO-'+i,SubID:'SUB-DEMO-'+i,CatalogNumber:'CAT-'+String(i).padStart(4,'0'),RegistrationHolder:'Example registration holder',RegistrationURL:'https://example.com/registration/'+(i+1)};
  Object.assign(row,{KeySubmission:i%4===0?'Key Submission':'Non-Key Submission',ROType:['Initial Application','Renewal','Registration Change'][Math.floor(i/5)%3],SubmissionType:Math.floor(i/5)%3===1?'Renewal':'New Application',ROStatus:i%5===0?'Planned':i%7===0?'Archived':'Approved',ActualSubmission:i%7===0?'':day(-90-i%440),ActualApproval:i%5===0?'':day(-10-i%260),LatestSubmission:day(20+i%60),LatestApproval:day(35+i%80),RegistrationRenewalRequired:Math.floor(i/5)%3===1?'Yes':'No',RegistrationRenewalTarget:Math.floor(i/5)%3===1?day(5+i%120):''});
  rows.push(row);if(i%3===0)rows.push({...row,CatalogNumber:'CAT-'+String(i).padStart(4,'0')+'-B'});
 }
 rows.push({...rows[0],RegistrationID:'REG-DEMO-REVIEW',RegistrationCountry:'Unrecognized market',Country:'Ireland'});
 rows.push({...rows[1],RegistrationID:'REG-DEMO-CONFLICT',RegistrationState:'Approved'}, {...rows[1],RegistrationID:'REG-DEMO-CONFLICT',RegistrationState:'Withdrawn'});
 rows.push({...rows[2],RegistrationID:'',RegistrationCountry:'Singapore',AppID:'APP-DEMO-MISSING-ID'});
 rows.push({...rows[3],RegistrationID:'REG-DEMO-FALLBACK',RegistrationCountry:'',Country:'Malta'});
 rows.push({...rows[0],RegistrationID:'REG-DEMO-OTHER-SITE',Manufacturer:'Example partner site',RegistrationManufacturingSite:''});
 rows.push({...rows[0],RegistrationID:'REG-DEMO-UNASSIGNED',RegistrationCountry:'France',Country:'France',Manufacturer:'',RegistrationManufacturingSite:''});
 // Fictional regional/global milestones demonstrate group badges without inferring national approvals.
 for(let site=0;site<sites.length;site++)for(const [group,country]of [['EU','European Union (EU - Multicountry)'],['WHO','WHO (Multi-country)']]){
  const id='GROUP-'+group+'-'+site;
  rows.push({...rows[0],RegistrationID:'REG-DEMO-'+id,RegistrationNumber:'DEMO-'+id,RegistrationCountry:country,Country:country,Manufacturer:sites[site],RegistrationManufacturingSite:'',BusinessUnit:'ID',AppID:'APP-DEMO-'+id,ROID:'RO-DEMO-'+id,SubID:'SUB-DEMO-'+id,Product:'Example '+group+' activity',ProductFamily:'Demonstration assays',ProductID:'PROD-DEMO-'+id,CatalogNumber:'CAT-DEMO-'+id,RegistrationURL:'https://example.com/registration/'+id,ROStatus:'Approved',ROType:site%2?'Renewal':'Initial Application',SubmissionType:site%2?'Renewal':'New Application',KeySubmission:site%2?'Non-Key Submission':'Key Submission',ActualSubmission:day(-60-site),ActualApproval:day(-20-site),RegistrationRenewalRequired:'No',RegistrationRenewalTarget:''});
 }
 return rows;
}
