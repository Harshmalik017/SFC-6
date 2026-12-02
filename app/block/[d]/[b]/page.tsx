import Link from "next/link";
import { TreePine } from "lucide-react";
import { Factsheet } from "@/components/factsheet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getLevel } from "@/lib/factsheet";
import { blockCounts, blocksOf, districtName, gpsOf, nameOf } from "@/lib/locations";
export default function Block({ params: { d, b } }: { params: { d: string; b: string } }) {
  return (
    <Factsheet level={getLevel("block")!} title={nameOf(blocksOf(d), b)} crumbs={[{ label: "Uttar Pradesh", href: "/" }, { label: districtName(d), href: `/district/${d}` }]} counts={blockCounts(d, b)} dataPath={`/block/${d}/${b}`}>
      <Card className="relative overflow-hidden border-amber-200/80 bg-[linear-gradient(145deg,#fffdf4,#fff1c7)]">
        <div className="flex justify-end px-4 pt-4"><span className="animate-pulse rounded-full border border-orange-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-orange-800 shadow-clay-soft motion-reduce:animate-none">👉 Select Gram Panchayat</span></div>
        <CardHeader><CardTitle className="flex items-center gap-2 leading-snug"><TreePine className="h-5 w-5 shrink-0 text-orange-600" />Gram Panchayats</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">{gpsOf(d, b).map((g) => <Link key={g.slug} href={`/gp/${d}/${b}/${g.slug}`} className="rounded-full border border-white/80 bg-[#fffaf0] px-3 py-1.5 text-sm text-amber-950 shadow-clay-soft transition hover:text-orange-800">{g.name}</Link>)}</CardContent>
      </Card>
    </Factsheet>
  );
}
