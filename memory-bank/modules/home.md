# Home
Route `/`, with `?view=rural|urban`.

The home page server-loads one bounded ZP Form 1 directory page for the location explorer and map. There is no State factsheet or State financial summary on Home.

DashboardExplorer owns the client picker/map. Dependent location pages load only after selection; there is no global provider or hydration refetch of initial data.

Keep the illustrated styling and State PDF format. See [Architecture](../ARCHITECTURE.md), [Locations](locations.md) and [Design](../DESIGN.md).
