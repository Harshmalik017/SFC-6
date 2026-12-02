"use client";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { LoadingIndicator } from "@/components/shared/loading-overlay";
import { apiFailure, readApiFailure, PrapatraApiError, type ApiFailure } from "@/lib/api/errors";
import { CatFilter } from "./cat-filter";
import { factsheetSections } from "./sections";
import { FactsheetPdfButton } from "./factsheet-pdf-button";
import { getLevel, type Tbl } from "../model";
import type { FactsheetFormat } from "../formats";

export function FactsheetFormatDialog({ format, onClose }: { format: FactsheetFormat; onClose: () => void }) {
  const [tables, setTables] = useState<Tbl[]>();
  const [error, setError] = useState<ApiFailure>();
  const [attempt, setAttempt] = useState(0);
  const level = getLevel(format.levelSlug)!;
  const theme = level.theme!;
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
  return <Dialog title={format.title} loading={loading} heading={<Badge className={theme.pill}>{format.view === "urban" ? "Urban" : "Rural"}</Badge>} headerClass={theme.card} closeLabel="Close factsheet format" onClose={onClose}>
    {error && <RealtimeApiNotice error={error} onRetry={() => setAttempt((value) => value + 1)} />}
    {loading && <LoadingIndicator message="Loading factsheet format..." />}
    {tables && <CatFilter sections={factsheetSections(tables, theme)} theme={theme} actions={<FactsheetPdfButton title={`${format.documentTitle} (Format)`} levelLabel={level.label} levelSlug={level.slug} view={format.view} tables={tables} counts={{}} label="Generate PDF" />} />}
  </Dialog>;
}
