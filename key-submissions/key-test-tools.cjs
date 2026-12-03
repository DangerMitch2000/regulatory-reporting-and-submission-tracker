const path=require('node:path');
const roots=[path.join(__dirname,'key-submissions'),__dirname];
function dependency(name){try{return require(require.resolve(name,{paths:roots}));}catch(error){const toolRoot=path.dirname(require.resolve('powerbi-visuals-tools/package.json',{paths:roots}));try{return require(require.resolve(name,{paths:[toolRoot,...roots]}));}catch{throw error;}}}
module.exports={dependency};
