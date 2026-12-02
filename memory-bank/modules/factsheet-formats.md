# Factsheet formats
Shown on `/reports`; the standalone `/formats` redirect route has been removed.

Seven variants: State Rural/Urban, District Rural/Urban, Block, GP and individual NN.
Only the selected format's presentation tables load when its dialog opens. The shared table/filter/PDF path preserves appearance and all selected indicators.

Format, form and indicator previews use a full-screen circular loading state before showing the regular dialog. Closing or pressing Escape aborts pending requests; errors retain Retry, and switching forms keeps focus within the modal. PDF loading appears above the preview without offering cancellation of synchronous rendering.

Server-only blank layout definitions contain no submission values. They temporarily preserve blank/PDF functionality because the documented department API has no guaranteed versioned schema endpoint. Do not claim this dependency is fully API-backed.

Full forms/indicators are inspected separately through one API-returned form at a time; missing schema fields remain an explicit backend limitation.
Protected by PDF/font/shape/format tests and deterministic renderer parity checks.
