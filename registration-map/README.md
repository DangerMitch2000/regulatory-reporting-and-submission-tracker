# Registration Coverage Map 1.5.0

A separate Power BI visual for exploring registration coverage by country and annual submission, approval and renewal activity. Select a country to inspect registrations, or open **Activity** to review actual milestones and upcoming key plans.

[Download the Power BI package](https://github.com/DangerMitch2000/regulatory-reporting-and-submission-tracker/releases/download/registration-map-v1.5.0/registration-coverage-map-1.5.0.0.pbiviz) · [Interactive demo](https://dangermitch2000.github.io/regulatory-reporting-and-submission-tracker/registration-map/preview.html) · [Release notes](RELEASE-NOTES.md)

The demo uses fictional data. This is an uncertified preview, with a separate visual identity from the Regulatory Tracker and other repository visuals. Its world geometry is bundled; the map makes no runtime requests to a map provider and requires no API key.

## Typography

The main title uses **Wallace Sans Light** at weight 300. Body text, map labels, controls, notices, details and copy panels use **Wallace Sans**, matching Site Submission Outlook. Fonts fall back to **Segoe UI**, Arial and sans-serif; the title tries Wallace Sans after Wallace Sans Light. No font files are bundled or downloaded. Wallace Sans must be available in the viewing environment to display it.

## What the map counts

- New visual instances start with business unit **ID** and the registration states **Approved** and **Conditionally Approved**. A country’s colour represents distinct matching registration IDs, with numeric ranges in the legend. Change the unit or state filters to inspect other records.
- **Coverage follows the recorded registration state.** An Approved record with a past end date or future start date stays visible and is flagged for review. It is not silently reclassified. No matching records means none in the delivered and filtered data; it does not establish absence of legal registration or market authorization.
- Duplicate product, site and catalog rows do not multiply registration totals. Combined product/site/business-unit filters must match a real source membership row; the visual does not invent combinations across joined rows.
- Registration country takes priority. Secondary Country is used only when registration country is blank. Conflicting or unrecognized primary countries are withheld from map placement and remain in Review; they are not guessed from a secondary country.
- Registrations without a usable country remain included in the matching registration total, with an unplaced-count notice. Rows without Registration ID are retained in Review, identified by linked IDs where available, and excluded from registration counts. Review counts are entries, including individual source rows missing an ID; they are not additional registrations.
- Review spans all states, while respecting membership, country, expiry and search filters. State or country conflicts are assessed from all delivered rows before interactive filtering, so a filter cannot hide conflicting evidence.

## Import and map fields

1. Download **registration-coverage-map-1.5.0.0.pbiviz**.
2. In Power BI Desktop, use **Visualizations (…) → Import a visual from a file** and select the package. Add **Registration Coverage Map** to a report page.
3. Map **Registration ID**, **Registration country** and **Registration state**. Map Product, Site and Business Unit fields to enable the requested filters. Use the source columns; their source names do not need changing.
4. Add other fields from the table below as available. Date fields must use raw Date/DateTime columns, not automatic Date hierarchies. Use **Don’t summarize** for identifiers.
5. Save and publish the report. Your tenant must allow this custom visual and any optional export capability you want to use.

| Visual field | Source information / use |
| --- | --- |
| RegistrationID | Stable registration record ID or name; required for distinct counts |
| RegistrationCountry | Country on the registration; common names or ISO alpha-2/alpha-3/numeric codes |
| RegistrationState | Recorded registration lifecycle state |
| Product | Product name, used for product filtering and Details |
| ProductID | Optional stable product ID; used if product name is blank |
| ProductFamily | Optional product-family name from the registration/product relationship; shown in the registration list, Details, search and CSV |
| Manufacturer | Legal manufacturer site |
| RegistrationManufacturingSite | Manufacturing site on the registration; both site sources are filterable and distinguished in Details |
| BusinessUnit | Business unit |
| RegistrationStart | Registration start date |
| RegistrationEnd | Registration end date |
| RegistrationNumber | Authorization/registration number, distinct from the record ID |
| Country | Optional secondary country when RegistrationCountry is blank |
| AppID / ROID / SubID | Related application, regulatory objective and submission IDs for Details and search |
| CatalogNumber | Catalog number, preserving its source product association |
| RegistrationHolder | Registration holder |
| RegistrationURL | Optional complete HTTP/HTTPS source URL; opened only on an explicit click |
| KeySubmission | Regulatory Objective **Top ten Key Submissions** source field, with Key Submission / Non-Key Submission values; not limited to ten records |
| ActualSubmission | Actual submission date on the submission; counts distinct SubID records by actual milestone year |
| ActualApproval | Actual approval date on the RO; counts distinct ROID records by actual milestone year |
| ROStatus | Current recorded RO state for context; archived/inactive states do not erase historical actual approvals |
| ROType | Global Regulatory Objective Type (`global_regulatory_objective_type__c`); explicit **Renewal** identifies renewal approvals |
| SubmissionType | Submission Type (`submission_type__rim.name__v`); activity filtering and Details, not a substitute for RO renewal type |
| RegistrationRenewalRequired | Registration renewal-required flag |
| RegistrationRenewalTarget | Registration renewal target date; future work, not evidence that a renewal was completed |
| LatestSubmission | Latest/LBE planned submission date for key submissions without actual submission evidence |
| LatestApproval | Latest/LBE planned RO approval date for key ROs without actual approval evidence |

Use relationships that deliver real registration/product/site memberships. Do not turn on **Show items with no data** to manufacture combinations. This visual receives the rows Power BI supplies; it cannot repair an ambiguous model relationship or recover rows excluded by report filters.

Version 1.5.0 retains all 29 roles and the existing visual identity. If upgrading from a version before 1.2.0, map the ten Activity fields in the table above. No new fields are required for the activity maps themselves. Keep **SubID** and **ROID** mapped: an approval or submission cannot be counted without its own stable ID. A query limited to existing registrations can omit pending submissions; ensure the model delivers those linked records if they should appear in Activity.

## Activity: approvals, renewals and key milestones

**Activity** opens the **Market access & continuity — 2026** presentation view, showing recorded RO approval activity across the six main sites. Choose **Explore** to change the year or metric, filter the data, or switch between **Map** and **Records**. The initial year is explicitly 2026; it does not automatically roll forward in January. Site, product, business-unit, country and search filters apply to activity source memberships. RO type and Submission type add multi-select filters. Registration state and expiry filters are hidden and do not constrain historical activity. Power BI report filters and delivery limits still apply.

- **Submissions:** distinct SubID records with a usable ActualSubmission date in the selected year, up to today.
- **RO approvals:** distinct ROID records with a usable ActualApproval date in the selected year, up to today.
- **Renewals approved:** the subset of those approved ROs whose Global Regulatory Objective Type is **Renewal**. A registration start/end date, submission type, renewal target or current state cannot establish completed renewal.
- **Key submissions / Key approvals:** subsets with an explicit key designation on the linked RO. Do not add these subsets to the overall totals. A key portfolio planned for one year may have actual milestones in another year.
- **Upcoming:** latest/LBE targets for unfinished key submissions and ROs are shown separately from achieved totals. **Renewals due in 90 days** uses distinct registrations with renewal required and a usable target from today through 90 days ahead. Upcoming work is relative to today, independent of the historical reporting year.

Unmapped inputs show **Not mapped**, rather than a false zero. Missing IDs/dates and invalid, conflicting or future actual evidence remain available for review. Canonical date/type/key evidence is resolved across all delivered rows before interactive filters. Duplicate product, catalog, registration and submission joins cannot inflate RO counts. Multiple child submissions can legitimately count as separate submissions, while their shared RO counts as one approval.

In Activity, **Country** is the application's lead-market country; RegistrationCountry is used only when Country is blank. Coverage continues to use registration country first. Filters must match the same source membership row; neither view infers links across unrelated rows. Approval activity describes recorded regulatory milestones, not proven commercial sales, supply or uninterrupted market access.

## EU and WHO on every map

Coverage, By site, Site overview and Activity use the same **EU** and **WHO** map callouts. Choose a callout to inspect its matching records; copy and CSV respect that group, site and the current filters. Mini maps, touch screens and narrow maps give callouts their own row below the geography so they cannot block countries. Larger maps keep the EU label above its guide when there is room. Coverage counts distinct registrations. Activity counts the selected actual milestone in the selected year.

Maps with matching EU records show a solid outline with shared internal borders removed. Small maps use a simpler outline, preserving each member's main landmass; larger maps and zoomed views show more detail. In Activity, the outline and its connecting line match the site's colour. Other modes keep a neutral guide, and high contrast uses the host palette. This geographic guide leaves national fills and country click targets unchanged. It does not create 27 national approvals or add countries to the count. The guide uses the 27-member EU footprint verified for 2026 ([official EU country list](https://european-union.europa.eu/principles-countries-history/eu-countries_en)); the same current footprint is used for other reporting years. WHO appears as a global callout without colouring the world. Zero groups stay subtle and do not draw an EU outline.

These are subsets of the headline metric, not additional records. A single RO linked to a national country, EU and WHO counts once overall and once in each relevant Activity group. Shared sites can overlap. Group counts never increase the geographic **Countries** total. Overall groups include Other and Unassigned site memberships. Missing field mappings show Not mapped rather than a false zero.

EU/WHO matching uses explicit source labels, including **European Union (EU - Multicountry)** and **WHO (Multi-country)**. It does not infer a CE certificate, WHO prequalification or authorization in any country from that label. WHO explains that its prequalification listing does not establish national regulatory approval ([WHO guidance](https://extranet.who.int/prequal/vitro-diagnostics/prequalified-vitro-diagnostics)). Coverage reports delivered registration evidence; Activity reports recorded milestones.

Recognised EU/WHO records are grouped in all four views rather than reported as geographic mapping failures. Coverage retains its global registration-country checks: synonyms of one group agree, while conflicting country/group evidence remains unplaced and reviewable. Registration Country takes precedence over fallback Country. Activity retains its separate application-country precedence. Country filter selections are remembered separately for Activity and the Coverage views, so switching modes cannot leave an invisible incompatible group filter.

## Country names and unplaced records

Coverage and Activity share explicit country-name aliases, including the longer source labels for South Korea, Bolivia and Myanmar/Burma, the “(the)” forms for the Philippines, UAE and Dominican Republic, and the fully named DRC labels. They also recognise **Russian Federation (the)/Russia**, **Northern Mariana Islands (the)** and the historical country label **Macedonia**, displayed as North Macedonia. New source labels include **Cape Verde Islands**, **Cook Islands (the) (NZ)**, **Iran (Islamic Republic of)**, **Tanzania, the United Republic of**, **Lao People's Democratic Republic (the)/Laos** (straight or curly apostrophe), and **Czechia/Czech Republic**. Cook Islands resolves to its own feature, not New Zealand. Matching is exact after case and whitespace normalization; the map does not guess from partial names.

Unplaced records remain included in activity totals. Blank, unknown and ambiguous country values, unsupported country groups, and locations without a map area stay inspectable. **Zanzibar** and **Tokelau (NZ)** have no separate feature in the bundled map and are not reassigned to an entire parent country. A blank site is a separate issue and does not prevent a recognised country from being placed.

## Market access and continuity slide

The presentation view gives the six maps most of the available space. It leads with recorded RO approvals, renewals approved (a subset of approvals), and distinct countries with mapped approval activity. Site colours match the existing site overview. These are annual **activity** maps, not a map of the total registration portfolio or newly opened markets. Existing Coverage modes remain available through Explore.

- Size the visual to the full slide space; the six maps are designed to fit at 1280 × 720 and 1920 × 1080. Narrow views stack the maps so labels remain readable.
- Select a site or coloured country to inspect its counted IDs, actual dates and associated products. **Back to maps** returns to the presentation. Copy and CSV use the selected site/country records, not the unfiltered portfolio.
- RO approvals, submissions, renewals and key milestones use their own actual-date evidence and the selected year. Planned/LBE dates remain in Records and do not colour achieved-activity maps.
- A record can be associated with multiple sites and countries. It counts once in each relevant panel/country, while the overall headline counts it once. Do not add site totals or add renewals/key subsets to overall approvals.
- Only a delivered site/country pairing can colour a country. A record linked to ABO in France and ADK in Germany cannot create ABO activity in Germany. Blank site evidence for Germany is not filled using that record's French site.
- Other sites, Unassigned site associations and activity that cannot be placed on a country remain accessible. A missing site or country field mapping is labelled **Not mapped**, rather than displayed as zero activity.

For the executive slide, describe the figures as **recorded approvals and renewals supporting market access and continuity**. A count of renewals approved is evidence of regulatory work completed; it does not by itself establish uninterrupted supply or sales. The clean view is suitable for the live Power BI add-in or a screen capture; it does not change the visual's native export eligibility.

## Map views

- **Coverage** opens by default and colours countries by their distinct matching registration count.
- **By site** uses a clickable colour legend to focus the map, counts and registration list on one site.
- **Site overview** shows six maps in a responsive grid, with distinct country and registration counts for each site. Select a coloured country in a panel to inspect that site's registrations. The overview opens with compact controls, larger site names and counts, and the side list hidden to give the maps more room. **Filters** opens the search and filtering controls; collapsing them keeps the selected filters applied. The reporting scope stays visible. Selecting a country opens its registration list.

The six main sites are **ABO, ADJ, ADK, AJG, ARDG and SCR (Scarborough)**. The SCR panel uses the source value **Abbott Diagnostics Scarborough, Inc.** A separate raw source value of SCR is not silently merged into that site. **Other** keeps non-main source sites available; **Unassigned** includes records with no usable site in their matching memberships. Map either Legal manufacturer or Registration manufacturing site to enable site views.

Each registration is counted once per site. Shared registrations and countries can appear in more than one panel, so site totals must not be added together. The overview's **Overall** summary counts remain distinct across all matching records, including Other and Unassigned memberships; they are not the sum of the six panels. Existing filters still apply, and a site selection must match the same source membership row as the product and business-unit filters. Conflicting country or state evidence stays flagged for review.

## Interactions

- The **Site** column shows sites from the matching source memberships. Legal-manufacturer and registration-site evidence remain distinct in Details. Blank sites show **Not recorded**; the visual does not assign a site from another record.
- Select any registration-list heading—**Registration**, **Site**, **Product families**, **State** or **End date**—to sort ascending, then select it again to reverse the order. Sorting covers the entire filtered list before pagination. Undated, invalid and beyond-2100 end dates stay after usable dates.
- The map takes more of the desktop width by default. **Widen list** gives the registration columns more room; **Hide list** gives the map the full width and **Show list** restores it. Narrow visuals stack the list below the map. Layout changes keep the current filters, country and registration selection.
- Select a country on the map or in the country table to list its registrations. The **Product families** column shows distinct families linked to each registration within the current product, site, business-unit and search filters. It uses up to two lines; hover for the full text or click the registration ID for full Details. Blank or unmapped families show **Not recorded**. Duplicate family memberships do not increase registration counts.
- Search IDs, registration numbers, products, product families, catalog numbers or countries. Filters support multiple selections and searchable choice lists. **All business units** removes the ID restriction; **Reset filters** clears the unit restriction and restores the default approved states.
- Summary counts open their relevant list. **Expiring · 90 days** applies that expiry filter. **Needs review** opens the review list across all states.
- Use **Copy IDs** or **CSV** for the whole filtered list, not only the visible page. If the host blocks clipboard/export, selectable text is provided. CSV protects formula-like values and includes product/catalog associations.
- Use +/−, **World**, dragging, or Ctrl+wheel to move around the map. Tiny-country targets and the country table make small jurisdictions accessible. Country shapes also support keyboard focus and Enter/Space.
- Dark and Light themes, high-contrast support and responsive layouts are included. At narrow sizes, the registration list moves below the map. Controls retain readable text rather than shrinking indefinitely.

Local map selections affect this visual only; they do not cross-filter other report visuals. Power BI’s own report filters still feed the visual. Local filters and zoom survive resize/data refresh but are not saved in bookmarks or across reopening. An ID or other unit selection remains visible through empty and partial deliveries, including mapped data with no matching unit. A nonempty delivery without a Business Unit field mapping falls back to All so its records remain accessible.

## Dates and loading

Expiry uses calendar days: **Next 90 days** includes today through today + 90 days; **Past end date** excludes today. Invalid/conflicting dates and end years beyond 2100 are excluded from expiry calculations. Far-future source dates are retained in Details as placeholders for review, without asserting that a registration never expires. Missing/sentinel end dates appear under **Missing / beyond 2100**; invalid or conflicting dates are highlighted in Review.

Displayed dates use **DD MMM YYYY**. ISO source dates and Date objects are supported; ambiguous localized text and numeric Excel serials should be converted in the model. The source’s written calendar day is used for ISO timestamps; raw source evidence remains available.

Windowed Power BI data delivery is supported. Loading or host limits show an explicit partial-data notice; totals reflect loaded rows only. Resize does not refetch data. Filters and Details are computed locally after data has been delivered. Model query time and network refresh are separate from visual rendering time.

## Development

From the repository root, first run `cd registration-map`. Run `node build.cjs`, install dependencies in `powerbi/`, and run `node prepare-preview.cjs`. Verification commands: `node --test logic-test.mjs`, `node activity-test.mjs`, `node activity-map-test.mjs`, `node registration-list-test.mjs`, `node site-view-test.mjs`, `node geography-test.cjs`, `node host-test.cjs`, `node browser-test.cjs` and `node host-browser-test.cjs`. The release workflow also typechecks, builds and inspects the packaged visual; publishing requires a manual run with **publish** enabled or the explicit versioned publication marker on a main-branch commit. Synthetic tests do not substitute for testing the report’s actual source model and tenant configuration.

See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) for pinned Natural Earth geometry and public-domain provenance. Boundaries follow that dataset’s published cartographic view; country colouring reflects supplied records.
