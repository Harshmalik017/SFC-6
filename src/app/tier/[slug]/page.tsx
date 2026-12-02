import { notFound, permanentRedirect } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Database } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LevelIcon } from "@/components/shared/level-icon";
import { TIERS, YEARS } from "@/lib/domain/tiers";
import { canonicalEntityId } from "@/lib/domain/entity-domain";
export function generateStaticParams() { return TIERS.map((t) => ({ slug: t.slug })); }
export default async function TierPage({ params: pendingParams }: { params: Promise<{ slug: string }> }) {
  const params = await pendingParams;
  const canonical = canonicalEntityId(params.slug);
  if (canonical && canonical !== params.slug) permanentRedirect(`/tier/${canonical}`);
  const t = TIERS.find((x) => x.slug === canonical); if (!t) notFound();
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3"><LevelIcon k={t.icon} className="h-9 w-9 text-orange-600" /><div><h1 className="text-2xl font-bold text-amber-950">{t.name}</h1><p className="text-sm text-amber-900/65">{t.blurb} Source values keep their declared units; years {YEARS[0]} to {YEARS[4]}.</p></div></div>
      <Card><CardHeader><CardTitle as="h2">Department API data</CardTitle><CardDescription>Financial trends are built only from API values. Placeholder charts are not displayed.</CardDescription></CardHeader><CardContent><Button asChild variant="accent"><Link prefetch={false} href="/reports">Open Department Prapatra browser</Link></Button></CardContent></Card>
      <Card><CardHeader><CardTitle as="h2">Form sections to be analysed</CardTitle><CardDescription>Each section becomes a drill-down module once data is loaded.</CardDescription></CardHeader><CardContent><ul className="grid gap-2 sm:grid-cols-2">{t.sections.map((s, i) => <li key={s} className="flex items-center gap-2 text-sm"><CheckCircle2 className="h-4 w-4 text-orange-600" />{i + 1}. {s}</li>)}</ul></CardContent></Card>
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Database className="h-4 w-4" /> Department filters are available in the Prapatra browser.</p>
    </div>
  );
}
