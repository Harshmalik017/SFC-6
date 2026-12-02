"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, FileText, ListChecks, MapPinned, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LevelIcon } from "@/components/level-icon";
import { PrapatraFormTable } from "@/components/prapatra-form-table";
import { FactsheetFormatDialog } from "@/components/factsheet-format-dialog";
import catalog from "@/data/prapatra-catalog.json";
import { LEVELS, type Level } from "@/lib/factsheet";
import { FACTSHEET_FORMATS, resolveFactsheetFormat } from "@/lib/factsheet-formats";
import type { PrapatraForm } from "@/lib/prapatra-types";

type CatalogIndicator = {
  heading: string;
  subheading: string | null;
  label: string;
  labelHi: string;
  unit: string;
};
type CatalogForm = PrapatraForm & {
  indicatorCount: number;
  indicators: CatalogIndicator[];
};
type CatalogCategory = {
  id: string;
  label: string;
  forms: CatalogForm[];
};

const categories = catalog as CatalogCategory[];
const categoryFormat: Record<string, string> = {
  "gram-panchayat": "gram-panchayat-rural",
  "kshetra-panchayat": "block-rural",
  "jila-panchayat": "district-rural",
  "nagar-nikay": "nagar-nikay-urban",
};
const levelForCategory = (id: string) =>
  LEVELS.find((item) => item.slug === (
    id === "kshetra-panchayat" ? "block" :
    id
  )) as Level;

const coverageAreas = [
  ["General information", "Form 1", "Form 1", "Form 1", "Forms 1–2"],
  ["Taxes, charges and fees", "Form 2", "", "Form 2", "Forms 3, 17"],
  ["Income", "Form 3", "Form 2", "Form 3", "Forms 4–5"],
  ["Expenditure", "Form 4", "Form 3", "Form 4", "Forms 7–8"],
  ["Government scheme funds", "Form 5", "Form 4", "Form 5", "Form 6"],
  ["State / Central FC funds", "Forms 10–11", "Forms 5–6", "Forms 10–11", ""],
  ["Buildings, roads, bridges", "Form 6", "", "Form 6", "Forms 9–10"],
  ["Staff and salaries", "Form 7", "", "Form 7", "Form 11"],
  ["Dues and liabilities", "Forms 8, 12", "", "Forms 8, 12", "Forms 12–13"],
  ["Assets", "Form 9", "", "Form 9", "Forms 15–16"],
  ["Water, waste, fairs", "", "", "", "Forms 14, 18, 19"],
];

function CatalogDialog({
  category,
  mode,
  onClose,
}: {
  category: CatalogCategory;
  mode: "collection" | "indicators" | "forms";
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const level = levelForCategory(category.id);
  const [expanded, setExpanded] = useState<number | null>(
    mode === "indicators" ? category.forms[0]?.formNo ?? null : null,
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="catalog-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[min(96vw,1120px)] max-w-none overflow-hidden rounded-[28px] border border-white/80 bg-[#f7f0e4] p-0 text-amber-950 shadow-clay-dialog backdrop:bg-amber-950/50"
    >
      <header className={`sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-amber-200/80 bg-gradient-to-r ${level.theme?.card ?? "from-amber-100 to-orange-50"} px-5 py-4`}>
        <div className="flex min-w-0 items-center gap-3">
          <div className={`shrink-0 rounded-2xl bg-gradient-to-br ${level.theme?.hero ?? "from-orange-600 to-amber-400"} p-2.5 text-white shadow-md`}>
            <LevelIcon k={level.icon} className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${level.theme?.heading ?? "text-orange-800"}`}>
              {mode === "collection"
                ? "Data collection forms"
                : mode === "indicators"
                  ? "All indicators"
                  : "View forms"}
            </p>
            <h2 id="catalog-dialog-title" className="break-words text-lg font-bold leading-snug text-amber-950">{category.label}</h2>
            <p className="text-xs text-amber-900/60">
              {category.forms.length} Prapatra forms · {category.forms.reduce((total, form) => total + form.indicatorCount, 0)} supplied input rows
            </p>
          </div>
        </div>
        <Button variant="outline" size="icon" aria-label="Close" onClick={onClose} autoFocus>
          <X className="h-4 w-4" />
        </Button>
      </header>

      <div className="max-h-[calc(92dvh-88px)] space-y-5 overflow-y-auto p-4 sm:p-5">
        {mode === "collection" ? (
          <div className="grid gap-3 md:grid-cols-2">
            {category.forms.map((form) => (
              <article key={form.formNo} className="rounded-2xl border border-white/80 bg-[#fffaf0] p-4 shadow-clay-soft">
                <div className={`mb-3 h-1 rounded-full bg-gradient-to-r ${level.theme?.hero ?? "from-orange-600 to-amber-400"}`} />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Badge className={level.theme?.pill}>Form {form.formNo}</Badge>
                    <h3 className="mt-2 text-sm font-bold leading-snug text-amber-950">{form.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-amber-900/60">{form.titleHi}</p>
                  </div>
                  <Badge variant="outline" className="shrink-0">{form.indicatorCount} rows</Badge>
                </div>
                <p className="mt-3 rounded-xl bg-amber-100/60 px-3 py-2 text-[11px] text-amber-900/70">
                  Unit: {form.unit}
                </p>
              </article>
            ))}
          </div>
        ) : mode === "indicators" ? (
          <section className="space-y-3">
            <div>
              <h3 className="text-lg font-bold text-amber-950">Choose a form to inspect every supplied input row</h3>
            </div>
            <div className="space-y-2">
              {category.forms.map((form) => {
                const isOpen = expanded === form.formNo;
                return (
                  <article key={form.formNo} className="overflow-hidden rounded-2xl border border-white/80 bg-[#fffaf0] shadow-clay-soft">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : form.formNo)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-400/50"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-amber-950">Form {form.formNo}: {form.title}</span>
                        <span className="mt-0.5 block text-xs text-amber-900/55">{form.titleHi}</span>
                      </div>
                      <Badge variant="outline" className="shrink-0">{form.indicatorCount} indicators</Badge>
                    </button>
                    {isOpen && (
                      <div className="border-t border-amber-200/60 p-3 sm:p-4">
                        <ol className="grid gap-2 sm:grid-cols-2">
                          {form.indicators.map((indicator, index) => (
                            <li key={`${form.formNo}-${index}`} className="flex items-start gap-2 rounded-xl bg-white/65 px-3 py-2 text-xs leading-relaxed text-amber-950/80">
                              <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${level.theme?.accent ?? "text-orange-700"}`} />
                              <span>
                                {indicator.label}
                                {indicator.labelHi && indicator.labelHi !== indicator.label && (
                                  <span className="mt-0.5 block text-[11px] text-amber-900/55">{indicator.labelHi}</span>
                                )}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        ) : (
          <div className="space-y-5">
              {category.forms.map((form) => (
                <PrapatraFormTable
                  key={form.formNo}
                  form={form}
                  language="both"
                  entityId={category.id}
                  showDownloads={false}
                />
              ))}
          </div>
        )}
      </div>
    </dialog>
  );
}

export function FactsheetFormatsBrowser() {
  const [selected, setSelected] = useState<{ id: string; mode: "collection" | "indicators" | "forms" } | null>(null);
  const [selectedFormatId, setSelectedFormatId] = useState<string | null>(null);
  const selectedFormat = FACTSHEET_FORMATS.find((format) => format.id === selectedFormatId);
  const selectedCategory = categories.find((category) => category.id === selected?.id);
  const totalForms = categories.reduce((total, category) => total + category.forms.length, 0);
  const totalInputs = categories.reduce(
    (total, category) => total + category.forms.reduce((formTotal, form) => formTotal + form.indicatorCount, 0),
    0,
  );

  return (
    <section className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">SFC Prapatra API</p>
        <h1 className="text-3xl font-bold tracking-tight text-amber-950">Reports</h1>
      </header>

      <section aria-labelledby="report-overview-title">
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">At a glance</p>
          <h2 id="report-overview-title" className="mt-1 text-xl font-bold text-amber-950">Prapatra report coverage</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { value: categories.length, label: "Local-body types", icon: MapPinned, theme: "from-orange-600 to-amber-400" },
            { value: totalForms, label: "Total forms", icon: FileText, theme: "from-rose-600 to-orange-500" },
            { value: totalInputs, label: "Total data inputs", icon: ListChecks, theme: "from-amber-600 to-yellow-500" },
          ].map((item) => (
            <article key={item.label} className="flex items-center gap-4 rounded-[24px] border border-white/80 bg-[#fffaf0] p-5 shadow-clay-soft">
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${item.theme} text-white shadow-clay-button`}>
                <item.icon className="h-6 w-6" />
              </div>
              <div>
                <p className="text-3xl font-extrabold tracking-tight text-amber-950">{item.value}</p>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-amber-900/60">{item.label}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="local-body-categories-title">
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Organisation</p>
          <h2 id="local-body-categories-title" className="mt-1 text-xl font-bold text-amber-950">Local-body categories</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {categories.map((category) => {
            const level = levelForCategory(category.id);
            const inputs = category.forms.reduce((total, form) => total + form.indicatorCount, 0);
            return (
              <article key={category.id} className={`rounded-2xl border border-white/80 bg-gradient-to-br ${level.theme?.card ?? "from-amber-50 to-orange-50"} p-4 shadow-clay-soft`}>
                <div className="flex items-center gap-3">
                  <LevelIcon k={level.icon} className={`h-5 w-5 ${level.theme?.heading ?? "text-orange-700"}`} />
                  <h3 className="font-bold text-amber-950">{category.label}</h3>
                </div>
                <p className="mt-2 text-sm text-amber-900/65">{category.forms.length} forms · {inputs} data inputs</p>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="forms-cover-title">
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Information collected</p>
          <h2 id="forms-cover-title" className="mt-1 text-xl font-bold text-amber-950">What the forms cover</h2>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-300 bg-white shadow-clay-soft">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr>
                <th scope="col" className="w-[28%] border-r border-white/60 bg-blue-900 px-4 py-3 text-xs font-semibold text-white">Information theme</th>
                <th scope="col" className="border-r border-white/60 bg-green-600 px-4 py-3 text-center text-xs font-semibold text-white">Gram</th>
                <th scope="col" className="border-r border-white/60 bg-orange-500 px-4 py-3 text-center text-xs font-semibold text-white">Kshetra</th>
                <th scope="col" className="border-r border-white/60 bg-sky-600 px-4 py-3 text-center text-xs font-semibold text-white">Zila</th>
                <th scope="col" className="bg-purple-600 px-4 py-3 text-center text-xs font-semibold text-white">Nagar</th>
              </tr>
            </thead>
            <tbody>
              {coverageAreas.map(([theme, gram, kshetra, zilla, nagar], index) => (
                <tr key={theme} className={`border-b border-slate-300 last:border-0 ${index % 2 ? "bg-slate-100" : "bg-white"}`}>
                  <th scope="row" className="border-r border-slate-300 px-4 py-2.5 font-semibold text-slate-900">{theme}</th>
                  <td className="border-r border-slate-300 px-4 py-2.5 text-center text-slate-800">{gram}</td>
                  <td className="border-r border-slate-300 px-4 py-2.5 text-center text-slate-800">{kshetra}</td>
                  <td className="border-r border-slate-300 px-4 py-2.5 text-center text-slate-800">{zilla}</td>
                  <td className="px-4 py-2.5 text-center text-slate-800">{nagar}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="browse-forms-title">
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Browse by local-body type</p>
          <h2 id="browse-forms-title" className="mt-1 text-xl font-bold text-amber-950">Forms, indicators and factsheet formats</h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {categories.map((category) => {
          const level = levelForCategory(category.id);
          return (
            <Card key={category.id} className="group flex h-full flex-col transition-all duration-150 hover:-translate-y-1 hover:shadow-clay-card-hover">
              <CardHeader className="flex-1">
                <div className={`mb-3 flex h-12 w-12 items-center justify-center rounded-[18px] border border-white/80 bg-gradient-to-br ${level.theme?.hero ?? "from-orange-600 to-amber-400"} text-white shadow-clay-soft`}>
                  <LevelIcon k={level.icon} className="h-6 w-6" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>{category.label}</CardTitle>
                  <Badge className={level.theme?.pill}>{category.forms.length} forms</Badge>
                </div>
              </CardHeader>
              <CardContent className="grid gap-2">
                <Button variant="accent" className="w-full" onClick={() => setSelected({ id: category.id, mode: "collection" })}>
                  <FileText className="h-4 w-4" />
                  Data Collection Form
                </Button>
                <Button variant="outline" className="w-full" onClick={() => setSelected({ id: category.id, mode: "indicators" })}>
                  <ListChecks className="h-4 w-4" />
                  <span className="min-w-0">All Indicators</span>
                </Button>
                <Button variant="outline" className="w-full" onClick={() => setSelectedFormatId(categoryFormat[category.id])}>
                  <BookOpen className="h-4 w-4" />
                  Factsheet Format
                </Button>
                <Button variant="outline" className="w-full" onClick={() => setSelected({ id: category.id, mode: "forms" })}>
                  <FileText className="h-4 w-4" />
                  View Forms
                </Button>
              </CardContent>
            </Card>
          );
        })}
        </div>
      </section>

      <section aria-labelledby="factsheet-formats-title">
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Preview and download</p>
          <h2 id="factsheet-formats-title" className="mt-1 text-xl font-bold text-amber-950">All 7 factsheet formats</h2>
          <p className="mt-2 text-sm text-amber-900/75">View the current location-based formats and generate blank PDFs, including five-year comparisons and percentage indicators where applicable.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {FACTSHEET_FORMATS.map((format) => {
            const { level } = resolveFactsheetFormat(format);
            return <Card key={format.id} className="flex h-full flex-col">
              <CardHeader className={`flex-1 rounded-t-[inherit] bg-gradient-to-br ${level.theme?.card}`}>
                <div className="flex items-center gap-3"><LevelIcon k={level.icon} className={`h-6 w-6 shrink-0 ${level.theme?.heading}`} /><CardTitle>{format.title}</CardTitle></div>
                <Badge className={`${level.theme?.pill} w-fit`}>{format.view === "urban" ? "Urban" : "Rural"}</Badge>
                <p className="text-sm leading-relaxed text-amber-900/80">{format.description}</p>
              </CardHeader>
              <CardContent className="pt-4"><Button variant="accent" className="w-full" onClick={() => setSelectedFormatId(format.id)}><BookOpen className="h-4 w-4" />View Factsheet Format</Button></CardContent>
            </Card>;
          })}
        </div>
      </section>

      {selectedFormat && <FactsheetFormatDialog key={selectedFormat.id} format={selectedFormat} onClose={() => setSelectedFormatId(null)} />}
      {selected && selectedCategory && (
        <CatalogDialog
          key={`${selected.id}-${selected.mode}`}
          category={selectedCategory}
          mode={selected.mode}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}
