# Dispatch Roadmap 1.8.1

## Install or update

In Power BI Desktop, choose **Visualizations → … → Import a visual from a file** and open **roadmap-2026-1.8.1.0.pbiviz**. Replace the existing Roadmap when prompted. The visual keeps its identity and the original eleven mappings. Check that **ActualDispatch** uses the actual LM dispatch date and **Submission Status** uses the submission’s own state.

To check inactive applications, add **Application ID** and **Application state** from the linked Application table. Map both together. Confirm the model relates each submission to the correct application before refreshing. Leaving these two fields unmapped disables the application check.

To compare figures after refresh, use the same business unit, year, site and dispatch requirement in **Executive** and **Overview → Chart scope → Match Executive**. Compare the annual total and all three groups. **Diagnostics** deliberately compares the broader **Full Overview** against Executive so that you can still inspect the differences.

The default view is **Executive**, with business unit **ID**, the current calendar year and the **Dark** theme. Choose **Light** for a white presentation slide. Filters and theme persist through ordinary resizing and updates in the same visual instance. Wallace Sans and Wallace Sans Light use local fallbacks when unavailable.

## Executive

**Completed** counts distinct eligible submissions with a recorded LM dispatch on or before the as-of date. A dispatch on 12 January 2026 counts in January 2026 even if the plan was in December 2025 or is missing. A December 2025 dispatch stays in 2025 even if it was planned for 2026. Timing against plan does not affect the green count.

| Colour | Dispatch group | Date used for the chart |
| --- | --- | --- |
| Green | Completed | Actual LM dispatch |
| Orange | Late – In Progress | Open work more than seven calendar days after the dispatch plan |
| Blue | In Progress | Open work planned ahead or within seven calendar days of the plan |

For open work, the visual uses the latest best estimate (LBE) of the dispatch date. It uses the initial plan only when LBE is blank. An open dispatch planned for 10 December stays blue through 17 December and turns orange on 18 December.

An authority submission, regulatory objective (RO) approval or registration cannot confirm LM dispatch. If the dispatch date is missing but later milestones or terminal or conflicting states suggest work may have progressed, the record goes to **Review**. Future, invalid or conflicting actual dates also go to Review. Missing or conflicting plans require review only when needed to place open work.

### Scope

- Each eligible submission counts once. The annual average divides the chart total by twelve, including empty months.
- Executive includes submissions assigned to exactly one of **ABO, ADJ, ADK, AJG, ARDG and SCR**. The full name **Abbott Diagnostics Scarborough, Inc.** and **SCR** represent the same site. Matching ignores case and repeated whitespace.
- With **Site → All**, eligible completed dispatches with a blank site count in the headline, chart, average and record list. Only confirmed assignments appear in the site cards and site ranking. The site subtotal can therefore be smaller than the overall total. Selecting a site removes the blank-site exception.
- Open work without a site, other sites and unresolved multiple-site associations stay outside the Executive chart. Explicit **Dispatch required = False** is excluded. Blank or unmapped requirement values do not imply False.
- The busiest month, peak quarter and busiest named site use completed LM dispatches only. The site cards show completed and open work combined. Ties share the highest count.
- Select a status, site, month, bar segment or annual total to inspect the matching submissions. Each expanded submission shows its source dates and the date used for the chart. The green figure is the completion count. The annual total includes both completed and open work.

### Which states affect totals?

- **Submission** — Inactive, Withdrawn, Cancelled and Canceled take precedence even with an actual date. A conflict involving one of those states stays out for review. A blank or unmapped state alone does not establish inactivity.
- **Application** — The current parent state cannot establish the date it changed. An otherwise eligible dispatch completed in May stays in May if the application is now inactive. For open work, an inactive application excludes its linked submissions. A separate verified active application keeps a shared submission eligible. Conflicting or incomplete links with inactive evidence and no verified active link stay out for review. Blank application IDs cannot transfer a state to other submissions.
- **Regulatory objective** — A later RO state cannot undo a recorded dispatch. RO approvals and authority submissions alone never establish an LM dispatch. Without an actual dispatch, later evidence or a terminal state such as HA Received keeps a submission out of the Executive plan.

## Diagnostics

1. Set **Business unit**, **Year**, **Site** and **Dispatch required**. For example, choose **ID**, **2026**, **ARDG** and **All**.
2. Choose **View → Diagnostics**. Start with **Completed LM dispatches** to compare confirmed dispatches only. Choose **All chart submissions** to include the open categories and any operational records marked dispatch not required.
3. **Differences** lists IDs in just one view. The net change is Executive minus Full Overview. The number of differing IDs can be greater than the net change. Use **Overview only**, **Executive only**, **Both**, **Neither** or **All loaded** to inspect a specific group.
4. Filter by reason, search by ID or site, sort a heading, or expand an ID for dates, site associations and statuses. **Copy IDs** includes every matching page.

5. **Excluded by state** lists excluded IDs across all loaded years. These are a subset of **Neither**. Select a reason to see its matching IDs. Reason counts cover all matching pages, with one primary reason per ID. Expand a record for linked applications and other evidence.

**Rows without ID** are reported separately because the visual cannot deduplicate them. A future dispatch date may appear as Dispatched in Full Overview. Both completed-only comparisons require an actual dispatch on or before the as-of date.

Diagnostics compares records delivered to the current visual. It cannot recover rows removed upstream or determine which records a separate historical slide contained. Partial delivery warnings remain visible, including in presentation mode. Diagnostics has no screenshot control.

## Field mappings

Map raw date columns, not date hierarchies. Source columns do not need renaming.

| Field role | Source / purpose |
| --- | --- |
| SubID | Unique submission identifier; required |
| OriginalDispatch | Initial planned dispatch, used only when open work has a blank LBE |
| LatestDispatch | LBE planned dispatch date for open work |
| ActualDispatch | Actual LM dispatch date, required to confirm completion |
| ActualSubmission | Recorded actual submission; review evidence in Executive, optional inference evidence operationally |
| ActualApproval | Recorded actual approval; review evidence in Executive, optional inference evidence operationally |
| Site | Explicit site association; this is not automatically the legal manufacturer |
| BusinessUnit | Business unit membership; ID is the initial selection |
| SubStatus | Submission state from the Submission table |
| ROStatus | State of the regulatory objective linked to that submission |
| DispatchRequired | Submission Dispatch required: True, False or blank |
| Application ID (AppID) | Optional unique application identifier on the submission’s linked path |
| Application state (AppStatus) | Optional current state from that same Application table, paired with Application ID |

Map state fields from the correct source tables; several tables can contain a column named state__v. RO state must not be substituted with application state. Missing mappings, recorded blanks and conflicting values remain distinguishable.

## Year and filter behaviour

The automatic year follows the viewer's local calendar. Select a specific year to keep reviewing it after January or inspect future plans. Available years come from valid delivered dates plus the current year. Changing the chart year does **not** move the reference day used for pending-date checks. The as-of label is the viewer's current calendar day, **not the source refresh time**. Unlike Site Submission Outlook's agreed previous-day checks, Roadmap retains its current-day rule.

Dates remain calendar dates. ISO strings retain their written date and Power BI Date objects use UTC calendar components. Display formatting does not alter source values. Blank dates show a dash; invalid/conflicting values retain their source evidence in Details.

Business unit, Year and Dispatch required are shared across views. Executive and Match Executive use the six canonical site names, combining SCR and its recognised full-name alias. Full Overview uses the original site associations. The five exact site codes other than SCR carry over between views. Separate SCR or other raw site selections are retained independently. Diagnostics follows the site selector of the view you entered from.

Site and Business unit filtering retain all delivered associations for the selected submission IDs so another membership row cannot hide conflicts. Selecting a site does not reassign an unresolved multi-site submission to that site. Full Overview retains all site allocations. Report-level Power BI filters apply before data reaches the visual. Local controls do not cross-filter other report visuals.

## Operational Overview and Status review

**Chart scope** defaults to **Match Executive** in Overview and Status review. It uses the same IDs, months and seven-day rule as Executive. Choose **Full Overview** for broader site coverage, operational categories and optional inference. Inference starts off. State exclusions apply in both scopes.

### Full Overview counting rules

Each nonblank SubID counts once regardless of duplicate product or membership rows.

1. Recorded actual dispatch has priority for the chart month/year. Otherwise use latest planned dispatch, falling back to original plan only when latest is blank.
2. Explicit **Dispatch required = False** is shown separately as **Dispatch not required**, retaining a usable recorded dispatch reference month. It is never classified as Unconfirmed, Inferred or Expected.
3. For other requirement values, an actual dispatch is **Dispatched**. A plan dated today or later is **In Progress / Expected**. A past plan with no actual dispatch is **Unconfirmed**. Executive's seven-day allowance does not change these existing operational categories.
4. With **Include inferred dispatches** enabled, a missing actual dispatch plus valid actual submission or approval evidence produces **Inferred**. Its month still comes from the dispatch plan, including future plans. The evidence does not establish an actual dispatch month.
5. If a date needed for classification is invalid or contradictory, the record is excluded instead of guessed. A valid actual dispatch can still classify a record with an issue in an unused planned field.

Unconfirmed means a past plan lacks a recorded actual dispatch. It may indicate an overdue action, a missing update or a plan that needs changing; it is not proof that work remains unfinished. Submission and RO statuses remain source evidence and do not change these operational categories.

Dispatch required accepts Boolean values and case-insensitive true/false text. Blank, unmapped, conflicting and unrecognised values never imply False. Numeric 0/1 or yes/no labels are not guessed. Blank association rows do not override a consistent recorded Boolean.

A submission associated with multiple distinct sites is allocated to **Multiple sites (unallocated)**, keeping site totals reconcilable. A blank site appears as **Unassigned**. Separate membership selections must not be added together. The annual total includes chart records only; category percentages use that total. **Average per calendar month** is the annual chart total divided by twelve, including zero months, not an elapsed-year throughput measure.

### Operational coverage and records outside the chart

Coverage uses the shared filters. The following mutually exclusive groups sum to the loaded distinct count.

- **Chart:** the chosen dispatch date falls in the selected year.
- **Other years:** the chosen valid dispatch date belongs to another year.
- **Undated:** no actual or planned dispatch date establishes a chart month.
- **Excluded:** the date needed for classification is invalid or conflicting.
- **Excluded by state** includes inactive submissions and other state exclusions across loaded years.
- **Outside scope** appears in Match Executive for records only in the Full Overview chart.

Rows without SubID are reported separately as rows, not submissions. Date issues and remediation lists can overlap coverage groups and must not be added to them.

**Missing Dates — selected year** contains records without an actual dispatch or usable planned dispatch date, with actual submission or approval evidence in the selected year. Either evidence date qualifies; a record counts once. Explicit False is excluded from this missing-dispatch check. The count is independent of the inference toggle and outside the chart total.

**Dispatch not required — outside chart** contains explicit False records with no dispatch month but actual submission or approval evidence in the selected year. No fake dispatch month is assigned. False records with no dated evidence cannot be assigned to a year.

**Undated inferred** spans all filtered years and can overlap Missing Dates. Keep these diagnostic counts separate. Partial-delivery warnings mean only the rows Power BI delivered have been counted; records omitted by report filters, permissions or delivery limits cannot be inferred.

### Operational worklist and Details

Select a chart segment, monthly total, category count or site total to open its matching submissions. Sort using the worklist headings; missing dates remain last in either direction. Search by submission ID, site or recorded state. Paging changes only visible rows; counts and Copy IDs refer to the full matching worklist.

Status review's scope, month, category, recorded-status and search filters narrow its worklist only. Their context remains visible. Clear review filters does not change the shared filters. Expand a submission to inspect all date fields, recorded states, dispatch requirement and conflicts. Valid dates use day, three-letter month and four-digit year; raw invalid/conflicting evidence is retained.

Copy IDs copies newline-separated submission identifiers. Where clipboard access is unavailable, a selected text box provides the same IDs for manual copying. No data is sent to an external service.

Both recorded-status summaries count **submissions**, including the summary grouped by RO status; they do not count distinct ROs. Multiple nonblank statuses for one submission remain a conflict. Differences only in case or spacing are grouped, and blank joined rows do not override a recorded state.

## Screenshot mode

Choose the view, filters and **Theme before entering Screenshot mode**. The Executive subtitle shows the business unit and submission count, plus any selected site or dispatch requirement. The monthly chart sits beside three completion highlights. Review counts and diagnostic controls stay off the slide. Overview and Status review retain their operational layouts. The selected theme and filtered counts carry over. Press **Escape** while the visual has focus or choose **Exit screenshot mode** to return to the controls.

Executive is designed to fit a widescreen presentation frame. Review the final capture at its intended slide size. Screenshot mode does not change Power BI's platform export support. The demo and published preview images use synthetic data only.

## Development and verification

From the repository or extracted source archive, run **cd roadmap**. Keep the sibling **shared/** directory: it contains the canonical dispatch requirement helper. The following commands start in **roadmap/** unless stated otherwise.

With Node 22, run **node roadmap-2026.build.cjs**, install the pinned dependencies with **npm install --prefix roadmap-2026**, then run **node roadmap-2026.verify.cjs** and **node make-standalone.cjs**. Verification includes the executive logic suite in **roadmap-executive.verify.cjs** alongside existing operational regressions.

From generated **roadmap-2026/**, run **npm test**, **npx tsc --noEmit**, **npx esbuild verify/harness.ts --bundle --outfile=verify/harness.js --loader:.less=css**, and **npx playwright install chromium**. Return to **roadmap/** and run **node roadmap-browser-run.cjs**. The shared runner includes **roadmap-executive-browser.cjs**; **--executive-only** runs that focused suite. Legacy test-host.cjs and test-render.cjs invoke the shared browser suite after the harness is bundled.

Package from **roadmap/roadmap-2026/** using **npm run package -- --no-stats**. Extract the PBIVIZ into **roadmap/package-check/**, then run **node roadmap-browser-run.cjs --package** from **roadmap/** to test the actual packaged plugin. Locally, **ROADMAP_BROWSER_CHANNEL=msedge** selects installed Edge.

Checks cover actual dispatch dates, blank-LBE fallback, submission-level diagnostics, seven-day boundaries, confirmed completion, six-site allocation/Scarborough aliases, distinct-count reconciliation, review evidence, exact drilldowns, the full-year average, source/packaged rendering, Light/Dark themes and responsive screenshot layouts. Existing checks continue covering operational classifications, year/reference-day separation, coverage, filters, sorting/copy/details, focus/scroll retention, partial/empty data and volume.

Ordinary pushes and manual runs build and test artifacts. Publication requires either a manual run with **publish** enabled or a push whose commit message contains the exact version-specific marker **[publish roadmap-v1.8.1]**. Publication stages a draft and verifies uploaded bytes before making the preview public. A new version is required; existing public releases are never modified. Power BI Desktop/Service import and tenant-specific compatibility still require verification in the target environment.
