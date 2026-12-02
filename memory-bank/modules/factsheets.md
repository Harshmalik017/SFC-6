# Factsheets
Owner: `src/features/factsheets`.

Canonical route `/factsheet/[entityType]/[entityId]`; district and legacy hierarchy routes remain entry points.

The server loads exact-ID data or a selected district/type. Curated form requirements include calculation dependencies; no unrelated statewide directory is fetched.

Rural District = one ZP's own accounts. Urban District = gross comparable NN totals grouped by API body type, including unclassified. Preserve coverage, money normalization and ratio-of-paired-component totals.

The shared shell/sections/tables feed category filtering and the same PDF model. Missing forms/fields are explicit, not sample-filled. Child lists are requested only when expanded.

Keep five-year comparisons, source periods for snapshots, source units, zero/null/omitted distinctions and positive ratio denominators.
Public Data Notes and shared PDF notes use plain language for incomplete totals, excluded form layouts and approval/revision limits. Preserve calculation and reporting-denominator context.
See [Design](../DESIGN.md), [Testing](../TESTING.md) and [Formats](factsheet-formats.md).
