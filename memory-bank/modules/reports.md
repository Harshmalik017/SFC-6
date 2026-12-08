# Reports
Route `/reports`; owner `src/features/reports`.

The landing page renders lightweight contract metadata and format actions. It does not import the 49-form sample catalog or local report snapshots.
Public copy uses local bodies and department records, with explicit per-page counts. The implementation-only API overline and metric are omitted; preview completeness remains explicit.

The API browser retains type/district/ID/form/year/language/zero/date filters, selected entity, explicit cursor paging, quality checks and JSON export (CSV/Excel removed). Default form selection is Form 1; requests require an explicit load action.
Reported forms retain the API's row order, fields, labels, units and values, including repeated year-labelled rows. Consecutive rows with different value keys use separate tables, so unrelated fields such as audit years do not appear beside population data. All declared and returned columns remain visible; declared columns without matching item values are shown separately when their section is unknown. Monetary values are not converted for display or JSON downloads; mixed and unspecified units remain explicit rather than inferred. Reports coverage category names combine official English/Hindi form headings.

Applied filters determine displayed language and pagination; editing draft fields must not silently change the loaded page. Abort superseded requests. Real submissions are never called demo data.

Blank form inspection requests one form and removes values server-side; it cannot guarantee fields absent from that submission.

The [public information note](../../public/docs/Information-Being-Collected-From-Local-Bodies.md) is the sole note source. Native dialog behavior is shared. See [API](../API.md) and [Security](../SECURITY.md).
