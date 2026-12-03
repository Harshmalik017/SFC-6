# Factsheet formats
Shown on `/reports`; the standalone `/formats` redirect route has been removed.

Seven variants: State Rural/Urban, District Rural/Urban, Block, GP and individual NN.
All seven previews combine income and spending into one category, with yearly amount/percentage cards. District and State reporting scopes remain separate; missing values and incompatible reporting coverage never produce a fabricated percentage. The existing chart-based PDF layout is unchanged.
Where Finance Commission grants exist, SFC and CFC have separate yearly received/used/percentage cards. Item-wise Other entries are summarized as an Others total throughout factsheet previews, without combining different source sections or units.
Government schemes have separate yearly received/used/percentage cards per scheme, rather than one combined category total. Received-only urban forms do not invent Used figures.
Grants include compact Received sources / Used heads pills. Category reporting counters and source-form dialog schema/selected-indicator notices are hidden. Monetary values use ₹ lakh for Government schemes and ₹ Cr. elsewhere, with at most two decimal places throughout previews and exports; calculations retain unrounded source units.
Category headings, filters and Reports coverage combine deduplicated official source form titles in English and Hindi. Server-generated coverage labels pass only heading metadata to the Reports client, not the full form catalogue. Categories without source form metadata use bilingual aggregate labels.
Only the selected format's presentation tables load when its dialog opens. Dialogs use the same cards, bar/trend/composition charts and visible indicator tables as factsheet screens. PDFs include all factsheet indicators and bilingual category headings, measuring content and adding A4 pages as needed rather than truncating to four pages. Urban PDF charts retain cross-body-type comparisons for every source indicator.

Format, form and indicator previews use a full-screen circular loading state before showing the regular dialog. Closing or pressing Escape aborts pending requests; errors retain Retry, and switching forms keeps focus within the modal. PDF loading appears above the preview without offering cancellation of synchronous rendering.

Server-only blank layout definitions contain no submission values. They temporarily preserve blank/PDF functionality because the documented department API has no guaranteed versioned schema endpoint. Do not claim this dependency is fully API-backed.

Full forms/indicators are inspected separately through one API-returned form at a time; missing schema fields remain an explicit backend limitation.
Protected by PDF/font/shape/format tests and deterministic renderer parity checks.
