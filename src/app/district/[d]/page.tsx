import { LocationFactsheet } from "@/features/factsheets/components/location-factsheet";
import { apiDistrictPath } from "@/features/locations/api-locations";

export default async function District({ params, searchParams }: { params: Promise<{ d: string }>; searchParams: Promise<{ view?: string }> }) {
  const [{ d }, query] = await Promise.all([params, searchParams]);
  return <LocationFactsheet path={apiDistrictPath(d)} levelSlug="district" view={query.view === "urban" ? "urban" : "rural"} />;
}
