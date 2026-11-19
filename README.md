# SFC Dashboard

**Live dashboard:** [https://sfcsixth.vercel.app/](https://sfcsixth.vercel.app/)

SFC Dashboard is an interactive explorer for the Sixth State Finance Commission of Uttar Pradesh. It organizes factsheet indicators by location, helping users move from a state-wide overview through districts and blocks to Gram Panchayats and Nagar Nikay.

## What you can do

- Explore location-wise factsheets for State, District, Block, Gram Panchayat, and Nagar Nikay levels.
- Switch between Rural and Urban views where those views are available, and navigate between related locations.
- Browse factsheet formats to compare indicators, reporting periods, and data-quality checks.
- Open source reports, filter their pages, switch between Hindi and English, and export report tables as CSV or Excel.
- Load department Prapatra data from the authenticated server-side API and browse complete 6/12/19-form responses.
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

The token is read only by server code. Browser requests use `/api/prapatra/[entityType]`; the bearer token is never returned to or stored by the browser. Without `SFC_API_TOKEN`, the Department Prapatra browser reports a clear `503 API_NOT_CONFIGURED` state.

## Validate

```bash
npm test
npm run build
```

## Main routes

- `/` — dashboard overview and location explorer.
- `/district/...`, `/block/...`, `/gp/...`, `/nagar-nikay/...` — location factsheets and drill-down navigation. Legacy `/urban/...` links permanently redirect.
- `/formats` — factsheet indicator and format catalog.
- `/reports` — source report browser, Department Prapatra API browser, filters, grouped tables, quality checks, pagination, and exports.

## Repository layout

- `app/` — Next.js App Router pages and global styling.
- `components/` — shared UI, factsheets, charts, map, and report dialog.
- `lib/` — canonical entity domain, server-only API client, response schema/validation, renderer model, crosswalk, quality, location, factsheet, and report helpers.
- `data/reports/` — normalized Hindi and English source forms.
- `public/images/` — dashboard, location-exploration, local-services, and report imagery.
- `memory-bank/` — product, technical, design, and module documentation.
- `AGENT.md` — repository-specific contribution guidance for coding agents.
