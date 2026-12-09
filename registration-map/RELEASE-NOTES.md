# Registration Coverage Map 1.5.0

- Uses consistent clickable EU and WHO callouts in Coverage, By site, Site overview and Activity.
- Replaces the fragmented dashed EU member borders with a solid boundary derived by dissolving shared borders. Country fills and national drilldowns remain intact.
- Uses a simpler EU guide at small map sizes and each site's own colour for Activity outlines and connecting lines.
- Keeps mini-map, touch and narrow-screen callouts in a separate row below the map, preserving country tap targets.
- Recognises the supplied Cape Verde, Cook Islands, Iran, Tanzania, Laos and Czechia labels across all four modes without changing country geometry or inflating totals.
- Adds distinct EU/WHO registration groups to Coverage views, using the same filters and canonical country checks as their registration totals. Recognised groups leave Unplaced; conflicting source evidence still needs review.
- Keeps geographic country counts separate from grouped records. Shared registrations and activities count once overall.
- Remembers Country selections separately for Activity and Coverage so their different source-country rules do not leave stale filters when switching views.
- Retains the existing visual identity and all 29 field roles. No remapping is required when upgrading from 1.4.0.

Import **registration-coverage-map-1.5.0.0.pbiviz**, replacing the existing map.

# Registration Coverage Map 1.4.0

- Adds clickable EU and WHO activity counts inside each site map and overall. Sites with EU activity also outline the 27 EU member-country shapes; this grouped-activity guide leaves national fills and counts unchanged.
- Group drilldowns preserve the selected actual milestone, year, filters and exact site/group membership. Shared national, EU and WHO records count only once in the overall total.
- Recognised EU/WHO activity moves out of Unplaced while remaining separate from geographic country counts. Other sites and Unassigned memberships remain accessible.
- Recognises additional exact source country labels for Russia, Northern Mariana Islands and the historical Macedonia label. Country shapes and identities are unchanged.
- Retains all 29 fields and the existing visual identity; no remapping is required.

Import **registration-coverage-map-1.4.0.0.pbiviz**, replacing the existing map, and select **Activity**.

## Registration Coverage Map 1.3.1

- Recognises additional exact source country names, including South Korea, Bolivia, Myanmar/Burma, Democratic Republic of the Congo, Philippines, UAE and Dominican Republic.
- Applies the same country aliases in Coverage and Activity, including the six site maps, filters and record drilldowns. Distinct submission, RO and registration totals are unchanged.
- Keeps WHO/EU multi-country values and jurisdictions without a separate country shape available as Unplaced; these are not expanded into unsupported country coverage. Ambiguous names such as Korea or Congo still require review.
- Retains all 29 fields and the existing visual identity. No remapping is required.

Import **registration-coverage-map-1.3.1.0.pbiviz**, replacing the existing map.

## Registration Coverage Map 1.3.0

- Adds a presentation view for **Market access & continuity — 2026**, with six site activity maps and a compact summary of recorded approvals and renewals.
- Opens Activity on 2026 RO approvals. Explore provides alternative years, submissions, renewals and key milestones alongside filters and record lists.
- Selecting a country or site opens the actual records behind its count. Site/country memberships stay paired; linked rows cannot invent activity in another market.
- Keeps Other, Unassigned and unplaced-country activity accessible. Shared activities can appear in more than one site or country; overall totals remain distinct.
- Retains all 29 fields and the existing visual identity. No additional mapping is required beyond the Activity fields introduced in 1.2.0.

Import **registration-coverage-map-1.3.0.0.pbiviz**, replacing the existing map, and select **Activity** for the slide view. The demo uses fictional data; this remains an uncertified preview.

## Registration Coverage Map 1.2.0

- Adds an **Activity** view for annual distinct submissions, RO approvals, renewals approved and key milestones.
- Uses explicit **Global Regulatory Objective Type = Renewal** and the RO's actual approval date for completed renewals.
- Adds ten optional field roles, including key flag, actual/LBE dates, RO state/type, submission type and registration renewal planning.
- Keeps upcoming plans separate from completed activity, exposes underlying records and marks unmapped inputs without inventing zero totals.
- Preserves all existing field roles, the visual identity, Coverage as the default and the six-site map layouts.

Import **registration-coverage-map-1.2.0.0.pbiviz** to replace the existing map, then add the new fields using the README mapping table. Existing registrations remain usable without those optional fields. The demo uses fictional data; this remains an uncertified preview.

## Registration Coverage Map 1.1.1

- Gives the six-site overview more map space with a compact header and collapsible filters.
- Enlarges site names and counts for easier reading in presentations.
- Keeps empty countries inactive in the site overview to improve touch selection of neighbouring countries with coverage.
- Labels overall totals separately from each site's figures, while keeping Other and Unassigned records accessible.
- Preserves selected filters, distinct counts, country drill-down and the existing Coverage and By site modes.

Import **registration-coverage-map-1.1.1.0.pbiviz** to replace the existing map. No new field mapping is required. The demo uses fictional data; this remains an uncertified preview.

## Registration Coverage Map 1.1.0

- Adds **By site**, with a clickable six-site colour legend and site-scoped registrations.
- Adds **Site overview**, with six responsive world maps and distinct country/registration counts.
- Keeps shared coverage visible in every relevant site panel without adding overlapping totals together.
- Keeps Other and Unassigned memberships accessible, and distinguishes missing site mappings from zero coverage.
- Synchronizes filter checkboxes immediately after Reset or clearing a filter, including quick menu reopening.
- Preserves Coverage as the default, existing filters, sortable registration columns, map/list sizing, all 19 field roles and the existing visual identity.

Import **registration-coverage-map-1.1.0.0.pbiviz** to replace the existing map. No new field mapping is required when either existing site field is already mapped. The demo uses fictional data; this remains an uncertified preview.

## Registration Coverage Map 1.0.4

- Adds a **Site** column to the registration list, using existing mapped site fields.
- Makes all five registration-list columns sortable in both directions across the complete filtered list.
- Gives the map more desktop space, with controls to widen or hide the list.
- Keeps readable table text, source site distinctions and existing country, filter and registration selections.
- Preserves all 19 field roles, the visual identity and distinct registration counts.

Import **registration-coverage-map-1.0.4.0.pbiviz** to replace the existing map. No new field mapping is required. The demo uses fictional data; this remains an uncertified preview.

## Registration Coverage Map 1.0.3

Adds product families to the registration list shown when a country is selected.

- New optional **Product family** field mapping. Existing required mappings and the visual identity stay unchanged.
- The **Product families** column shows distinct families from matching source memberships, with up to two lines and full names on hover and in Details.
- Product families are searchable and included in CSV exports. Blank or unmapped values show **Not recorded**.
- Registration counts remain distinct by Registration ID; repeated family, product and catalog rows do not multiply them.

Import this package to replace the existing map, then map your product-family source column to **Product family**. The demo uses fictional data. This remains an uncertified preview.
