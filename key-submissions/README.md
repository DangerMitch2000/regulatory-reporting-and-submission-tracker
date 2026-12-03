# Key Submissions 1.2.0

A presentation-first Power BI visual for the existing **2026 / ID** key-submission portfolio. It opens with a clean summary and readable milestones; **Explore** reveals search, filters, sorting, theme selection and data checks.

[Download the Power BI package](https://github.com/DangerMitch2000/regulatory-reporting-and-submission-tracker/releases/download/key-submissions-2026-v1.2.0/key-submissions-2026-1.2.0.0.pbiviz) · [Fictional demo](https://dangermitch2000.github.io/regulatory-reporting-and-submission-tracker/key-preview.html)

## Presentation layout

- Presentation mode opens by default with a Light theme. Wallace Sans Light is used for the title and Wallace Sans for text, with Segoe UI/Arial fallbacks. No fonts are bundled or downloaded.
- A full-slide visual around **1200 × 760 pixels** shows all **24 submissions in three columns of eight**. Cards lead with a two-line product name, country, highlighted site badge and next milestone/date. IDs and recorded states are available on hover and in Details, with an extra metadata line when space permits.
- Presentation cards adapt to the available width and height. Smaller slide panels use fewer columns and pages instead of shrinking text. The visible range and total make paging explicit; 24 is not a hard data limit.
- In **Explore**, wide visuals show Dispatch, Submission and Approval milestone columns alongside the next action. Narrow panels use a compact table; all seven date fields remain in Details.
- **Explore** exposes search, site/country/stage/attention filters and sorting. Return to **Presentation** for a clean slide. The selected scope remains visible when controls are hidden. Light and Dark themes are available.
- Clicking a submission opens grouped Details with original/latest/actual dispatch dates, latest/actual submission dates, latest/actual approval dates, full products and linked ROs. Close or Escape returns to the list.
- The generated Power BI field-name title is suppressed. A manually configured report title may still need to be removed through Power BI's formatting controls.

## Summary and reference date

The summary counts distinct submissions after the dispatch requirement, search and dimension/stage filters. Attention filtering narrows the list without changing those summary counts, so the selected subset can be compared with its scope.

- **Key submissions:** all matching in-scope submissions.
- **Overdue:** the next incomplete Dispatch, Submission or Approval has a usable target before the reference date.
- **Due in 30 days:** that target is on the reference date or within the following 30 calendar days.
- **Approved:** an actual approval is recorded and the next milestone is Approved. A record requiring actual-date review is not counted as approved in this summary.

The reference is **yesterday in the viewer's local calendar**, not a source refresh timestamp. Missing targets do not imply overdue work. The separate review filter includes date issues, conflicting/invalid dispatch flags and missing next targets; it can overlap other categories. Recorded states are displayed, but do not manufacture actual milestone dates.

## Import and field mappings

Import **key-submissions-2026-1.2.0.0.pbiviz** through **Visualizations → Import a visual from a file**, replacing the existing Key Submissions visual. Its identity and all 16 field roles are retained; no new mapping is required.

| Field | Source |
| --- | --- |
| SubID (required) | Unique submission ID |
| KeySubmission (required) | Regulatory Objective Top ten Key Submissions field, containing Key Submission / Non-Key Submission |
| BusinessUnit (required) | Business unit containing ID |
| DispatchRequired (optional) | Submission Dispatch required field: True, False or blank |
| OriginalDispatch / LatestDispatch / ActualDispatch | Original planned, latest planned and actual dispatch dates |
| ROID | Regulatory objective ID |
| Product / Country / Site | Product, country and manufacturing/legal-manufacturer site associations |
| SubStatus | Recorded submission state |
| LatestSubmission / ActualSubmission | Latest planned and actual submission dates |
| LatestApproval / ActualApproval | Latest planned and actual approval dates |

Map at least one dispatch, submission or approval date. Map all actual milestone dates to make next-milestone selection reliable. Use raw Date/DateTime columns rather than date hierarchies. Optional missing values show Not provided. Missing required mappings show a setup prompt.

## Scope and counting rules

These qualification rules are unchanged from 1.1.1:

- Scope is fixed to **2026** and business unit **ID**; it does not roll forward automatically in January.
- Only explicit Key Submission / Key Submissions flags qualify. Non-Key values and blanks do not qualify. Case and outer spacing are normalised.
- Year qualification uses ActualDispatch, otherwise LatestDispatch, otherwise OriginalDispatch. Only when DispatchRequired is explicitly False and all dispatch dates are blank can the reference fall back through ActualSubmission, LatestSubmission, ActualApproval, then LatestApproval. The first present reference must be in 2026; no dispatch date is invented.
- Boolean or True/False text flags are recognised. Blank, unmapped, unknown or conflicting values are never treated as False. Flags resolve across all delivered rows for each SubID before local filtering.
- One record per SubID. Any key-flagged delivered association and any ID-unit association qualify that ID; all its delivered evidence is retained. Country and site filters select records by their associated lists and retain the complete record; they do not prove a particular country/site pairing.
- Invalid or conflicting higher-priority scope dates exclude the record, rather than guessing a fallback. Records without a usable year reference stay in the separate undated count. Exclusions and missing IDs remain visible under Explore → Scope and data checks.
- Next milestone follows the first incomplete Dispatch → Submission → Approval step, skipping dispatch only for an explicit False flag. Actual approval makes the next milestone Approved unless actual-date conflicts require review. Missing plans say Not provided; issues say Check dates.
- Default sorting puts pending targets earliest first, missing targets last, then approved records. Explore allows reverse date order and sorting by ID, product, country or state. Completed/withdrawn states are not silently excluded.
- Power BI report filters and delivered-row limits still apply. Partial deliveries are labelled. Local filters, mode and theme survive resize/data refresh but are not persisted across report reopening or bookmarks.

## Using it in PowerPoint

Presentation mode cleans the visual for the live Power BI add-in or a manual screen capture. It does **not** make this uncertified custom visual eligible for Power BI's native static PowerPoint/PDF export. Microsoft documents this limitation for [PowerPoint export](https://learn.microsoft.com/en-us/power-bi/service-publish-to-powerpoint) and [PDF export](https://learn.microsoft.com/en-us/power-bi/collaborate-share/end-user-pdf). The [live Power BI add-in](https://learn.microsoft.com/en-us/power-bi/collaborate-share/service-power-bi-powerpoint-add-in-view-present) is a separate presentation route.

Size the visual to its final slide space before capturing it. Use the full slide for the 24-record overview; a narrow half-slide panel needs paging to preserve readable text. Explore is available when comparing all three milestones. Presentation mode cannot change the image resolution of PowerPoint's Snapshot feature.

## Development and validation

From the repository root, enter **key-submissions/** and run **node key-submissions.build.cjs**. Install the pinned tools in the generated nested **key-submissions/** directory, then run **node key-demo.cjs**. Keep the sibling **shared/** directory with the source.

The release workflow verifies scope/urgency/filter calculations, the compiled Visual lifecycle, source browser interactions, responsive presentation layouts, TypeScript and the actual packaged runtime. It publishes only after asset validation, through an explicit publish input or versioned publication marker. Demo and test records are fictional; actual tenant import, source relationships and final slide readability require verification in the report.
