# Roadmap 1.6.0

A yearly dispatch visual with an executive presentation view, monthly/site drilldowns and operational worklists. This is separate from Regulatory Tracker and Site Submission Outlook.

[Download the Power BI package](https://github.com/DangerMitch2000/regulatory-reporting-and-submission-tracker/releases/download/roadmap-2026-v1.6.0/roadmap-2026-1.6.0.0.pbiviz) · [Interactive synthetic demo](https://dangermitch2000.github.io/regulatory-reporting-and-submission-tracker/roadmap/roadmap-preview.html) · [Release](https://github.com/DangerMitch2000/regulatory-reporting-and-submission-tracker/releases/tag/roadmap-2026-v1.6.0)

## Install or update

Import **roadmap-2026-1.6.0.0.pbiviz** using Power BI's **Visualizations → … → Import a visual from a file**. Replace the existing Roadmap when prompted. The visual GUID and all eleven field roles are unchanged, so existing mappings carry over. No additional fields are required.

The visual opens in **Executive**, with **Business unit = ID**, the current calendar year and **Dark** theme. Choose **Light** for the white presentation layout. If ID has no delivered records, its result stays empty; the visual does not silently select All. Choose Overview or Status review for the existing operational views.

Filters, theme, expanded records and scroll position survive ordinary updates, resizing and view changes in the same visual instance. They are not saved across reopening or report bookmarks. Fonts follow the other visuals: **Wallace Sans** throughout and **Wallace Sans Light**, weight 300, for the title. Fonts must be available on the viewing device; Segoe UI, Arial and sans-serif are fallbacks. No font files are embedded or downloaded.

## Executive view

Executive provides a larger monthly chart, three compact status counts and percentages, compact site summaries and a short progress/next-year panel. Its counts use a **planned dispatch cohort**; they can legitimately differ from the actual-first operational views described below.

### Scope and dates

- Count each nonblank **SubID once**, including repeated product or membership rows.
- Use **LatestDispatch / LBE planned dispatch** for both the selected year and the chart month. A blank, invalid or conflicting LBE date goes to Review. **There is no initial-plan fallback.**
- Include only submissions assigned unambiguously to **ABO, ADJ, ADK, AJG, ARDG or SCR**. The exact source name **Abbott Diagnostics Scarborough, Inc.** also maps to SCR; matching ignores case and repeated whitespace. An SCR code and that full name on the same submission are one site association.
- Other sites, blank sites and multiple distinct site associations stay outside the executive scope. They remain available in Overview and Status review. The executive headline, bars, annual average, site summaries and drilldowns all use the same six-main-site scope.
- Explicit **Dispatch required = False** is excluded from executive dispatch counts. Blank or unmapped requirement values do not imply False.
- A completed record remains in its **LBE planned month**, even if its actual dispatch occurred in another month or year. The completed headline therefore describes completion of the selected plan, not actual-year throughput.

### Three chart categories

| Colour / label | Rule |
| --- | --- |
| Green — **Completed** | A valid recorded actual dispatch date on or before the as-of date. Includes dispatches completed before or after plan; this is **not an on-time metric**. |
| Orange — **Late – In Progress** | No confirmed actual dispatch, and the as-of date is more than seven calendar days after LBE. |
| Blue — **In Progress** | No confirmed actual dispatch, with LBE still ahead or no more than seven calendar days past. |

For example, an unconfirmed dispatch planned for 10 December remains In Progress through 17 December and becomes Late – In Progress on 18 December. The seven-day allowance applies to pending dispatches; recorded completed dispatches remain green.

Late – In Progress is a date-based reporting category. A missing update can explain an unconfirmed dispatch; the category does not prove that the physical work is unfinished. Records with later submission/approval evidence or terminal/contradictory states but no actual dispatch are kept in **Review**, rather than automatically inferred as completed or treated as open work. Future actual dispatch dates and conflicting actual dates also remain in Review. Raw evidence is available in record details.

Each status percentage is its distinct submission count divided by the annual chart total, shown to one decimal place (zero when the total is zero).

The dotted **year average** is one constant reference across the chart: the complete filtered annual chart total divided by **12**, including zero months and all three categories. It is not a rolling average or a year-to-date rate.

### Investigate and present

Select the annual total, a chart segment, month total or site figure to inspect its exact submissions. The executive worklist supports search, sortable columns, Copy IDs and expandable date evidence, including the LBE grace-period end. Review opens the records excluded for evidence checks. Status counts and percentages use the same annual chart total. Site summaries include contributing sites only, so fewer than six can appear when filters remove a site.

The narrative panel summarises consolidated dispatch visibility, dashboard development and the next year's focus. Its year follows the selected chart year, so a 2026 view shows a **2027 focus**. It does not assert an improvement in measured delivery performance. Screenshot mode preserves the selected scope and counts; synthetic labels and partial-delivery notices remain visible when applicable.

## Field mappings

Map raw date columns, not date hierarchies. Source columns do not need renaming.

| Field role | Source / purpose |
| --- | --- |
| SubID | Unique submission identifier; required |
| OriginalDispatch | Initial planned dispatch; retained in Details and used by operational fallback rules |
| LatestDispatch | Latest / LBE planned dispatch; required to establish an Executive chart month |
| ActualDispatch | Recorded actual dispatch date |
| ActualSubmission | Recorded actual submission; review evidence in Executive, optional inference evidence operationally |
| ActualApproval | Recorded actual approval; review evidence in Executive, optional inference evidence operationally |
| Site | Explicit site association; this is not automatically the legal manufacturer |
| BusinessUnit | Business unit membership; ID is the initial selection |
| SubStatus | Submission state from the Submission table |
| ROStatus | State of the regulatory objective linked to that submission |
| DispatchRequired | Submission Dispatch required: True, False or blank |

Map state fields from the correct source tables; several tables can contain a column named state__v. RO state must not be substituted with application state. Missing mappings, recorded blanks and conflicting values remain distinguishable.

## Year and filter behaviour

The automatic year follows the viewer's local calendar. Select a specific year to keep reviewing it after January or inspect future plans. Available years come from valid delivered dates plus the current year. Changing the chart year does **not** move the reference day used for pending-date checks. The as-of label is the viewer's current calendar day, **not the source refresh time**. Unlike Site Submission Outlook's agreed previous-day checks, Roadmap retains its current-day rule.

Dates remain calendar dates. ISO strings retain their written date and Power BI Date objects use UTC calendar components. Display formatting does not alter source values. Blank dates show a dash; invalid/conflicting values retain their source evidence in Details.

Business unit, Year and Dispatch required are shared across views. Executive's Site selector uses the six canonical site names, combining SCR and its recognised full-name alias. Overview and Status review use the original site associations. Each view retains its own Site selection when switching views.

Site and Business unit filtering retain all delivered associations for the selected submission IDs so another membership row cannot hide conflicts. Selecting a site does not reassign an unresolved multi-site submission to that site. Executive subsequently applies its six-main-site rules; the operational views retain all site allocations. Report-level Power BI filters apply before data reaches the visual. Local controls do not cross-filter other report visuals.

## Operational Overview and Status review

These views retain the existing operational classification, broader site coverage and data checks. They use **actual dispatch first**, unlike Executive's strict LBE cohort. The inference control applies only to these operational views and starts off.

### Operational counting rules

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

Coverage uses the shared filters and counts distinct identified submissions. These four mutually exclusive groups sum to the loaded distinct count:

- **Chart:** the chosen dispatch date falls in the selected year.
- **Other years:** the chosen valid dispatch date belongs to another year.
- **Undated:** no actual or planned dispatch date establishes a chart month.
- **Excluded:** the date needed for classification is invalid or conflicting.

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

Choose the view, filters and **Theme before entering Screenshot mode**. Executive provides the compact slide layout with the chart, site strip and narrative panel; Overview and Status review retain their operational layouts. The selected theme and the same filtered counts are used. **Escape**, while the visual is focused, or **Exit screenshot mode** returns to the controls.

Executive is designed to fit a widescreen presentation frame. Review the final capture at its intended slide size. Screenshot mode does not change Power BI's platform export support. The demo and published preview images use synthetic data only.

## Development and verification

From the repository or extracted source archive, run **cd roadmap**. Keep the sibling **shared/** directory: it contains the canonical dispatch requirement helper. The following commands start in **roadmap/** unless stated otherwise.

With Node 22, run **node roadmap-2026.build.cjs**, install the pinned dependencies with **npm install --prefix roadmap-2026**, then run **node roadmap-2026.verify.cjs** and **node make-standalone.cjs**. Verification includes the executive logic suite in **roadmap-executive.verify.cjs** alongside existing operational regressions.

From generated **roadmap-2026/**, run **npm test**, **npx tsc --noEmit**, **npx esbuild verify/harness.ts --bundle --outfile=verify/harness.js --loader:.less=css**, and **npx playwright install chromium**. Return to **roadmap/** and run **node roadmap-browser-run.cjs**. The shared runner includes **roadmap-executive-browser.cjs**; **--executive-only** runs that focused suite. Legacy test-host.cjs and test-render.cjs invoke the shared browser suite after the harness is bundled.

Package from **roadmap/roadmap-2026/** using **npm run package -- --no-stats**. Extract the PBIVIZ into **roadmap/package-check/**, then run **node roadmap-browser-run.cjs --package** from **roadmap/** to test the actual packaged plugin. Locally, **ROADMAP_BROWSER_CHANNEL=msedge** selects installed Edge.

Checks cover strict LBE scope, seven-day boundaries, confirmed completion, six-site allocation/Scarborough aliases, distinct-count reconciliation, review evidence, exact drilldowns, the full-year average, source/packaged rendering, Light/Dark themes and responsive screenshot layouts. Existing checks continue covering operational classifications, year/reference-day separation, coverage, filters, sorting/copy/details, focus/scroll retention, partial/empty data and volume.

Ordinary pushes and manual runs build and test artifacts. Publication requires either a manual run with **publish** enabled or a push whose commit message contains the exact version-specific marker **[publish roadmap-v1.6.0]**. Publication stages a draft and verifies uploaded bytes before making the preview public. A new version is required; existing public releases are never modified. Power BI Desktop/Service import and tenant-specific compatibility still require verification in the target environment.
