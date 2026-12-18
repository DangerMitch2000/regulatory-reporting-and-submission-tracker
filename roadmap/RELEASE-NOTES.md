# Roadmap 1.6.0

Roadmap now opens in **Executive**, with a larger monthly chart, three compact status counts and percentages, site summaries and a concise progress/next-year panel. Business unit still defaults to **ID**, the theme to **Dark**, and the year to the current calendar year. Choose Light for the white presentation layout. Wallace Sans and Wallace Sans Light remain the font choices, with local fallbacks and no embedded or downloaded font files.

The executive chart uses one consistent set of distinct submissions across the headline, bars, site totals and drilldowns:

- **LBE planned dispatch month/year**, with no fallback to the initial plan.
- **Six main sites:** ABO, ADJ, ADK, AJG, ARDG and SCR. The exact source name Abbott Diagnostics Scarborough, Inc. also maps to SCR. Other, blank and unresolved multi-site records remain available in the operational views.
- **Completed** in green means a recorded actual dispatch on or before the as-of date, including dispatches completed after plan. It is not an on-time measure.
- **Late – In Progress** in orange starts on day eight after LBE when dispatch is unconfirmed; **In Progress** in blue covers the preceding seven-day allowance and future plans.
- Missing/invalid LBE, future or conflicting actual dates and contradictory completion evidence remain in Review. Explicit dispatch-not-required records are excluded; no completion date is inferred.

The dotted **year average** is the full filtered annual chart total divided by twelve, including zero months. Month, category, site and annual-total selections open the corresponding searchable, sortable records. Executive's Site selector combines the recognised SCR aliases; Executive and the operational views remember their own Site selections.

Screenshot mode keeps the selected theme and scope, and fits the executive chart, narrative and sites into a presentation layout without the removed slogan text. Choose the theme before entry; Escape or Exit screenshot mode returns to the controls.

**Overview and Status review retain their existing operational rules**, including actual-first month allocation, Unconfirmed, optional inference and broader site coverage. Their totals may differ from the executive LBE cohort. The visual GUID and all eleven field mappings are unchanged. Import **roadmap-2026-1.6.0.0.pbiviz** to replace the current Roadmap; see **ROADMAP-INSTALL.md** for detailed scope and counting rules.

New executive logic and browser checks cover LBE boundaries, evidence review, site/count reconciliation, annual averages and responsive source/packaged rendering alongside the existing operational regressions. Ordinary pushes build and test; publication requires a manual publish run or the exact **[publish roadmap-v1.6.0]** commit marker. Target-tenant Power BI import remains a separate verification step.
