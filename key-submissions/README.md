# Key Submissions 1.5.0

**Executive** groups key submissions by lead product and market. A label such as **Canada ×3** represents three distinct submissions. Select it to choose a record, then open its dates, country, site, full products and linked regulatory objectives. A single submission opens directly.

[Download the Power BI package](https://github.com/DangerMitch2000/regulatory-reporting-and-submission-tracker/releases/download/key-submissions-2026-v1.5.0/key-submissions-2026-1.5.0.0.pbiviz) · [Fictional demo](https://dangermitch2000.github.io/regulatory-reporting-and-submission-tracker/key-preview.html) · [Sample panel with fictional data](https://github.com/DangerMitch2000/regulatory-reporting-and-submission-tracker/releases/download/key-submissions-2026-v1.5.0/key-executive-panel.png)

## Right-hand slide panel

- Start with a **600 × 660 pixel** visual. Move the pointer off the title before capture. The 24-submission, seven-group example was also tested at 470 × 520 and 720 × 780 in both themes. Wallace Sans Light and Wallace Sans use Segoe UI or Arial as fallbacks.
- Hover over the heading or press Tab for **Cards** and **Explore**. Both views offer an **Executive** button to return. Escape closes a record or market selection and restores focus to its label.
- Full names have priority. Crowded rows can switch to three-letter codes and larger portfolios can scroll. Hover over a label to see source names or select it for details.
- The existing **ID / 2026** selection still determines which submissions qualify. Approval milestones can fall in later years. Use **Reset view** in Explore to clear local filters. The headline, groups and quarter counts follow the same selected submission IDs, including any attention filter. Power BI report filters still apply.

## Reading the summary

| Colour | What counts |
| --- | --- |
| Teal | A submission with a recorded approval and no conflicting actual dates. A year is shown when all those approvals share one year. |
| Blue | Approval is the next milestone and the latest target falls in 2027. The bottom strip counts these targets by calendar quarter. |
| Violet | Approval is next and the target falls outside 2027. The target year appears when these records share one year. |
| Bronze | Dispatch is the next milestone. |
| Gold | Submission is the next milestone. |
| Slate | A date conflict needs review or a pending approval lacks a usable target. |

These figures count submissions. Distinct regulatory objective approvals are a separate measure. Only actual approval dates establish recorded approvals.

**Quarterly highlight.** When space permits, the panel highlights a market with at least two submissions and at least two-thirds of all approval targets in a 2027 quarter. The largest share wins, then the greater number of submissions and then the earlier quarter. Unknown and multiple markets stay in the denominator. The highlight disappears if no market qualifies or the available space would obscure records.

**Products.** Each submission uses the first nonblank product in the sorted list, as in Cards. Recognisable lead names are shortened for group labels. The spelling variant “Detrmine” displays as “Determine” in this summary. The underlying data remains unchanged. This display convention uses product names rather than a formal product-family mapping.

**Markets.** National markets are counted once across the filtered records using the offline country code list. The visual combines distinct submissions only for the same lead product group, recognised national market, milestone, status category and known milestone year. EU and WHO group labels stay separate and outside the market count. A label marked +N has multiple associated markets, a dash indicates no recorded market and a question mark indicates an unrecognised label. Multiple associations never split one submission into several records.

## Cards and Explore

- **Cards** shows 24 records in three columns of eight at about **1200 × 760 pixels**. Each card includes product, country, site and the next milestone. Small panels page through records to keep text readable.
- **Explore** includes search, filters, sorting, theme selection, milestone dates and checks. Choose **Presentation** to open Cards or **Executive** to return to the summary.
- Select a record in Cards or Explore for its dates, products and linked ROs. Close or press Escape to return.
- The visual suppresses the generated field-name title. A report author can turn off a separate manual title in the Power BI formatting pane.

## Cards and Explore summary

The summary counts distinct submissions after the dispatch requirement, search and dimension/stage filters. Attention filtering narrows the list without changing those summary counts, so the selected subset can be compared with its scope.

- **Key submissions:** all matching in-scope submissions.
- **Overdue:** the next incomplete Dispatch, Submission or Approval has a usable target before the reference date.
- **Due in 30 days:** that target is on the reference date or within the following 30 calendar days.
- **Approved:** an actual approval is recorded and the next milestone is Approved. A record requiring actual-date review is not counted as approved in this summary.

The reference is **yesterday in the viewer's local calendar**, not a source refresh timestamp. Missing targets do not imply overdue work. The separate review filter includes date issues, conflicting/invalid dispatch flags and missing next targets; it can overlap other categories. Recorded states are displayed, but do not manufacture actual milestone dates.

## Import and field mappings

Import **key-submissions-2026-1.5.0.0.pbiviz** through **Visualizations → Import a visual from a file**, replacing the existing Key Submissions visual. Its identity and all 16 field roles are retained; no new mapping is required.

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

Executive and Cards prepare the visual for the live Power BI add-in or a manual screen capture. This does **not** make this uncertified custom visual eligible for Power BI's native static PowerPoint/PDF export. Microsoft documents this limitation for [PowerPoint export](https://learn.microsoft.com/en-us/power-bi/service-publish-to-powerpoint) and [PDF export](https://learn.microsoft.com/en-us/power-bi/collaborate-share/end-user-pdf). The [live Power BI add-in](https://learn.microsoft.com/en-us/power-bi/collaborate-share/service-power-bi-powerpoint-add-in-view-present) is a separate presentation route.

Use Executive for a section opener and Cards for the full list. Capture at the final aspect ratio and avoid stretching the image in PowerPoint.

## Development and validation

From the repository root, enter **key-submissions/** and run **node key-submissions.build.cjs**. Install the pinned tools in the generated nested **key-submissions/** directory, then run **node key-demo.cjs**. Keep the sibling **shared/** directory with the source.

The release workflow verifies scope/urgency/filter calculations, the compiled Visual lifecycle, source browser interactions, responsive presentation layouts, TypeScript and the actual packaged runtime. It publishes only after asset validation, through an explicit publish input or versioned publication marker. Demo and test records are fictional; actual tenant import, source relationships and final slide readability require verification in the report.
