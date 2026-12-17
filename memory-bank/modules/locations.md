# Locations
Owner: `src/features/locations`.

- `/api/locations` is the Form 1 department lookup. The interactive district directory instead uses `/api/locations/directory?district=...` and the location-only snapshot from `UPSFC_MasterData.xlsx`.
- State district discovery uses ZP coverage only; other types require a district.
- Scoped lists have explicit cursor continuation. Statewide ZP discovery requests a single page large enough for all districts, on both first load and retry. A continuation on the statewide response is reported as incomplete rather than displaying a partial district directory.
- Home's first selector lists workbook districts. Rural opens the district's Zila, the selected Kshetra or its selected Gram Panchayat; Urban requires an individual urban local body. Switching between Rural and Urban retains the district.
- The workbook maps 75 districts, 826 blocks, 57,694 Gram Panchayats and 793 urban bodies. The explorer requires a Kshetra Panchayat before offering its Gram Panchayats. Names are displayed without codes; workbook codes identify local bodies in links only.
- Map geometry is a static visual asset with historical boundaries. Known map aliases resolve to workbook district names. Every district links to its Zila factsheet; if several department records are returned, only a unique district-name match is used automatically, otherwise the visitor chooses a record.
- Inherited map provenance: simplified 2011 district geometry from `udit-001/india-maps-data`; it is not a current-boundary certification.
- The master code identifies a directory entry, not a department submission. Factsheet lookup uses the exact department district and a unique named record; urban names additionally use the workbook classification when explicitly identified. Ambiguous or unreported entries never borrow data from another body.
- Refresh the snapshot with `.\scripts\import-location-directory.ps1 -Workbook <xlsx-path>`. It reads `PanchayatiRaj` and `NagarNikay` and stores only location identifiers, names, codes and parent relationships, not the source workbook.

Full directories, aliases and verified GP hierarchy are [backend requirements](../API.md).
Tests: `tests/locations.test.mjs`, API request-scope checks and browser navigation.
