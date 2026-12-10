# Changelog

## 1.19.0 — 2026-12-10

- Start on the 10-year viewport centred on today: five years back and five years forward without excluding records from other years.
- Exclude canonical Inactive applications by default; keep an accessible synchronized Include inactive apps control. Preserve unknown/conflicting/unlinked records and explicit All selections.
- Show related-record paths and state colours in Details without inventing missing links.
- Align dark surfaces, accents and typography; retain Light, current field mappings and source date rules.

## 1.18.3 — Wallace Sans typography

- Apply Wallace Sans across controls, Details, copy panels and timeline labels, with Wallace Sans Light for the main title.
- Keep comparison pins clear of continuation arrows when surveyed intervals extend beyond the visible dates.
- Keep measured wrapping aligned with the rendered font stack. Use local fonts with Segoe UI/Arial fallbacks; no font downloads.
- Preserve all field roles, visual identity, counts, dates and filtering behavior.

## 1.18.2 — 2026-11-12

Power BI package: **1.18.2.0**. The visual GUID and all 69 field roles are unchanged; no field remapping is required.

- Start new visual instances and the browser demo with Business Unit set to ID. Keep user selections through refresh, resize and grouping changes. Clear the Business Unit selection or use Reset filters to show All.
- Retain ID through empty and partial deliveries, including mapped data with no matching ID records. Keep the selected ID visible while the chart is empty.
- Fall back to All for a nonempty delivery without a BusinessUnit mapping so its records remain accessible. Preserve existing source identities, count and date rules.
- Add focused startup and persistence checks to actual-host and browser-demo verification. Existing broad regression checks explicitly choose All where they require the complete sample.

## 1.18.1 — 2026-10-23

Power BI package: **1.18.1.0**. The visual GUID and field roles are unchanged; no field remapping is required.

- End the estimated LM dossier preparation window at a valid actual dispatch date. Calculate its start backwards from the existing application standard duration; do not claim a recorded preparation start or actual time spent.
- Fall back to latest planned dispatch only when actual dispatch is blank or unmapped, and to original planned dispatch only when latest is also blank or unmapped. Withhold estimates for invalid or conflicting higher-priority dates, and for future actual dispatch without plan fallback. Future planned dates remain valid planning anchors. Allow valid actual dispatch to anchor the window even when plans are missing or invalid.
- Keep fixed-duration conversion (one month = 30 calendar days; one week = 7 days), preparation-duration validation and Dispatch required=False suppression unchanged. Preserve independent dispatch-plan diagnostics and existing milestone dates.
- Restore milestone dates correctly after switching Calendar → Elapsed days → Calendar. Recalculate elapsed positions from preserved source dates so repeated view changes do not overwrite them.
- Retain the 1.18.0 navigation, date formatting, compact wrapping and adjustable-column behavior.

## 1.18.0 — 2026-10-23

Power BI package: **1.18.0.0**. The visual GUID and field roles are unchanged; existing reports require no field remapping.

- Start the calendar timeline centred on today in a 90-day window, 45 days on either side, and add a Today shortcut. Preserve panning and zoom choices on data refresh and resize. Fit all still fits workflow dates and excludes registration validity dates.
- Make hierarchy counts reveal their matching children within the selected branch. Open Details for a single result; reveal multiple results while preserving selection and filters. Keep distinct counts and actual source relationships intact.
- Keep product previews to two lines, countries to one and manufacturing sites to two lines total without increasing the compact row height. Allow column boundaries to be dragged, with minimum timeline space and double-click reset; full values remain in hover and Details. Prevent divider drags within record rows from also panning dates.
- Display full dates consistently as DD MMM YYYY (for example, 09 Sep 2026) in Details, tooltips, copied text, date filters and data-quality views. Keep short axis labels, underlying dates and calculations unchanged, and retain explicitly labelled raw values for date diagnostics.
- Restore expand/collapse when clicking a parent bar, including continuation arrows. Bar clicks also select the record for Details; names and childless bars open Details. Preserve drag/pan gestures and comparison-mode behavior.
- Add regression coverage for measured wrapping, compact rows, scaled column dragging, count navigation, Today/refresh behaviour and consistent date displays, alongside the existing source and browser suites.

## 1.17.3 — 2026-10-11

- Restore rendering of each accumulated Power BI data batch before requesting the next batch, as a compatibility rollback of the request timing introduced in 1.17.2.
- Show an explicit partial-count loading notice during paging and a limitation notice when more rows cannot be fetched. Preserve accumulated-row replacement, stale-update guards and resize handling.
- Keep the model and chart-processing performance improvements, unchanged field mappings, all milestone dates and existing compact layout.
- Verify fetch order against asynchronous rendering, request refusal, filter refresh and destruction, and exercise accumulated batches with the actual browser visual.
- The reported Power BI Service DAX query failure remains unconfirmed in a real Service environment; this release does not claim a verified fix for that report.

## 1.17.2 — 2026-10-11

- Reduce loading and interaction work by filtering inactive hierarchies and collapsed rows before copying full records, narrowing date-domain tuples, and preparing formatted Details only for the selected record.
- Avoid duplicate event, change and registration copies and repeated rank searches; keep shared source tuples isolated from layout mutations.
- Resolve full catalog associations on demand and cache source-state analysis until the delivered data changes. Preserve full-source conflicts, memberships and complete catalog copy/search behavior.
- Render accumulated Power BI data batches once at completion, show loading progress and retain an explicit partial-data notice when additional rows cannot be fetched. Supersede stale queued data and skip unchanged-dimension updates.
- Add regressions for source isolation, cross-change membership scope, lazy parent catalog Details, and actual generated host batching, refresh, refusal, resize and error handling.
- On the same local 10,000-submission / 10,000-registration synthetic browser fixture, median load improved from 14.1 to 8.7 seconds and product-filter reset from 12.7 to 7.1 seconds. This excludes Power BI model/network refresh and is not a measurement of a production report.

## 1.17.1 — 2026-10-11

- Show products on one line, with a count before long names and countries underneath. Keep full product/catalog lists in Details.
- Narrow the frozen columns to give more width to the timeline. Use concise ROs, Subs and Regs counts on one line.
- Start Details in a shorter panel and add Expand Details / Compact Details so users can choose between chart and detail space.
- Preserve full record IDs, all dates, filters, grouping, registrations and calculations.

## 1.17.0 — 2026-10-11

- Compact the header and move existing filters into a labelled drawer, retaining active-filter feedback and all filter behavior.
- Increase readable text, wrap hierarchy labels and size rows to their content. Adapt chart height to the host viewport and keep Details independently scrollable.
- Open Details from record names and bars; reserve plus/minus controls for hierarchy expansion. Show distinct nested registration counts on parent rows.
- Add five optional mappings: registration manufacturing site and source-record URLs for applications, ROs, submissions and registrations. Label legal-manufacturer and registration sites separately, with full values in Details.
- Open only valid, unambiguous mapped HTTP/HTTPS URLs after an explicit click, using Power BI's host launch API. Preserve global URL-conflict evidence when local filters change.
- Suppress the default Power BI field-name title using its supported capability, without altering saved custom report titles.
- Retain every original/latest/actual milestone, timeline calculation, estimate, survey range and registration validity value; keep registration dates outside Fit all.
- Extend model and browser coverage for responsive layouts, source-site associations, distinct counts, safe links and the existing 10,000-submission scenarios.

## 1.16.0 — 2026-10-11

- Add Registration below Submission in all three grouping modes, with independent state filtering, distinct counts, complete recorded metadata and link-review containers.
- Add 17 optional registration/catalog mappings while preserving existing roles and visual upgrade identity. Keep repeated catalogs and registration memberships from inflating submission counts.
- Preserve product, catalog and country source associations. Show compact product/catalog previews, full searchable lists and copyable catalog numbers.
- Add a Details action on every row. Retain names for hierarchy expansion and all existing selection interactions.
- Keep registration validity dates out of Fit all. Preserve raw far-future and missing end values in Details without asserting no expiry.
- Show visible continuation arrowheads on all clipped interval bars; withhold invalid/reversed intervals and fix missing-date coercion in elapsed mode.
- Keep named-registration date checks at registration level so valid different registrations cannot create false submission date conflicts.
- Validate all grouping modes, numeric ordering, record retention, both themes, filter refreshes, large catalog lists and 10,000 distinct submissions.

## 1.10.3 — 2026-09-29

- Add dispatch plans, actual dispatch, submission status and calendar-day target timing to submission Details.
- Resolve full delivered membership evidence before filters; withhold invalid/conflicting dates. Latest blank plans fall back to original.
- Distinguish dispatch not required, unknown requirement, completed submission and later milestone evidence from pending dispatch. Do not infer preparation start from creation dates.
- Keep the Gantt layout and existing timeline calculations unchanged.

## 1.10.2 — 2026-09-29

- Remove the Completed-submission / missing-approval review rule. Submission completion does not imply that its regulatory objective is approved or require an approval date.
- Preserve independent source states, actual-date error checks, calendar-day handling and dispatch requirement logic.
- Test Completed submissions with In Progress and other RO states, including unmapped RO status; keep genuine invalid, conflicting and reversed dates in the worklist and CSV.

## 1.10.1 — 2026-09-29

- Compare written ISO calendar days for dispatch, submission and approval data-quality checks. Ignore timestamps and offsets when determining reversed or conflicting milestone dates.
- Accept same-day milestone sequences and duplicate values with different times; retain genuine earlier-day, future-day, differing-day and invalid-value flags.
- Preserve raw source evidence, Date-object UTC handling, registration expiry rules, timeline and prediction calculations. Add actual-Visual browser and unit regression checks.

## 1.10.0 — 2026-09-29

- Add the optional Submission Dispatch required field and a top filter shared by Timeline and Data quality. Keep True, False, blank, conflicting/invalid and unmapped values distinct.
- Show the requirement in Details, the data-quality inspector and CSV export. Resolve consistent values per submission using full delivered evidence.
- Suppress overdue dispatch-plan prompts only for explicit False. Retain source dates, submission/approval checks, estimates and open-ended registration handling.

## 1.9.1 — 2026-09-28

- Treat valid registration end dates after 31 December 2100 UTC as no end date, including years 8900 and 9999. Remove false errors in Data quality and Details while retaining invalid and conflicting real-date checks.
- Preserve source records and exclude placeholders from timeline expiry markers and date bounds.

## 1.9.0 — 2026-09-28

- Add a top-right Theme selector with Dark as the default and Light as an option for the entire visual.
- Theme timeline marks, labels, controls, menus, Details, predictions, tooltips and Data quality; preserve semantic status colours with contrasting light variants.
- Switch themes in place, keeping filters, record selection, pins, timeline domain and row position. Each Power BI instance has its own local theme; new instances start dark.

## 1.8.0 — 2026-09-28

- Add approval forecasts anchored to actual submission, latest planned submission, then original planned submission. Fallback requires genuinely blank higher-priority fields; populated invalid or conflicting values and missing mappings are not silently skipped. Planned dates from January 2020 through December 2100 can anchor future estimates.
- Add the top Submission date filter with All dates by default, years from received data, inclusive custom From/To bounds with open ends, and No usable date. Resolve each distinct submission using all received evidence so membership filters cannot hide conflicting dates.
- Apply the date filter alongside existing filters to the Timeline, Data quality worklist and filtered CSV export, while retaining the full delivered cohort for local approval calculations.
- Keep historical training limited to valid actual submission/approval dates from January 2020 through today and at least 10 qualifying submissions. Completed benchmarks still require at least 10 other qualifying submissions and exclude the target record. Source plans, actual dates and parent summary bars remain unchanged by forecasts.

## 1.7.1 — 2026-09-28

- Fixed Ctrl+wheel panning by evaluating the chart-position guard inside the signal update, where Vega can resolve its layout values.
- Show historical approval estimates alongside recorded original/latest approval plans without changing source dates or parent summary bars. Invalid or conflicting plans retain their independent data-quality flags.
- Add retrospective Historical approval benchmarks for valid completed submissions, excluding the selected record from its own cohort and requiring at least 10 other qualifying submissions. Pending estimates still require at least 10 qualifying submissions.
- Require only Country, ActualSubmission and ActualApproval mappings for the calculation; approval planning fields are optional. Keep single-country attribution and valid actual dates from January 2020 through today, with invalid, conflicting, future or reversed actual approvals withheld.
- Distinguish completed benchmarks from pending estimates and their passed-date warnings. Ranges describe the current historical cohort's empirical middle 50%; completed benchmarks are not backtested forecasts.

## 1.7.0 — 2026-09-28

- Added a Data quality view grouped by site, with the five existing membership filters, issue categories, search, pagination and selectable issue details.
- Added distinct submission/issue totals and field-level checks that retain source evidence and do not flag every optional blank date.
- Added a filtered CSV worklist using the Power BI download service, with a copy fallback and spreadsheet formula escaping.
- Kept full received evidence for matched submissions so membership filters cannot hide conflicting dates. Multi-site rows are explicit while top totals stay deduplicated.


## 1.6.2 — 2026-09-27

- Clarified comparison headings, day units and current-stage waiting time; moved the abbreviated variance row out of the table while retaining its full Details comparison.

- Made Today a compact badge and blended the row-navigation background into the chart.
- Removed the top-right legal-manufacturer explanation.
- Registration end dates after 2100 no longer expand the time axis or plot expiry markers. Invalid values are withheld and flagged in Details; normal future expiry dates and source data are preserved.

## 1.6.1 — 2026-09-27

- Moved state-filter, comparison and prediction guidance into short footer notes; Clear pins remains alongside the comparison controls.

- Added distinct regulatory objective (RO) totals beside the submission and application counts in the top filter area. Removed the duplicated totals inside the timeline and reclaimed its extra header row. Counts follow the same filtered records; repeated submission/product memberships do not inflate the RO total.

## 1.6 — 2026-09-27

- Added the Business Unit multiselect filter. Map source `business_unit__c` to the `BusinessUnit` field well; source renaming is not required.
- Replaced the full product checkbox list with search after two characters, at most 50 matching options, accessible selected products and options narrowed by Business Unit/Site.
- Kept a single “Regulatory Tracker” title and moved the public demo’s fictional-data note to the footer; the Power BI visual does not label source records as fictional.
- Added distinct amber approval-estimate markers and empirical middle-50% historical ranges on eligible submission rows, plus selectable approval/history cards and exclusion reasons in Details. Original/latest/actual dates and parent summary bars are unchanged.
- Predictions require all three approval fields to be genuinely blank and a valid actual submission date. Unmapped required prediction fields, invalid or conflicting values, and unavailable country history suppress estimates without blocking ordinary chart data.
- Country medians use at least 10 distinct completed submissions whose actual submission and approval dates fall from January 2020 through today, with approval on or after submission. Membership joins count once; missing, invalid, future, pre-2020, reversed, conflicting and multi-country history is excluded from country models.
- Anchored predictions to actual submission plus the historical median. The range is the empirical interquartile range, not a confidence interval. Valid unusually long durations remain included and flagged; already-passed estimates are not shifted into the future.
- Documented that history uses only Power BI-delivered rows before local visual filters. Report filters and data limits may restrict the sample, and valid-looking source dates can still be incorrect. Historical Deneb files and companion-table guidance remain available.

## 1.5 — Regulatory Tracker

- Larger readable labels and milestones, tighter table/timeline split.
- Health Authority Approved uses green. Tick state legend boxes to control record visibility, retaining parent context. Parent summaries retain membership/search-filtered children.
- Bars and milestone tooltips include full calendar dates, including in elapsed comparison mode.
- Ctrl+wheel pans dates without zooming. Existing time buttons retained; no Pan dates slider.
- Public demo and installable Power BI visual updated; Deneb 1.3 files remain historical.

## 1.3 — 2026-09-23

- Own-state colours at Application/RO/Submission levels, distinct RO counts and visible submission type.
- Comparison levels, pinning, actual-dispatch Day 0, valid durations/variances and sort controls.
- Optional registration-end marker and range inclusion; excluded from processing durations.
- Real input bindings, top search and additional country/type multiselect filters.
- Collapsed structured browser details with selectable text/full-copy buttons and full searchable membership lists.
- Native Power BI companion-table setup/helper with explicit manual selection linkage and honest host limits.
- Preserved v1.2 anchor/scroll fixes; isolated pin index dependencies from expansion.



## 1.2 — 2026-09-23

- Replaced row paging with anchored scrolling, fixed headers and a draggable scrollbar.
- Bottom-row expansion reveals the first child without jumping to the top.
- Added selected-row highlighting and persistent searchable, paged details below the chart.
- Added optional Country membership, compact product/country counts and short hover content.
- Retained separate real membership sets, missing-value disclosure, date-quality handling and existing filters/calendar controls.
- Documented Power BI rebuild limits and current/legacy host variants.

Validated locally and in the browser with fictional data; no installed Power BI verification.

## 1.1 — 2026-09-22

- Compact fixed dark theme with purple, amber, teal and pink lifecycle tracks.
- Indented Hierarchy, Site and Product columns with truthful distinct-membership summaries and full hover details.
- Expand/collapse through labels, boxed controls or group summary bars.
- Responsive real Vega layout, bounded row paging and graceful narrow-screen overflow.
- Dynamic Fit all, Year, Quarter, Month, earlier/later navigation, Ctrl+wheel zoom, adaptive calendar headers/grid and Today indicator.
- Searchable multi-select Site and Product filters with membership-row intersection, clear/reset and keyboard Escape.
- Preserved no-date rows, duplicate/conflicting-date behavior and registration-start-only scope.
- Added generic pasteable Deneb specifications for current and legacy container signals.

Validated with synthetic data and browser interaction/resize checks. No live Power BI report verification.

## 1.0 — 2026-09-17

Initial fictional Vega timeline with expandable hierarchy, milestone tracks and pagination.


## LM dossier preparation — version 1.11.0
Map just one new optional field: **LM Dossier Preparation Timeline** (`LMPrepDuration`) from the country survey, related through the application lead-market country. Each child inherits its application standard. Values such as `1 month`, `2 months`, `3 weeks` or `45 days` are accepted; months use **30 calendar days**, weeks use 7 days. These are planning allowances, not actual preparation time or statistical confidence ranges. Purple bars end at latest planned dispatch, falling back to original only when latest is blank or unmapped. Existing source milestones, parent lifecycle bars and approval estimates are unchanged. Missing, invalid or conflicting durations/dispatch targets withhold the estimate; explicit Dispatch required=False draws no preparation bar. Details explains unavailable estimates. No new country or start/end date role is required.
