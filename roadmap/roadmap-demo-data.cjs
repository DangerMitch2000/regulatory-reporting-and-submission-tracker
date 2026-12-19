// Standalone preview and test harness only. Power BI always supplies its own rows.
module.exports = function demoDispatches(now=new Date()) {
 const year=now.getFullYear(),rows=[];
 const sites=['ABO','ADJ','ADK','AJG','ARDG','Abbott Diagnostics Scarborough, Inc.'];
 const date=(m,d)=>year+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
 const past=(m,d)=>m<now.getMonth()||m===now.getMonth()&&d<=now.getDate();
 const volumes=[67,94,83,89,72,80,107,99,143,96,132,88];
 for(const [month,n] of volumes.entries())for(let j=0;j<n;j++){
  const i=rows.length,day=1+(j*13+month)%27;
  const done=past(month,day)&&(i*47%100)<(month===8?74:90);
  const site=sites[(i*5+month)%6];
  rows.push({
   SubID:'DEMO-'+String(i+1).padStart(4,'0'),BusinessUnit:'ID',Site:site,
   OriginalDispatch:date(month,day),LatestDispatch:i%23===0?null:date(month,day),
   ActualDispatch:done?date(month,day):null,DispatchRequired:true,
   SubStatus:done?'Completed':'In Progress',ROStatus:'In Progress'
  });
 }
 const example=(id,fields)=>({SubID:'EXAMPLE-'+id,BusinessUnit:'ID',Site:'ARDG',DispatchRequired:true,LatestDispatch:date(0,1),...fields});
 rows.push(example('MULTI',{ActualDispatch:date(0,1)}),example('MULTI',{Site:'ADK',ActualDispatch:date(0,1)}),
  example('APPROVAL',{ROStatus:'Health Authority Approved',ActualApproval:date(0,1)}),
  example('EARLIER',{ActualDispatch:(year-1)+'-12-21'}),example('NO-PLAN',{LatestDispatch:null}),
  example('INITIAL',{LatestDispatch:null,OriginalDispatch:date(8,3)}),
  example('OPTIONAL',{DispatchRequired:false}),example('NO-SITE',{Site:null,ActualDispatch:date(0,1)}),
  example('INACTIVE',{SubStatus:'Inactive',ActualDispatch:date(0,1)}),
  example('WITHDRAWN',{SubStatus:'Withdrawn'}),
  example('INACTIVE-APP',{AppID:'DEMO-APP',AppStatus:'Inactive'}),
  example('OTHER-UNIT',{BusinessUnit:'CMI',Site:'ADJ'}));
 return rows;
};
