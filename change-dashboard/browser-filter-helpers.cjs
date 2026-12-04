/** Programmatic fixture setup uses the hidden native multi-value store.
 * Actual pointer/keyboard Apply/Cancel behavior is exercised in menu tests. */
async function setFilter(control,values){return control.selectOption(values==='all'?[]:Array.isArray(values)?values:[values],{force:true});}
async function selectedFilter(control){return control.evaluate(n=>[...n.selectedOptions].map(o=>o.value));}
// Retained for shared menu tests: all eight filter chips now remain visible.
async function openFilters(scope){const controls=scope.locator('[data-multi-trigger]');if(await controls.count()!==8)throw Error('Expected eight inline data filters');for(const control of await controls.all())if(!(await control.isVisible()))throw Error('Inline filter is unexpectedly hidden');}
module.exports={setFilter,selectedFilter,openFilters};
