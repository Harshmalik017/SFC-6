import { LocationFactsheet } from "@/components/location-factsheet";
import { apiDistrictPath } from "@/lib/api-locations";

export default function District({ params: { d }, searchParams }: { params: { d: string }; searchParams: { view?: string } }) {
  return <LocationFactsheet path={apiDistrictPath(d)} levelSlug="district" view={searchParams.view === "urban" ? "urban" : "rural"} />;
}
