# Reports
Route `/reports`; owner `src/features/reports`.

The landing page renders lightweight contract metadata and format actions. It does not import the 49-form sample catalog or local report snapshots.
Public copy uses local bodies and department records, with explicit per-page counts. The implementation-only API overline and metric are omitted; preview completeness remains explicit.

The API browser retains type/district/ID/form/year/language/zero/date filters, selected entity, explicit cursor paging, quality checks and JSON export (CSV/Excel removed). Default form selection is Form 1; requests require an explicit load action.
Reported form values and blank form unit labels show monetary amounts in ₹ lakh for Government schemes and ₹ Cr. elsewhere, rounded to at most two decimal places; counts, percentages and unknown units are not rescaled. Shared `unitForColumn` handles the source contract's mixed salary/maintenance and asset-value columns, keeping count/working/sanctioned fields and rate revision years nonmonetary. Form totals/checks use the same unit resolution. JSON downloads are derived copies with monetary values converted and rounded, labeled `INR_LAKH` or `INR_CRORE`, including item-unit overrides and summaries; mixed rows add per-key display `valueUnits`. API contracts and in-memory records retain original units and values. Reports coverage category names combine official English/Hindi form headings.

Applied filters determine displayed language and pagination; editing draft fields must not silently change the loaded page. Abort superseded requests. Real submissions are never called demo data.

Blank form inspection requests one form and removes values server-side; it cannot guarantee fields absent from that submission.

The [public information note](../../public/docs/Information-Being-Collected-From-Local-Bodies.md) is the sole note source. Native dialog behavior is shared. See [API](../API.md) and [Security](../SECURITY.md).
