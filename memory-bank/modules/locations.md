# Locations
Owner: `src/features/locations`.

- API type/ID is the canonical identity, not a local workbook code.
- `/api/locations` loads one selected Form 1 page and returns the department envelope.
- State district discovery uses ZP coverage only; other types require a district.
- Cursor continuation is explicit. Missing or partial counts remain unavailable.
- Home's Urban explorer retains District and Rural/Urban controls, with one searchable "Select Urban Local Bodies" selector across all body types, including unclassified records. Retry and cursor continuation keep the selected district without a body-type filter; Rural controls are unchanged.
- Map geometry is a static visual asset with historical boundaries; active district links use uniquely matched API names.
- Inherited map provenance: simplified 2011 district geometry from `udit-001/india-maps-data`; it is not a current-boundary certification.
- GP parent IDs are used only if actually supplied. Unlinked villages stay district-level choices, not guessed block children.
- Legacy block/NN names require unique API matches. Ambiguous links do not select a submission.

Full directories, aliases and verified GP hierarchy are [backend requirements](../API.md).
Tests: `tests/locations.test.mjs`, API request-scope checks and browser navigation.
