import Link from "next/link";
import { Building2, LayoutGrid } from "lucide-react";
import { Factsheet } from "@/components/factsheet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DISTRICTS } from "@/lib/districts";
import { getLevel } from "@/lib/factsheet";
import { blocksOf, bodiesOf, districtCounts, districtName } from "@/lib/locations";
import { BODY_TYPES } from "@/lib/location-types";
export const generateStaticParams = () => DISTRICTS.map((x) => ({ d: x.slug }));
const chip = "rounded-full border px-3 py-1 text-sm hover:bg-muted";
export default function District({ params: { d }, searchParams }: { params: { d: string }; searchParams: { view?: string } }) {
  const view = searchParams.view === "urban" ? "urban" : "rural";
  return (
    <Factsheet level={getLevel("district")!} title={districtName(d)} crumbs={[{ label: "Uttar Pradesh", href: "/" }]} view={view} counts={districtCounts(d)} dataPath={`/district/${d}`}>
      {view === "rural" ? (
        <Card className="relative overflow-hidden border-amber-200/80 bg-[linear-gradient(145deg,#fffdf4,#fff1c7)]">
          <div className="flex justify-end px-4 pt-4"><span className="animate-pulse rounded-full border border-orange-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-orange-800 shadow-clay-soft motion-reduce:animate-none">👉 Select Block</span></div>
          <CardHeader><CardTitle className="flex items-center gap-2 leading-snug"><LayoutGrid className="h-5 w-5 shrink-0 text-orange-600" />Blocks (Kshetra Panchayats)</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">{blocksOf(d).map((b) => <Link key={b.slug} href={`/block/${d}/${b.slug}`} className={`${chip} border-white/80 bg-[#fffaf0] text-amber-950 shadow-clay-soft`}>{b.name}</Link>)}</CardContent>
        </Card>
      ) : (
        <Card className="relative overflow-hidden border-amber-200/80 bg-[linear-gradient(145deg,#fffdf4,#fff1c7)]">
          <div className="flex justify-end px-4 pt-4"><span className="animate-pulse rounded-full border border-orange-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-orange-800 shadow-clay-soft motion-reduce:animate-none">👉 Select Nagar Nikay</span></div>
          <CardHeader><CardTitle className="flex items-center gap-2 leading-snug"><Building2 className="h-5 w-5 shrink-0 text-orange-600" />Nagar Nikay</CardTitle></CardHeader>
          <CardContent className="space-y-3">{BODY_TYPES.map((t) => <div key={t.slug}><p className="mb-1 text-xs font-medium text-amber-900/65">{t.name}</p><div className="flex flex-wrap gap-2">{bodiesOf(d, t.slug).map((n) => <Link key={n.slug} href={`/nagar-nikay/${d}/${t.slug}/${n.slug}`} className={`${chip} border-white/80 bg-[#fffaf0] text-amber-950 shadow-clay-soft`}>{n.name}</Link>)}</div></div>)}</CardContent>
        </Card>
      )}
    </Factsheet>
  );
}
