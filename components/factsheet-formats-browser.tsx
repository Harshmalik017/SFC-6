"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, FileText, ListChecks, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LevelIcon } from "@/components/level-icon";
import catalog from "@/data/prapatra-catalog.json";
import { CATS, LEVELS, type Level } from "@/lib/factsheet";

type CatalogIndicator = {
  heading: string;
  subheading: string | null;
  label: string;
  labelHi: string;
  unit: string;
};
type CatalogForm = {
  formNo: number;
  title: string;
  titleHi: string;
  unit: string;
  indicatorCount: number;
  indicators: CatalogIndicator[];
};
type CatalogCategory = {
  id: string;
  label: string;
  forms: CatalogForm[];
};

const categories = catalog as CatalogCategory[];
const levelForCategory = (id: string) =>
  LEVELS.find((item) => item.slug === (
    id === "kshetra-panchayat" ? "block" :
    id === "jila-panchayat" ? "district" :
    id
  )) as Level;

function CatalogDialog({
  category,
  mode,
  onClose,
}: {
  category: CatalogCategory;
  mode: "collection" | "indicators" | "factsheet";
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const level = levelForCategory(category.id);
  const tables = level.views?.rural.tables ?? level.tables;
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
                  : "Factsheet format"}
            </p>
            <h2 id="catalog-dialog-title" className="truncate text-lg font-bold text-amber-950">{category.label}</h2>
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
                  Data unit: {form.unit}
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
          <section className="space-y-3">
              {CATS.filter((categoryName) => tables.some((table) => table.cat === categoryName)).map((categoryName) => (
                <section key={categoryName} className="space-y-2">
                  <h4 className={`border-b border-amber-200/80 pb-1.5 text-sm font-bold ${level.theme?.heading ?? "text-orange-800"}`}>{categoryName}</h4>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {tables.filter((table) => table.cat === categoryName).map((table) => (
                      <article key={table.id} className="rounded-2xl border border-white/80 bg-[#fffaf0] p-4 shadow-clay-soft">
                        <div className="flex items-start justify-between gap-3">
                          <h5 className="text-sm font-bold text-amber-950">{table.title}</h5>
                          <Badge variant="outline" className="shrink-0">{table.rows.length}</Badge>
                        </div>
                        <p className="mt-1 text-[11px] text-amber-900/55">{table.unit}{table.cols.length ? ` · ${table.cols.join(" · ")}` : ""}</p>
                        <ul className="mt-3 space-y-1.5">
                          {table.rows.map((row, index) => (
                            <li key={`${table.id}-${index}`} className="flex items-start gap-2 text-xs leading-relaxed text-amber-950/75">
                              <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${level.theme?.accent ?? "text-orange-700"}`} />
                              {typeof row === "string" ? row : row[0]}
                            </li>
                          ))}
                        </ul>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
          </section>
        )}
      </div>
    </dialog>
  );
}

export function FactsheetFormatsBrowser() {
  const [selected, setSelected] = useState<{ id: string; mode: "collection" | "indicators" | "factsheet" } | null>(null);
  const selectedCategory = categories.find((category) => category.id === selected?.id);

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">SFC Prapatra API</p>
        <h1 className="text-3xl font-bold tracking-tight text-amber-950">Data collection forms and indicators</h1>
      </header>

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
                <Button variant="outline" className="w-full" onClick={() => setSelected({ id: category.id, mode: "factsheet" })}>
                  <BookOpen className="h-4 w-4" />
                  Factsheet Format
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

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
