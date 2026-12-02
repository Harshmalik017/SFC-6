import { LocationFactsheet } from "@/features/factsheets/components/location-factsheet";

export default async function GP({ params }: { params: Promise<{ d: string; b: string; g: string }> }) {
  const { d, b, g } = await params;
  return <LocationFactsheet path={`/gp/${encodeURIComponent(d)}/${encodeURIComponent(b)}/${encodeURIComponent(g)}`} levelSlug="gram-panchayat" />;
}
