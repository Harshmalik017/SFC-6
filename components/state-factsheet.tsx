"use client";

import { Factsheet } from "@/components/factsheet";
import { DashboardExplorer } from "@/components/dashboard-explorer";
import { useApiLocations } from "@/components/api-location-provider";
import { apiLocationCounts } from "@/lib/api-locations";
import { getLevel, type View } from "@/lib/factsheet";

export function StateFactsheet({ view }: { view: View }) {
  const { index } = useApiLocations();
  return <Factsheet level={getLevel("state")!} title="Uttar Pradesh" crumbs={[]} view={view} counts={index ? apiLocationCounts(index) : {}} hideHeader>
    <DashboardExplorer view={view} />
  </Factsheet>;
}
