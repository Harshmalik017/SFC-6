# Shared UI
Owners: `src/components` and factsheet section rendering.

Reuse native Dialog, ThemedSelect, Button/Badge/Card, API notice, Downloads, LevelIcon and factsheet sections.

Separate presentation from server fetching. Keep shared copy/domain formatting lightweight; importing a footer/icon/table must not import schemas or PDF engines.

Preserve hierarchy palette/shadows. Dialogs restore focus and contain scrolling; selects support keyboard navigation and bounded option rendering; tables expose labelled horizontal scroll regions.

`LoadingIndicator` provides a labelled circular status with reduced-motion support. `LoadingOverlay` uses the native Dialog's full-screen loading presentation, including top-layer stacking and background scroll locking. Cancellable previews keep a visible close action and Escape handling. Focus stays inside when loading replaces a focused control; completed dialogs restore the original opener. Route loading disables restoration to the outgoing page.

The shared desktop and mobile header links to Home and Reports. Expected department failures remain visible in page notices and are logged as warnings; unexpected failures retain error-level diagnostics.

Only JSON download remains for API forms; CSV/Excel exports were removed. PDF rendering remains a separate lazy feature.
See [Design](../DESIGN.md).
