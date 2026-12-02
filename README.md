# SFC Dashboard

**Live dashboard:** [https://sfcsixth.vercel.app/](https://sfcsixth.vercel.app/)

SFC Dashboard is an interactive explorer for the Sixth State Finance Commission of Uttar Pradesh. It organizes factsheet indicators by location, helping users move from a state-wide overview through districts and blocks to Gram Panchayats and Nagar Nikay.

## What you can do

- Explore location-wise factsheets for State, District, Block, Gram Panchayat, and Nagar Nikay levels.
- Switch between Rural and Urban views where those views are available, and navigate between related locations.
- Browse factsheet formats to compare indicators, reporting periods, and data-quality checks.
- Open source reports, filter their pages, switch between Hindi and English, and export report tables as CSV or Excel.
- Load department Prapatra data from the authenticated server-side API and browse complete 6/12/19-form responses.
- Read curated factsheets with expanded profile, finance, grants, scheme, staffing, assets and service indicators. Annual comparisons show all five years from 2020-21 to 2024-25; periods not supplied by the source display "-" without estimates. Point-in-time fields keep their actual reference dates.
- Use Zila Panchayat forms for Rural Districts, Kshetra Panchayat forms for Blocks, Gram Panchayat forms for villages and Nagar Nikay forms for urban bodies. Rural Districts show ZP accounts, not summed child-body accounts.
- Export the same selected indicators in themed A4 portrait factsheet PDFs with bilingual source context.
- Use the inline toolbar: All categories on the left and Generate Factsheet (PDF) on the right. Exports include all selected indicators regardless of the category filter.
- View supported receipt/grant shares and expenditure ratios as percentages, including capital and revenue spending shares where source totals exist. Missing or nonpositive denominators are not turned into zero percentages.
- Filter by entity type, district, entity ID, Nikay type, form, financial year, language, and zero-value inclusion.
- Export Prapatra tables as CSV, Excel, or raw JSON while keeping missing, zero, and not-applicable values distinct.

The interface uses a warm orange-and-yellow claymorphism theme. Factsheets also use distinct colors for each location hierarchy to make the current level easier to recognize.

This project is a demonstration and is not an official Government of Uttar Pradesh website. Report formats and source forms are provided for exploration; not all factsheet finance data is connected to official live sources.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Department API setup

Copy `.env.example` to `.env.local` and set:

```text
SFC_API_BASE_URL=https://sfcapi.onwork.co.in:8082
SFC_API_TOKEN=<department bearer token>
SFC_API_TIMEOUT_MS=15000
SFC_API_CACHE_TTL_SECONDS=60
```

The token is read only by server code. Browser requests use `/api/prapatra/[entityType]` or `/api/factsheet`; the bearer token is never returned to or stored by the browser. Without `SFC_API_TOKEN`, the API reports a clear `503 API_NOT_CONFIGURED` state. Location factsheets keep their selected indicators visible with unloaded values and show the error/Retry banner above them. The banner is excluded from PDF output; no catalogue demo values are used as department submissions.

Body matching uses the verified location crosswalk, never an assumed equality between location codes and API IDs. Ambiguous names require a verified entry in `data/entity-crosswalk-overrides.json`. The API contract does not identify approved/latest revisions; duplicate records are rejected instead of guessed.

Urban District summaries are gross reported totals by Nagar Nikay type, not consolidated accounts. They normalize comparable monetary fields to INR lakh and recompute supported financial ratios from paired component totals; missing fields, incompatible schemas and reporting coverage remain explicit. Rural District factsheets use the matched Zila Panchayat's own forms only. Neither view infers internal transfers, opening balances, certified audit eligibility or unavailable denominators. State finance aggregation remains outside this integration.

## Validate

```bash
npm test
npm run build
```

## Main routes

- `/` — dashboard overview and location explorer.
- `/district/...`, `/block/...`, `/gp/...`, `/nagar-nikay/...` — location factsheets and drill-down navigation. Legacy `/urban/...` links permanently redirect.
- `/jila-panchayat/[d]` — direct Zila Panchayat factsheet; the Rural District view uses the same body and indicators.
- `/formats` — factsheet indicator and format catalog.
- `/reports` — collection catalogue, full forms, all indicators and short Factsheet previews.

## Repository layout

- `app/` — Next.js App Router pages and global styling.
- `components/` — shared UI, factsheets, charts, map, and report dialog.
- `lib/` — canonical entity domain, server-only API client, response schema/validation, renderer model, crosswalk, quality, location, factsheet, and report helpers.
- `data/reports/` — normalized Hindi and English source forms.
- `public/images/` — dashboard, location-exploration, local-services, and report imagery.
- `memory-bank/` — product, technical, design, and module documentation.
- `AGENT.md` — repository-specific contribution guidance for coding agents.
