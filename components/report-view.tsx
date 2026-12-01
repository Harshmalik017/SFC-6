"use client";
import { useEffect, useRef, useState } from "react";
import { Filter, Languages, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { findReport } from "@/lib/reports";

export function ReportView({ id, onClose }: { id: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [lang, setLang] = useState<"hi" | "en">("hi");
  const [sel, setSel] = useState<string | "all">("all");
  const selectedReport = findReport(id);
  const report = selectedReport?.[lang];
  const pages = report?.pages.filter((page) => !page.cover) ?? [];
  const sectionName = (page: (typeof pages)[number]) =>
    page.tables[0]?.name ||
    page.s ||
    page.f[0]?.[0] ||
    `Section ${page.n}`;
  const sections = pages.reduce<{ name: string; pages: typeof pages }[]>((groups, page) => {
    const name = sectionName(page).replace(/\s+\(contd\.\).*$/i, "").trim();
    const normalized = name.replace(/^(?:\d+\s*[-–.]\s*)/, "");
    const existing = groups.find((group) =>
      group.name === name ||
      group.name.replace(/^(?:\d+\s*[-–.]\s*)/, "") === normalized
    );
    if (existing) existing.pages.push(page);
    else groups.push({ name, pages: [page] });
    return groups;
  }, []);
  const sectionFields = (section: (typeof sections)[number]) => {
    const seen = new Set<string>();
    return section.pages.flatMap((page) => page.f).filter(([key]) => {
      const normalized = key.replace(/\s+/g, " ").trim();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  };
  const visibleSections = sel === "all"
    ? sections
    : sections.filter((section) => section.name === sel);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const chip = (on: boolean) => cn(
    "rounded-full border px-3 py-1.5 text-xs font-medium transition",
    on
      ? "border-orange-500/15 bg-gradient-to-br from-orange-600 to-amber-400 text-white shadow-clay-button"
      : "border-white/80 bg-[#fffaf0] text-amber-900 shadow-clay-soft hover:text-orange-800",
  );

  if (!selectedReport || !report) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="report-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[min(96vw,1280px)] max-w-none overflow-hidden rounded-[28px] border border-white/80 bg-[#f7f0e4] p-0 text-amber-950 shadow-clay-dialog backdrop:bg-amber-950/50"
    >
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/80 bg-gradient-to-r from-orange-100 via-amber-50 to-yellow-100 px-5 py-4">
        <div className="min-w-0">
          <h2 id="report-dialog-title" className="truncate text-lg font-bold text-amber-950">{selectedReport.label}</h2>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-2xl border border-white/80 bg-[#fffaf0] p-1 shadow-[inset_3px_3px_7px_rgba(129,91,37,0.08),inset_-3px_-3px_7px_rgba(255,255,255,0.8)]" role="group" aria-label="Report language">
            {(["hi", "en"] as const).map((value) => (
              <button key={value} className={chip(lang === value)} onClick={() => { setLang(value); setSel("all"); }}>
                {value === "hi" ? "हिन्दी" : "English"}
              </button>
            ))}
          </div>
          <Button variant="outline" size="icon" aria-label="Close report" onClick={onClose} autoFocus>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="max-h-[calc(92dvh-88px)] space-y-5 overflow-y-auto p-5">
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-1 text-xs font-semibold text-amber-900/65"><Filter className="h-3.5 w-3.5 text-orange-600" />Section</span>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            <button className={chip(sel === "all")} onClick={() => setSel("all")}>All Sections</button>
            {sections.map((section) => (
              <button
                key={section.name}
                className={`${chip(sel === section.name)} min-w-0 justify-start text-left leading-snug`}
                onClick={() => setSel(section.name)}
                title={section.name}
              >
                <span className="line-clamp-2">{section.name}</span>
              </button>
            ))}
          </div>
          <span className="ml-auto flex items-center gap-1 text-[11px] text-amber-900/55"><Languages className="h-3.5 w-3.5" />{lang === "hi" ? "Hindi" : "English"}</span>
        </div>

        {visibleSections.map((section) => (
          <Card key={section.name}>
            <CardHeader>
              <h3 className="text-base font-bold text-amber-950">{section.name}</h3>
            </CardHeader>
            <CardContent className="space-y-5">
              {sectionFields(section).length > 0 && (
                <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  {sectionFields(section).map(([key, value], fieldIndex) => (
                    <div key={`${key}-${fieldIndex}`} className="flex gap-2 border-b border-amber-200/70 py-1">
                      <dt className="text-amber-900/60">{key}:</dt>
                      <dd className="text-amber-950">{value || "________"}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {section.pages.map((page, pageIndex) => (
                <div key={page.n} className={cn(pageIndex > 0 && "border-t border-dashed border-amber-200 pt-5")}>
                  {page.tables.map((table, index) => (
                    <div key={index} className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>{table.unit && <p className="text-xs text-amber-900/55">{table.unit}</p>}</div>
                      </div>
                      <div className="overflow-x-auto rounded-2xl border border-amber-200/80 bg-[#fffdf8] shadow-[inset_3px_3px_8px_rgba(129,91,37,0.06),inset_-3px_-3px_8px_rgba(255,255,255,0.8)]">
                        <table className="w-full min-w-[520px] text-sm">
                          <thead className="bg-gradient-to-r from-orange-600 to-amber-500 text-white"><tr>{table.cols.map((column, columnIndex) => <th key={columnIndex} className="border-b border-white/20 px-2 py-2 text-left text-xs font-semibold">{column}</th>)}</tr></thead>
                          <tbody>{table.rows.map((row, rowIndex) => <tr key={rowIndex} className={cn("border-b border-amber-100/80 last:border-0", row.t === "h" && "bg-amber-100/70 font-semibold", row.t === "t" && "bg-orange-100/70 font-semibold")}>{row.c.map((cell, cellIndex) => <td key={cellIndex} className={cn("whitespace-pre-line px-2 py-1.5 align-top", cellIndex > 1 && "min-w-[64px] text-amber-900/65")}>{cell}</td>)}</tr>)}</tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </dialog>
  );
}
