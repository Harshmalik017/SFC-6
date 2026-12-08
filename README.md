# SFC Dashboard

Location-wise factsheets and Prapatra report browsing for Uttar Pradesh's Sixth State Finance Commission.

## Run

Node 22.13+:

```text
npm ci
```

Copy `.env.example` to `.env.local` (or `.env`) and configure department API access:

```text
SFC_API_BASE_URL=https://sfcapi.onwork.co.in:8082
SFC_API_USERNAME=<department API username>
SFC_API_PASSWORD=<department API password>
SFC_API_TIMEOUT_MS=15000
SFC_API_CACHE_TTL_SECONDS=60
```

Never commit credentials or expose them through `NEXT_PUBLIC_` variables. The server logs in and retries once with a new token after an expired-token response. An administrator-managed `SFC_API_TOKEN` remains supported when username and password are not set.

```text
npm run dev
```

Open http://localhost:3000. Restart an existing development server after installing the updated framework.

## Features

- Rural/Urban explorer, district map and location factsheets.
- Exact API-ID body routes plus retained district/legacy route entry points.
- Reports: filtered, paginated API forms, Hindi/English labels, quality checks and CSV/Excel-compatible/JSON exports.
- Six factsheet formats and themed A4 portrait PDFs with embedded Hind fonts and correct Hindi shaping/searchable text.
- Factsheet category filters do not restrict the full factsheet PDF.

Reported values and navigable identities come from the API, not local location/report snapshots. Initial factsheet content is server-rendered; selection, child browsing, filters, dialogs, retry and downloads are client interactions. Directory/report pages use explicit cursor pagination. Only complete selected-district pagination is used for district aggregates.

## Important API limitations

The supplied API contract has no complete directory/non-reporter listing, guaranteed GP parent IDs, legacy alias service, versioned blank-form schemas or State summary totals. Missing relationships/counts/values remain explicit; they are never guessed or replaced with bundled submissions.

Blank factsheet/PDF presentation definitions remain value-free and server-only to preserve existing layouts until a guaranteed schema API is supplied. Full-form previews derive fields from one API-returned submission and do not claim universal schema completeness. Strict API-only schema parity is therefore still backend-dependent.

An unconfigured API produces an actionable error state, not demo financial data. Existing unloaded factsheet layouts/PDF exports remain available.

## Validate

```text
npm run typecheck
npm run lint
npm test
npm run build
```

For an isolated build beside a running development server, set `NEXT_BUILD_DIR=.next-check` in the same shell as build/start. Do not stop other users' processes.

## Structure

- `src/app`: pages and API adapters.
- `src/components`: shared UI, layout and utilities.
- `src/features`: locations, factsheets/PDFs and reports.
- `src/lib`: server-only API boundary and lightweight domain helpers.
- `tests`: behavior/PDF regressions and sanitized contract fixtures.
- `memory-bank`: concise current [documentation index](memory-bank/INDEX.md), loaded on demand.

Factsheet formats are available within `/reports`. The standalone `/about`, `/geography` and `/formats` routes have been removed. Legacy `/urban/...` redirects to `/nagar-nikay/...`. Ambiguous legacy locations or unavailable parent relationships are not silently mapped to a different body.

This is an analytical demonstration portal, not an official Government of Uttar Pradesh website. Confirm publication permission before exposing additional department fields.
