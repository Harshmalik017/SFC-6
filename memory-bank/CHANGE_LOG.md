# Change log

## State factsheet removal
- Removed the State factsheet from Home and Reports: State summary loader/service/API route, State level and roll-up tables, State formats and location-count helper.
- Removed the "Factsheet formats" heading and the "What the forms cover" table from Reports.

## Factsheet cleanup and loading
- Removed verified-unused scope helpers, types, exports, KPI/check metadata, superseded template generators and unreachable factsheet presentation options.
- Centralized comparison years while retaining documented APIs, compatibility routes, blank layouts, calculations, fonts and PDF rendering.
- Added shared full-screen circular loading for navigation, Rural/Urban switching, format/form/indicator previews and PDF generation.
- Kept cancellable requests, error/retry, reduced motion and focus restoration; prevented duplicate PDF actions and ensured cached generation paints a busy state.

## Route cleanup
- Removed About, Geography and the standalone Formats redirect, including their menu links and route-specific documentation.
- Factsheet format browsing and downloads remain available within Reports.
- Expected department failures keep visitor notices and warning-level diagnostics without triggering development error overlays.

## Public language
- Simplified application-owned portal, validation, record-check and shared PDF-note wording for non-technical users.
- Removed Reports API branding/metric and the public Geography backend-requirements section; requirements remain in API documentation.
- Preserved controls, downloads, calculations, error codes/statuses, official source labels and meaningful data limitations.

## Report downloads
- Removed CSV and Excel downloads (and the shared CSV export helper); the API form table keeps JSON download only.

## Source and API organization
- Moved the application into `src` with route, shared UI, feature, API and domain boundaries.
- Replaced root/statewide directory discovery with scoped single-page location requests.
- Moved initial factsheet loading to server services; retained client interaction and lazy exports.
- Reconnected API report filtering, paging, languages, quality checks and CSV/Excel/JSON downloads.
- Separated blank form inspection from live submissions; removed demo-value presentation.
- Removed local location masters, generated public directories, sample catalogs, unused legacy adapters/generators, unused imagery and chart/XLSX dependencies.
- Retained value-free server-only layout compatibility definitions pending a guaranteed API schema contract.

## Reliability and UI
- Added validated environment/query/error boundaries, bounded cache/request budgets and cancellation.
- Centralized dialogs, status notices, downloads, icons and factsheet sections.
- Improved keyboard navigation, focus, headings, scroll regions, responsive controls and reduced-motion behavior.
- Preserved the PDF rendering engine, Hind fonts/Indic shaping and all seven formats.
- Updated the framework/runtime dependencies and introduced functional lint/type/test/build CI.

## Documentation
- Replaced stale specifications and raw memory-bank JSON with concise current core/module guides.
- Historical source and old documentation remain in Git history, not in the active context bank.
