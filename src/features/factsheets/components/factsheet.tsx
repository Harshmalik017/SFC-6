import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CatFilter } from "@/features/factsheets/components/cat-filter";
import { FactsheetPdfButton } from "@/features/factsheets/components/factsheet-pdf-button";
import { LevelIcon } from "@/components/shared/level-icon";
import { resolve, type Level, type View } from "@/features/factsheets/model";
import type { Counts } from "@/lib/domain/numbers";
import { factsheetSections } from "./sections";
import { FactsheetViewSwitcher } from "./factsheet-view-switcher";
import type { PrapatraEntity } from "@/lib/api/prapatra-types";
import { DistrictSwitcher } from "@/features/locations/components/district-switcher";
import { masterDistrictName, masterDistrictNames } from "@/features/locations/master-locations";
import { NoPrapatraSubmitted } from "./no-prapatra-submitted";
type Crumb = { label: string; href?: string };
export function Factsheet({ level, title, crumbs, view = "rural", counts = {}, dataPath, entity, district, noSubmission, children }: {
  level: Level; title: string; crumbs: Crumb[]; view?: View; counts?: Counts; dataPath?: string; entity?: PrapatraEntity;
  district?: string; noSubmission?: boolean; children?: React.ReactNode;
}) {
  const { tables } = resolve(level, view);
  const palette = level.theme ?? { hero: "from-orange-600 via-orange-500 to-amber-400", pill: "bg-amber-100 text-amber-950 ring-amber-200", accent: "text-amber-300", heading: "text-orange-800", card: "from-amber-300/20 via-orange-100/55 to-[#fffaf0]", glow: "shadow-orange-500/15" };
  const isDistrict = level.slug === "district";
  const backCrumb = [...crumbs].reverse().find((crumb) => crumb.href);
  const sections = factsheetSections(tables, palette, counts);
  const indicators = <CatFilter key={`${dataPath ?? level.slug}-${view}`} title={title} tables={tables} counts={counts} sections={sections} theme={palette} entity={entity} masterPath={dataPath?.endsWith("&directory=master") ? dataPath : undefined} actions={<FactsheetPdfButton title={title} levelLabel={level.label} levelSlug={level.slug} view={view} tables={tables} counts={counts} />} />;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="Breadcrumb" className="flex w-fit max-w-full flex-wrap items-center gap-1 rounded-full border border-amber-200/80 bg-[#fffaf0] px-2 py-1.5 text-sm text-amber-900/55 shadow-clay-soft">
          {backCrumb?.href && <Link prefetch={false} href={backCrumb.href} aria-label={`Back to ${backCrumb.label}`} className="mr-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-orange-200 bg-orange-50 text-orange-800 shadow-sm transition hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40"><ArrowLeft className="h-4 w-4" /></Link>}
          {crumbs.map((c) => <span key={c.label} className="flex items-center gap-1">{c.href ? <Link prefetch={false} href={c.href} className="transition hover:text-orange-700 hover:underline">{c.label}</Link> : c.label}<ChevronRight className="h-3 w-3" /></span>)}
          <span className="pr-2 font-semibold text-amber-950">{title}</span>
        </nav>
        <DistrictSwitcher district={district && masterDistrictName(district)} districts={masterDistrictNames} />
      </div>
      <div className={`relative overflow-hidden rounded-[30px] border border-white/65 bg-gradient-to-br ${palette.hero} p-6 text-white shadow-clay-feature ${palette.glow}`}>
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="rounded-[20px] border border-white/35 bg-white/15 p-3 shadow-clay-soft"><LevelIcon k={level.icon} className={`h-8 w-8 ${palette.accent}`} /></div>
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h1 className="break-words text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
                <Badge className={`${palette.pill} ring-1`}>{level.label} factsheet</Badge>
              </div>
              {level.blurb && <p className="max-w-2xl text-sm text-orange-50/90">{level.blurb}</p>}
            </div>
          </div>
          {isDistrict && <FactsheetViewSwitcher view={view} />}
        </div>
      </div>
      {children}
      {noSubmission ? <NoPrapatraSubmitted key={dataPath}>{indicators}</NoPrapatraSubmitted> : indicators}
    </div>
  );
}
