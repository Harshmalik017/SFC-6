import { notFound } from "next/navigation";
import { LocationFactsheet } from "@/features/factsheets/components/location-factsheet";
import { apiDistrictPath } from "@/features/locations/api-locations";

export default async function District({ params, searchParams }: { params: Promise<{ d: string }>; searchParams: Promise<{ view?: string; demo?: string }> }) {
  const [{ d }, query] = await Promise.all([params, searchParams]);
  let district: string;
  try { district = decodeURIComponent(d); } catch { notFound(); }
  return <LocationFactsheet path={apiDistrictPath(district)} levelSlug="district" view={query.view === "urban" ? "urban" : "rural"} demo={query.demo === "1"} />;
}
