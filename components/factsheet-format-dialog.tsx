"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CatFilter } from "@/components/cat-filter";
import { FactTable } from "@/components/fact-table";
import { FactsheetPdfButton } from "@/components/factsheet-pdf-button";
import { LevelIcon } from "@/components/level-icon";
import { CATS } from "@/lib/factsheet";
import { resolveFactsheetFormat, type FactsheetFormat } from "@/lib/factsheet-formats";

export function FactsheetFormatDialog({ format, onClose }: { format: FactsheetFormat; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { level, tables } = resolveFactsheetFormat(format);
  const theme = level.theme!;
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  const sections = CATS.filter((cat) => tables.some((table) => table.cat === cat)).map((cat) => ({
    cat, node: <div className="space-y-4">{tables.filter((table) => table.cat === cat).map((table) => <FactTable key={table.id} t={table} theme={theme} />)}</div>,
  }));
  return <dialog
    ref={ref} aria-labelledby="factsheet-format-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    className="fixed inset-0 m-auto max-h-[92dvh] w-[min(96vw,1120px)] max-w-none overflow-hidden rounded-[28px] border border-white/80 bg-[#f7f0e4] p-0 text-amber-950 shadow-clay-dialog backdrop:bg-amber-950/50"
  >
    <header className={`flex items-center justify-between gap-3 border-b border-amber-200/80 bg-gradient-to-r ${theme.card} px-5 py-4`}>
      <div className="flex min-w-0 items-center gap-3">
        <div className={`shrink-0 rounded-2xl bg-gradient-to-br ${theme.hero} p-2.5 text-white`}><LevelIcon k={level.icon} className="h-6 w-6" /></div>
        <div className="min-w-0"><p className={`text-xs font-bold ${theme.heading}`}>Factsheet format</p><h2 id="factsheet-format-title" className="break-words text-lg font-bold">{format.title}</h2><Badge className={theme.pill}>{format.view === "urban" ? "Urban" : "Rural"}</Badge></div>
      </div>
      <Button variant="outline" size="icon" aria-label="Close factsheet format" onClick={onClose} autoFocus><X className="h-4 w-4" /></Button>
    </header>
    <div className="max-h-[calc(92dvh-120px)] space-y-4 overflow-y-auto p-4 sm:p-5">
      <p className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-950">{format.description} This blank format uses the same indicators, reporting periods and calculation definitions as the location factsheet. Values are &quot;-&quot;; no sample submissions are included.</p>
      <CatFilter sections={sections} theme={theme} actions={<FactsheetPdfButton title={`${format.documentTitle} (Format)`} levelLabel={level.label} levelSlug={level.slug} view={format.view} tables={tables} counts={{}} label="Generate PDF" />} />
    </div>
  </dialog>;
}
