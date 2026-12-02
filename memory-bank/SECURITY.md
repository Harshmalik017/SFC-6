# Security

- Bearer credentials are read only in server-only API configuration. Environment files are ignored; the example contains no secret.
- Browser adapters never return credentials. Do not log full submissions, headers, tokens or credential-bearing URLs.
- Validate entity types, supported filters, boolean/date/year/form/page ranges, response identity and response shape.
- Enforce page timeouts, aggregate budgets, cursor-loop protection, bounded caches and explicit cancellation/errors.
- Cache partitioning includes a nonlogged token hash. Responses use private/no-store browser headers.
- Public portal access is unchanged. Department read permission does not automatically authorize public publication of every field; confirm audience/data publication policy before expanding exposure.
- React renders API text as text. CSV/Excel exports quote/escape values and neutralize formula-like text without altering real negative numbers. JSON retains raw selected values.
- PDF engines/fonts load only for export; preserve local font licensing.
- No local business-data fallback, silent guessed parent, fake zero total or inferred approved revision.

## Dependencies and operations
Use the lockfile and `npm ci`; run `npm audit` after dependency changes. Do not use forced audit upgrades without compatibility tests. Next/React were updated together; XLSX and unused chart dependencies were retired with their unused pipelines.

ESLint stays on the compatible 9.x line while bundled Next lint plugins declare 9.x peer ranges; do not force incompatible ESLint 10 peers. Reassess when those plugins support it.

This project has not undergone penetration testing. Upstream token-wide/distributed rate limiting and missing directory/schema/publication contracts remain department/deployment responsibilities, not guarantees supplied by an in-process cache.
