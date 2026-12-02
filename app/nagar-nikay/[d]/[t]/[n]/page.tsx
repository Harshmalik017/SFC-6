import { Factsheet } from "@/components/factsheet";
import { getLevel } from "@/lib/factsheet";
import { bodiesOf, districtName, nameOf, urbanCounts } from "@/lib/locations";
import { BODY_TYPES } from "@/lib/location-types";

export default function NagarNikay({ params: { d, t, n } }: { params: { d: string; t: string; n: string } }) {
  return <Factsheet level={getLevel("nagar-nikay")!} title={nameOf(bodiesOf(d, t), n)} crumbs={[{ label: "Uttar Pradesh", href: "/" }, { label: districtName(d), href: `/district/${d}` }, { label: nameOf(BODY_TYPES, t) }]} view="urban" counts={urbanCounts(d, n)} dataPath={`/nagar-nikay/${d}/${t}/${n}`} />;
}
