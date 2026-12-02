# Product requirements

## Purpose
Read-only location-wise factsheets and department Prapatra reports for Uttar Pradesh's Sixth State Finance Commission.

## Supported workflows
- Home: Rural/Urban explorer and district map.
- State, District, Zila Panchayat, Block/Kshetra Panchayat, Gram Panchayat and Nagar Nikay factsheets.
- Reports: API form/indicator inspection, selected submission browsing, filters, language selection, cursor pagination and JSON export (CSV/Excel removed).
- Seven blank factsheet formats and A4 portrait PDF generation.
- Existing compatibility URLs, About, Geography and tier explanation pages.

## Data requirements
- Reported values and navigable body identities come only from the configured department API.
- Load only the opened body, district, form or explicitly requested cursor page.
- Show missing configuration, unavailable data and incomplete coverage explicitly. Never replace them with local records, sample values or fabricated zeroes.
- Rural District factsheets describe ZP own accounts, not summed GP/KP accounts.
- Urban District summaries are gross comparable totals, grouped by API-supplied classification, not certified consolidated accounts.

## Protected behavior
Preserve factsheet hierarchy styling, curated indicators, five-year comparisons, source units, percentages, Hindi rendering and PDF design. PDF scope is independent of the visible category filter.

## External dependencies
A complete location directory, verified GP parents, aliases, versioned blank schemas and State summaries are not documented by the supplied API. Complete API-only schema/legacy-hierarchy parity remains blocked on these capabilities. Blank presentation layouts remain server-only, value-free compatibility definitions until that gate is met.

No new authentication workflow, demo charts, PC/AC analytics or inferred financial records are included.
