"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFactValue, nr, type Theme, type Tbl } from "@/features/factsheets/model";
import type { Counts } from "@/lib/domain/numbers";
import { displayUnit, unitForColumn } from "@/lib/domain/currency";
import { useFactsheetLanguage } from "./factsheet-language";
export function FactTable({ t, counts = {}, theme, preview = false }: { t: Tbl; counts?: Counts; theme: Theme; preview?: boolean }) {
  const { text } = useFactsheetLanguage();
  const rows = t.rows.map(nr);
  const keys = t.columnKeys ?? t.cols;
  const columnLabel = (label: string, index: number) => {
    const unit = unitForColumn(t.unit, keys[index], keys);
    return <>{text(label)}{unit !== t.unit && <span className="block text-[11px] font-normal">{text(displayUnit(unit, t.cat))}</span>}</>;
  };
  const valueAt = (label: string, column: string, index: number) => counts[`${label}::${column}`] ?? (index === 0 ? counts[label] : undefined) ?? "";
  const body = rows.map((r, rowIndex) => [r.l, r.u ?? t.unit, ...t.cols.map((c, i) => t.data?.[rowIndex]?.[i] ?? valueAt(r.l, c, i)), r.n ?? "", r.d ?? ""]);
  const hasData = body.some((r) => r.slice(2, 2 + t.cols.length).some((value) => value && !/^(Not loaded|(?:Not reported|Unavailable)(?: \[.*\])?|Body-level only|—|-)$/.test(value)));
  return (
    <Card className="overflow-hidden">
      <div className={`h-1.5 bg-gradient-to-r ${theme.hero}`} />
      <CardHeader className={`gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0 ${preview ? `border-b border-amber-200/80 bg-gradient-to-r ${theme.card}` : ""}`}><div className="min-w-0 space-y-2"><div className="flex flex-wrap items-center gap-2"><CardTitle className="break-words leading-snug">{text(t.title)}</CardTitle>{!preview && t.sourceLabel && <Badge className={`${theme.pill} whitespace-normal`}>{text(t.sourceLabel)}</Badge>}{t.showDataStatus !== false && <Badge variant={hasData ? "secondary" : "warn"}>{text(hasData ? t.data ? "Department indicators" : counts["__data-status"] ?? "Data loaded" : "No reported values")}</Badge>}</div>{!preview && t.src && !t.sourceLabel && <p className="break-words text-xs leading-relaxed text-amber-900">{text(t.src)}</p>}</div>
      </CardHeader>
      <CardContent className={preview ? "pt-4" : undefined}>
        <div tabIndex={0} role="region" aria-label={`${text(t.title)} indicators, scroll horizontally if needed`} className="overflow-x-auto rounded-2xl border border-amber-200/80 bg-[#fffdf8] shadow-[inset_3px_3px_8px_rgba(129,91,37,0.06),inset_-3px_-3px_8px_rgba(255,255,255,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"><table className="w-full min-w-[560px] text-sm leading-relaxed"><thead className={`bg-gradient-to-r ${theme.hero} text-white`}><tr><th scope="col" className="min-w-[200px] border-b border-white/20 bg-black/45 px-3 py-3 text-left text-xs font-semibold">{text("Indicator")}</th><th scope="col" className="min-w-[80px] border-b border-white/20 bg-black/45 px-3 py-3 text-left text-xs font-semibold">{text("Unit")}</th>{t.cols.map((c, index) => <th key={`${c}-${index}`} scope="col" className="min-w-[110px] max-w-[220px] break-words border-b border-white/20 bg-black/45 px-3 py-3 text-right text-xs font-semibold">{columnLabel(c, index)}</th>)}</tr></thead>
          <tbody>{rows.map((r, rowIndex) => <tr key={`${r.l}-${rowIndex}`} className="border-b border-amber-100/80 transition-colors last:border-0 hover:bg-amber-50/70"><td className="max-w-[360px] break-words px-3 py-3 align-top text-amber-950">{text(r.l)}{t.contexts?.[rowIndex] && <span className="mt-1 block text-xs leading-relaxed text-amber-900">{text(t.contexts[rowIndex])}</span>}</td><td className="break-words px-3 py-3 align-top text-xs text-amber-900">{text(displayUnit(r.u ?? t.unit, t.cat))}</td>{t.cols.map((c, i) => { const value = t.data?.[rowIndex]?.[i] ?? valueAt(r.l, c, i); return <td key={`${c}-${i}`} className="max-w-[220px] break-words px-3 py-3 text-right align-top font-semibold text-amber-950">{text(formatFactValue(value, unitForColumn(r.u ?? t.unit, keys[i], keys), t.cat))}</td>; })}</tr>)}</tbody></table></div>
        {t.note && <p className="mt-3 break-words text-xs leading-relaxed text-amber-900">{text(t.note)}</p>}
        {rows.some((row) => row.n && row.d) && <details className="mt-3 text-xs leading-relaxed text-amber-900"><summary className="cursor-pointer font-semibold">Calculation details</summary><ul className="mt-2 space-y-2">{rows.filter((row) => row.n && row.d).map((row) => <li key={row.l}><strong>{row.l}</strong>: {row.n} / {row.d} × 100. Requires reported components and a positive denominator.</li>)}</ul></details>}
        {hasData && counts["__data-note"] && <p className="mt-2 text-[11px] text-muted-foreground">{counts["__data-note"]}</p>}
      </CardContent>
    </Card>
  );
}
