# Design invariants

- Preserve warm orange/yellow claymorphism, toasted-brown navigation, cream surfaces and restrained raised/inset shadows.
- Factsheet identities: State orange/yellow; District/ZP rose/red; Block emerald/lime; GP sky/cyan; NN violet/fuchsia.
- Tailwind must scan all `src/**/*.{ts,tsx}` because palette utilities are declared in feature models.
- Keep category filtering and Generate Factsheet together; allow responsive stacking rather than clipping controls.
- Tables wrap long bilingual content and use labelled, focusable horizontal scroll regions. Numeric columns use tabular figures.
- Native dialogs contain their scrolling, close with Escape/backdrop/close button and restore opener focus. Shared behavior belongs in the dialog primitive.
- Selects support keyboard navigation, search and incremental rendering of large option lists.
- Provide visible focus, a skip link, heading hierarchy, mobile menu state and reduced-motion behavior.

## Public language
- Write labels around the user's task; explain input and recovery steps without software implementation jargon.
- Keep department terminology and meaningful analytical limitations. Explain incomplete totals, excluded records and unconfirmed block links rather than schema/pagination mechanics.
- Use "Department Record ID", not an assumed official local-body/LGD code; label page counts as records on that page.
- Keep preview completeness warnings truthful; do not imply sample figures or continuously live data. Preserve missing/not-applicable/zero distinctions.
- Keep application-authored notes consistent across tables and PDFs. Do not rewrite official bilingual labels or raw department records.

## Visual factsheet and PDF contract
- Keep the exporter in `src/features/factsheets/pdf/`; load it and fonts only after the export action.
- Cards, bar charts, trend lines, valid part-to-whole donut charts and compact visible exact-value tables. All current factsheet indicators are in the main layout, not hidden behind a summary.
- A4 portrait, hierarchy-colored cards, Rural/Urban labels, repeated identity headings and page-number footers.
- Export the same mixed visual design regardless of category visibility, including all factsheet indicators with automatic A4 pagination. Measure bilingual headings and panels instead of clipping content or enforcing a four-page maximum. Exclude navigation, Retry and operational error notices.
- Share metric selection and chart geometry between responsive SVG and vector PDF. Keep missing periods as gaps; retain all available years. Long/unrepresentable layouts fail explicitly, never clip or shrink below readable fonts.
- Summary PDF preserves source labels and links conceptually to screen calculation detail; full definitions are also searchable metadata. The retained full-table renderer preserves its existing source/calculation cards and wide-column panels for compatibility.
- Keep normalized units/percentage labels and distinguish snapshots from annual series. Coverage brackets do not mean certified statewide completeness.
- Keep locally hosted Hind regular/bold fonts and their OFL license.
- Hindi requires Fontkit GSUB/GPOS shaping and vector outlines, plus an invisible Unicode layer for search/copy. A Unicode font alone is insufficient.

Blank layout definitions preserve presentation only; they are not reported submissions. See [API](API.md) for the pending schema capability.
