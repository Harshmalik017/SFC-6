"use client";
import { useState } from "react";
import { Filter, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Theme } from "@/features/factsheets/model";
import { ThemedSelect } from "@/components/ui/themed-select";
import type { Tbl } from "../model";
import type { Counts } from "@/lib/domain/numbers";
import { FactsheetSummary } from "./factsheet-summary";
import { CATEGORY_ICONS, CATEGORY_LABELS } from "./category-meta";
import { categoryHeading } from "../headings";
const CI: Record<string, typeof Layers> = CATEGORY_ICONS;
const categoryLabels: Record<string, string> = CATEGORY_LABELS;
export function CatFilter({ sections, theme, actions, tables, counts, title }: { sections: { cat: string; node: React.ReactNode }[]; theme: Theme; actions?: React.ReactNode; tables?: Tbl[]; counts?: Counts; title?: string }) {
  const [sel, setSel] = useState("All");
  const options = [{ slug: "All", name: "All sections" }, ...sections.map((section) => ({ slug: section.cat, name: tables ? categoryHeading(section.cat, tables) : categoryLabels[section.cat] ?? section.cat }))];
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="hidden items-center gap-1 text-xs font-medium text-amber-900 sm:flex"><Filter className="h-3.5 w-3.5" />Category</span>
          <div className="w-full min-w-0 max-w-72"><ThemedSelect value={sel} onChange={setSel} options={options} placeholder="All categories" label="Filter by category" clearable={false} /></div>
        </div>
        {actions && <div className="shrink-0 self-end">{actions}</div>}
      </div>
      {tables && <FactsheetSummary tables={tables} counts={counts} theme={theme} category={sel} title={title} />}
      {!tables && <div className="min-w-0 rounded-2xl border border-amber-200 bg-white/40 p-3 sm:p-5">
      <h2 className="text-base font-semibold text-amber-950">Indicator values and reporting years</h2>
      <div className="mt-4 space-y-5">{sections.filter((s) => sel === "All" || s.cat === sel).map((s) => { const I = CI[s.cat] ?? Layers; return <section key={s.cat} className="space-y-4"><h2 className="flex items-center gap-2 border-b pb-2 text-lg font-semibold text-amber-950"><I className={cn("h-5 w-5 shrink-0", theme.heading)} />{categoryLabels[s.cat] ?? s.cat}</h2>{s.node}</section>; })}</div>
      </div>}
    </div>
  );
}
