# Home
Route `/`, with `?view=rural|urban`.

The home page uses the workbook for all 75 district names and links, without waiting for the department reporting API. There is no State factsheet or State financial summary on Home.

DashboardExplorer owns the client picker/map. Selecting a Zila Panchayat loads its workbook directory with a centered circular loader and highlights only its map border. Switching Rural/Urban keeps that district selected. The Gram Panchayat selector is enabled only after a Kshetra Panchayat is selected and lists only its villages. The map opens the same Zila factsheets directly.

Keep the illustrated styling and State PDF format. See [Architecture](../ARCHITECTURE.md), [Locations](locations.md) and [Design](../DESIGN.md).
