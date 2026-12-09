# Locations
Owner: `src/features/locations`.

- API type/ID is the canonical identity, not a local workbook code.
- `/api/locations` loads one selected Form 1 page and returns the department envelope.
- State district discovery uses ZP coverage only; other types require a district.
- Cursor continuation is explicit. Missing or partial counts remain unavailable.
- Home's first selector lists API Zila Panchayat records by identity. Rural opens that record or a selected block/Gram Panchayat; Urban requires an individual urban local body. Dependent lists use the district returned on the selected record, without inferring a parent relationship.
- The Kshetra Panchayat selector lists only blocks; Gram Panchayats are selected independently from a district-wide list. Choosing one clears the other, since a block relationship is not assumed.
- Map geometry is a static visual asset with historical boundaries. A map selection opens the Zila Panchayat if the complete directory has one record for that district, or exactly one of multiple records has the same name as the district. Otherwise the visitor selects a record explicitly; conflicting district assignments are not corrected by inference.
- Inherited map provenance: simplified 2011 district geometry from `udit-001/india-maps-data`; it is not a current-boundary certification.
- GP parent IDs are used only if actually supplied. Unlinked villages stay district-level choices, not guessed block children.
- Legacy block/NN names require unique API matches. Ambiguous links do not select a submission.

Full directories, aliases and verified GP hierarchy are [backend requirements](../API.md).
Tests: `tests/locations.test.mjs`, API request-scope checks and browser navigation.
