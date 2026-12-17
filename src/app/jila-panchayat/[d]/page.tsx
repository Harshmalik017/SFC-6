import { notFound } from "next/navigation";
import { LocationFactsheet } from "@/features/factsheets/components/location-factsheet";
import { zilaDistrictPath } from "@/features/locations/api-locations";

export default async function JilaPanchayat({ params }: { params: Promise<{ d: string }> }) {
  const { d } = await params;
  let district: string;
  try { district = decodeURIComponent(d); } catch { notFound(); }
  return <LocationFactsheet path={zilaDistrictPath(district)} levelSlug="jila-panchayat" />;
}
