# Change Dashboard 1.13.1 — compact visible filters

- Keeps all eight filters visible in a compact top strip beside View by.
- Uses short labels and selection summaries, with full names in tooltips and complete values in the menus.
- Wraps controls on narrow visuals while preserving readable text and touch targets.
- Keeps dropdown actions accessible when the visual is short or only partly visible.
- Removes the collapse button and redundant filter-summary line.
- Preserves all six views, multi-selection, default selections and the existing 72 field mappings.

Import **change-dashboard-1.13.1.0.pbiviz**, replacing the existing visual.

## Change Dashboard 1.13.0 — six record views

- Adds RO, Submission and Registration to View by, with one record type selected at a time.
- Uses each type's own ID and state for rows, counts and filtering.
- Preserves compact multi-select filters, descriptions and related diagrams.
- Keeps Event as the default view, Business unit ID and the existing subtype defaults.
- Retains all 72 field roles and existing mappings.

Import **change-dashboard-1.13.0.0.pbiviz**, replacing the existing visual.

## Change Dashboard 1.12.0 — compact multi-select filters and descriptions

- Starts with a compact filter bar and active-selection summary; the full filter panel opens on demand.
- Adds multi-selection to Manufacturing site, Product, Business unit, Commercial region, Country and State, alongside Catalog code and Event subtype.
- Gives the Event / description column more room without reducing text size.
- Keeps compact previews and lets full descriptions expand across the main table, with paragraphs and source Event IDs preserved.
- Keeps record selection, diagrams, counts, filters, search and exports separate from description expansion.
- Retains all 72 field roles, existing mappings and the dark theme.

Import **change-dashboard-1.12.0.0.pbiviz**, replacing the existing visual. No field remapping is required.

## Change Dashboard 1.11.0 — event context and multi-select filters

- Adds Catalog code multi-selection using the existing CatalogNumber role.
- Adds Event subtype, initially selecting Product Change Assessment or blank, with All and other subtype choices available.
- Displays Event description in the event list and on its linked submission details, using delivered Event → Application → RO → Submission paths.
- Adds QMS reference to the main list from the existing EventQMS role (related change-control number).
- Preserves full descriptions, multiple references, search/export access, existing distinct counts and the dark design.
- Keeps the original 70 field roles and visual identity; adds only EventSubtype and EventDescription (72 total).

Import **change-dashboard-1.11.0.0.pbiviz** and map the two new optional Event fields. See the README for the four source-column mappings and filter rules.

## Change Dashboard 1.10.0 — clearer, simpler presentation

- Keeps Dark as the default, with brighter accents for summaries, statuses and selected rows; Light remains available.
- Improves text size and contrast across filters, tables, evidence and record counts.
- Keeps Worklist/Loaded totals concise, with full record coverage and counting guidance available on expansion.
- Removes repetitive row text and empty-field clutter while retaining both planning dates and full source details.
- Preserves linked diagrams, country evidence, search/filter/sort controls, copying, exports and all 70 field roles.

Import **change-dashboard-1.10.0.0.pbiviz**, replacing the existing visual. No field remapping is required. Calculations and counting rules are unchanged.

## Change Dashboard 1.9.1 — Wallace Sans typography

- Main title uses Wallace Sans Light at weight 300, followed by Wallace Sans.
- Body text, diagrams, controls, notices, details and copy/export panels use Wallace Sans.
- Segoe UI, Arial and sans-serif remain fallback fonts. No font files are bundled or downloaded; the selected font must be available in the viewing environment.
- Visual identity, field roles, data calculations and interactions are unchanged.

Import **change-dashboard-1.9.1.0.pbiviz**, replacing the existing visual. No field remapping is required.

## Change Dashboard 1.9.0 — search the dashboard

- Compact **Search dashboard** bar beneath the title, with a clear button and keyboard controls.
- Finds parent and linked IDs, products, catalog numbers, manufacturing sites, countries, business units, commercial regions, states and project/QMS references. Matching ignores letter case and supports partial text; every space-separated term must match the same parent record's searchable information.
- Searches across all pages in Event, Change ID and Application views, combined with existing filters and queues. Matching parents retain their full country/region-scoped evidence and related diagram.
- Summary cards, worklist counts, copied IDs and exports follow the query. Loaded totals and missing-parent review remain global so delivery gaps stay visible.
- A brief typing pause updates results; Enter applies immediately and Escape clears. Refresh, resizing, grouping and Reset table preserve the query; Clear filters resets it.
- Business unit still defaults to ID. Date, state, relationship and counting rules, all 70 field roles and the visual identity are unchanged.

Import **change-dashboard-1.9.0.0.pbiviz**, replacing the existing visual. No field remapping is required.

Validation passed for both the source and packaged visual: matching across linked records, country/region and other filters, distinct counts, immediate copy/export while typing, keyboard and composed text input, focus/caret retention, refresh, paging and narrow layouts. Search checks include 10,000 synthetic rows; the existing 64,000-row grouping checks, diagram checks, type checking and package verification also pass. These tests do not independently reconcile private Velocity data.

## Change Dashboard 1.8.0 — diagrams, anchored filters and consistent resizing

- Selecting an event, change or application by its main-list name or row opens Related items in Diagram view. Enter on a focused record name works too.
- Diagram columns fill the available visual width, with aligned connecting lines after resizing. Narrow visuals scroll horizontally within the diagram and retain readable node sizes.
- Country evidence remains below the diagram. Selecting another parent resets the previous diagram search and selection.
- Manual collapse and List mode remain available and survive refresh/resize. Selecting a main-list record opens Diagram again, without jumping the page or worklist scroll position.
- Top filters use searchable menus anchored inside the visual. Scaled layouts, narrow frames, scrolling, refresh and resize no longer leave an open menu detached from its control.
- Responsive breakpoints and bounded base text sizes follow the visual width instead of the browser window. This improves layout consistency; Power BI's whole-page scaling remains controlled by its page-view settings.
- The default business unit remains ID. Counts, dates, country scope, source links, state colours, the visual identity and all 70 field roles are unchanged.

Import **change-dashboard-1.8.0.0.pbiviz**, replacing the existing Change Dashboard. No field remapping is required.

Validation covers mouse, touch and keyboard controls, selection across all three views, repeated selection, manual collapse, refresh/resize, narrow and wide layouts, scaled menu positioning, connector alignment and packaged-runtime behaviour. Tests use synthetic records and a browser host harness; they do not replace checking your published report's page-view settings in Power BI Service.

## Change Dashboard 1.7.3 — default business unit ID

- Starts with **Business unit = ID**.
- Keeps your chosen business unit through refresh, resize and grouping changes, including empty and partial deliveries.
- **All** and other business units remain selectable. **Clear filters** clears to All; **Reset table** only resets table sorting and column filters.
- Uses All when a nonempty delivery has no BusinessUnit mapping, keeping those records accessible.

Import **change-dashboard-1.7.3.0.pbiviz**, replacing Change Dashboard. The visual identity and all **70 field roles** are preserved; no remapping is required. Counting, dates, hierarchy and source-link rules are unchanged.

Validation covers default ID, mixed business units, no matching ID rows, empty/partial delivery, user selection retention, unmapped fields and reset behaviour in the source and actual packaged visual. The broader logic, relationship and host/browser checks also run before publication.
