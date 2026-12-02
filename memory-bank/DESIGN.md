# DESIGN
Current direction: warm, tactile claymorphism with a calm editorial hierarchy. The global theme is orange/yellow; location factsheets add their own distinct hierarchy identity colors.

- Palette: toasted brown navigation, orange/yellow primary gradient, amber focus states, warm cream page surfaces, and deep brown text.
- Clay surfaces: cards use a consistent, restrained warm elevation; buttons use a shorter, more defined resting shadow that deepens on hover and presses inward when activated. Nested panels use a softer shadow, while dialogs remain the highest surface.
- Factsheet identity: State = orange/yellow, District = rose/red, Block = emerald/lime, Gram Panchayat = sky/cyan, Nagar Nikay = violet/fuchsia. These colors distinguish location hierarchy while the surrounding UI remains orange/yellow.
- Tailwind scans `lib/` because hierarchy palettes are defined alongside the factsheet data model; preserve this content path when updating build configuration.
- Factsheet hierarchy color must remain visible beyond the hero: KPI surfaces, category accents, table headers, data-quality panels, location icons, and selected Rural/Urban controls all use the active hierarchy palette.
- KPI tiles: quiet warm-tinted surfaces and small clay-like orange/yellow markers, avoiding a different bright gradient on every tile.
- Charts: interactive Recharts panels use orange/yellow series and disclose that displayed sample values are illustrative, not official finance data.
- Navigation: warm dark-brown header/footer, tactile dropdown panels, and the quick-explorer selector with rural/urban mode labels.
- Imagery: the State factsheet hero uses a wide Uttar Pradesh rural-to-urban illustration; Quick Explorer shows a map-search illustration before district selection and a village meeting photo after selection in Rural mode; a contextual panel switches between rural infrastructure and urban civic-service illustrations with the selected view. The Reports introduction uses report-and-chart artwork. Keep imagery responsive, locally served, and clearly illustrative rather than presenting it as reported data.
- Reports: a single listing page; report forms open in a native accessible dialog with page filters, language switching, and downloads. The information note expands inline.
- Factsheet formats: one catalog page with hierarchy-colored cards; format previews use dialogs with grouped indicators, KPIs, period labels, and data-quality checks. Open dialogs lock background-page scrolling while retaining scrolling inside the dialog content.
- Tables and category filters: rounded inset table surfaces, orange/amber headers, and a right-aligned themed category dropdown with All selected by default. Factsheet table headers retain calculation details without CSV/Excel export actions; report-browser tables retain their dedicated export controls.
- Factsheet exports: a Download PDF action generates a structured A4 portrait full-factsheet PDF using the active hierarchy palette, rounded cards, and a Rural/Urban pill for the active view. It excludes navigation cards, category controls, and data-status pills. Calculation details are hidden by default behind an accessible "i" button on the page, revealing a light-blue card with inline numerator/denominator pills.
- PDF layout: vector location, category, and Rural/Urban icons; repeated table headings and running page headers; page-number-only footers; and wrapped table cells. Calculation details are always visible in light-blue cards with inline rounded numerator/denominator pills; only the web UI collapses calculations behind an "i" button. Keep full-factsheet exports independent of the on-screen category filter.
- Icons: lucide (Landmark state, MapPinned district, LayoutGrid block, TreePine GP, Building2 urban, FileText/FileSpreadsheet/FileJson downloads).
- Responsive: hamburger nav, 1→2→4 column grids, and card-first layout for dashboard reads; retain visible keyboard focus.
- Favicon: app/icon.svg.
