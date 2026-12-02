"use client";
import { useId, useState } from "react";
import { Calculator, FileSpreadsheet, FileText, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFactValue, nr, type Theme, type Tbl } from "@/lib/factsheet";
import type { Counts } from "@/lib/locations";
function save(name: string, mime: string, body: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + body], { type: mime + ";charset=utf-8" })); a.download = name; a.click(); URL.revokeObjectURL(a.href); }
export function Downloads({ base, head, body, json, showTableExports = true }: { base: string; head: string[]; body: string[][]; json?: unknown; showTableExports?: boolean }) {
  const csv = () => save(`${base}.csv`, "text/csv", [head, ...body].map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n"));
  const esc = (c: string) => c.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const xls = () => save(`${base}.xls`, "application/vnd.ms-excel", `<table><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`);
  const jsonFile = () => { if (json !== undefined) save(`${base}.json`, "application/json", JSON.stringify(json, null, 2)); };
  return <div className="flex flex-wrap items-center gap-2">
    {showTableExports && <><Button size="sm" variant="green" onClick={xls}><FileSpreadsheet className="h-4 w-4" />Excel</Button><Button size="sm" variant="green" onClick={csv}><FileText className="h-4 w-4" />CSV</Button></>}{json !== undefined && <Button size="sm" variant="green" onClick={jsonFile}><FileText className="h-4 w-4" />JSON</Button>}
  </div>;
}
export function FactTable({ t, counts = {}, theme }: { t: Tbl; counts?: Counts; theme: Theme }) {
  const [showCalculations, setShowCalculations] = useState(false);
  const calculationsId = useId();
  const rows = t.rows.map(nr);
  const valueAt = (label: string, column: string, index: number) => counts[`${label}::${column}`] ?? (index === 0 ? counts[label] : undefined) ?? "";
  const body = rows.map((r, rowIndex) => [r.l, r.u ?? t.unit, ...t.cols.map((c, i) => t.data?.[rowIndex]?.[i] ?? valueAt(r.l, c, i)), r.n ?? "", r.d ?? ""]);
  const ratios = rows.filter((r) => r.n);
  const notes = ratios.map((r) => ({ label: r.l, numerator: r.n!, denominator: r.d! }));
  const hasData = body.some((r) => r.slice(2, 2 + t.cols.length).some((value) => value && !/^(Not loaded|(?:Not reported|Unavailable)(?: \[.*\])?|Body-level only|—|-)$/.test(value)));
  return (
    <Card className="overflow-hidden">
      <div className={`h-1.5 bg-gradient-to-r ${theme.hero}`} />
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0"><div className="min-w-0 space-y-2"><div className="flex flex-wrap items-center gap-2"><CardTitle className="break-words leading-snug">{t.title}</CardTitle>{t.sourceLabel && <Badge className={`${theme.pill} whitespace-normal`}>{t.sourceLabel}</Badge>}<Badge variant={hasData ? "secondary" : "warn"}>{hasData ? t.data ? "Department indicators" : counts["__data-status"] ?? "Data loaded" : "No reported values"}</Badge></div>{t.src && !t.sourceLabel && <p className="break-words text-xs leading-relaxed text-amber-900">{t.src}</p>}</div>
        {notes.length > 0 && <button type="button" aria-label={`${showCalculations ? "Hide" : "Show"} calculation details for ${t.title}`} aria-expanded={showCalculations} aria-controls={calculationsId} onClick={() => setShowCalculations((current) => !current)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-200 bg-sky-50 text-sky-700 shadow-sm transition hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40"><Info className="h-4 w-4" /></button>}
      </CardHeader>
      <CardContent>
        <div tabIndex={0} role="region" aria-label={`${t.title} indicators, scroll horizontally if needed`} className="overflow-x-auto rounded-2xl border border-amber-200/80 bg-[#fffdf8] shadow-[inset_3px_3px_8px_rgba(129,91,37,0.06),inset_-3px_-3px_8px_rgba(255,255,255,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"><table className="w-full min-w-[560px] text-sm leading-relaxed"><thead className={`bg-gradient-to-r ${theme.hero} text-white`}><tr><th scope="col" className="min-w-[200px] border-b border-white/20 bg-black/45 px-3 py-3 text-left text-xs font-semibold">Indicator</th><th scope="col" className="min-w-[80px] border-b border-white/20 bg-black/45 px-3 py-3 text-left text-xs font-semibold">Unit</th>{t.cols.map((c, index) => <th key={`${c}-${index}`} scope="col" className="min-w-[110px] max-w-[220px] break-words border-b border-white/20 bg-black/45 px-3 py-3 text-right text-xs font-semibold">{c}</th>)}</tr></thead>
          <tbody>{rows.map((r, rowIndex) => <tr key={`${r.l}-${rowIndex}`} className="border-b border-amber-100/80 transition-colors last:border-0 hover:bg-amber-50/70"><td className="max-w-[360px] break-words px-3 py-3 align-top text-amber-950">{r.l}{t.contexts?.[rowIndex] && <span className="mt-1 block text-xs leading-relaxed text-amber-900">{t.contexts[rowIndex]}</span>}</td><td className="break-words px-3 py-3 align-top text-xs text-amber-900">{r.u ?? t.unit}</td>{t.cols.map((c, i) => { const value = t.data?.[rowIndex]?.[i] ?? valueAt(r.l, c, i); return <td key={`${c}-${i}`} className="max-w-[220px] break-words px-3 py-3 text-right align-top font-semibold text-amber-950">{formatFactValue(value, r.u ?? t.unit)}</td>; })}</tr>)}</tbody></table></div>
        {t.note && <p className="mt-3 break-words text-xs leading-relaxed text-amber-900">{t.note}</p>}
        {notes.length > 0 && <div id={calculationsId} hidden={!showCalculations} className="mt-3 rounded-2xl border border-sky-200 bg-sky-50/90 p-4 text-sky-950 shadow-sm">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-sky-800"><Calculator className="h-4 w-4" />Calculation details</h4>
          <ul className="mt-2 grid gap-2 text-xs leading-relaxed">{notes.map((note) => <li key={note.label} className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-100 bg-white/75 px-3 py-2">
            <b className="mr-1 font-semibold text-sky-950">{note.label}</b>
            <span className="rounded-full border border-sky-200 bg-sky-100 px-2.5 py-1 text-sky-900">Numerator: {note.numerator}</span>
            <span className="rounded-full border border-sky-200 bg-sky-100 px-2.5 py-1 text-sky-900">Denominator: {note.denominator}</span>
          </li>)}</ul>
        </div>}
        {hasData && counts["__data-note"] && <p className="mt-2 text-[11px] text-muted-foreground">{counts["__data-note"]}</p>}
      </CardContent>
    </Card>
  );
}
