# API

## Configuration
Copy [the environment example](../.env.example) to `.env.local` or `.env`.
- `SFC_API_BASE_URL`: required HTTPS base URL.
- `SFC_API_TOKEN`: required bearer token, server-only.
- `SFC_API_TIMEOUT_MS`: default 15000; integer 1-60000.
- `SFC_API_CACHE_TTL_SECONDS`: default 60; integer 0-3600.

Loopback HTTP is allowed for local contract tests only. Never use `NEXT_PUBLIC_` for credentials.

## Documented department contract
GET `/v1/prapatra-data/{entityType}`:
GP `gram-panchayat` 12 forms; KP `kshetra-panchayat` 6; ZP `jila-panchayat` 12; NN `nagar-nikay` 19.

Filters: district, entityId list, forms, fy, lang, includeZero, updatedSince, pageSize and cursor; nikayType only for NN.
Envelope: entityType, data[] with entity/forms, page and generatedAt. Default pageSize 50; maximum 200. Follow nextCursor only within the selected operation. Contract limit: 120 requests/minute/token; honor Retry-After.

Preserve row context, ordered/grouped columns, source units, notes/totals/checks and zero/null/omitted distinctions.

## Portal adapters
- `/api/prapatra/[entityType]`: validated single-page proxy.
- `/api/locations?type=...&district=...&cursor=...`: one Form 1 page; district required except ZP district discovery; NN-only nikayType is forwarded when selected.
- `/api/factsheet?path=...&view=rural|urban`: selected body/district transformation; no global discovery.
- `/api/factsheet/state?view=rural|urban`: explicit on-demand reported-submission finance aggregation, not called on initial homepage load. Scans required forms only, with a 60-page/90-second budget and paced requests. One shared scan at a time; credential-scoped bounded result caching. Incomplete scans return errors, not partial totals. This is the sole intentional statewide-pagination exception; it does not bypass the district/entity guard in the existing complete-pagination helper.
- `/api/forms/[entityType]?forms=N`: value-free fields from one returned submission of one form. This is not a guaranteed universal blank schema.
- `/api/formats/[formatId]`: one retained value-free presentation layout. This is not a department schema endpoint.

Errors use `{ error: { status, code, message, retryAfterSeconds? } }`. Invalid inputs are 400; absent configuration 503; upstream validation/network failures 502; timeouts 504. Authorization/not-found/rate-limit states remain explicit.

## Required backend additions: not implemented endpoints
Complete paginated/searchable directories including non-reporters; stable district IDs and aliases; verified GP parent KP IDs; complete classifications, active status and boundary/rename effective dates; versioned bilingual blank schemas/stable field IDs; lightweight catalog/count metadata; State summary totals. Historical printed-page navigation additionally requires API page mappings.

Do not invent these endpoint URLs or infer IDs/parents. An optional parentEntityId is honored only when actually returned. Until provided, legacy GP-parent resolution, complete schema parity and scalable/certified State-summary parity remain unavailable. The bounded on-demand State operation is not a replacement for a backend aggregate service or complete eligible-body directory.
