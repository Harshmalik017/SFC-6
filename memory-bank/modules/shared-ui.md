# Shared UI
Owners: `src/components` and factsheet section rendering.

Reuse native Dialog, ThemedSelect, Button/Badge/Card, API notice, Downloads, LevelIcon and factsheet sections.

Separate presentation from server fetching. Keep shared copy/domain formatting lightweight; importing a footer/icon/table must not import schemas or PDF engines.

Preserve hierarchy palette/shadows. Dialogs restore focus and contain scrolling; selects support keyboard navigation and bounded option rendering; tables expose labelled horizontal scroll regions.

CSV/Excel formula safety belongs in the shared export helper. PDF rendering remains a separate lazy feature.
See [Design](../DESIGN.md).
