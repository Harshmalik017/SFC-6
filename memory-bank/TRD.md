# TRD
Next.js 14 App Router, TypeScript, Tailwind 3, shadcn-style UI (components/ui), lucide-react. Deployed at https://sfcsixth.vercel.app/. App metadata uses this URL as its canonical/Open Graph base.
- lib/up-map.json: 75 district SVG paths (source: udit-001/india-maps-data, 2011 boundaries, simplified). lib/districts.ts: names/slugs.
- lib/factsheet.ts: levels + tables (indicator rows from JSON tables). lib/locations.ts: hierarchy helpers + RURAL/URBAN arrays (sample fallback).
- Routes: / · /district/[d] · /block/[d]/[b] · /gp/[d]/[b]/[g] · /nagar-nikay/[d]/[t]/[n] · /formats · /reports. Legacy /urban links redirect permanently.
- Canonical API identifiers: gram-panchayat, kshetra-panchayat, jila-panchayat, nagar-nikay. Legacy zila/urban identifiers are redirect-only compatibility values.
- lib/prapatra-client.ts is server-only and reads SFC_API_BASE_URL, SFC_API_TOKEN, and SFC_API_TIMEOUT_MS. /api/prapatra/[entityType] is the browser-safe proxy and never exposes the token.
- lib/prapatra-types.ts validates department response shapes. lib/prapatra-view.ts and components/prapatra-form-table.tsx preserve grouped columns, source units, totals, notes, null, zero, and omitted values.
- lib/entity-crosswalk.ts reconciles API entity IDs with the location master without guessing ambiguous matches. Manual overrides belong in data/entity-crosswalk-overrides.json.
- Downloads are generated client-side (Blob) as CSV, Excel, or raw JSON. Future fact storage may cache Facts(entity_id, form_no, item, column, unit, raw_value, generated_at) without altering source values.
- Caveat: 2011 boundaries; newer districts (e.g. post-2011 splits) may need a refreshed map.
