import { LocationFactsheet } from "@/components/location-factsheet";

export default function Block({ params: { d, b } }: { params: { d: string; b: string } }) {
  return <LocationFactsheet path={`/block/${encodeURIComponent(d)}/${encodeURIComponent(b)}`} levelSlug="block" />;
}
