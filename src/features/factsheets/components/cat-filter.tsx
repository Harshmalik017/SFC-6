"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Filter, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Theme } from "@/features/factsheets/model";
import type { Tbl } from "../model";
import type { Counts } from "@/lib/domain/numbers";
import { FactsheetSummary } from "./factsheet-summary";
import { CATEGORY_ICONS } from "./category-meta";
import { categoryHeading, categoryTitle } from "../headings";
import { SectionHeading } from "./section-heading";
import { FormViewButton } from "./form-view-button";
import { formRefs } from "../form-refs";
import { useFactsheetLanguage } from "./factsheet-language";
import type { PrapatraEntity } from "@/lib/api/prapatra-types";
const CI: Record<string, typeof Layers> = CATEGORY_ICONS;
export function CatFilter({ sections, theme, actions, tables, counts, title, entity, masterPath }: { sections: { cat: string; node: React.ReactNode }[]; theme: Theme; actions?: React.ReactNode; tables?: Tbl[]; counts?: Counts; title?: string; entity?: PrapatraEntity; masterPath?: string }) {
  const { language, text } = useFactsheetLanguage();
  const categoryLabel = (category: string) => categoryHeading(category, tables ?? [], language);
  const [selected, setSelected] = useState(() => sections.map((section) => section.cat));
  const dropdown = useRef<HTMLDetailsElement>(null);
  const selectAll = useRef<HTMLInputElement>(null);
  const all = sections.every((section) => selected.includes(section.cat));
  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = selected.length > 0 && !all;
  }, [selected, all]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (dropdown.current && !dropdown.current.contains(event.target as Node)) dropdown.current.open = false;
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="hidden items-center gap-1 text-xs font-medium text-amber-900 sm:flex"><Filter className="h-3.5 w-3.5" />{text("Category")}</span>
          <details ref={dropdown} className="relative w-full min-w-0 max-w-72" onKeyDown={(event) => {
            if (event.key === "Escape" && dropdown.current?.open) {
              event.preventDefault();
              event.stopPropagation();
              dropdown.current.open = false;
              dropdown.current.querySelector("summary")?.focus();
            }
          }}>
            <summary aria-label={text("Filter by category")} className="clay-inset flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-3 py-2 text-sm text-amber-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">
              <span className="min-w-0 break-words">{all ? text("All categories") : selected.length === 1 ? categoryLabel(selected[0]) : text(`${selected.length} categories selected`)}</span><ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
            </summary>
            <fieldset className="absolute z-30 mt-2 max-h-80 w-full overflow-y-auto overscroll-contain rounded-2xl border border-orange-200 bg-[#fffaf0] p-2 shadow-clay-dialog">
              <legend className="sr-only">{text("Visible categories")}</legend>
              <label className="flex cursor-pointer items-center gap-2 border-b border-amber-200 p-2 text-sm font-semibold"><input ref={selectAll} type="checkbox" checked={all} onChange={(event) => setSelected(event.target.checked ? sections.map((section) => section.cat) : [])} className="h-4 w-4 shrink-0 accent-orange-600" />{text("All categories")}</label>
              {sections.map((section) => <label key={section.cat} className="flex cursor-pointer items-start gap-2 rounded-xl p-2 text-sm hover:bg-orange-50">
                <input type="checkbox" checked={selected.includes(section.cat)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, section.cat] : current.filter((cat) => cat !== section.cat))} className="mt-0.5 h-4 w-4 shrink-0 accent-orange-600" />
                <span className="min-w-0 break-words">{categoryLabel(section.cat)}</span>
              </label>)}
            </fieldset>
          </details>
        </div>
        <div className="flex flex-wrap items-start justify-end gap-2 self-end">
          {tables && <FormViewButton title={title ?? "Factsheet"} refs={formRefs(tables)} entity={entity} masterPath={masterPath} />}
          {actions}
        </div>
      </div>
      {!selected.length && <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{text("No categories selected. Choose categories to display.")}</p>}
      {tables && <FactsheetSummary tables={tables} counts={counts} theme={theme} categories={selected} title={title} />}
      {!tables && <div className="min-w-0 rounded-2xl border border-amber-200 bg-white/40 p-3 sm:p-5">
      <h2 className="text-lg font-bold tracking-tight text-amber-950">Indicator values and reporting years</h2>
      <div className="mt-4 space-y-5">{sections.filter((s) => selected.includes(s.cat)).map((s) => { const I = CI[s.cat] ?? Layers; const { en, hi } = categoryTitle(s.cat); return <section key={s.cat} className="space-y-4"><SectionHeading en={en} hi={hi} icon={<I aria-hidden="true" className={cn("h-6 w-6 shrink-0", theme.heading)} />} />{s.node}</section>; })}</div>
      </div>}
    </div>
  );
}
