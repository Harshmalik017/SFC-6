# API

## Configuration
Copy [the environment example](../.env.example) to `.env.local` or `.env`.
- `SFC_API_BASE_URL`: required HTTPS base URL.
- `SFC_API_USERNAME` and `SFC_API_PASSWORD`: server-only department login credentials. Alternatively, `SFC_API_TOKEN` can supply an administrator-managed bearer token.
- `SFC_API_TIMEOUT_MS`: default 15000; integer 1-60000.
- `SFC_API_CACHE_TTL_SECONDS`: default 60; integer 0-3600.

Loopback HTTP is allowed for local contract tests only. Never use `NEXT_PUBLIC_` for credentials.

## Documented department contract
POST `/api/PrapatraData/login` and GET `/api/PrapatraData/GetPrapatraData?EntityType={entityType}`:
GP `gram-panchayat` 12 forms; KP `kshetra-panchayat` 6; ZP `jila-panchayat` 12; NN `nagar-nikay` 19.

Filters: district, entityId list, forms, fy, lang, includeZero, updatedSince, pageSize and cursor; nikayType only for NN.
The deployment can return all forms despite the documented `Forms` filter. The client still sends the selected forms, validates the response and record scope, then retains only requested forms before caching or returning it. Missing forms remain missing; page metadata and source values are unchanged. This compatibility handling does not reduce the upstream payload size.
Known Hindi Nagar Nikay labels are mapped to their equivalent canonical classifications. If a district returns multiple distinct Zila Panchayat records, the rural district page asks the visitor to select a record rather than guessing. Duplicate IDs, including conflicting Nagar Nikay classifications for the same ID, are rejected with an actionable error; the department must correct or disambiguate them before those locations or totals can be displayed safely.
Envelope: entityType, data[] with entity/forms, page and generatedAt. Default pageSize 100; maximum 200. Follow nextCursor only within the selected operation. Contract limit: 120 requests/minute/token; honor Retry-After. The deployed login response wraps the token in `{ success: true, data: { token, requiresTwoFactor: false } }`; a top-level `token` remains supported. Unsuccessful responses, missing/blank tokens and pending two-factor challenges are rejected without caching a token.

Preserve row context, ordered/grouped columns, source units, notes/totals/checks and zero/null/omitted distinctions.

## Portal adapters
- `/api/prapatra/[entityType]`: validated single-page proxy.
- `/api/locations?type=...&district=...&cursor=...`: one Form 1 page; district required except ZP district discovery; NN-only nikayType is forwarded when selected.
- `/api/factsheet?path=...&view=rural|urban`: selected body/district transformation; no global discovery.
- `/api/forms/[entityType]?forms=N`: value-free fields from one returned submission of one form. This is not a guaranteed universal blank schema.
- `/api/formats/[formatId]`: one retained value-free presentation layout. This is not a department schema endpoint.

Errors use `{ error: { status, code, message, retryAfterSeconds? } }`. Invalid inputs are 400; absent configuration 503; upstream validation/network failures 502; timeouts 504. Authorization/not-found/rate-limit states remain explicit.

## Required backend additions: not implemented endpoints
Complete paginated/searchable directories including non-reporters; stable district IDs and aliases; verified GP parent KP IDs; complete classifications, active status and boundary/rename effective dates; versioned bilingual blank schemas/stable field IDs; lightweight catalog/count metadata; State summary totals. Historical printed-page navigation additionally requires API page mappings.

Do not invent these endpoint URLs or infer IDs/parents. An optional parentEntityId is honored only when actually returned. Until provided, legacy GP-parent resolution, complete schema parity and scalable/certified State-summary parity remain unavailable. The bounded on-demand State operation is not a replacement for a backend aggregate service or complete eligible-body directory.

Entity links from location results include the returned district to disambiguate names. Legacy links without a district still require an unambiguous API result. The sample document contains inconsistent page metadata; the client rejects an incorrect returned count rather than inventing a correction.
