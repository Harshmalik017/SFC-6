import Image from "next/image";
import { DashboardExplorer } from "@/features/locations/components/dashboard-explorer";
import { loadApiLocations } from "@/features/locations/server";
import { reportApiFailure } from "@/lib/api/errors";
import type { ApiLocationIndex } from "@/features/locations/api-locations";
export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const view = (await searchParams).view === "urban" ? "urban" : "rural";
  let index: ApiLocationIndex | undefined;
  let error;
  try {
    index = await loadApiLocations({ type: "jila-panchayat", pageSize: 200 });
  } catch (cause) {
    error = reportApiFailure(cause, "State explorer");
  }
  return (
    <div className="relative isolate min-h-[calc(100vh-8rem)]">
      <Image
        src="/images/uttar-pradesh-dashboard-hero.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-white/45" />
      <div className="space-y-6">
        <h1 className="sr-only">Uttar Pradesh local-government factsheets</h1>
        <DashboardExplorer key={view} view={view} initialIndex={index} initialError={error} />
      </div>
    </div>
  );
}
