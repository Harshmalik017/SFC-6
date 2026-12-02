# Architecture

## Boundaries
- `src/app`: App Router pages and thin HTTP adapters. Existing route families are retained.
- `src/components/ui`: reusable primitives; `layout`: navigation/footer; `shared`: status, downloads and icons.
- `src/features/locations`: scoped directory services, identity resolution, explorer and map.
- `src/features/factsheets`: presentation models, curated selection/calculations, SSR services, blank layouts and lazy PDF renderer.
- `src/features/reports`: API browsing, grouped forms, quality checks and information note.
- `src/lib/api`: server-only configuration/client, shared query/response validation and typed errors.
- `src/lib/domain`: lightweight identity/value/number/export helpers. Never import fixture data or server configuration into a client module.
- `tests/fixtures`: sanitized test-only contracts; never production fallback data.

## Rendering
Initial factsheet data is loaded by the server component directly through shared server services, not by server-to-self HTTP or a hydration effect. Client islands own filters, dialogs, retry, paging and downloads.

Home performs one bounded ZP Form 1 request for API-returned districts. The explorer owns subsequent scoped requests; there is no root directory-fetching provider.

Canonical factsheets query the exact API type/ID and required curated forms. District aggregation traverses only the selected district. Child navigation is loaded when expanded. Reports fetches only after an explicit selection or load action.

Data-route links disable speculative prefetch so unopened pages do not trigger business-data requests.

Route loading and client-owned factsheet transitions share a full-screen circular loading presentation. Native dialogs keep loading above existing previews; form/format requests remain cancellable, while synchronous PDF creation is not presented as cancellable.

## Caching and budgets
Server page cache: maximum 128 entries / 16 MiB, configured TTL, expiry/LRU eviction and credential-hash partitioning. Unsignalled identical page requests can share pending work. Cancellable requests keep independent cancellation.

Each page request has a configured timeout. Complete selected-district/entity traversal has a 60-second budget, cursor-loop detection and a safety limit; partial results are not returned as completed totals. No full-state traversal is allowed through the aggregate helper.

## Transitional boundary
Server-only `features/factsheets/layouts` contains value-free presentation definitions to preserve existing blank/PDF layouts. No full sample catalog is in the production graph. Replacing these definitions with guaranteed versioned API schemas remains backend-dependent; this transition is not complete.

Factsheet selection resolves presentation tables only. Shared comparison years live in `lib/domain/years`; unused KPI/check metadata and superseded template generators are removed, not replacements for the retained blank layouts.
