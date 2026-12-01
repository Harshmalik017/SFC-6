"use client";
import { FileSpreadsheet, FileText, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { nr, type Theme, type Tbl } from "@/lib/factsheet";
import type { Counts } from "@/lib/locations";
function save(name: string, mime: string, body: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + body], { type: mime + ";charset=utf-8" })); a.download = name; a.click(); URL.revokeObjectURL(a.href); }
export function Downloads({ base, head, body, json, notes = [] }: { base: string; head: string[]; body: string[][]; json?: unknown; notes?: { label: string; numerator: string; denominator: string }[] }) {
  const csv = () => save(`${base}.csv`, "text/csv", [head, ...body].map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n"));
  const esc = (c: string) => c.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const xls = () => save(`${base}.xls`, "application/vnd.ms-excel", `<table><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`);
  const jsonFile = () => { if (json !== undefined) save(`${base}.json`, "application/json", JSON.stringify(json, null, 2)); };
  return <div className="flex flex-wrap items-center gap-2">
    {notes.length > 0 && <div className="group relative">
      <button type="button" aria-label="Show indicator calculation details" className="flex h-7 w-7 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-blue-700 shadow-sm transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40">
        <Info className="h-4 w-4" />
      </button>
      <div role="tooltip" className="pointer-events-none absolute right-0 top-full z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-blue-200 bg-white p-3 text-left text-xs leading-relaxed text-slate-700 opacity-0 shadow-xl transition group-hover:opacity-100 group-focus-within:opacity-100">
        <ul className="list-disc space-y-1.5 pl-4">{notes.map((note) => <li key={note.label}><b className="font-semibold text-slate-900">{note.label}</b> — Numerator: {note.numerator}; Denominator: {note.denominator}.</li>)}</ul>
      </div>
    </div>}
    <Button size="sm" variant="green" onClick={xls}><FileSpreadsheet className="h-4 w-4" />Excel</Button><Button size="sm" variant="green" onClick={csv}><FileText className="h-4 w-4" />CSV</Button>{json !== undefined && <Button size="sm" variant="green" onClick={jsonFile}><FileText className="h-4 w-4" />JSON</Button>}
  </div>;
}
export function FactTable({ t, scope, counts = {}, theme }: { t: Tbl; scope: string; counts?: Counts; theme: Theme }) {
  const rows = t.rows.map(nr);
  const base = `${scope}-${t.id}`.replace(/[^a-z0-9-]+/gi, "-").toLowerCase();
  const head = ["Indicator", "Unit", ...t.cols, "Numerator", "Denominator"];
  const valueAt = (label: string, column: string, index: number) => counts[`${label}::${column}`] ?? (index === 0 ? counts[label] : undefined) ?? "";
  const body = rows.map((r) => [r.l, r.u ?? t.unit, ...t.cols.map((c, i) => valueAt(r.l, c, i)), r.n ?? "", r.d ?? ""]);
  const ratios = rows.filter((r) => r.n);
  const notes = ratios.map((r) => ({ label: r.l, numerator: r.n!, denominator: r.d! }));
  const hasData = body.some((r) => r.slice(2, 2 + t.cols.length).some(Boolean));
  return (
    <Card className="overflow-hidden">
      <div className={`h-1.5 bg-gradient-to-r ${theme.hero}`} />
      <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0"><div className="flex flex-wrap items-center gap-2"><CardTitle>{t.title}</CardTitle><Badge variant={hasData ? "secondary" : "warn"}>{hasData ? counts["__data-status"] ?? "Data loaded" : "Awaiting department data"}</Badge></div><Downloads base={base} head={head} body={body} notes={notes} /></CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-2xl border border-amber-200/80 bg-[#fffdf8] shadow-[inset_3px_3px_8px_rgba(129,91,37,0.06),inset_-3px_-3px_8px_rgba(255,255,255,0.8)]"><table className="w-full min-w-[560px] text-sm"><thead className={`bg-gradient-to-r ${theme.hero} text-white`}><tr><th className="border-b border-white/20 py-2 pl-3 pr-3 text-left text-xs font-semibold">Indicator</th><th className="border-b border-white/20 px-2 py-2 text-left text-xs font-semibold">Unit</th>{t.cols.map((c) => <th key={c} className="border-b border-white/20 px-2 py-2 text-right text-xs font-semibold">{c}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.l} className="border-b border-amber-100/80 transition-colors last:border-0 hover:bg-amber-50/70"><td className="py-2 pl-3 pr-3 text-amber-950">{r.l}</td><td className="px-2 py-2 text-xs text-amber-900/60">{r.u ?? t.unit}</td>{t.cols.map((c, i) => { const value = valueAt(r.l, c, i); return <td key={c} className={value ? "px-2 py-2 text-right font-semibold text-orange-800" : "px-2 py-2 text-right text-amber-900/45"}>{value || "—"}</td>; })}</tr>)}</tbody></table></div>
        {hasData && counts["__data-note"] && <p className="mt-2 text-[11px] text-muted-foreground">{counts["__data-note"]}</p>}
      </CardContent>
    </Card>
  );
}
