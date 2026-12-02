import { LocationFactsheet } from "@/features/factsheets/components/location-factsheet";

export default async function JilaPanchayat({ params }: { params: Promise<{ d: string }> }) {
  const { d } = await params;
  return <LocationFactsheet path={`/jila-panchayat/${encodeURIComponent(d)}`} levelSlug="jila-panchayat" />;
}
