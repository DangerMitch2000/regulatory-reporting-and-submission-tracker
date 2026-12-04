# Change Dashboard 1.13.1

[Download the Power BI visual](https://github.com/DangerMitch2000/regulatory-reporting-and-submission-tracker/releases/download/change-dashboard-v1.13.1/change-dashboard-1.13.1.0.pbiviz) · [Interactive demo](https://dangermitch2000.github.io/regulatory-reporting-and-submission-tracker/change-dashboard/preview.html) · [Release](https://github.com/DangerMitch2000/regulatory-reporting-and-submission-tracker/releases/tag/change-dashboard-v1.13.1)

A separate daily worklist with **Event (default), Change ID, Application, RO, Submission and Registration views**, reusing the Regulatory Tracker's existing fields with optional **Commercial region**, **Event subtype** and **Event description** fields (**72 roles** in total). Filter by manufacturing site, product, catalog code, business unit, commercial region, country, record state and event subtype. Select a summary count, a record, then a country to inspect the evidence and linked source records. The existing Tracker and Registration Coverage Map remain separate visuals.

**Preview release:** package version **1.13.1.0**, API 5.11.0. This visual is not Microsoft-certified. The demo and screenshots use fictional records, fixed as of 09 Nov 2026. Production uses the previous calendar day in Europe/Dublin. This is an as-of reference, **not a measurement of source refresh time**.

## Compact visible filters in 1.13.1

All eight data filters now stay visible beside **View by** in a compact top strip. Short labels and selection summaries save space; full field names remain in tooltips and accessible labels, and menus show the complete values. The strip fits one row on wide visuals and wraps on narrower ones, with readable text and larger touch targets.

The filter-collapse button and separate selection-summary line are removed. Multi-selection, the ID business-unit default, subtype defaults and all six record views are unchanged. Replace the existing visual with **change-dashboard-1.13.1.0.pbiviz**; no field remapping is needed.

## Six record views in 1.13.0

**View by** now includes **RO**, **Submission** and **Registration**, alongside Change ID, Event and Application. Choose one record type at a time: each main-table row and summary count refers to a distinct ID of that type. Event remains the default. The other eight data filters remain multi-select.

Each view uses its own state field. Selecting a record opens its related diagram, while countries, descriptions, QMS references and linked records remain available. Existing field mappings are preserved; no new fields are required.

## Compact filters and Event descriptions in 1.12.0

The dashboard starts with a compact filter bar. **Filters** opens or hides the controls, and the bar summarises active selections. Manufacturing site, Product, Business unit, Commercial region, Country and record State now support multi-selection alongside Catalog code and Event subtype. Within a filter, any selected value matches; different filters combine. View by and Theme remain single choices. Business unit still starts at **ID**, and Event subtype starts at **Product Change Assessment or blank**. **Clear filters** sets all data filters to All.

The main table gives the Event / description column more width while keeping readable text. Descriptions keep a compact two-line preview. When text is cut off, choose **Read more** beside the Event ID to read the full text directly beneath its record across the table; **Show less** closes it. Paragraphs and source Event IDs remain visible where a parent includes several events.

Expanding a description does not select another record, open the diagram or change counts and filters. The existing Event description mapping is unchanged. Replace the visual with **change-dashboard-1.12.0.0.pbiviz**; all 72 field roles and existing mappings are preserved.

## Event fields and filters in 1.11.0

The dashboard adds a multi-select **Catalog code** filter, an **Event subtype** filter, Event descriptions and a **QMS reference** column. Dark remains the default and Business unit still starts at ID.

| Source column | Power BI field well | Mapping |
| --- | --- | --- |
| `catalog_or_reference_number__v` | Catalog number (`CatalogNumber`) | Existing role |
| `event_subtype__c` | Event subtype (`EventSubtype`) | New optional role |
| `description__c` from the Event table | Event description (`EventDescription`) | New optional role |
| `related_change_control_number__rim` from the Event table | Event QMS reference (`EventQMS`) | Existing role |

- **Catalog code:** select one or several codes. Matching is OR within this filter and combines with the other filters. A match selects the parent record while retaining its country-work context; it does not count joined product/catalog rows as extra events or submissions.
- **Event subtype:** starts with **Product Change Assessment** and **(Blank)** selected. Blank means the event has no recorded subtype, not merely a blank cell on one joined row. Other subtypes stay available when selected or when the filter is set to All. If the role is not mapped, the control is disabled and the dashboard does not exclude old records for missing subtype data.
- In either multi-select menu, select values and choose **Apply**, or **Cancel** to keep the current filter. **All values** includes every value; **Clear selection** clears only the menu draft.
- **Clear filters** sets both new filters to All. **Reset table** retains them. Selections survive refresh, resize and changing View by within the current visual instance.
- **Event description:** appears under the event identifier in the main list, replacing the short product summary when present. Full descriptions and products remain available in Details; products also stay in the row tooltip. Linked submission details show descriptions together with their source Event ID only when the delivered data includes a complete Event → Application → RO → Submission path. A shared application or a missing intermediate link does not transfer another event's description.
- **QMS reference:** uses the event's related change-control number in the main list. It remains separate from the parent Change ID's QMS reference; multiple delivered references are retained.
- Descriptions are included in search, record-column filtering and exported details; the QMS reference column supports sorting and filtering. Descriptions never change milestone dates, states or completion evidence. Loaded coverage still describes all delivered records; worklist counts follow the active filters.

Import **change-dashboard-1.11.0.0.pbiviz**, replacing the existing visual. Its identity and all previous **70 field roles** are preserved; the two new optional roles bring the total to **72**. Map the source fields above to enable the new information. No new Submission view is introduced.

## Readability update in 1.10.0

The dashboard keeps **Dark** as the default, with brighter colour accents, clearer row selection and larger table/control text. **Light** remains available. The title still uses Wallace Sans Light and body text uses Wallace Sans with the existing fallbacks.

- A shorter header keeps search, the current Worklist count, Loaded count, as-of reference and theme accessible. Expand record coverage for distinct Change ID, Event, Application, RO, Submission and Registration totals.
- Three summary cards highlight dispatch, submission and approval work. Counting explanations and filter-scope guidance are available in a collapsed help section rather than repeated above the list.
- The main list prioritises the record/product, linked counts, planning dates, approval progress, next due date and next action. Repeated blank-field labels are reduced; full source context remains in Details and exports.
- Change implementation and event planned completion remain separate dates. Missing, unmapped, invalid and conflicting values remain distinguishable; no fallback is presented as the other date type.
- Country evidence and the related-record diagram retain their existing linked selection, state colours and review information. Sorting, search, filters, copying and exports are unchanged.

Replace the existing visual with **change-dashboard-1.10.0.0.pbiviz**. All **70 field roles**, the visual identity, Event startup grouping, **Business unit = ID**, date rules and distinct counting rules are retained. Dark is the default for a fresh visual instance; a theme selected during use is retained through refresh and resizing.

## Typography in 1.9.1

The main title uses **Wallace Sans Light** at weight 300. Body text, diagrams, controls, notices, details and copy panels use **Wallace Sans**, matching Site Submission Outlook. Fonts fall back to **Segoe UI**, Arial and sans-serif; the title tries Wallace Sans after Wallace Sans Light. No font files are bundled or downloaded. Wallace Sans must be available in the viewing environment to display it.

## Dashboard search in 1.9.0

Use **Search dashboard** beneath the title to find events, changes or applications by their own or linked IDs, products, catalog numbers, manufacturing sites, countries, business units, commercial regions, states and project/QMS references. Partial text is supported without matching letter case. Multiple words must all occur within the same parent record's searchable information; for example, `France SUB-123` finds matching parents without requiring an exact full label.

- Search works with the selected View by, top filters, table filters, Needs attention/All view and queue. It searches all matching records, not just the current page. Switch to All records if the item is outside the attention list.
- A match selects the **whole event, change or application** within the current country/region scope. Searching a country or a linked submission does not remove its other countries or alter the evidence used to calculate that record's approval progress. Use the Country filter when you want to narrow country work.
- Summary cards, worklist counts, copied parent IDs and exported details follow the search. **Loaded** counts and the missing-parent review still describe all delivered data.
- Results update after a brief typing pause; Enter applies immediately. **Clear search** or Escape in the search box removes only the query. **Clear filters** also removes it. **Reset table** keeps the query while resetting table sorting and column filters.
- Search text survives data refresh, resizing and switching View by. It starts blank on a fresh instance, with the existing **Business unit = ID** default. The header wraps on narrow visuals and retains readable text.

Import **change-dashboard-1.10.0.0.pbiviz**, replacing the existing Change Dashboard. The visual identity and all 70 field roles are unchanged; no field remapping is required.

## Diagrams, filter menus and resizing in 1.8.0

- Select an event, change or application in the main worklist by its name or row to open **Related items** directly in **Diagram** view. Keyboard Enter on the record name works too.
- The six diagram columns fill the available visual width. Narrow visuals keep readable columns and scroll horizontally within the diagram. Country details stay underneath.
- You can still collapse Related items or switch to List. Refreshing or resizing keeps that choice; selecting a main-list record opens Diagram again. Opening the diagram preserves the page and worklist scroll position.
- Top filter menus open beside their controls inside the visual, with searchable values and keyboard navigation. They stay within the available space at different report scales and close cleanly when the visual scrolls, refreshes or resizes.
- Responsive layout and base text size follow the visual's own width. This keeps the same-sized visual consistent across browser window sizes; narrow visuals wrap controls and retain internal table/diagram scrolling.
- Record links, country scope, counts, state colours and the default business unit **ID** are unchanged. Replace the existing visual with **change-dashboard-1.8.0.0.pbiviz**; no field remapping is required.

Power BI's page view still controls how the whole report is scaled. **Actual size** displays the designed page at its original size, so a large report can require scrolling. **Fit to page** and **Fit to width** scale it to the available area. The visual cannot change that host setting or guarantee identical text sharpness after host scaling. For the best fit, size the report canvas and the visual for the intended audience, then check both page views in the Service. See [Microsoft's report display settings](https://learn.microsoft.com/en-us/power-bi/create-reports/power-bi-report-display-settings).

## Business unit default in 1.7.3

The dashboard opens with **Business unit = ID**. Choose another unit or **All** when needed. Your choice survives refresh, resizing and changes between Event, Change ID and Application views. **Clear filters** still clears the business-unit filter to All; **Reset table** leaves it unchanged.

An empty or partial delivery does not discard the ID selection. If a mapped dataset has no matching ID records, the selected filter stays visible with an empty worklist. When a nonempty delivery has no BusinessUnit field mapping, the dashboard uses All so unmapped records remain accessible.

The visual identity, all 70 field roles and counting rules are unchanged. Later versions retain this startup default.

## More room for Related items in 1.7.2

- The diagram now grows with the actual Power BI visual height: about 55% of that height, bounded to 280–560px, instead of its previous fixed 280px ceiling.
- List view also gets a larger scrolling area: about 45% of visual height, bounded to 240–420px, instead of 180px.
- These are maximum heights. Small groups use only the space their records need, without a large empty panel.
- Resizing keeps selected records, keyboard focus and scroll position where possible. Node sizes, connector geometry, country selection, count rules and field mappings are unchanged.

## Compact layout in 1.7.1

- A shorter header keeps Worklist and Loaded counts visible, with status, as-of date and theme arranged together.
- Summary cards place the count alongside their labels. Tighter filter, table and Details spacing gives more space to records without reducing text sizes.
- Both planning dates remain labelled in the main list. The date column has more room, and linked record counts stay clickable.
- The diagram's selection information and collapsed state legend share a row. Node sizes and connector geometry are unchanged.
- The worklist and diagram keep their existing scroll areas. Country headings remain sticky above scrolling rows; narrow visuals wrap controls and touch controls retain 44px targets.

## Bug fixes retained from 1.6.1

- Country rows stay beneath the sticky column titles, including dimmed rows and open header filters. The header remains clickable in Dark and Light themes.
- Paging keeps Details on a record from the visible page. Selecting a row preserves list scroll position; keyboard focus stays on row, sort and paging controls.
- Diagram and List controls retain focus, search caret and scroll position. Country selection reveals matching List records, including later pages.
- Selecting or searching an event cannot highlight another event's ROs/submissions through a shared application. Highlighted paths must be delivered together in a contiguous source-row segment; a missing intermediate ID breaks that path.
- Missing/conflicting country records remain visible for review and included in their applicable record counts. Conflicting lifecycle states retain all source evidence instead of silently dropping the inactive side.
- Country filters combine case/whitespace variants and keep scope after a case-only refresh. Commercial-region scope preserves the unknown-country bucket. Inactive application-only records follow the inactive toggle. **Clear filters** also clears detail-table filters.

Validation covers the real visual lifecycle and packaged browser runtime, long scrolling country lists, keyboard/touch interaction, shared-record paths, conflicting and missing source records, all six grouping modes, 10,000 submissions, 20,000 graph rows and 64,000 delivered rows. These synthetic-data checks validate visual behavior; they do not independently reconcile your private Velocity database or Power BI relationships.

## Install and map existing fields

1. Download the `.pbiviz` above. In Power BI Desktop, use **Visualizations (…) → Import a visual from a file**.
2. For an existing Change Dashboard, confirm replacement on import: its visual identity and the original 70 field roles are preserved. Add Event subtype and Event description to enable the new 1.11.0 fields; the total is now 72 roles. If Commercial region is not yet mapped, use your separate source column in **Commercial region** (CommercialRegion); it does not use Registration region or a country-to-region lookup. For a new instance, map the same source columns used in the Tracker into the matching named wells; Power BI does not automatically copy another visual's mappings.
3. Map the ID for each view you need: **EventName**, **ChangeID**, **AppID**, **ROID**, **SubID** or **RegistrationID**. Event is the initial view when mapped; otherwise the visual uses an available mapped ID. A missing parent ID does not prevent using a mapped child view. Include the country and linked-record identifiers below. Add status and date evidence before interpreting the action counts. Keep identifiers as text; select **Don't summarize** and raw date columns, not date hierarchies.
4. Validate a few known changes against Velocity, including a pending country, an overdue dispatch, a submitted filing and an approved registration. Save and publish your report as usual.

| Purpose | Existing field roles |
| --- | --- |
| Planning dates | `ChangePlannedImplementation`, `EventPlannedCompletion` |
| Change identity and context | `ChangeID`, `ChangeStatus`, `ChangeProjectID`, `ChangeQMS`, `ChangeCreated`, `ChangePlannedImplementation` |
| Expected assessments | `ExpectedResponseID`, `ExpectedResponseCountry`, `ChangeResponseDue`, `ChangeResponseCount` |
| Returned assessments | `AssessmentResponseID`, `AssessmentCountry`, `AssessmentTimeline`, `AssessmentMOHFiling`, `AssessmentDocumentation` |
| Existing record links | `EventName`, `EventState`, `EventQMS`, `AppID`, `ROID`, `SubID`, `RegistrationID` |
| Source states | `AppStatus`, `ROStatus`, `SubStatus`, `RegistrationState` |
| Scope filters | `Manufacturer`, `RegistrationManufacturingSite`, `Product`, `BusinessUnit`, `Country`, new optional `CommercialRegion` |
| Dispatch | `DispatchRequired`, `OriginalDispatch`, `LatestDispatch`, `ActualDispatch` |
| Authority submission | `OriginalSubmission`, `LatestSubmission`, `ActualSubmission` |
| Approval | `OriginalApproval`, `LatestApproval`, `ActualApproval` |
| Registration evidence | `RegistrationID`, `RegistrationState`, `RegistrationCountry`; RO and Submission links must identify the same record |
| Platform links | `ApplicationURL`, `RegulatoryObjectiveURL`, `SubmissionURL`, `RegistrationURL` |

The complete, exact role names and descriptions are in [fields.json](fields.json). Other tracker fields remain available in **Linked records & source fields**, including catalog numbers, registration validity/renewal dates, product family, documentation and site information. There is no invented change-description field: the dashboard displays the supplied Change ID and project/QMS references.

Use the model's existing **real relationships** to deliver the associated records. A flat table of unrelated applications, assessments and submissions cannot be repaired inside a visual. `Country` is the **application's lead-market country**, as already mapped in the Tracker; registration country provides supporting evidence for filing views, not a substitute for an ambiguous filing country. Registration view uses its own RegistrationCountry first. Map expected countries even if no submission exists yet, so those countries remain visible. No filing is invented when a country has no linked submission.

## View by and country scope

- **Event (default):** one row per EventName, using its associated ROs and application lead-market countries. No SharePoint Change ID is required.
- **Change ID:** one row per SharePoint ChangeID, retaining expected country-assessment responses and linked Velocity records.
- **Application:** one row per AppID, including applications with neither an event nor a Change ID.
- **RO:** one row per ROID, using ROStatus and the work linked to that RO.
- **Submission:** one row per SubID, using SubStatus and that filing's evidence. Completed submissions can still await authority approval.
- **Registration:** one row per RegistrationID, using RegistrationState and RegistrationCountry, falling back to the filing country only when registration country is absent. Approval is evaluated for the selected registration itself.

Labels, state filter, counts, copied IDs, CSV headers and missing-ID review follow the chosen view. Country/RO/filing evidence remains attached to its delivered associations; the visual does not manufacture missing parent links. The same application may belong to multiple events, so totals across view modes are not additive.

The **Awaiting assessment summary card remains hidden**. Existing assessment fields and detailed checks are retained for possible later use; no replacement assessment card is added. Assessment Details use **linked SharePoint response records**. In Event/Application views, only responses matching a country already present in the linked RO/application scope are included. Missing assessment links say **Assessment not linked**; a missing link does not establish that an event needs no assessment. Native EventState is shown but is not interpreted as a country-by-country response checklist.

## Interactive related-record diagram

Open **Related items**, or click an App/RO/Sub/Reg count in the worklist, to see **Change ID → Event → Application → RO → Submission → Registration** as connected columns.

- Lines connect adjacent identifiers supplied together in the same scoped Power BI row. Repeated product/catalog rows produce one node and one line. Independent lists are never paired by position, and missing intermediate IDs do not produce a guessed shortcut. Disconnected records stay visible. Correct source relationships are still required.
- **State colours** use the existing Regulatory Tracker palette for each item's own Change, Event, Application, RO, Submission or Registration state. A coloured border, dot, label and soft tint remain distinct from the selection outline. Diagram and List views use the same palette. Hover a node for its state, select it for the full label, or expand **State colours** for the legend of currently shown items.
- Case and whitespace variants of the same state resolve together. Missing or unknown states are neutral grey, with the supplied unknown label retained. Conflicting source states use the Tracker's conflict colour and say **Conflicting states**; no arbitrary state is chosen. Colour never inherits from a parent/child or changes the dashboard's completion rules: a Completed submission can be green while its RO is still awaiting approval. High-contrast mode uses the host colours with textual state labels.
- Click a node, or focus it and press Enter, to highlight its upstream and downstream paths while dimming unrelated branches. Shared ancestors do not cause all sibling branches to highlight. The selection strip shows the full ID, delivered country and state; **Copy ID** preserves the clipboard fallback. **Clear selection** restores all lines. Diagram selections do not change the worklist counts or country evidence selection.
- **Find ID** searches within the selected record and retains connected context. **List** provides a compact alternative with selectable/copyable IDs. **Copy linked IDs** still copies the complete scoped set.
- The diagram follows the top Country, Commercial region and inactive-work scope. Selecting a main-list record opens Diagram view; manually collapsed sections stay collapsed during refresh and resize. Selecting another parent resets the diagram selection. The existing column mappings and 70-role identity are unchanged.
- Nodes and connectors share one scroll area, with columns sized for the visual. The diagram's maximum height follows the visual height (about 55%, bounded to 280–560px); small groups use only the space they need. Large groups show 40 records per column page; column arrows access the rest. A **+** indicates additional links outside the displayed view. At most 1,500 visible lines are drawn at once; a notice appears if further links need an ID search. These display limits never change the source counts or exports.

## Connected country list

- Select a country in the detail table to open Related items and highlight that country's delivered records and connecting lines. The diagram clears its ID search and reveals the first matching record on each column's page. Other branches stay visible but dimmed; counts, dashboard filters and exports are unchanged.
- Select a diagram item (or a record in List view) to highlight its countries below. A single-country item selects that country's evidence and scrolls the country list to its row. For an item shared by several countries, the current evidence stays only if it belongs to that item; otherwise choose one of the highlighted countries.
- Country-table filters remain in place. If they hide a related country, **Show related countries** clears only those table filters. It does not clear the dashboard's Country, Commercial region or other scope filters.
- **Clear selection** restores the full diagram and removes the country-link highlight, retaining the country evidence you were inspecting. Selecting another parent resets the link selection; refresh removes selections for records no longer delivered.
- Countries use the existing application lead-market **Country** role and the existing Change-view fallback for assessment-only records. Missing countries remain explicit. No country is guessed from the order of parallel lists, and highlighting a shared parent never lights an unrelated country's links.

## Commercial region and event-list context

- **Commercial region** uses the separate supplied source field, never Registration region or inferred geography. If it is unmapped, the filter shows **Not mapped** and the existing worklist still works. When mapped, **Not recorded** lets you inspect missing region values.
- Selecting a region narrows the delivered country/filing work within each matching event, change or application. Country progress, next action, summary cards, Related items, copied linked IDs, export and **Worklist** counts follow that scope. **Loaded** counts remain the unfiltered delivered population. Source state/date conflicts are checked before scoping so a filter cannot conceal conflicting completion evidence.
- **Related items** shows distinct **Apps, ROs, Subs and Regs**, plus the linked **Change ID** where available. Repeated catalog/product memberships count once. Click a count to open the full selectable IDs in Details; use **Copy linked IDs** to copy them. ROs without submissions remain visible. The column sorts by the combined number of linked Apps/ROs/Subs/Regs and searches counts, labels and all linked IDs.
- `Implementation / event completion` shows `Change implementation` and `Event planned completion` separately in the same column. Map the source `planned_change_implementation_date__c` to `Planned Implementation Date` (ChangePlannedImplementation), and the regulatory event's `planned_completion_date__rim` to `Event planned completion` (EventPlannedCompletion). These existing roles are retained; no new field role is added.
- Both dates display as `DD MMM YYYY`. The two planning fields accept ISO dates/timestamps, three-letter-month dates, and the verified `DD/MM/YYYY` source format with optional time, such as `16/11/2026 00:00:00`. Slash dates in these two fields mean day/month/year. Native Power BI date columns work too; use raw dates, not Date hierarchies or numeric serials. Dispatch, submission, approval and response-date parsing is unchanged.
- Sorting uses a usable change implementation date first, otherwise a usable event planned completion date. Both values remain visible; a fallback never relabels an event date as a change implementation date. Missing values say `Not recorded`, unmapped roles say `Not mapped`, and unusable sources retain an explicit error. Undated rows stay last in either direction. Header filters search both dates and their labels.
- Hover a date or expand `Planning dates` in Details to inspect all source values. Multiple distinct dates show `Multiple dates` in the list rather than choosing one arbitrarily. CSV retains the original implementation-date column and appends a separate `Event planned completion date` column. These display/sort dates do not alter dispatch, submission or approval queues.
- Related items and both planning dates are available in all six views. The compact list supports sorting, text filters and **Reset table**, with horizontal table scrolling on smaller visuals.


## Table controls and record coverage

- **Next due defaults to most recently overdue first.** Upcoming dated work follows overdue work; undated work stays last. Click Next due to switch to oldest overdue first. For records with several outstanding actions, the representative next action follows that overdue ordering.
- Click any header in the main worklist, country breakdown or missing-parent table to sort. Click it again to reverse the order. IDs sort naturally (2 before 10); country approval progress sorts by approval fraction. Blank values stay last.
- Use the filter button beside each header for a case-insensitive text filter. Multiple column filters combine. Date searches use displayed text, such as **Nov 2026**, **overdue** or **Not recorded**; progress accepts a fraction such as **1/4**. Main record/product searches include names, IDs, sites, source state and project/QMS references.
- Main column filters affect worklist rows, summary cards, copied IDs, CSV and Worklist counts. Country and missing-parent table filters affect only their own detail tables. The top Country and Commercial region filters narrow the overall worklist scope.
- **Reset table** clears table sorting and column filters while preserving View by and the top scope filters. Switching View by clears main column filters so an event-ID search cannot accidentally hide applications.
- Top-right **Worklist** counts show distinct Change IDs, Events, Applications, ROs, Submissions and Registrations represented by matching worklist records across all pages, respecting country, commercial-region and inactive-work scope. **Loaded** counts show all delivered records before dashboard filters. Repeated memberships do not inflate either count. Differences can reflect intentional filters or missing parent links, not necessarily missing source records. Both remain limited to what Power BI delivered.
- Dark mode uses the Regulatory Tracker's charcoal surfaces, muted blue links and selection colours. Light and high-contrast support remain available.

## What the counts mean

Each card counts **distinct events, Change IDs or applications**, according to View by. It never counts raw product/catalog rows. One record can appear in several cards because its countries can be at different stages. Selecting a card shows every matching record, including approval work not yet overdue. **Needs attention** includes overdue actions, rejection follow-up and missing/conflicting evidence; **All changes** also includes ordinary progress.

| Card | Rule |
| --- | --- |
| Overdue internal dispatch | Dispatch is explicitly required, no usable actual dispatch or later submission/approval evidence exists, and the planned dispatch date is before the as-of day. |
| Overdue authority submission | Actual dispatch exists, or dispatch is explicitly not required; no submission/approval evidence exists, and the planned submission date is before the as-of day. |
| Awaiting approval | Submission evidence exists, but approval evidence does not. It need not be overdue; a past approval target is highlighted in Details. |

Latest planned dates take precedence. Original dates are used only when latest dates are absent. Invalid/conflicting latest dates do not silently fall back to old targets. **Missing dates are review issues, never inferred overdue dates.** Actual dates after the as-of day are flagged for review. Dates display as **DD MMM YYYY**; explicit invalid raw values remain in source evidence. Workflow dates outside 1900–2100 are unusable for timing. Registration validity dates do not determine queues.

**Submission evidence:** a usable actual submission date, Submission state **Completed**, **HA Received**, **Sent To Health Authority**, or HA **Rejected**; approval evidence also implies submission. **Distributed** is internal only. Rejected filings receive rejection follow-up, not an overdue-submission label. Completed alone means submitted, **not approved**. The visual does not manufacture actual milestone dates from state evidence.

**Approval evidence:** a usable actual approval date; RO state **Health Authority Approved** or **Conditionally Approved**; or a Registration ID with state **Approved** or **Conditionally Approved**, unambiguously linked to this submission and RO, with no country contradiction. Registration existence, Planned, Expired, Canceled, Rejected or Withdrawn does not itself supply approval evidence. Missing registration country is tolerated only when the record's single submission and RO links are unambiguous and filing country is known. Conflicting filing countries, record links, lifecycle states require review instead of inferred progress. A supplied change/event QMS mismatch also requires review in Change ID view; it does not suppress independent native Event/Application progress.

The country fraction means **delivered countries whose linked active work all has approval evidence**, without unresolved assessment or review issues. In Event and Application views, countries come from the linked ROs/applications and their lead-market `Country` values. An RO remains visible without a Submission ID; an unambiguous Health Authority Approved or Conditionally Approved RO can supply approval evidence itself. An unapproved RO without a submission is review work, not an invented late submission. It is not percentage implementation complete. The selected record's source state remains separate: ChangeStatus, EventState, AppStatus, ROStatus, SubStatus or RegistrationState. Closed/inactive records with incomplete linked work are flagged. Assessment documentation is source text, not a checklist proving each document was completed. Source response counts are displayed for context, not converted into unnamed countries or used as the progress denominator. Filing-requirement text is displayed for review; this initial version does not automatically interpret free-text “no filing required” responses as country completion.

## Filters and missing data

- Site matches either legal-manufacturer site or registration manufacturing site. Site, product and business unit must match the **same delivered membership row**. They select an event, change or application, after which country progress retains that record's delivered country scope. The Country and Commercial region filters explicitly narrow that scope. This prevents a product filter from silently hiding another expected country.
- Blank/unknown dispatch flags require review. Explicit `true`/`false` Boolean or text values are supported; other labels are not guessed.
- Inactive, archived, withdrawn, canceled/cancelled or deferred filing work is excluded from action queues. Use **Include inactive / withdrawn work and closed records in queues** to inspect excluded country records and to include closed changes' otherwise-active work in queues. Inactive filings themselves never become overdue work merely by selecting this option.
- Missing-ID review follows View by: missing EventName, ChangeID, AppID, ROID, SubID or RegistrationID. It shows delivered row count **and distinct application count**, plus Event/Application/RO/Submission/Registration IDs. Rows without Change IDs are ordinary Event/Application records when those IDs exist. Rows without events remain available through their mapped Application, RO, Submission or Registration IDs. Review covers all delivered rows before dashboard filters; it can include duplicate membership rows.
- Copy change IDs or linked IDs; export the filtered country/action details as CSV. If browser clipboard or Power BI export permission is unavailable, selectable text is provided. Source links open only on explicit clicks and must be HTTP/HTTPS without embedded credentials.
- Dashboard selections are internal to this visual; they do not cross-filter other report visuals. External Power BI report filters are respected because they change the delivered data.

## Data delivery and reconciliation

The visual requests 30,000-row windows and asks Power BI for accumulated additional data. Counts remain clearly marked as partial while loading or if the host refuses additional rows. Local filters apply **after** Power BI has fetched data; narrow report filters to reduce source queries. The dashboard cannot see rows omitted by report filters, relationships, source permissions or platform limits.

To reconcile, compare **distinct IDs for the selected view** in the same source population, then expected countries and distinct Submission IDs for several selected changes. Match site/product/business-unit/country selections, state exclusions and source refresh date. Export details to inspect any discrepancy. Registrations and catalog numbers can repeat a submission in the dataset without increasing its count. This build has automated browser and package checks; it has not been verified against your authenticated Velocity or Power BI Service tenant.

## Build and verify

Use Node 22. From the repository root, first run `cd change-dashboard`:

```sh
node build.cjs
cd powerbi
npm install
npx playwright install chromium
cd ..
node logic-test.mjs
node search-logic-test.mjs
node event-fields-test.mjs
node multi-filter-test.mjs
node date-input-test.mjs
node relationships-test.mjs
node graph-browser-test.cjs
node filter-menu-browser-test.cjs
npm --prefix powerbi run typecheck
node host-browser-test.cjs
node prepare-preview.cjs
cd powerbi
npm run package -- --no-stats
cd ..
node verify-package.cjs
```

The CI workflow pins Ubuntu 24.04 and dependency versions and tests the actual Visual class and packaged JavaScript. Manual runs with **publish** enabled also publish a separate versioned GitHub preview release and verify downloaded release assets against the staged files. Tests cover duplicate data, expected-response matching, conflicting countries/links/states, missing/future dates, state evidence, 10,000 submissions plus 64,000 delivered rows with only eight Change IDs, pagination, resize, partial delivery, Dark/Light/high contrast, safe links and clipboard/export fallback. The event-field checks cover multi-select Apply/Cancel, canonical blank subtypes, legacy unmapped reports, exact event-to-submission context, search, QMS sorting and export. The runtime has no external service dependency; `ExportContent` is optional.
