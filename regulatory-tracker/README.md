# Regulatory Tracker 1.19.0

[Power BI package](https://github.com/DangerMitch2000/regulatory-reporting-and-submission-tracker/releases/download/v1.19.0/regulatory-tracker-1.19.0.0.pbiviz) · [Interactive demo](https://dangermitch2000.github.io/regulatory-reporting-and-submission-tracker/) · [All visuals](../README.md)

Explore linked **Change ID → Event → Application → RO → Submission → Registration** records, their workflow dates and source evidence. Public demo records are fictional.

## Planning view — version 1.19.0

New instances open on the 10-year window centred on today: five years back and five years forward. This is a viewport, not a year filter: records outside the window remain available through pan, Year, Today and Fit all. Refresh and resize retain a chosen window. Calendar mode reopens on that 10-year window; Today retains its centred 90-day shortcut.

Applications with a canonical Inactive AppStatus are hidden initially. Include inactive apps restores them and stays synchronized with Application state. Missing, unknown and conflicting states and records with no application ID remain reviewable. Reset filters shows all states and business units. Choices last within the mounted instance; reopening starts with Business Unit ID and inactive applications excluded. RO and submission states remain independent.

Related items in Details shows delivered Change ID, Event, Application, RO, Submission and Registration links. Colours represent each record’s own state. Missing links remain unconnected; Change–Event links require the tracker’s existing matching QMS evidence. Select a node to highlight its delivered path, then use Open details or Open record. The diagram does not create milestones or inferred relationships.

## Typography

Text, chart labels, filters and Details use **Wallace Sans**; the main title uses **Wallace Sans Light** at weight 300. Canvas text measurements use the same font family as the timeline so compact labels remain aligned. Fonts are taken from the viewer's device, with Segoe UI, Arial and sans-serif fallbacks. No font files are bundled or downloaded.

## Install and map

Import the package through **Visualizations (…) → Import a visual from a file** in Power BI Desktop. For an upgrade, replace the existing package and keep the existing visual instance; version 1.19.0 retains the visual ID and field roles.

Map your source identifiers to `ChangeID`, `EventName`, `AppID`, `ROID`, `SubID` and `RegistrationID` where available. Map states separately for each record type. Dispatch, submission and approval each support Original, Latest and Actual dates. Use Date/DateTime columns rather than date hierarchies, with no summarization.

Optional fields cover sites, products, countries, business units, dispatch requirements, registration validity and renewal, catalog numbers, assessment responses and record URLs. See the [complete mapping reference](../docs/history/pre-cleanup-readme.md#five-optional-field-mappings) and the subsequent versioned field tables. The exact supported role list is maintained in [the project generator](powerbi-visual.build.cjs).

## Current behaviour

- New instances open with **Business Unit = ID**. Clear the Business Unit selection or use **Reset filters** for All; selections survive refresh, resizing and grouping changes in the current instance.
- Empty or partial deliveries keep the selection. Mapped data with no ID records shows an empty chart with ID still selected. A nonempty delivery without a `BusinessUnit` mapping falls back to All so its records remain accessible.
- The timeline opens on the **10-year window centred on today: five years back and five years forward** without filtering its records. **Today** returns to the centred 90-day window. **Fit all** uses workflow dates and excludes long registration-validity periods.
- Names open Details; parent bars and plus/minus controls expand children. Linked-record counts reveal the corresponding records.
- Columns can be resized. Products and sites stay compact, while hover and Details show full values.
- Full dates use `DD MMM YYYY`; the timeline axis keeps shorter labels.
- Estimated LM preparation ends at a valid actual dispatch date, falling back to valid planned dates only when actual dispatch is absent. It remains an estimate, not a recorded preparation start.
- Dark/Light themes, copyable IDs and data-quality review remain available. Missing or conflicting evidence is retained for review.

For detailed rules and previous changes, see the [changelog](CHANGELOG.md), [release notes](RELEASE-NOTES.md) and [archived guide](../docs/history/pre-cleanup-readme.md). Historical Deneb material is retained separately in [POWER-BI-DETAILS.md](POWER-BI-DETAILS.md).

## Build and verify

From the repository root, using Node 22:

```sh
cd regulatory-tracker
node powerbi-visual.build.cjs
node powerbi-visual.verify.cjs
cd powerbi-visual
npm install
npx tsc --noEmit
npm test
npm run package -- --no-stats
```

The generated project is `regulatory-tracker/powerbi-visual/`. The [workflow](../.github/workflows/powerbi-visual.yml) defines the complete unit, host and browser checks. See [development guidance](../docs/development.md) before publishing a release.
