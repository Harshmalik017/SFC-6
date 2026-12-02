# Factsheets
Owner: `src/features/factsheets`.

Canonical route `/factsheet/[entityType]/[entityId]`; district and legacy hierarchy routes remain entry points.

The server loads exact-ID data or a selected district/type. Curated form requirements include calculation dependencies; no unrelated statewide directory is fetched.

Rural District = one ZP's own accounts. Urban District = gross comparable NN totals grouped by API body type, including unclassified. Preserve coverage, money normalization and ratio-of-paired-component totals.

The factsheet shows each indicator in exactly one representation: number units as cards (a total card plus part cards with a share-of-total ring, three per row), year-wise units as full-width tables with arrows and change on the previous year, and Yes / No answers as full-width year tables (green Yes, red No). Cards/sections are built by `summary-model.ts` and rendered by `components/factsheet-summary.tsx`; there is no "at a glance" overview. `demo.ts` fills deterministic illustrative values for layout testing only (`?demo=1` on `/factsheet/...` and `/district/...`, a toggle in format dialogs, a button on the State summary); demo is never mixed with API data. Blank layouts are generated from `form-schemas.json` by `templates.ts` (no saved layout snapshots). `presentation.ts` supplies shared metric/series definitions to the four-page PDF, which keeps its chart-based layout. Missing forms/fields are explicit, not sample-filled outside demo mode. Gram Panchayat Form 1 shows whole sections (2011 population, land, education, health, sanitation) as cards and loans/repayments as a year table; Form 3 shows all returned rows. Percentages never combine Forms 3 and 4 (`splitCalculated` in `indicators.ts`). Every section has a "View Form" button that opens its source forms (blank schema from `form-schemas.json`, the API document's samples, when the live API is unavailable); the form view turns per-year rows ("… – 2020-21") into year columns (`pivotYearRows`). Form 1 audit rows form the Audit section and handpump/street-light rows the Infrastructure section (`reclassify.ts`). Child lists are requested only when expanded.

Rural/Urban query changes use a transition-owned full-screen circular loader; other route navigation uses the App Router loading boundary. PDF generation uses the same overlay above an open preview, rejects duplicate actions and yields painted busy frames before synchronous rendering. Errors clear the busy state and retain the existing notice/retry behavior; generation is not falsely cancellable.

Comparison years are shared with tier summaries through `lib/domain/years`. The factsheet model resolves tables, without unused KPI/check metadata, duplicate template generators or unreachable shell options.

Keep five-year comparisons, source periods for snapshots, source units, zero/null/omitted distinctions and positive ratio denominators.
Public Data Notes and shared PDF notes use plain language for incomplete totals, excluded form layouts and approval/revision limits. Preserve calculation and reporting-denominator context.

Keep the legacy five-year span plus every supplied annual period, source periods for snapshots, source units, zero/null/omitted distinctions and positive ratio denominators. NN expenditure years come from row context; date snapshots are not annual trends.

State finance loads only through the explicit Load State summary action. The dedicated service scans selected finance forms, accumulates unrounded same-tier amounts and paired ratio components, and preserves classification/coverage. It has a 60-page/90-second budget, paced requests, one shared in-flight scan and credential-scoped bounded caching. Failed/oversized scans publish no partial aggregate; a backend State summary is required beyond these limits. Returned bodies are not a certified eligible-body census; never sum tiers as consolidated finances.

Factsheet downloads use the same cards/bar/donut/trend/table design, independent of category visibility, in at most four A4 pages. The PDF states how many indicators fit; all current factsheet values remain visible on screen, with calculation definitions available alongside them. Donuts require nonnegative disjoint known components within a positive reported total; partial aggregate reporting cohorts are not treated as valid composition. The full-table PDF renderer remains available internally for existing form-level compatibility tests.
See [Design](../DESIGN.md), [Testing](../TESTING.md) and [Formats](factsheet-formats.md).
