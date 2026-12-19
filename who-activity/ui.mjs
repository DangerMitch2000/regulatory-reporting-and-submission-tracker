import { summarize, defaultState, DEFAULT_SITES, formatDate } from './logic.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';
const METRICS = { submissions: 'Submissions', approvals: 'Approvals' };
const UI_DATE_BASES = { actual: 'Actual', initial: 'Initial plan', lbe: 'LBE plan' };
const STATE_FIELDS = [['AppStatus', 'Application state', 'App'], ['ROStatus', 'RO state', 'RO'], ['SubStatus', 'Submission state', 'Sub']];
const UI_CHECK_FIELDS = { ActualSubmission: 'Actual submission date', ActualApproval: 'Actual RO approval date', OriginalSubmission: 'Initial planned submission date', LatestSubmission: 'LBE planned submission date', OriginalApproval: 'Initial planned RO approval date', LatestApproval: 'LBE planned RO approval date', AppStatus: 'Application state', ROStatus: 'RO state', SubStatus: 'Submission state', Site: 'Manufacturing site', CommercialRegion: 'Commercial region', SubID: 'Submission ID', ROID: 'RO ID', AppID: 'Application ID' };
const UI_CHECK_KINDS = { missingDate: 'Date not recorded', invalidDate: 'Date needs review', invalidPlanDate: 'Plan date needs review', futureDate: 'Actual date after reference', conflictingState: 'Conflicting states', missingState: 'State not recorded', stateDateMismatch: 'State and date differ', unclassifiedRegion: 'Commercial region not recorded', missingRegion: 'Commercial region not recorded', missingSite: 'Manufacturing site blank', missingID: 'Record ID not recorded', multipleSites: 'Multiple manufacturing sites', multipleRegions: 'Multiple commercial regions' };
const uiCheckLabel = record => record.checkGroup === 'expectedPending' ? 'Expected pending date' : UI_CHECK_KINDS[record.kind] || String(record.kind || 'Check').replace(/([a-z])([A-Z])/g, '$1 $2');
const uiCheckType = record => ({ submission: 'Submission', ro: 'RO', application: 'Application', dataset: 'Dataset', source: 'Source row' }[record.recordType] || METRICS[record.metric] || 'Record');
const uiCheckSeverity = record => record.severity === 'info' ? 'info' : 'review';
const uiCheckPriority = record => uiCheckSeverity(record) === 'info' ? 'Information' : 'Needs review';
const uiCheckIdentified = record => !!record.id && !['dataset', 'source'].includes(record.recordType) && !/^Source row \d+$/.test(record.id);
const uiCheckCell = value => {
  const original = String(value ?? '');
  const safe = original.replace(/[\t\r\n]/g, ' ');
  return /^[\t\r\n]/.test(original) || /^\s*[=+\-@]/.test(original) ? `'${safe}` : safe;
};
const PAGE_SIZE = 20;
const NOT_RECORDED = 'Not recorded';
const number = value => new Intl.NumberFormat('en-GB').format(value || 0);
const list = value => Array.isArray(value) ? value : value == null || value === '' ? [] : [value];
const textList = value => list(value).filter(Boolean).join(', ') || NOT_RECORDED;
const safeUrl = value => {
  try { const url = new URL(String(value)); return url.protocol === 'https:' ? url.href : null; }
  catch { return null; }
};
const niceMaximum = value => {
  if (value <= 4) return 4;
  const desiredStep = value / 4;
  const power = 10 ** Math.floor(Math.log10(desiredStep));
  const multiple = [1, 2, 5, 10].find(candidate => candidate * power >= desiredStep);
  return multiple * power * 4;
};

// Start with groups whose IDs have already been assigned exactly once.
// Keep totals, peak months and operational rows independent of the slide.
function confirmedSiteGroups(groups) {
  const sites = new Map(DEFAULT_SITES.map(label => [label.toLowerCase(), label]));
  sites.set('scr', DEFAULT_SITES[5]);
  const rows = new Map();
  for (const group of groups) {
    if (!group.key.startsWith('site:value:')) continue;
    const site = sites.get(group.label.toLowerCase());
    if (!site) continue;
    if (!rows.has(site)) {
      rows.set(site, {key: group.key, label: site === DEFAULT_SITES[5] ? 'SCR' : site,
        sourceKeys: [], submissions: [0,0], approvals: [0,0]});
    }
    const row = rows.get(site);
    row.sourceKeys.push(group.key);
    for (const metric of ['submissions', 'approvals']) {
      group[metric].forEach((value,i) => { row[metric][i] += value; });
    }
  }
  return DEFAULT_SITES.map(site => rows.get(site)).filter(Boolean);
}

// The slide uses the already filtered, distinct milestone events. Never
// compare an approval numerator against a submission denominator.
function executiveHighlights(result, groups) {
  const highlights = [], year = result.years[1];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const actual = result.dateBasis === 'actual';
  for (const metric of ['submissions', 'approvals']) {
    const values = Array(12).fill(0);
    for (const event of result.events) {
      if (event.year === year && event.metric === metric) values[new Date(event.date).getUTCMonth()]++;
    }
    const peak = Math.max(...values);
    if (!peak) continue;
    const matches = months.filter((_, i) => values[i] === peak);
    const periods = matches.length > 2 ? matches.length + ' months tied' : matches.join(' & ');
    const label = metric === 'submissions' ? 'submissions' : 'RO approvals';
    highlights.push({ value: number(peak), caption: (actual ? 'Peak ' : 'Peak planned ') + label, context: periods });
  }
  const metric = result.totals.approvals[1] ? 'approvals' : 'submissions';
  const total = result.totals[metric][1];
  const ranked = groups.filter(g => g.key.includes(':value:') && g[metric][1] > 0)
    .sort((a,b) => b[metric][1] - a[metric][1]);
  // Use only named groups. Don't break a tie at the edge of the ranking.
  if (ranked.length >= 2 && total) {
    const size = ranked.length > 2 && ranked[1][metric][1] > ranked[2][metric][1] ? 2 : 1;
    const leaders = ranked.slice(0, size);
    const share = leaders.reduce((sum,g) => sum + g[metric][1], 0);
    const names = leaders.map(g => g.label).join(' + ');
    if (leaders[size-1][metric][1] > ranked[size][metric][1] && names.length <= 26) {
      const percent = (100 * share / total).toFixed(1).replace(/\.0$/, '');
      const label = metric === 'approvals' ? 'RO approvals' : 'submissions';
      highlights.push({ value: percent + '%', caption: 'Share of ' + (actual ? '' : 'planned ') + label, context: names });
    }
  }
  return highlights;
}

function renderExecutive(root, result, ui) {
  const { node, button, choose, yearLabel, basisSuffix, width, height, filtered, notices, heading, scopeLabel } = ui;
  const { state, years, dateBasis, dateBasisLabel } = result;
  const bySite = state.groupBy === 'site', actual = dateBasis === 'actual';
  const groups = bySite ? confirmedSiteGroups(result.groups) : result.groups;
  const unit = !result.mapped.BusinessUnit || state.unit === '*' ? 'All business units' : state.unit || NOT_RECORDED;
  const scope = [unit, scopeLabel, actual ? 'Actuals through ' + result.asOfLabel : dateBasisLabel + ' · Full calendar years'];
  const selections = [...filtered];
  if (state.product !== '*') selections.push('Product: ' + state.product);
  if (state.country !== '*') selections.push('Country: ' + (state.country || NOT_RECORDED));
  if (state.submissionType !== '*') selections.push('Type: ' + state.submissionType);
  const defaults = [...DEFAULT_SITES, ''];
  if (state.sites !== '*' && (state.sites.length !== defaults.length || !defaults.every(name => state.sites.includes(name)))) {
    selections.push(state.sites.includes('') ? 'Site filter applied' : 'Sites: ' + (state.sites.map(name => name.toLowerCase() === DEFAULT_SITES[5].toLowerCase() ? 'SCR' : name).join(', ') || 'None'));
  }
  if (selections.length) scope.push(selections.join(' · ').length > 76 ? 'Filters applied' : selections.join(' · '));
  const subtitle = heading.querySelector('.who-subtitle');
  subtitle.textContent = scope.join(' · ');
  subtitle.title = selections.join(' · ');
  if (selections.length) subtitle.setAttribute('aria-label', [unit, scopeLabel, ...selections].join(' · '));
  root.style.setProperty('--exec-size', Math.max(12, Math.min(24, width / 78, height / 43)) + 'px');
  if (height < 550 || width < 960) root.classList.add('who-exec-tight');
  const slide = node('section', null, 'who-executive');
  const chart = node('section', null, 'who-exec-chart');
  chart.setAttribute('aria-label', bySite ? 'Confirmed site assignments' : 'Milestones by commercial region');
  const heads = node('div', null, 'who-exec-head');
  const legend = node('div', null, 'who-exec-legend');
  legend.append(node('h2', bySite ? 'Confirmed site assignments' : 'Region'));
  for (const i of [1, 0]) {
    const item = node('span', null, 'who-legend-item who-year-' + i);
    item.append(node('i'), root.ownerDocument.createTextNode(yearLabel(years[i])));
    legend.append(item);
  }
  heads.append(legend);
  const metrics = ['submissions', 'approvals'];
  const period = year => actual && year < new Date(result.asOf).getUTCFullYear() && width >= 960 ? year + ' full year' : yearLabel(year);
  const metricLabel = key => key === 'submissions' ? 'Submissions' : 'RO approvals';
  const unavailable = key => result.scopeUnavailable || result.unavailableMetrics[key];
  for (const metric of metrics) {
    const column = node('div', null, 'who-exec-total');
    column.append(node('h2', metricLabel(metric)));
    for (const i of [1,0]) {
      const year = years[i], value = unavailable(metric) ? 'Unavailable' : number(result.totals[metric][i]);
      const item = button('', () => choose(metric, year), 'who-exec-kpi who-year-' + i,
        yearLabel(year) + ' ' + metricLabel(metric) + basisSuffix + ': ' + value + '. Show records.');
      item.disabled = !!unavailable(metric);
      item.dataset.testid = 'metric-card'; item.dataset.metric = metric; item.dataset.year = year;
      item.append(node('strong', item.disabled ? '—' : value, 'who-card-value'), node('span', period(year)));
      column.append(item);
    }
    heads.append(column);
  }
  chart.append(heads);
  const scale = groups.reduce((max,g) => Math.max(max, ...g.submissions, ...g.approvals), 1);
  const rows = node('div', null, 'who-exec-rows');
  for (const g of groups) {
    const row = node('div', null, 'who-exec-row');
    row.dataset.group = g.key;
    if (!g.key.includes(':value:')) row.classList.add('who-exec-other');
    const label = node('span', g.key === 'region:multiple' ? 'Multiple regions' : g.label, 'who-exec-name');
    label.title = g.label;
    row.append(label);
    for (const metric of metrics) {
      const pair = node('div', null, 'who-exec-pair');
      if (unavailable(metric)) pair.append(node('span', '—'));
      else for (const i of [1, 0]) {
        const year = years[i], count = g[metric][i];
        const description = g.label + ' · ' + yearLabel(year) + ' · ' + metricLabel(metric) + basisSuffix + ' · ' + number(count);
        const bar = button('', () => choose(metric, year, g.sourceKeys?.length > 1 ? g.sourceKeys : g.key), 'who-exec-bar who-year-' + i, description + '. Show records.');
        bar.title = description; bar.dataset.testid = 'chart-bar';
        bar.dataset.group = g.key; bar.dataset.year = year; bar.dataset.metric = metric;
        const fill = node('i');
        fill.style.width = (100 * count / scale) + '%';
        bar.append(fill, node('span', number(count)));
        pair.append(bar);
      }
      row.append(pair);
    }
    rows.append(row);
  }
  if (!groups.length) {
    const message = result.scopeUnavailable ? 'Map the required fields to show activity.'
      : bySite && result.groups.length ? 'No confirmed site assignments for the selected activity.'
      : 'No activity matches the selected dates and filters.';
    rows.append(node('p', message, 'who-empty'));
  }
  chart.append(rows);
  slide.append(chart);
  const highlights = notices.size ? [] : executiveHighlights(result, groups);
  if (highlights.length) {
    const facts = node('section', null, 'who-exec-facts');
    facts.setAttribute('aria-label', yearLabel(years[1]) + ' highlights');
    for (const fact of highlights) {
      const item = node('div', null, 'who-exec-fact');
      const detail = node('div');
      detail.append(node('span', fact.caption), node('strong', fact.context));
      item.append(node('strong', fact.value), detail);
      facts.append(item);
    }
    slide.append(facts);
  }
  const foot = node('div', null, 'who-exec-foot');
  foot.append(node('span', bySite ? 'Totals include all selected records.' : 'Each submission and each regulatory objective counts once.'));
  if (highlights.length) foot.append(node('span', 'Highlights for ' + yearLabel(years[1])));
  slide.append(foot);
  root.append(slide);
}

/** All record values are written as text. The host owns persisted state and external actions. */
export function render(root, rows, options = {}) {
  const doc = root.ownerDocument;
  const node = (tag, text, className) => {
    const result = doc.createElement(tag);
    if (text !== undefined && text !== null) result.textContent = String(text);
    if (className) result.className = className;
    return result;
  };
  const svg = (tag, attrs = {}, text) => {
    const result = doc.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) result.setAttribute(key, String(value));
    if (text !== undefined) result.textContent = String(text);
    return result;
  };
  const state = { ...defaultState(options.now), ...options.state };
  const result = summarize(rows, { ...state, now: options.now, mapped: options.mapped });
  const width = options.width || root.clientWidth || 1200;
  const active = doc.activeElement;
  const focused = root.contains(active) ? active?.getAttribute?.('data-focus-key') : null;
  const selection = focused && /^(INPUT|TEXTAREA)$/.test(active.tagName)
    ? { start: active.selectionStart, end: active.selectionEnd } : null;
  const rootScroll = root.scrollTop;
  const oldDetails = root.querySelector('.who-detail-scroll');
  const detailsScroll = oldDetails?.scrollTop || 0;
  const oldSitesOpen = !!root.querySelector('.who-sites')?.open;
  const oldMoreOpen = !!root.querySelector('.who-more')?.open;
  const oldStateOpen = new Set([...root.querySelectorAll('.who-state-picker[open]')].map(item => item.dataset.role));
  const previousDetail = root.getAttribute('data-detail');
  const detailSignature = JSON.stringify(state.detail || null);
  const change = patch => options.onChange?.(patch);
  const filterChange = patch => change({ ...patch, detail: null, detailSearch: '', page: 0 });
  const isMapped = role => result.mapped ? result.mapped[role] !== false : !options.mapped || options.mapped[role] !== false;
  const focusKey = (element, key) => { element.setAttribute('data-focus-key', key); return element; };
  const button = (text, action, className = '', aria) => {
    const item = node('button', text, className);
    item.type = 'button';
    if (aria) item.setAttribute('aria-label', aria);
    item.addEventListener('click', action);
    return item;
  };
  const choose = (metric, year, groupKey = null) => change({ ...(state.capture ? { capture: false } : {}), detail: { metric, year, groupKey }, detailSearch: '', page: 0 });

  root.replaceChildren();
  root.className = `who-activity ${state.theme === 'light' ? 'who-light' : 'who-dark'}${state.capture ? ' who-capture' : ''}${width <= 950 ? ' who-compact' : ''}${width <= 540 ? ' who-narrow' : ''}`;
  root.tabIndex = 0;
  root.setAttribute('data-detail', detailSignature);
  root.setAttribute('aria-label', 'Submissions and approvals');
  root.onkeydown = event => {
    if (event.key === 'Escape' && (state.capture || state.detail)) {
      event.preventDefault();
      change({ capture: false, detail: null });
    }
  };
  root.style.setProperty('--who-font-size', `${Math.max(14, Math.min(16, width / 100))}px`);
  if (options.highContrast) {
    const hc = options.highContrast;
    for (const [key, value] of Object.entries({ '--who-bg': hc.background, '--who-panel': hc.background, '--who-text': hc.foreground, '--who-muted': hc.foreground, '--who-border': hc.foreground, '--who-older': hc.foreground, '--who-newer': hc.foreground })) {
      if (typeof value === 'string') root.style.setProperty(key, value);
    }
    root.classList.add('who-high-contrast');
  } else {
    for (const key of ['--who-bg', '--who-panel', '--who-text', '--who-muted', '--who-border', '--who-older', '--who-newer']) root.style.removeProperty(key);
  }

  const header = node('header', null, 'who-header');
  const heading = node('div');
  const scopeLabel = result.scopeLabel || (state.whoValue === '@who' ? 'WHO' : state.whoValue === '*' ? 'All commercial regions' : state.whoValue || 'Commercial region not recorded');
  heading.append(node('h1', 'Submissions & Approvals'));
  const years = result.years;
  const dateBasis = result.dateBasis || (Object.hasOwn(UI_DATE_BASES, state.dateBasis) ? state.dateBasis : 'actual');
  const dateBasisLabel = result.dateBasisLabel || UI_DATE_BASES[dateBasis];
  const basisSuffix = dateBasis === 'actual' ? '' : ` · ${dateBasisLabel}`;
  const stateFilters = state.stateFilters || {};
  const currentYear = new Date(result.asOf).getUTCFullYear();
  const yearLabel = year => `${year}${dateBasis === 'actual' && year === currentYear ? ' YTD' : ''}`;
  heading.append(node('p', `${yearLabel(years[0])} / ${yearLabel(years[1])} · ${scopeLabel} · ${dateBasis === 'actual' ? 'Actual milestones' : `${dateBasisLabel} dates · Full calendar years`} · ${!isMapped('BusinessUnit') ? 'All delivered business units' : state.unit === '*' ? 'All business units' : state.unit}`, 'who-subtitle'));
  header.append(heading);
  const actions = node('div', null, 'who-actions');
  const captureButton = focusKey(button(state.capture ? 'Interactive mode' : 'Screenshot mode', () => change({ capture: !state.capture }), 'who-button', state.capture ? 'Return to interactive mode' : 'Use screenshot layout'), 'capture');
  captureButton.title = 'Simplifies the layout for screen capture. Power BI native PDF and PowerPoint export support is unchanged.';
  actions.append(captureButton);
  if (!state.capture) {
    const theme = focusKey(button(state.theme === 'light' ? 'Dark' : 'Light', () => change({ theme: state.theme === 'light' ? 'dark' : 'light' }), 'who-button', `Use ${state.theme === 'light' ? 'dark' : 'light'} theme`), 'theme');
    actions.append(theme);
  }
  header.append(actions);
  root.append(header);

  const notices = new Set([...(result.notices || []), ...list(options.notice)].filter(Boolean));
  if (options.missing?.length) notices.add(`Map required fields: ${options.missing.map(value => options.labels?.[value] || value).join(', ')}.`);
  if (notices.size) {
    const region = node('div', null, 'who-notices');
    region.setAttribute('role', 'status');
    region.setAttribute('data-testid', 'notices');
    for (const message of notices) region.append(node('p', message));
    root.append(region);
  }

  const choices = result.choices || {};
  const makeSelect = (parent, label, name, value, values, callback, { all = true, disabled = false, display = item => item === '' ? NOT_RECORDED : String(item), extra = [] } = {}) => {
    const wrapper = node('label', null, 'who-field');
    wrapper.append(node('span', label));
    const select = focusKey(node('select'), name);
    select.setAttribute('aria-label', label);
    select.setAttribute('data-testid', `filter-${name}`);
    if (all) {
      const option = node('option', 'All'); option.value = '*'; select.append(option);
    }
    const seen = new Set(all ? ['*'] : []);
    for (const item of [...extra, ...list(values)]) {
      const key = typeof item === 'object' ? item.key : item;
      if (seen.has(String(key))) continue;
      seen.add(String(key));
      const option = node('option', typeof item === 'object' ? item.label : display(item));
      option.value = String(key); select.append(option);
    }
    if (!seen.has(String(value))) {
      const option = node('option', `${display(value)} (not in delivered data)`); option.value = String(value); select.append(option);
    }
    select.value = String(value);
    select.disabled = disabled;
    if (disabled) select.title = `${label} field is not mapped`;
    select.addEventListener('change', () => callback(select.value));
    wrapper.append(select); parent.append(wrapper);
    return select;
  };

  if (!state.capture) {
    const filters = node('div', null, 'who-filters');
    makeSelect(filters, 'Business unit', 'unit', state.unit, choices.units, value => filterChange({ unit: value }), { disabled: !isMapped('BusinessUnit') });
    const siteField = node('div', null, 'who-field who-site-field');
    siteField.append(node('span', 'Sites'));
    const sites = node('details', null, 'who-sites'); sites.open = oldSitesOpen;
    const selectedSites = state.sites === '*' ? null : new Set(list(state.sites));
    const siteSummary = focusKey(node('summary', selectedSites === null ? 'All sites' : `${[...selectedSites].filter(Boolean).length} sites${selectedSites.has('') ? ' + unassigned' : ''}`), 'sites');
    siteSummary.setAttribute('aria-label', 'Select sites'); siteSummary.setAttribute('data-testid', 'filter-sites'); sites.append(siteSummary);
    const siteOptions = node('div', null, 'who-site-options');
    const siteCommands = node('div', null, 'who-site-commands');
    siteCommands.append(button('All', () => filterChange({ sites: '*' })), button('Clear', () => filterChange({ sites: [] })), button('Reset', () => filterChange({ sites: [...DEFAULT_SITES, ''] }), '', 'Reset to six sites and Unassigned site'));
    sites.append(siteCommands);
    const siteSearch = focusKey(node('input'), 'site-search');
    siteSearch.type = 'search'; siteSearch.placeholder = 'Find site'; siteSearch.setAttribute('aria-label', 'Find site');
    sites.append(siteSearch);
    const allSites = [...new Set([...DEFAULT_SITES, '', ...list(choices.sites), ...list(state.sites === '*' ? [] : state.sites)])];
    for (const site of allSites) {
      const option = node('label', null, 'who-site-option');
      const input = focusKey(node('input'), `site-${site}`); input.type = 'checkbox'; input.checked = selectedSites === null || selectedSites.has(site);
      input.setAttribute('aria-label', site || 'Unassigned site');
      input.addEventListener('change', () => {
        const selected = selectedSites === null ? new Set(allSites) : new Set(selectedSites);
        if (input.checked) selected.add(site); else selected.delete(site);
        filterChange({ sites: [...selected] });
      });
      option.append(input, node('span', site || 'Unassigned site')); option.dataset.search = (site || 'Unassigned site').toLowerCase(); siteOptions.append(option);
    }
    siteSearch.addEventListener('input', () => { for (const label of siteOptions.children) label.hidden = !label.dataset.search.includes(siteSearch.value.toLowerCase()); });
    sites.append(siteOptions); siteField.append(sites); filters.append(siteField);
    makeSelect(filters, 'Product', 'product', state.product, choices.products, value => filterChange({ product: value }), { disabled: !isMapped('Product') });
    makeSelect(filters, 'Commercial region', 'region', state.whoValue, list(choices.regions).filter(value => value === state.whoValue || String(value).trim().toLowerCase() !== 'who'), value => filterChange({ whoValue: value, region: '*' }), { disabled: !isMapped('CommercialRegion'), extra: [{ key: '@who', label: 'WHO' }] });
    makeSelect(filters, 'Country', 'country', state.country ?? '*', choices.countries, value => filterChange({ country: value }), { disabled: !isMapped('Country') });
    const availableYears = [...new Set([...list(choices.years), ...years])].sort((a, b) => a - b);
    makeSelect(filters, 'Earlier year', 'older-year', years[0], availableYears.filter(value => value !== years[1]), value => filterChange({ years: [Number(value), years[1]].sort((a, b) => a - b) }), { all: false });
    makeSelect(filters, 'Later year', 'newer-year', years[1], availableYears.filter(value => value !== years[0]), value => filterChange({ years: [years[0], Number(value)].sort((a, b) => a - b) }), { all: false });
    root.append(filters);
    const more = node('details', null, 'who-more'); more.open = oldMoreOpen;
    more.append(focusKey(node('summary', 'More options'), 'more-options'));
    const moreFields = node('div', null, 'who-more-fields');
    makeSelect(moreFields, 'Submission type', 'submission-type', state.submissionType, choices.submissionTypes, value => filterChange({ submissionType: value }), { disabled: !isMapped('SubmissionType') });
    for (const [role, label] of STATE_FIELDS) {
      const field = node('div', null, 'who-field'); field.append(node('span', label));
      const selected = stateFilters[role] === '*' || stateFilters[role] == null ? null : new Set(list(stateFilters[role]));
      const picker = node('details', null, 'who-state-picker'); picker.dataset.role = role; picker.setAttribute('data-testid', `filter-state-${role}`); picker.open = oldStateOpen.has(role);
      const summary = focusKey(node('summary', !isMapped(role) ? 'Field not mapped' : selected === null ? 'All' : selected.size ? `${selected.size} selected` : 'None'), `state-${role}`);
      summary.setAttribute('aria-label', `Select ${label.replace(/state$/, 'states')}`);
      picker.append(summary);
      if (!isMapped(role)) {
        summary.setAttribute('aria-disabled', 'true');
        summary.addEventListener('click', event => event.preventDefault());
      } else {
        const allValues = [...new Set([...list(choices.stateFilters?.[role]), ...list(stateFilters[role] === '*' ? [] : stateFilters[role])])];
        const setValues = values => filterChange({ stateFilters: { ...stateFilters, [role]: values } });
        const commands = node('div', null, 'who-site-commands');
        commands.append(button('All', () => setValues('*')), button('Clear', () => setValues([])));
        picker.append(commands);
        const values = node('div', null, 'who-site-options');
        for (const value of allValues) {
          const option = node('label', null, 'who-site-option');
          const input = focusKey(node('input'), `state-${role}-${value}`); input.type = 'checkbox'; input.checked = selected === null || selected.has(value);
          input.setAttribute('aria-label', `${label}: ${value || NOT_RECORDED}`);
          input.addEventListener('change', () => {
            const next = selected === null ? new Set(allValues) : new Set(selected);
            if (input.checked) next.add(value); else next.delete(value);
            setValues([...next]);
          });
          option.append(input, node('span', value || NOT_RECORDED)); values.append(option);
        }
        if (!allValues.length) values.append(node('span', 'No states in delivered data', 'who-note'));
        picker.append(values);
      }
      field.append(picker); moreFields.append(field);
    }
    more.append(moreFields, node('p', 'State filters use the current recorded state. WHO is the Commercial region value; blank regions are not assumed to be WHO.', 'who-note'));
    root.append(more);
  }

  const appliedStates = STATE_FIELDS.filter(([role]) => isMapped(role) && stateFilters[role] != null && stateFilters[role] !== '*')
    .map(([role, label]) => `${label}: ${list(stateFilters[role]).map(value => value || NOT_RECORDED).join(', ') || 'None'}`);
  if (state.capture) {
    renderExecutive(root, result, { node, button, choose, yearLabel, basisSuffix, width,
      height: options.height || root.clientHeight || 720, filtered: appliedStates, notices, heading, scopeLabel });
    root.scrollTop = 0;
    if (focused === 'capture') captureButton.focus({ preventScroll: true });
    return result;
  }

  if (appliedStates.length) {
    const summary = node('p', `Current-state filters · ${appliedStates.join(' · ')}`, 'who-applied-states');
    summary.setAttribute('data-testid', 'applied-state-filters'); root.append(summary);
  }

  const cards = node('section', null, 'who-cards'); cards.setAttribute('aria-label', 'Milestone totals');
  years.forEach((year, yearIndex) => {
    for (const metric of ['submissions', 'approvals']) {
      const unavailable = !!result.scopeUnavailable || !!result.unavailableMetrics?.[metric];
      const count = result.totals?.[metric]?.[yearIndex] || 0;
      const card = button('', () => choose(metric, year), `who-card who-year-${yearIndex}`, `${yearLabel(year)} ${METRICS[metric]}${basisSuffix}: ${unavailable ? 'Unavailable' : number(count)}. Show records.`);
      card.setAttribute('data-testid', 'metric-card'); card.dataset.metric = metric; card.dataset.year = year;
      card.setAttribute('aria-pressed', String(state.detail?.metric === metric && state.detail?.year === year && state.detail?.groupKey == null));
      card.disabled = unavailable;
      card.append(node('span', `${yearLabel(year)} ${METRICS[metric]}${basisSuffix}`, 'who-card-label'), node('strong', unavailable ? '—' : number(count), 'who-card-value'));
      if (unavailable) card.append(node('span', result.scopeUnavailable ? 'Map required fields' : `Map ID and ${dateBasisLabel.toLowerCase()} date`, 'who-note'));
      cards.append(card);
    }
  });
  root.append(cards);

  const chartTop = node('div', null, 'who-chart-top');
  const groupButtons = node('div', null, 'who-segment'); groupButtons.setAttribute('role', 'group'); groupButtons.setAttribute('aria-label', 'Group charts by');
  for (const [key, label] of [['site', 'Site'], ['region', 'Commercial region']]) {
    const item = focusKey(button(label, () => filterChange({ groupBy: key }), state.groupBy === key ? 'is-active' : ''), `group-${key}`);
    item.setAttribute('aria-pressed', String(state.groupBy === key)); groupButtons.append(item);
  }
  const chartControls = node('div', null, 'who-chart-controls');
  chartControls.append(groupButtons);
  {
    const basis = makeSelect(chartControls, 'Date basis', 'date-basis', dateBasis, Object.entries(UI_DATE_BASES).map(([key, label]) => ({ key, label })), value => filterChange({ dateBasis: value }), { all: false });
    basis.title = 'Count each submission or RO once in the year of its selected date. LBE means latest best estimate.';
  }
  chartTop.append(chartControls);
  const legend = node('div', null, 'who-legend'); legend.setAttribute('aria-label', 'Year colours');
  years.forEach((year, index) => { const item = node('span', null, `who-legend-item who-year-${index}`); item.append(node('i'), doc.createTextNode(yearLabel(year))); legend.append(item); });
  chartTop.append(legend); root.append(chartTop);

  const groups = result.groups || [];
  const max = niceMaximum(Math.max(0, ...groups.flatMap(group => [...group.submissions, ...group.approvals])));
  const charts = node('section', null, 'who-charts'); charts.setAttribute('aria-label', 'Milestones by group');
  for (const metric of ['submissions', 'approvals']) {
    const panel = node('section', null, 'who-chart-panel'); panel.dataset.metric = metric;
    panel.setAttribute('data-testid', `chart-${metric}`);
    panel.append(node('h2', `${METRICS[metric]}${basisSuffix}`));
    if (result.scopeUnavailable) {
      panel.append(node('p', 'Map Commercial region and Site to identify the records in this view.', 'who-empty'));
    } else if (result.unavailableMetrics?.[metric]) {
      const dateName = `${dateBasisLabel} ${metric === 'submissions' ? 'submission' : 'approval'} date`;
      const empty = node('p', `Map the ${metric === 'submissions' ? 'Submission ID' : 'RO ID'} and ${dateName} fields to show this chart.`, 'who-empty');
      panel.append(empty);
    } else if (!groups.length) {
      panel.append(node('p', `No matching ${dateBasis === 'actual' ? 'actual activity' : `${dateBasisLabel.toLowerCase()} records`} in the selected years. Check the filters and Commercial region mapping.`, 'who-empty'));
    } else {
      const axisRow = node('div', null, 'who-chart-axis'); axisRow.append(node('span'));
      const axis = svg('svg', { 'aria-hidden': 'true' });
      for (let tick = 0; tick <= 4; tick++) axis.append(svg('text', { x: `${1 + tick * 21}%`, y: 18, 'text-anchor': tick === 0 ? 'start' : 'middle' }, number(max * tick / 4)));
      axisRow.append(axis); panel.append(axisRow);
      const groupList = node('div', null, 'who-chart-groups');
      for (const group of groups) {
        const row = node('div', null, 'who-chart-group'); row.dataset.group = group.key; row.setAttribute('data-testid', 'chart-group');
        const label = node('span', group.label, 'who-group-label'); label.title = group.label; row.append(label);
        const graph = svg('svg', { class: 'who-bars', role: 'group', 'aria-label': `${group.label} ${METRICS[metric]}` });
        for (let tick = 0; tick <= 4; tick++) graph.append(svg('line', { x1: `${1 + tick * 21}%`, x2: `${1 + tick * 21}%`, y1: 0, y2: 58, class: 'who-gridline' }));
        years.forEach((year, index) => {
          const count = group[metric]?.[index] || 0;
          const barWidth = 84 * count / max;
          const y = index * 25 + 5;
          const bar = svg('g', { class: `who-bar who-year-${index}`, tabindex: '0', role: 'button', 'aria-label': `${group.label}, ${yearLabel(year)} ${METRICS[metric]}${basisSuffix}: ${number(count)}. Show records.`, 'data-metric': metric, 'data-year': year, 'data-group': group.key, 'data-testid': 'chart-bar', 'data-focus-key': `bar-${metric}-${year}-${group.key}` });
          bar.setAttribute('aria-pressed', String(state.detail?.metric === metric && state.detail?.year === year && state.detail?.groupKey === group.key));
          bar.append(svg('title', {}, `${group.label} · ${yearLabel(year)} · ${number(count)} ${METRICS[metric].toLowerCase()} · ${dateBasisLabel}\nSelect to review IDs, dates and current states.`));
          bar.append(svg('rect', { x: '1%', y, width: '99%', height: 21, class: 'who-bar-target' }));
          if (count) bar.append(svg('rect', { x: '1%', y: y + 2, width: `${barWidth}%`, height: 17, rx: 2, class: 'who-bar-fill' }));
          bar.append(svg('text', { x: `${1 + barWidth}%`, dx: 6, y: y + 15, class: 'who-bar-value' }, number(count)));
          const selectBar = () => choose(metric, year, group.key);
          bar.addEventListener('click', selectBar);
          bar.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectBar(); } });
          graph.append(bar);
        });
        row.append(graph); groupList.append(row);
      }
      panel.append(groupList);
    }
    charts.append(panel);
  }
  root.append(charts);

  const footer = node('div', null, 'who-footer');
  const scope = node('div', null, 'who-scope');
  scope.append(node('span', `${number(result.visibleSites)} of ${result.totalDefaultSites || 6} sites with ${dateBasis === 'actual' ? 'actual activity' : `${dateBasisLabel.toLowerCase()} dates`} · Unassigned sites shown separately.`));
  scope.append(node('span', `Approvals: ${result.approvalBasisLabel || 'distinct ROs with actual approval dates'}.`));
  scope.append(node('span', `As of ${result.asOfLabel} · ${result.referenceSource || 'Reference date; not a source refresh timestamp'}.`));
  footer.append(scope);
  const checks = focusKey(button(`Data checks · ${number(result.issues?.length)}`, () => change({ detail: { type: 'issues' }, detailSearch: '', checkSeverity: 'all', page: 0 }), 'who-checks'), 'checks');
  checks.title = 'Review all mapped dates and states. This is a count of checks, not distinct records or confirmed errors.';
  checks.setAttribute('data-testid', 'data-checks'); footer.append(checks); root.append(footer);

  if (state.detail) {
    const detail = state.detail;
    const isIssues = detail.type === 'issues';
    const panel = node('section', null, 'who-details'); panel.setAttribute('data-testid', 'details');
    const combinedKeys = Array.isArray(detail.groupKey) ? new Set(detail.groupKey) : null;
    const group = combinedKeys ? {label: 'SCR'} : groups.find(item => item.key === detail.groupKey);
    const title = isIssues ? 'Data checks' : `${detail.year} ${METRICS[detail.metric] || 'Records'}${basisSuffix}${group ? ` · ${group.label}` : ''}`;
    const top = node('div', null, 'who-details-top'); top.append(node('h2', title));
    const detailActions = node('div', null, 'who-actions');
    const checkSeverity = ['review', 'info'].includes(state.checkSeverity) ? state.checkSeverity : 'all';
    if (isIssues) makeSelect(detailActions, 'Show checks', 'check-severity', checkSeverity, [{ key: 'all', label: 'All' }, { key: 'review', label: 'Needs review' }, { key: 'info', label: 'Information' }], value => change({ checkSeverity: value, page: 0 }), { all: false });
    const search = focusKey(node('input'), 'detail-search'); search.type = 'search'; search.value = state.detailSearch || ''; search.placeholder = isIssues ? 'Search IDs, fields or checks' : 'Search IDs, products or sites'; search.setAttribute('aria-label', 'Search details');
    search.addEventListener('input', () => change({ detailSearch: search.value, page: 0 })); detailActions.append(search);
    const query = String(state.detailSearch || '').trim().toLowerCase();
    let records = isIssues ? [...(result.issues || [])] : (result.events || []).filter(event => event.metric === detail.metric && event.year === detail.year && (detail.groupKey == null || (combinedKeys ? combinedKeys.has(event.groupKey) : event.groupKey === detail.groupKey)));
    if (isIssues && checkSeverity !== 'all') records = records.filter(record => uiCheckSeverity(record) === checkSeverity);
    if (query) records = records.filter(record => [...Object.values(record).flat().filter(value => typeof value !== 'object'), ...Object.values(record.states || {}).map(value => value.label), ...(isIssues ? [uiCheckLabel(record), UI_CHECK_FIELDS[record.field] || '', uiCheckType(record), uiCheckPriority(record)] : [])].join(' ').toLowerCase().includes(query));
    const sortFields = isIssues ? ['id', 'kind', 'severity', 'message'] : ['date', 'id', 'site', 'region', 'country', 'products'];
    const sort = state.sort && sortFields.includes(state.sort.field) ? state.sort : { field: isIssues ? 'severity' : 'date', direction: 'desc' };
    records.sort((a, b) => {
      const av = sort.field === 'date' ? (typeof a.date === 'number' ? a.date : a.date?.day || 0) : isIssues && sort.field === 'kind' ? uiCheckLabel(a) : String(a[sort.field] || '');
      const bv = sort.field === 'date' ? (typeof b.date === 'number' ? b.date : b.date?.day || 0) : isIssues && sort.field === 'kind' ? uiCheckLabel(b) : String(b[sort.field] || '');
      return (typeof av === 'number' ? av - bv : av.localeCompare(bv, undefined, { numeric: true })) * (sort.direction === 'asc' ? 1 : -1);
    });
    const ids = [...new Set(records.filter(record => !isIssues || uiCheckIdentified(record)).map(record => record.id).filter(Boolean))];
    const copyStatus = node('span', '', 'who-copy-status'); copyStatus.setAttribute('role', 'status');
    const copyFallback = node('textarea', ids.join('\n'), 'who-copy-fallback'); copyFallback.hidden = true; copyFallback.readOnly = true; copyFallback.setAttribute('aria-label', 'IDs to copy');
    const copyText = async (text, copiedLabel, fallbackLabel, aria) => {
      try {
        if (options.onCopy) { const outcome = await options.onCopy(text); if (outcome === false) throw new Error('Clipboard unavailable'); }
        else if (doc.defaultView?.navigator?.clipboard?.writeText) await doc.defaultView.navigator.clipboard.writeText(text);
        else throw new Error('Clipboard unavailable');
        copyFallback.hidden = true; copyStatus.textContent = copiedLabel;
      } catch { copyFallback.value = text; copyFallback.setAttribute('aria-label', aria); copyFallback.hidden = false; copyFallback.focus(); copyFallback.select(); copyStatus.textContent = fallbackLabel; }
    };
    detailActions.append(button('Copy IDs', () => copyText(ids.join('\n'), `${number(ids.length)} IDs copied`, 'Select and copy the IDs below', 'IDs to copy'), 'who-button'));
    if (isIssues) detailActions.append(button('Copy checks', () => {
      const exportRows = [['Record ID', 'Record type', 'Field', 'Check', 'Priority', 'Details', 'Raw values', 'Current states', 'Source field examples', 'Linked IDs'], ...records.map(record => {
        const rawValues = list(record.rawValues);
        const rawCount = record.rawValueCount ?? rawValues.length;
        const rawText = rawValues.join(' | ') + (rawCount > rawValues.length ? ` | +${number(rawCount - rawValues.length)} more values (not included)` : '');
        const sourceExamples = Object.entries(record.sourceFields || {}).map(([field, values]) => `${UI_CHECK_FIELDS[field] || field}: ${list(values).map(value => String(value ?? '') || '(blank)').join(' | ')}`).join('; ');
        const linkedIds = [['App', record.appIds], ['RO', record.roIds], ['Sub', record.subIds], ['Reg', record.registrationIds]].filter(([, values]) => list(values).length).map(([label, values]) => `${label}: ${list(values).join(' | ')}`).join('; ');
        return [record.id, uiCheckType(record), UI_CHECK_FIELDS[record.field] || record.field || '', uiCheckLabel(record), uiCheckPriority(record), record.message, rawText, list(record.stateValues).join(' | '), sourceExamples, linkedIds];
      })];
      const text = exportRows.map(row => row.map(uiCheckCell).join('\t')).join('\r\n');
      return copyText(text, `${number(records.length)} checks copied across all matching pages`, 'Select and copy the checks below', 'Checks to copy');
    }, 'who-button'));
    detailActions.append(button('Close', () => change({ detail: null, page: 0 }), 'who-button', 'Close details'));
    top.append(detailActions); panel.append(top, copyStatus, copyFallback);
    if (isIssues) {
      const allChecks = result.issues || [];
      const summary = result.issuesSummary || { total: allChecks.length, review: allChecks.filter(record => uiCheckSeverity(record) === 'review').length, info: allChecks.filter(record => uiCheckSeverity(record) === 'info').length, recordCount: new Set(allChecks.filter(uiCheckIdentified).map(record => `${record.recordType || record.metric}:${record.id}`)).size, unidentifiedCount: allChecks.filter(record => !uiCheckIdentified(record)).length };
      const reviewCount = records.filter(record => uiCheckSeverity(record) === 'review').length;
      const infoCount = records.length - reviewCount;
      const summaryLine = node('p', `${number(records.length)} of ${number(summary.total)} checks shown · ${number(reviewCount)} need review · ${number(infoCount)} information · ${number(summary.recordCount)} identified records in all checks${summary.unidentifiedCount ? ` · ${number(summary.unidentifiedCount)} without a record identity` : ''}${summary.datasetCount ? ` · ${number(summary.datasetCount)} dataset checks` : ''}`, 'who-check-summary');
      summaryLine.setAttribute('data-testid', 'check-summary'); panel.append(summaryLine);
      panel.append(node('p', 'Date and state checks cover filtered records across all years, not only the chart years. Site and region coverage checks also include unresolved source rows. Multiple checks can refer to one record.', 'who-check-scope'));
      const coverage = list(result.checkCoverage);
      if (coverage.length) {
        const checkedField = field => field.checked ?? (field.mapped && field.identityMapped !== false);
        const countCoverage = type => { const fields = coverage.filter(field => field.type === type); return `${fields.filter(checkedField).length}/${fields.length}`; };
        const coverageDetails = node('details', null, 'who-check-coverage'); coverageDetails.setAttribute('data-testid', 'check-coverage');
        coverageDetails.append(node('summary', `Checked fields · Dates ${countCoverage('date')} · States ${countCoverage('state')}`));
        const coverageFields = node('div', null, 'who-coverage-fields');
        const coverageReasons = { notmapped: 'Field not mapped', ownerIDnotmapped: 'Owning record ID not mapped', nodata: 'No data delivered', requiredscopeunmapped: 'Map required scope fields', noownerIDs: 'No owning IDs delivered' };
        for (const field of coverage) {
          const coverageLabel = checkedField(field) ? 'Checked' : coverageReasons[field.reason] || field.reason || (!field.mapped ? 'Field not mapped' : field.identityMapped === false ? 'Owning record ID not mapped' : 'Not checked');
          coverageFields.append(node('p', `${field.label || UI_CHECK_FIELDS[field.field] || field.field}: ${coverageLabel}`));
        }
        coverageDetails.append(coverageFields); panel.append(coverageDetails);
      }
    }
    const scroll = node('div', null, 'who-detail-scroll');
    const table = node('table', null, `who-table${isIssues ? ' who-check-table' : ''}`);
    const head = node('thead'); const headingRow = node('tr');
    const columns = isIssues ? [['id', 'Record ID'], ['kind', 'Check'], ['severity', 'Priority'], ['message', 'Details']] : [['date', `Dates · ${dateBasisLabel}`], ['id', 'Record ID'], [null, 'Current states'], ['site', 'Site'], ['region', 'Commercial region'], ['country', 'Country'], [null, 'Related records'], ['products', 'Product']];
    for (const [field, label] of columns) {
      const th = node('th'); th.scope = 'col';
      if (field) {
        const selected = sort.field === field;
        th.setAttribute('aria-sort', selected ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none');
        th.append(focusKey(button(`${label}${selected ? sort.direction === 'asc' ? ' ↑' : ' ↓' : ''}`, () => change({ sort: { field, direction: selected && sort.direction === 'asc' ? 'desc' : 'asc' }, page: 0 }), '', `Sort by ${label}`), `sort-${field}`));
      } else th.textContent = label;
      headingRow.append(th);
    }
    head.append(headingRow); table.append(head);
    const body = node('tbody');
    const maxPage = Math.max(0, Math.ceil(records.length / PAGE_SIZE) - 1);
    const page = Math.max(0, Math.min(maxPage, state.page || 0));
    for (const record of records.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)) {
      const tr = node('tr'); tr.dataset.recordId = record.id || '';
      if (isIssues) {
        tr.dataset.checkKind = record.kind || ''; tr.dataset.checkField = record.field || ''; tr.dataset.checkSeverity = uiCheckSeverity(record);
        const identityCell = node('td', null, 'who-check-identity'); identityCell.append(node('div', record.id || '—'), node('div', uiCheckType(record), 'who-note'));
        const checkCell = node('td', null, 'who-check-kind'); checkCell.append(node('div', uiCheckLabel(record)));
        if (record.field) checkCell.append(node('div', UI_CHECK_FIELDS[record.field] || record.field, 'who-note'));
        tr.append(identityCell, checkCell, node('td', uiCheckPriority(record), `who-check-priority who-check-${uiCheckSeverity(record)}`));
        const message = node('td'); message.append(node('div', record.message || '—'));
        const evidence = node('details', null, 'who-source-evidence');
        evidence.setAttribute('data-testid', 'source-evidence');
        evidence.append(node('summary', 'Source evidence'));
        const evidenceBody = node('div', null, 'who-source-fields');
        const evidenceField = (label, values, total) => {
          const all = list(values);
          const bounded = all.slice(0, 20).map(value => {
            const text = String(value ?? '');
            return text === '' ? '(blank)' : text.length > 512 ? `${text.slice(0, 512)}… (truncated)` : text;
          });
          const count = total ?? all.length;
          const line = node('p'); line.append(node('strong', `${label}: `), doc.createTextNode(bounded.join(', ') || '(blank)'));
          if (count > bounded.length) line.append(doc.createTextNode(` · ${number(count - bounded.length)} more values`));
          evidenceBody.append(line);
        };
        if (record.field || record.rawValues) {
          if (record.field) evidenceField('Source field', record.field);
          evidenceField(STATE_FIELDS.some(([role]) => role === record.field) ? 'Raw state values' : /Submission|Approval/.test(record.field || '') ? 'Raw date values' : 'Raw values', record.rawValues || [], record.rawValueCount);
        }
        if (record.stateValues) evidenceField('Current states', record.stateValues);
        if (record.dateBasis) evidenceField('Date basis', UI_DATE_BASES[record.dateBasis] || record.dateBasis);
        for (const [field, values] of Object.entries(record.sourceFields || {})) evidenceField(`${UI_CHECK_FIELDS[field] || field} (examples)`, values);
        for (const [label, values] of [['Submission IDs', record.subIds], ['RO IDs', record.roIds], ['Application IDs', record.appIds], ['Registration IDs', record.registrationIds]]) {
          if (list(values).length) evidenceField(label, values);
        }
        if (Object.hasOwn(record, 'rawSite')) evidenceField('Raw site', record.rawSite);
        else if (record.sites) evidenceField('Site values', record.sites);
        if (Object.hasOwn(record, 'rawCommercialRegion')) evidenceField('Raw commercial region', record.rawCommercialRegion);
        else if (record.regions) evidenceField('Commercial region values', record.regions);
        if (record.sourceRows > 1) evidenceBody.append(node('p', `${number(record.sourceRows)} delivered join rows reference these IDs; these are source rows, not ${number(record.sourceRows)} distinct records.`));
        if (evidenceBody.childNodes.length) { evidence.append(evidenceBody); message.append(evidence); }
        tr.append(message);
      } else {
        const recordCell = node('td', null, 'who-record-id');
        const url = safeUrl(record.url);
        if (url && options.onLaunchUrl) {
          const open = focusKey(button(record.id, () => options.onLaunchUrl(url), 'who-text-button', `Open ${record.id} in platform`), `record-${record.key}`);
          open.title = `Open ${record.id} in platform`;
          recordCell.append(open);
        } else recordCell.textContent = record.id;
        const dateCell = node('td', null, 'who-date'); dateCell.setAttribute('data-testid', 'record-dates');
        for (const [basis, label, value] of [['initial', 'Initial', record.initialDate], ['lbe', 'LBE', record.lbeDate], ['actual', 'Actual', record.actualDate]]) {
          const line = node('div', null, `who-value-line${dateBasis === basis ? ' is-selected-basis' : ''}`); line.dataset.dateBasis = basis;
          line.append(node('span', label, 'who-value-label'), node('span', formatDate(value)));
          line.title = `${UI_DATE_BASES[basis]} ${record.metric === 'approvals' ? 'RO approval' : 'submission'} date: ${formatDate(value)}`;
          dateCell.append(line);
        }
        const stateCell = node('td', null, 'who-current-states'); stateCell.setAttribute('data-testid', 'record-states');
        for (const [role, label, shortLabel] of STATE_FIELDS) {
          const value = record.states?.[role];
          const stateLabel = value?.label || (isMapped(role) ? NOT_RECORDED : 'Field not mapped');
          const line = node('div', null, 'who-value-line'); line.append(node('span', shortLabel, 'who-value-label'), node('span', stateLabel));
          line.title = `${label}: ${stateLabel}${value?.records?.length ? `\n${value.records.map(item => `${item.id}: ${textList(item.values)}`).join('\n')}` : ''}`;
          stateCell.append(line);
        }
        tr.append(dateCell, recordCell, stateCell, node('td', record.site || NOT_RECORDED), node('td', record.region || NOT_RECORDED), node('td', isMapped('Country') ? textList(record.countries) : 'Field not mapped'));
        const related = node('td');
        for (const [label, values] of [['App', record.appIds], ['RO', record.roIds], ['Sub', record.subIds], ['Reg', record.registrationIds]]) if (list(values).length) related.append(node('div', `${label}: ${textList(values)}`));
        if (!related.childNodes.length) related.textContent = NOT_RECORDED;
        tr.append(related, node('td', textList(record.products)));
      }
      body.append(tr);
    }
    if (!records.length) { const row = node('tr'); const cell = node('td', isIssues ? 'No matching data checks.' : 'No matching records.'); cell.colSpan = columns.length; row.append(cell); body.append(row); }
    table.append(body); scroll.append(table); panel.append(scroll);
    const paging = node('div', null, 'who-paging');
    const countLabel = isIssues ? 'checks' : 'records';
    paging.append(node('span', records.length ? `${number(page * PAGE_SIZE + 1)}–${number(Math.min((page + 1) * PAGE_SIZE, records.length))} of ${number(records.length)} ${countLabel}` : `0 ${countLabel}`));
    const previous = focusKey(button('Previous', () => change({ page: page - 1 })), 'previous-page'); previous.disabled = page === 0;
    const next = focusKey(button('Next', () => change({ page: page + 1 })), 'next-page'); next.disabled = page === maxPage;
    paging.append(previous, next); panel.append(paging); root.append(panel);
    if (previousDetail === detailSignature) scroll.scrollTop = detailsScroll;
  }

  root.scrollTop = rootScroll;
  if (state.detail && previousDetail !== detailSignature) {
    const details = root.querySelector('.who-details');
    const bounds = root.getBoundingClientRect();
    const target = details?.getBoundingClientRect();
    if (target && (target.top > bounds.bottom - 120 || target.top < bounds.top)) {
      // Only scroll inside this visual. scrollIntoView can move the entire report page.
      root.scrollTop = Math.max(0, rootScroll + target.top - bounds.top - 12);
    }
  }
  if (focused) {
    const target = [...root.querySelectorAll('[data-focus-key]')].find(item => item.getAttribute('data-focus-key') === focused);
    if (target && !target.disabled) {
      target.focus({ preventScroll: true });
      if (selection && typeof target.setSelectionRange === 'function' && selection.start != null) target.setSelectionRange(selection.start, selection.end);
    }
  }
  return result;
}
