import { LocationFactsheet } from "@/components/location-factsheet";

export default function NagarNikay({ params: { d, t, n } }: { params: { d: string; t: string; n: string } }) {
  return <LocationFactsheet path={`/nagar-nikay/${encodeURIComponent(d)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`} levelSlug="nagar-nikay" view="urban" />;
}
