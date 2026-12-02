import { LocationFactsheet } from "@/components/location-factsheet";

export default function JilaPanchayat({ params: { d } }: { params: { d: string } }) {
  return <LocationFactsheet path={`/jila-panchayat/${encodeURIComponent(d)}`} levelSlug="jila-panchayat" />;
}
