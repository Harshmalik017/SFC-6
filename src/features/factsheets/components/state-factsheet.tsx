import { Factsheet } from "./factsheet";
import { DashboardExplorer } from "@/features/locations/components/dashboard-explorer";
import { loadApiLocations } from "@/features/locations/server";
import { apiLocationCounts, type ApiLocationIndex } from "@/features/locations/api-locations";
import { reportApiFailure } from "@/lib/api/errors";
import { getLevel, type View } from "../model";

export async function StateFactsheet({ view }: { view: View }) {
  let index: ApiLocationIndex | undefined;
  let error;
  try {
    index = await loadApiLocations({ type: "jila-panchayat", pageSize: 200 });
  } catch (cause) {
    error = reportApiFailure(cause, "State explorer");
  }
  return <Factsheet level={getLevel("state")!} title="Uttar Pradesh" crumbs={[]} view={view} counts={index ? apiLocationCounts(index) : {}} hideHeader>
    <h1 className="sr-only">Uttar Pradesh local-government factsheets</h1>
    <DashboardExplorer key={view} view={view} initialIndex={index} initialError={error} />
  </Factsheet>;
}
