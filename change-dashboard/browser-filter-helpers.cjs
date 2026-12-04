/** Programmatic fixture setup uses the hidden native multi-value store.
 * Actual pointer/keyboard Apply/Cancel behavior is exercised in menu tests. */
async function setFilter(control,values){return control.selectOption(values==='all'?[]:Array.isArray(values)?values:[values],{force:true});}
async function selectedFilter(control){return control.evaluate(n=>[...n.selectedOptions].map(o=>o.value));}
async function openFilters(scope){const button=scope.locator('[data-action=toggle-filters]');if(await button.getAttribute('aria-expanded')!=='true')await button.click();}
module.exports={setFilter,selectedFilter,openFilters};
