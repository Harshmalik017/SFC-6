import { LocationFactsheet } from "@/features/factsheets/components/location-factsheet";

export default async function Block({ params }: { params: Promise<{ d: string; b: string }> }) {
  const { d, b } = await params;
  return <LocationFactsheet path={`/block/${encodeURIComponent(d)}/${encodeURIComponent(b)}`} levelSlug="block" />;
}
