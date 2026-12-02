import { notFound } from "next/navigation";
import { Factsheet } from "@/components/factsheet";
import { getLevel } from "@/lib/factsheet";
import { locationCandidates } from "@/lib/locations";

export default function JilaPanchayat({ params: { d } }: { params: { d: string } }) {
  const body = locationCandidates().find((candidate) => candidate.entityType === "jila-panchayat" && candidate.route === `/district/${d}`);
  if (!body) notFound();
  return <Factsheet level={getLevel("jila-panchayat")!} title={body.name} dataPath={`/jila-panchayat/${d}`} crumbs={[
    { label: "Uttar Pradesh", href: "/" }, { label: `${body.district} district`, href: `/district/${d}` },
  ]} />;
}
