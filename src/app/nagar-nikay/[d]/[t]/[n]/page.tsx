import { LocationFactsheet } from "@/features/factsheets/components/location-factsheet";

export default async function NagarNikay({ params }: { params: Promise<{ d: string; t: string; n: string }> }) {
  const { d, t, n } = await params;
  return <LocationFactsheet path={`/nagar-nikay/${encodeURIComponent(d)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`} levelSlug="nagar-nikay" view="urban" />;
}
