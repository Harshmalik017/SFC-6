"use client";
import { useEffect, useState } from "react";
import { BookOpen, Check, FileStack, FileText, ListChecks, MapPinned, Table2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { LevelIcon } from "@/components/shared/level-icon";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { apiFailure, readApiFailure, PrapatraApiError, type ApiFailure } from "@/lib/api/errors";
import { ENTITY_DOMAINS, ENTITY_IDS, type EntityId } from "@/lib/domain/entity-domain";
import { parsePrapatraResponse, type PrapatraForm } from "@/lib/api/prapatra-types";
import { PrapatraFormTable } from "@/features/reports/components/prapatra-form-table";
import { FactsheetFormatDialog } from "./factsheet-format-dialog";
import { getLevel } from "../model";
import { FACTSHEET_FORMATS } from "../formats";

const categoryFormat: Record<EntityId, string> = { "gram-panchayat": "gram-panchayat-rural", "kshetra-panchayat": "block-rural", "jila-panchayat": "district-rural", "nagar-nikay": "nagar-nikay-urban" };
const coverageAreas = [
  ["General information", "Form 1", "Form 1", "Form 1", "Forms 1–2"],
  ["Taxes, charges and fees", "Form 2", "", "Form 2", "Forms 3, 17"],
  ["Income", "Form 3", "Form 2", "Form 3", "Forms 4–5"],
  ["Expenditure", "Form 4", "Form 3", "Form 4", "Forms 7–8"],
  ["Government scheme funds", "Form 5", "Form 4", "Form 5", "Form 6"],
  ["State / Central FC funds", "Forms 10–11", "Forms 5–6", "Forms 10–11", ""],
  ["Buildings, roads, bridges", "Form 6", "", "Form 6", "Forms 9–10"],
  ["Staff and salaries", "Form 7", "", "Form 7", "Form 11"],
  ["Dues and liabilities", "Forms 8, 12", "", "Forms 8, 12", "Forms 12–13"],
  ["Assets", "Form 9", "", "Form 9", "Forms 15–16"],
  ["Water, waste, fairs", "", "", "", "Forms 14, 18, 19"],
];

function CatalogDialog({ type, mode, onClose }: { type: EntityId; mode: "forms" | "indicators"; onClose: () => void }) {
  const [number, setNumber] = useState(1);
  const [form, setForm] = useState<PrapatraForm>();
  const [error, setError] = useState<ApiFailure>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setForm(undefined); setError(undefined);
    async function load() {
      try {
        const response = await fetch(`/api/forms/${type}?forms=${number}`, { signal: controller.signal, cache: "no-store" });
        const body: unknown = await response.json();
        if (!response.ok) {
          const failure = readApiFailure(body, response.status);
          throw new PrapatraApiError(failure.status, failure.code, failure.message);
        }
        const selected = parsePrapatraResponse(body).data[0]?.forms.find((entry) => entry.formNo === number);
        if (!selected) throw new PrapatraApiError(404, "NOT_FOUND", "This form was not supplied by the API. Try another form or inspect an individual submission.");
        if (!controller.signal.aborted) setForm(selected);
      } catch (cause) {
        if (!controller.signal.aborted) setError(apiFailure(cause));
      }
    }
    void load();
    return () => controller.abort();
  }, [type, number, attempt]);
  return <Dialog title={ENTITY_DOMAINS[type].label} heading={<p className="text-xs">{mode === "forms" ? "View forms" : "All indicators"} · {ENTITY_DOMAINS[type].formCount} documented forms</p>} onClose={onClose}>
    <label className="grid gap-1 text-sm font-semibold">Form
      <select value={number} onChange={(event) => setNumber(Number(event.target.value))} className="h-11 rounded-xl border border-amber-200 bg-white px-3 text-amber-950">
        {Array.from({ length: ENTITY_DOMAINS[type].formCount }, (_, index) => <option key={index} value={index + 1}>Form {index + 1}</option>)}
      </select>
    </label>
    <p className="text-xs leading-relaxed text-amber-900">Field definitions come from one API-returned submission for this form; missing fields are not inferred. A dedicated blank-schema endpoint is still required for guaranteed complete templates. No submission values are shown here.</p>
    {error && <RealtimeApiNotice error={error} onRetry={() => setAttempt((value) => value + 1)} />}
    {!form && !error && <p role="status">Loading selected form…</p>}
    {form && (mode === "forms" ? <PrapatraFormTable key={number} form={form} language="both" entityId={type} showDownloads={false} mode="schema" /> : <section>
      <h3 className="mb-3 font-semibold">{form.title || form.titleHi}</h3>
      <ol className="grid gap-2 sm:grid-cols-2">{form.items.map((item, index) => <li key={index} className="flex items-start gap-2 rounded-xl bg-white/70 p-3 text-xs leading-relaxed"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span>{item.label}<span className="block" lang="hi">{item.labelHi}</span></span></li>)}</ol>
    </section>)}
  </Dialog>;
}

export function FactsheetFormatsBrowser() {
  const [selected, setSelected] = useState<{ id: EntityId; mode: "forms" | "indicators" }>();
  const [formatId, setFormatId] = useState<string>();
  const selectedFormat = FACTSHEET_FORMATS.find(({ id }) => id === formatId);
  const cards: { title: string; type?: EntityId; formats: string[] }[] = [
    { title: "State", formats: ["state-urban", "state-rural"] },
    { title: "District", type: "jila-panchayat", formats: ["district-urban", "district-rural"] },
    ...(["kshetra-panchayat", "gram-panchayat", "nagar-nikay"] as const).map((type) => ({ title: type === "kshetra-panchayat" ? "Block - Kshetra Panchayat" : type === "gram-panchayat" ? "Village - Gram Panchayat" : "Individual Nagar Nikay", type, formats: [categoryFormat[type]] })),
  ];
  return <section className="flex flex-col gap-8">
    <header className="space-y-2"><p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">SFC Prapatra API</p><h1 className="flex items-center gap-2 text-3xl font-bold text-amber-950"><FileStack className="h-7 w-7" aria-hidden="true" />Reports</h1></header>
    <section aria-labelledby="coverage-title"><h2 id="coverage-title" className="mb-4 text-xl font-bold">At a glance</h2>
      <div className="grid gap-4 sm:grid-cols-3">{[{ value: ENTITY_IDS.length, label: "Local-body types" }, { value: ENTITY_IDS.reduce((sum, type) => sum + ENTITY_DOMAINS[type].formCount, 0), label: "Documented forms" }, { value: "API", label: "Fields loaded on demand" }].map((item) => <article key={item.label} className="rounded-[24px] border border-white/80 bg-[#fffaf0] p-5 shadow-clay-soft"><p className="text-3xl font-extrabold">{item.value}</p><p className="text-xs font-semibold text-amber-900">{item.label}</p></article>)}</div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{ENTITY_IDS.map((type) => <article key={type} className="flex min-w-0 items-center gap-3 rounded-2xl bg-[#fffaf0] p-4 shadow-clay-soft"><MapPinned className="h-5 w-5 shrink-0" aria-hidden="true" /><h3 className="min-w-0 flex-1 font-bold">{ENTITY_DOMAINS[type].label}</h3><span className="shrink-0 text-xs">{ENTITY_DOMAINS[type].formCount} forms</span></article>)}</div>
    </section>
    <Card><CardHeader><CardTitle as="h2" className="flex items-center gap-2 text-xl"><BookOpen className="h-5 w-5" aria-hidden="true" />Forms, indicators and factsheet formats</CardTitle></CardHeader><CardContent>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">{cards.map((card) => {
        const level = getLevel(card.type ?? "state")!;
        return <Card key={card.title} className="flex h-full flex-col"><CardHeader className={`flex-1 rounded-t-[inherit] bg-gradient-to-br ${level.theme?.card}`}><div className="flex items-center gap-3"><LevelIcon k={level.icon} className="h-6 w-6 shrink-0" /><CardTitle>{card.title}</CardTitle></div>{card.type && <Badge className={level.theme?.pill}>{ENTITY_DOMAINS[card.type].formCount} forms</Badge>}</CardHeader><CardContent className="grid gap-2">
          {card.type && card.type !== "jila-panchayat" && <Button variant="outline" className="w-full" onClick={() => setSelected({ id: card.type!, mode: "indicators" })}><ListChecks className="h-4 w-4 shrink-0" aria-hidden="true" />All Indicators</Button>}
          {card.formats.map((id) => <Button key={id} variant="outline" className="h-auto min-h-10 w-full py-2" onClick={() => setFormatId(id)}><BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{card.formats.length > 1 ? id.endsWith("urban") ? "Urban Factsheet Format" : "Rural Factsheet Format" : "Factsheet Format"}</span></Button>)}
          {card.type && <Button variant="outline" className="w-full" onClick={() => setSelected({ id: card.type!, mode: "forms" })}><FileText className="h-4 w-4 shrink-0" aria-hidden="true" />View Forms</Button>}
        </CardContent></Card>;
      })}</div>
    </CardContent></Card>
    <section aria-labelledby="forms-cover-title"><h2 id="forms-cover-title" className="mb-4 flex items-center gap-2 text-xl font-bold"><Table2 className="h-5 w-5" aria-hidden="true" />What the forms cover</h2>
      <div tabIndex={0} role="region" aria-label="Form coverage, scroll horizontally if needed" className="overflow-x-auto rounded-2xl border border-slate-300 bg-white focus-visible:ring-2 focus-visible:ring-orange-500"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr>{["Information theme", "Gram", "Kshetra", "Zila", "Nagar"].map((label, index) => <th scope="col" key={label} className={`px-4 py-3 text-white ${["bg-blue-900", "bg-green-700", "bg-orange-700", "bg-sky-700", "bg-purple-700"][index]}`}>{label}</th>)}</tr></thead><tbody>{coverageAreas.map(([theme, ...cells]) => <tr key={theme} className="border-b border-slate-300"><th scope="row" className="px-4 py-3">{theme}</th>{cells.map((cell, index) => <td key={index} className="px-4 py-3">{cell}</td>)}</tr>)}</tbody></table></div>
    </section>
    {selectedFormat && <FactsheetFormatDialog key={selectedFormat.id} format={selectedFormat} onClose={() => setFormatId(undefined)} />}
    {selected && <CatalogDialog key={`${selected.id}-${selected.mode}`} type={selected.id} mode={selected.mode} onClose={() => setSelected(undefined)} />}
  </section>;
}
