"use client";

import { INITIAL_FILTERS, queryFor, filtersFromQuery, type Filters } from "../filters";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Database, Filter, Loader2, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PrapatraFormTable } from "@/features/reports/components/prapatra-form-table";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { apiFailure, readApiFailure, PrapatraApiError, type ApiFailure } from "@/lib/api/errors";
import { ENTITY_DOMAINS, ENTITY_IDS } from "@/lib/domain/entity-domain";
import { analysePrapatraEntity, analysePrapatraPage } from "@/features/reports/quality";
import {
  parsePrapatraResponse,
  type NikayType,
  type PrapatraEntityType,
  type PrapatraLanguage,
  type PrapatraResponse,
} from "@/lib/api/prapatra-types";

const input =
  "h-11 min-w-0 w-full rounded-xl border border-amber-200/80 bg-[#fffdf8] px-3 text-sm text-amber-950 shadow-clay-soft outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-300/25";

export function PrapatraDataBrowser({ initialQuery = "" }: { initialQuery?: string }) {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [applied, setApplied] = useState(INITIAL_FILTERS);
  const [response, setResponse] = useState<PrapatraResponse | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState("");
  const [cursorHistory, setCursorHistory] = useState<(string | undefined)[]>([undefined]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);
  const requestRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const retryRef = useRef<{ filters: Filters; cursor?: string; history?: (string | undefined)[] }>({ filters: INITIAL_FILTERS });
  useEffect(() => () => controllerRef.current?.abort(), []);
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const load = useCallback(
    async (nextFilters: Filters, cursor?: string, history?: (string | undefined)[]) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      retryRef.current = { filters: nextFilters, cursor, history };
      const request = ++requestRef.current;
      setLoading(true);
      setError(null);
      try {
        const result = await fetch(
          `/api/prapatra/${nextFilters.entityType}?${queryFor(nextFilters, cursor)}`,
          { cache: "no-store", signal: controller.signal },
        );

        const body: unknown = await result.json().catch(() => null);
        if (!result.ok) {
          const failure = readApiFailure(body, result.status);
          throw new PrapatraApiError(failure.status, failure.code, failure.message);
        }
        const parsed = parsePrapatraResponse(body);
        if (request !== requestRef.current) return;
        setResponse(parsed);
        setApplied(nextFilters);
        setSelectedEntityId(parsed.data[0]?.entity.entityId ?? "");
        setCursorHistory(history ?? [cursor]);
        const search = new URLSearchParams(queryFor(nextFilters, cursor));
        search.set("entityType", nextFilters.entityType);
        window.history.replaceState(null, "", `${window.location.pathname}?${search}`);
      } catch (cause) {
        if (request !== requestRef.current || controller.signal.aborted) return;
        setError(apiFailure(cause));
        setResponse(null);
      } finally {
        if (request === requestRef.current) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!initialQuery) return;
    try {
      const state = filtersFromQuery(initialQuery);
      setFilters(state.filters);
      void load(state.filters, state.cursor);
    } catch (cause) {
      setError(apiFailure(cause));
    }
    return () => controllerRef.current?.abort();
  }, [initialQuery, load]);

  const selected =
    response?.data.find((entry) => entry.entity.entityId === selectedEntityId) ??
    response?.data[0];
  const nextCursor = response?.page.nextCursor ?? null;
  const pageQuality = useMemo(() => response ? analysePrapatraPage(response) : null, [response]);
  const selectedQuality = useMemo(() => selected ? analysePrapatraEntity(selected, applied.forms.trim() ? applied.forms.split(",").map(Number) : undefined) : null, [selected, applied.forms]);

  return (
    <section aria-busy={loading} className="space-y-5">
      <Card className="overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-orange-600 via-orange-500 to-amber-400" />
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle as="h2" className="flex items-center gap-2"><Database className="h-5 w-5 text-orange-600" />Department Records</CardTitle>
              <CardDescription>Choose your filters to view department forms and records.</CardDescription>
            </div>
            <Badge variant={response ? "secondary" : "outline"}>
              {response ? `Data generated ${new Date(response.generatedAt).toLocaleString("en-IN")}` : "No records loaded"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Local Body Type
              <select
                className={input}
                name="entityType" autoComplete="off" value={filters.entityType}
                onChange={(event) => set("entityType", event.target.value as PrapatraEntityType)}
              >
                {ENTITY_IDS.map((id) => <option key={id} value={id}>{ENTITY_DOMAINS[id].label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              District
              <input className={input} name="district" autoComplete="off" value={filters.district} onChange={(event) => set("district", event.target.value)} placeholder="e.g. Bareilly" />
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Department Record ID (optional)
              <input className={input} name="entityId" autoComplete="off" value={filters.entityId} onChange={(event) => set("entityId", event.target.value)} placeholder="Enter record IDs" />
              <span className="font-normal">For multiple IDs, separate them with commas.</span>
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Language
              <select className={input} name="language" autoComplete="off" value={filters.language} onChange={(event) => set("language", event.target.value as PrapatraLanguage)}>
                <option value="both">Hindi + English</option>
                <option value="hi">Hindi</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Form Numbers
              <input className={input} name="forms" autoComplete="off" value={filters.forms} onChange={(event) => set("forms", event.target.value)} placeholder="e.g. 1,3,10" />
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Financial years
              <input className={input} name="fy" autoComplete="off" value={filters.fy} onChange={(event) => set("fy", event.target.value)} placeholder="e.g. 2020-21,2024-25" />
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Nikay type
              <select
                className={input}
                disabled={filters.entityType !== "nagar-nikay"}
                name="nikayType" autoComplete="off" value={filters.nikayType}
                onChange={(event) => set("nikayType", event.target.value as NikayType | "")}
              >
                <option value="">All Nagar Nikay</option>
                <option value="NAGAR_NIGAM">Nagar Nigam</option>
                <option value="NAGAR_PALIKA_PARISHAD">Nagar Palika Parishad</option>
                <option value="NAGAR_PANCHAYAT">Nagar Panchayat</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Updated since
              <input
                className={input}
                type="datetime-local"
                name="updatedSince" autoComplete="off" value={filters.updatedSince}
                onChange={(event) => set("updatedSince", event.target.value)}
              />
            </label>
            <label className="flex items-center gap-2 self-end rounded-xl border border-amber-200/80 bg-[#fffdf8] p-3 text-sm text-amber-950">
              <input name="includeZero" type="checkbox" checked={filters.includeZero} onChange={(event) => set("includeZero", event.target.checked)} />
              Include zero values
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="accent" disabled={loading} onClick={() => void load(filters)}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Filter className="h-4 w-4" />}
              View Records
            </Button>
            <Button variant="outline" disabled={loading} onClick={() => { setFilters(INITIAL_FILTERS); setApplied(INITIAL_FILTERS); setResponse(null); setError(null); setCursorHistory([undefined]); window.history.replaceState(null, "", window.location.pathname); }}>
              <RotateCcw className="h-4 w-4" />Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading && <p role="status" aria-live="polite" className="text-sm">Loading selected department data…</p>}
      {error && <RealtimeApiNotice error={error} onRetry={() => void load(retryRef.current.filters, retryRef.current.cursor, retryRef.current.history)} />}

      {response && response.data.length === 0 && (
        <Card><CardContent className="p-5 text-sm text-amber-900/70">No local bodies match your selection. Try changing the filters.</CardContent></Card>
      )}

      {response && response.data.length > 0 && (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
              <label className="grid w-full min-w-0 gap-1 text-xs font-medium text-amber-900/70 sm:w-auto sm:min-w-[260px]">
                Select a Local Body
                <select className={input} value={selected?.entity.entityId} onChange={(event) => setSelectedEntityId(event.target.value)}>
                  {response.data.map(({ entity }) => <option key={entity.entityId} value={entity.entityId}>{entity.name} · {entity.district}</option>)}
                </select>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{response.page.returned} {response.page.returned === 1 ? "record" : "records"} on this page</Badge>
                <Badge variant="outline">{selected?.forms.length ?? 0} forms</Badge>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading || cursorHistory.length === 1}
                  onClick={() => {
                    const previous = cursorHistory.slice(0, -1);
                    const cursor = previous.at(-1);
                    void load(applied, cursor, previous);
                  }}
                >
                  Previous page
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading || !nextCursor}
                  onClick={() => {
                    if (!nextCursor) return;
                    void load(applied, nextCursor, [...cursorHistory, nextCursor]);
                  }}
                >
                  Next page
                </Button>
              </div>
            </CardContent>
          </Card>

          {selected && (
            <div className="space-y-4">
              <Card>
                <CardContent className="flex flex-wrap gap-x-6 gap-y-2 p-4 text-sm">
                  <span><b>Department Record ID:</b> {selected.entity.entityId}</span>
                  <span><b>Local Body Type:</b> {ENTITY_DOMAINS[selected.entity.entityType].label}</span>
                  <span><b>District:</b> {selected.entity.district}</span>
                  {selected.entity.nikayType && <span><b>Nikay type:</b> {selected.entity.nikayType.replaceAll("_", " ")}</span>}
                  {selected.entity.headName && <span><b>Head of Local Body:</b> {selected.entity.headName}</span>}
                </CardContent>
              </Card>
              {selectedQuality && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Record Checks</CardTitle>
                    <CardDescription>Check for missing information and repeated entries.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={selectedQuality.receivedForms === selectedQuality.expectedForms ? "secondary" : "warn"}>
                        Forms: {selectedQuality.receivedForms}/{selectedQuality.expectedForms}
                      </Badge>
                      <Badge variant="secondary">{selectedQuality.reportedValues} values reported</Badge>
                      <Badge variant={selectedQuality.missingValues ? "warn" : "secondary"}>{selectedQuality.missingValues} not reported</Badge>
                      <Badge variant="outline">{selectedQuality.notApplicableValues} not applicable</Badge>
                      {pageQuality?.duplicateEntityIds.includes(selected.entity.entityId) && (
                        <Badge variant="warn">A local-body record appears more than once on this page.</Badge>
                      )}
                    </div>
                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                      {selectedQuality.checks.map((check) => (
                        <li key={check.id} className={`rounded-xl border px-3 py-2 text-xs ${check.status === "pass" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-950"}`}>
                          <b>{check.status === "pass" ? "Passed" : "Review"}:</b> {check.message}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
              {selected.forms.map((form) => (
                <PrapatraFormTable
                  key={form.formNo}
                  form={form}
                  entityType={selected.entity.entityType}
                  language={applied.language}
                  entityId={selected.entity.entityId}
                />
              ))}
              {selected.forms.length === 0 && (
                <Card><CardContent className="p-5 text-sm text-amber-900/70">No forms are available for this local body with your current selection.</CardContent></Card>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
