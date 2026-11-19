"use client";

import { useCallback, useRef, useState } from "react";
import { AlertCircle, Database, Filter, Loader2, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PrapatraFormTable } from "@/components/prapatra-form-table";
import { ENTITY_DOMAINS, ENTITY_IDS } from "@/lib/entity-domain";
import { analysePrapatraEntity, analysePrapatraPage } from "@/lib/prapatra-quality";
import {
  parsePrapatraResponse,
  type NikayType,
  type PrapatraEntityType,
  type PrapatraLanguage,
  type PrapatraResponse,
} from "@/lib/prapatra-types";

type Filters = {
  entityType: PrapatraEntityType;
  district: string;
  entityId: string;
  nikayType: NikayType | "";
  forms: string;
  fy: string;
  language: PrapatraLanguage;
  includeZero: boolean;
  updatedSince: string;
};

const INITIAL_FILTERS: Filters = {
  entityType: "gram-panchayat",
  district: "",
  entityId: "",
  nikayType: "",
  forms: "",
  fy: "",
  language: "both",
  includeZero: true,
  updatedSince: "",
};

const input =
  "h-11 rounded-xl border border-amber-200/80 bg-[#fffdf8] px-3 text-sm text-amber-950 shadow-clay-soft outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-300/25";

function queryFor(filters: Filters, cursor?: string) {
  const query = new URLSearchParams({
    lang: filters.language,
    includeZero: String(filters.includeZero),
    pageSize: "25",
  });
  if (filters.district.trim()) query.set("district", filters.district.trim());
  if (filters.entityId.trim()) query.set("entityId", filters.entityId.trim());
  if (filters.entityType === "nagar-nikay" && filters.nikayType) {
    query.set("nikayType", filters.nikayType);
  }
  if (filters.forms.trim()) query.set("forms", filters.forms.trim());
  if (filters.fy.trim()) query.set("fy", filters.fy.trim());
  if (filters.updatedSince.trim()) query.set("updatedSince", `${filters.updatedSince.trim()}:00+05:30`);
  if (cursor) query.set("cursor", cursor);
  return query.toString();
}

export function PrapatraDataBrowser() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [response, setResponse] = useState<PrapatraResponse | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState("");
  const [cursorHistory, setCursorHistory] = useState<(string | undefined)[]>([undefined]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const requestRef = useRef(0);
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const load = useCallback(
    async (nextFilters: Filters, cursor?: string, updateHistory = true) => {
      const request = ++requestRef.current;
      setLoading(true);
      setError(null);
      try {
        const result = await fetch(
          `/api/prapatra/${nextFilters.entityType}?${queryFor(nextFilters, cursor)}`,
          { cache: "no-store" },
        );
        const body: unknown = await result.json().catch(() => null);
        if (!result.ok) {
          const apiError =
            typeof body === "object" &&
            body !== null &&
            "error" in body &&
            typeof body.error === "object" &&
            body.error !== null
              ? body.error as { status?: number; message?: string }
              : null;
          throw new Error(
            `${apiError?.status ?? result.status}|${apiError?.message ?? "Department data request failed."}`,
          );
        }
        const parsed = parsePrapatraResponse(body);
        if (request !== requestRef.current) return;
        setResponse(parsed);
        setSelectedEntityId(parsed.data[0]?.entity.entityId ?? "");
        if (updateHistory) setCursorHistory([cursor]);
      } catch (cause) {
        if (request !== requestRef.current) return;
        const message = cause instanceof Error ? cause.message : "500|Department data request failed.";
        const [status, ...detail] = message.split("|");
        setError({
          status: Number(status) || 500,
          message: detail.join("|") || "Department data request failed.",
        });
        setResponse(null);
      } finally {
        if (request === requestRef.current) setLoading(false);
      }
    },
    [],
  );

  const selected =
    response?.data.find((entry) => entry.entity.entityId === selectedEntityId) ??
    response?.data[0];
  const currentCursor = cursorHistory.at(-1);
  const nextCursor = response?.page.nextCursor ?? null;
  const pageQuality = response ? analysePrapatraPage(response) : null;
  const selectedQuality = selected ? analysePrapatraEntity(selected) : null;

  return (
    <section className="space-y-5">
      <Card className="overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-orange-600 via-orange-500 to-amber-400" />
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2"><Database className="h-5 w-5 text-orange-600" />Department Prapatra data</CardTitle>
              <CardDescription>Load complete forms from the department API format. Authentication remains server-side.</CardDescription>
            </div>
            <Badge variant={response ? "secondary" : "outline"}>
              {response ? `Generated ${new Date(response.generatedAt).toLocaleString("en-IN")}` : "API not loaded"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Entity type
              <select
                className={input}
                value={filters.entityType}
                onChange={(event) => set("entityType", event.target.value as PrapatraEntityType)}
              >
                {ENTITY_IDS.map((id) => <option key={id} value={id}>{ENTITY_DOMAINS[id].label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              District
              <input className={input} value={filters.district} onChange={(event) => set("district", event.target.value)} placeholder="e.g. Bareilly" />
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Entity ID
              <input className={input} value={filters.entityId} onChange={(event) => set("entityId", event.target.value)} placeholder="Comma-separated API IDs" />
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Language
              <select className={input} value={filters.language} onChange={(event) => set("language", event.target.value as PrapatraLanguage)}>
                <option value="both">Hindi + English</option>
                <option value="hi">Hindi</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Forms
              <input className={input} value={filters.forms} onChange={(event) => set("forms", event.target.value)} placeholder="e.g. 1,3,10" />
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Financial years
              <input className={input} value={filters.fy} onChange={(event) => set("fy", event.target.value)} placeholder="e.g. 2020-21,2024-25" />
            </label>
            <label className="grid gap-1 text-xs font-medium text-amber-900/70">
              Nikay type
              <select
                className={input}
                disabled={filters.entityType !== "nagar-nikay"}
                value={filters.nikayType}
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
                value={filters.updatedSince}
                onChange={(event) => set("updatedSince", event.target.value)}
              />
            </label>
            <label className="flex items-center gap-2 self-end rounded-xl border border-amber-200/80 bg-[#fffdf8] p-3 text-sm text-amber-950">
              <input type="checkbox" checked={filters.includeZero} onChange={(event) => set("includeZero", event.target.checked)} />
              Include rows whose values are zero
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="accent" disabled={loading} onClick={() => void load(filters)}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Filter className="h-4 w-4" />}
              Load department data
            </Button>
            <Button variant="outline" disabled={loading} onClick={() => { setFilters(INITIAL_FILTERS); setResponse(null); setError(null); }}>
              <RotateCcw className="h-4 w-4" />Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-red-200 bg-red-50/80">
          <CardContent className="flex items-start gap-3 p-4 text-sm text-red-900">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Department API error {error.status}</p>
              <p>{error.message}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {response && response.data.length === 0 && (
        <Card><CardContent className="p-5 text-sm text-amber-900/70">No entities matched the selected filters.</CardContent></Card>
      )}

      {response && response.data.length > 0 && (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
              <label className="grid min-w-[260px] gap-1 text-xs font-medium text-amber-900/70">
                Entity on this page
                <select className={input} value={selected?.entity.entityId} onChange={(event) => setSelectedEntityId(event.target.value)}>
                  {response.data.map(({ entity }) => <option key={entity.entityId} value={entity.entityId}>{entity.name} · {entity.district}</option>)}
                </select>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{response.page.returned} returned</Badge>
                <Badge variant="outline">{selected?.forms.length ?? 0} forms</Badge>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading || cursorHistory.length === 1}
                  onClick={() => {
                    const previous = cursorHistory.slice(0, -1);
                    const cursor = previous.at(-1);
                    setCursorHistory(previous);
                    void load(filters, cursor, false);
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
                    setCursorHistory((history) => [...history, nextCursor]);
                    void load(filters, nextCursor, false);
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
                  <span><b>Entity ID:</b> {selected.entity.entityId}</span>
                  <span><b>Type:</b> {ENTITY_DOMAINS[selected.entity.entityType].label}</span>
                  <span><b>District:</b> {selected.entity.district}</span>
                  {selected.entity.nikayType && <span><b>Nikay type:</b> {selected.entity.nikayType.replaceAll("_", " ")}</span>}
                  {selected.entity.headName && <span><b>Head:</b> {selected.entity.headName}</span>}
                </CardContent>
              </Card>
              {selectedQuality && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Data quality</CardTitle>
                    <CardDescription>Checks expose source gaps without changing department values.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={selectedQuality.receivedForms === selectedQuality.expectedForms ? "secondary" : "warn"}>
                        Forms: {selectedQuality.receivedForms}/{selectedQuality.expectedForms}
                      </Badge>
                      <Badge variant="secondary">{selectedQuality.reportedValues} reported cells</Badge>
                      <Badge variant={selectedQuality.missingValues ? "warn" : "secondary"}>{selectedQuality.missingValues} not reported</Badge>
                      <Badge variant="outline">{selectedQuality.notApplicableValues} not applicable</Badge>
                      {pageQuality?.duplicateEntityIds.includes(selected.entity.entityId) && (
                        <Badge variant="warn">Duplicate entity ID on page</Badge>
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
                  language={filters.language}
                  entityId={selected.entity.entityId}
                />
              ))}
              {selected.forms.length === 0 && (
                <Card><CardContent className="p-5 text-sm text-amber-900/70">This entity has no forms in the selected response.</CardContent></Card>
              )}
              <span className="sr-only">{currentCursor ?? "first-page"}</span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
