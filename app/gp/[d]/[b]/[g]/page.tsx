import { LocationFactsheet } from "@/components/location-factsheet";

export default function GP({ params: { d, b, g } }: { params: { d: string; b: string; g: string } }) {
  return <LocationFactsheet path={`/gp/${encodeURIComponent(d)}/${encodeURIComponent(b)}/${encodeURIComponent(g)}`} levelSlug="gram-panchayat" />;
}
