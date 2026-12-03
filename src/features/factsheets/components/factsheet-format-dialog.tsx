"use client";
import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { LevelIcon } from "@/components/shared/level-icon";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { LoadingIndicator } from "@/components/shared/loading-overlay";
import { apiFailure, readApiFailure, PrapatraApiError, type ApiFailure } from "@/lib/api/errors";
import { CatFilter } from "./cat-filter";
import { factsheetSections } from "./sections";
import { FactsheetPdfButton } from "./factsheet-pdf-button";
import { getLevel, type Tbl } from "../model";
import { demoTables } from "../demo";
import type { FactsheetFormat } from "../formats";

export function FactsheetFormatDialog({ format, onClose }: { format: FactsheetFormat; onClose: () => void }) {
  const [tables, setTables] = useState<Tbl[]>();
  const [demo, setDemo] = useState(true);
  const [error, setError] = useState<ApiFailure>();
  const [attempt, setAttempt] = useState(0);
  const level = getLevel(format.levelSlug)!;
  const theme = level.theme!;
  const shown = useMemo(() => tables && (demo ? demoTables(tables) : tables), [tables, demo]);
  useEffect(() => {
    const controller = new AbortController();
    setError(undefined);
    async function load() {
      try {
        const response = await fetch(`/api/formats/${format.id}`, { signal: controller.signal, cache: "no-store" });
        const body = await response.json();
        if (!response.ok) {
          const failure = readApiFailure(body, response.status);
          throw new PrapatraApiError(failure.status, failure.code, failure.message);
        }
        if (!Array.isArray(body.tables)) throw new Error("Invalid format response.");
        if (!controller.signal.aborted) setTables(body.tables);
      } catch (cause) {
        if (!controller.signal.aborted) setError(apiFailure(cause));
      }
    }
    void load();
    return () => controller.abort();
  }, [format.id, attempt]);
  const loading = !tables && !error;
  const headerActions = shown && <label className="flex w-fit cursor-pointer items-center gap-2 rounded-full border border-amber-200 bg-white/70 px-3 py-1.5 text-xs font-semibold text-amber-950"><input type="checkbox" checked={demo} onChange={(event) => setDemo(event.target.checked)} className="h-4 w-4 accent-orange-600" />Fill with demo data (illustrative, for layout testing)</label>;
  return <Dialog title={format.title} loading={loading} icon={<LevelIcon k={level.icon} className="h-6 w-6" />} headerActions={headerActions} heading={<Badge className={theme.pill}>{format.view === "urban" ? "Urban" : "Rural"}</Badge>} headerClass={theme.card} closeLabel="Close factsheet format" onClose={onClose}>
    {error && <RealtimeApiNotice error={error} onRetry={() => setAttempt((value) => value + 1)} />}
    {loading && <LoadingIndicator message="Loading factsheet format..." />}
    {shown && <>
      <CatFilter key={String(demo)} title={format.documentTitle} tables={shown} sections={factsheetSections(shown, theme)} theme={theme} actions={<FactsheetPdfButton title={`${format.documentTitle} (Format)`} levelLabel={level.label} levelSlug={level.slug} view={format.view} tables={shown} counts={{}} label="Generate PDF" />} />
    </>}
  </Dialog>;
}
