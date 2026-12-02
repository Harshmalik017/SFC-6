"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, LoaderCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CatFilter } from "@/components/cat-filter";
import { FactTable } from "@/components/fact-table";
import { FactsheetPdfButton } from "@/components/factsheet-pdf-button";
import { CATS, resolve, type Level, type View } from "@/lib/factsheet";
import type { FactsheetData } from "@/lib/factsheet-data";

export function ApiFactsheet({ path, view, level, title, children }: { path: string; view: View; level: Level; title: string; children?: React.ReactNode }) {
  const [data, setData] = useState<FactsheetData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setData(null);
    setError("");
    const query = new URLSearchParams({ path, view });
    async function load() {
      try {
        const response = await fetch(`/api/factsheet?${query}`, { cache: "no-store", signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Department factsheet request failed.");
        if (!controller.signal.aborted) setData(result);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load factsheet.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [path, view, attempt]);
  const theme = level.theme!;
  const tables = data?.tables ?? resolve(level, view).tables;
  const sections = CATS.filter((category) => tables.some((table) => table.cat === category)).map((category) => ({
    cat: category, node: <div className="space-y-4">{tables.filter((table) => table.cat === category).map((table) => <FactTable key={table.id} t={table} theme={theme} />)}</div>,
  }));
  return <div className="space-y-5">
    {loading && <p role="status" className="flex items-center gap-2 rounded-2xl bg-amber-50 p-4 text-sm text-amber-950"><LoaderCircle className="h-4 w-4 animate-spin" />Loading department indicators…</p>}
    {error && <div role="alert" className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
      <p className="flex items-start gap-2"><AlertCircle className="h-5 w-5 shrink-0" />{error}</p>
      <p>No demo data or unverified totals are substituted.</p>
      <Button variant="outline" onClick={() => setAttempt((value) => value + 1)}><RotateCcw className="h-4 w-4" />Retry department API</Button>
    </div>}
    {children}
    <div className="flex flex-wrap items-start justify-between gap-3">
      {data?.source && <p className="max-w-3xl break-words text-xs leading-relaxed text-amber-900">{data.source}</p>}
      <FactsheetPdfButton title={title} levelLabel={level.label} levelSlug={level.slug} view={view} tables={tables} counts={{}} />
    </div>
    {data && data.warnings.length > 0 && <details className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-950">
      <summary className="cursor-pointer font-semibold">Coverage and source checks ({data.warnings.length})</summary>
      <ul className="mt-2 list-inside list-disc space-y-1">{data.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
    </details>}
    {data && data.bodies.length > 0 && <details className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <summary className="cursor-pointer font-semibold">Inspect individual submissions ({data.bodies.length})</summary>
      <div className="mt-3 flex flex-wrap gap-2">{data.bodies.map((body) => <Link key={body.path} href={body.path} className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs hover:underline">{body.name} · {body.type} · {body.forms} forms</Link>)}</div>
    </details>}
    <CatFilter sections={sections} theme={theme} />
  </div>;
}
