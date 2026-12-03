# Testing

## Commands
```text
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Node 22.13+ is required; CI uses Node 24. Node's test runner remains the logic/PDF runner. Tests use the shared TypeScript loader and sanitized contract fixtures; no department token is needed.

To avoid a running server's `.next`, set `NEXT_BUILD_DIR=.next-check` for a coordinated validation build/start. Do not stop unrelated processes or overwrite another server's output.

## Required regressions
- Exact canonical type/ID requests; no global directory or unrelated type/district reads.
- Single-page directory/report browsing; no automatic cursor drain.
- Query/response/error validation; duplicate IDs/cursors; cancellation, scope and cache behavior.
- Positive/zero/missing/not-applicable values; source-year context; normalized money; paired-body ratios.
- Rural District = ZP own accounts; NN grouping retains unclassified bodies and explicit coverage.
- All 49 contract form shapes, selected indicators, seven formats and bilingual PDF rendering.
- PDF source/calculation cards, wide-column panels, portrait bounds, headers/footers, font coverage and Indic shaping.
- Server-rendered route loading visibility, accessible circular status and cancellable versus non-cancellable dialog actions.
- Summary metric/series parity; extra years and row-context years; grouped dimensions and snapshots; zero/missing/coverage parsing; all seven blank/populated summary PDFs with Hind fonts, complete indicator inclusion and readable automatic A4 pagination. Check bilingual form headings and category-aware two-decimal monetary display/export.
- Explicit State scan pagination, raw precision, paired ratios, duplicates, incompatible schemas, failed later pages and unclassified bodies. Existing selected-scope pagination guards remain unchanged.
- JSON fidelity of selected report values.

## Browser checks
Home; every factsheet hierarchy; Rural/Urban District; Reports; seven format dialogs; information note; legacy redirects. Check 320/375/768/1024/1440 widths, long bilingual labels, zoom, keyboard select/menu/dialog behavior, focus return and table scrolling.

Inspect actual browser/upstream requests and initial server HTML, not only visible values. Successful live-data validation additionally requires a securely configured token.

With controlled delays, check route and Rural/Urban query loading, all seven format previews, form/indicator switching, cancellation and error/retry. Verify full-screen bounds, reduced motion, focus containment during replacement and focus return after close. Exercise PDF loading above an existing modal, a font-load failure, and cached-font generation: visible painted busy frames, one PDF for duplicate actions, valid PDF output and no stuck overlay. Synthetic API checks do not establish live department-data availability.

Pre-refactor deterministic PDF baselines are session verification artifacts, not memory-bank payloads. Compare identical inputs/fonts/date when checking renderer parity. Updated API provenance copy is content, not a redesign.
