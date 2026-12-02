"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { apiFailure, readApiFailure, PrapatraApiError, type ApiFailure } from "@/lib/api/errors";
import { getLevel, resolve, type Tbl, type View } from "../model";
import { demoTables } from "../demo";
import { CatFilter } from "./cat-filter";
import { factsheetSections } from "./sections";
import { FactsheetPdfButton } from "./factsheet-pdf-button";

type StateSummary = { tables: Tbl[]; bodies: number; note: string; generatedAt: string[] };
export function StateSummaryLoader({ view }: { view: View }) {
  const [data, setData] = useState<StateSummary>();
  const [error, setError] = useState<ApiFailure>();
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => request.current?.abort(), []);
  const theme = getLevel("state")!.theme!;
  async function load() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true); setError(undefined); setData(undefined);
    try {
      const response = await fetch(`/api/factsheet/state?view=${view}`, { signal: controller.signal, cache: "no-store" });
      const body = await response.json();
      if (!response.ok) {
        const failure = readApiFailure(body, response.status);
        throw new PrapatraApiError(failure.status, failure.code, failure.message);
      }
      if (!Array.isArray(body.tables) || typeof body.bodies !== "number" || typeof body.note !== "string" || !Array.isArray(body.generatedAt)) throw new Error("Invalid State summary response.");
      if (!controller.signal.aborted) setData(body);
    } catch (cause) {
      if (!controller.signal.aborted) setError(apiFailure(cause));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return <section className="min-w-0 space-y-4" aria-label="State financial factsheet">
    <div className="clay-panel flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
      <div><h2 className="text-lg font-semibold text-amber-950">State {view} financial factsheet</h2><p className="max-w-2xl text-sm text-amber-900">Load reported submissions to compare years and local-body types. This does not run automatically and is not a certified State total.</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { request.current?.abort(); setLoading(false); setError(undefined); setData({ tables: demoTables(resolve(getLevel("state")!, view).tables), bodies: 0, note: "Demo data: illustrative values for layout testing only.", generatedAt: ["demo"] }); }}>Preview with demo data</Button><Button onClick={() => void load()} disabled={loading}>{loading ? "Loading reported submissions…" : data ? "Refresh State financials" : "Load State financials"}</Button></div>
    </div>
    {loading && <p role="status" className="text-sm text-amber-900">Checking API pages and coverage. No partial total will be published.</p>}
    {error && <RealtimeApiNotice error={error} onRetry={() => void load()} />}
    {data && <><p className="text-xs leading-relaxed text-amber-900">{data.bodies} reporting bodies. {data.note} Source updates: {data.generatedAt.join("; ")}</p><CatFilter tables={data.tables} theme={theme} sections={factsheetSections(data.tables, theme)} actions={<FactsheetPdfButton title="Uttar Pradesh reported submissions" levelLabel="State" levelSlug="state" view={view} tables={data.tables} counts={{}} />} /></>}
  </section>;
}
