"use client";
import { useState } from "react";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { ENTITY_DOMAINS } from "@/lib/domain/entity-domain";
import { PrapatraFormTable } from "@/features/reports/components/prapatra-form-table";
import type { FormRef } from "../form-refs";
import { useFormSchema } from "./use-form-schema";

function FormPane({ form: ref }: { form: FormRef }) {
  const { form, error, bundled, retry } = useFormSchema(ref.type, ref.formNo);
  return <>
    {bundled && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-xs text-amber-950">The live department API is unavailable, so these field definitions come from the bundled schema snapshot.</p>}
    {error && <RealtimeApiNotice error={error} onRetry={retry} />}
    {!form && !error && <p role="status">Loading selected form…</p>}
    {ref.indicators.length > 0 && <details className="rounded-xl border border-amber-200 bg-white/60 p-3 text-xs">
      <summary className="cursor-pointer font-semibold">Factsheet indicators taken from this form ({ref.indicators.length})</summary>
      <ul className="mt-2 grid gap-1 sm:grid-cols-2">{ref.indicators.map((item) => <li key={item.label} className="rounded-lg bg-amber-50/70 p-2">{item.label}{item.labelHi && <span className="block" lang="hi">{item.labelHi}</span>}</li>)}</ul>
    </details>}
    {form && <PrapatraFormTable form={form} language="both" entityId={ref.type} showDownloads={false} mode="schema" />}
  </>;
}

function FormViewDialog({ title, refs, onClose }: { title: string; refs: FormRef[]; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const selected = refs[index];
  return <Dialog title={title} heading={<p className="text-xs">Source forms · {refs.length}</p>} closeLabel="Close forms" onClose={onClose}>
    {refs.length > 1 && <label className="grid gap-1 text-sm font-semibold">Form
      <select value={index} onChange={(event) => setIndex(Number(event.target.value))} className="h-11 rounded-xl border border-amber-200 bg-white px-3 text-amber-950">
        {refs.map((ref, position) => <option key={`${ref.type}-${ref.formNo}`} value={position}>{ENTITY_DOMAINS[ref.type].label} · Form {ref.formNo}</option>)}
      </select>
    </label>}
    <FormPane key={`${selected.type}-${selected.formNo}`} form={selected} />
  </Dialog>;
}

export function FormViewButton({ title, refs }: { title: string; refs: FormRef[] }) {
  const [open, setOpen] = useState(false);
  if (!refs.length) return null;
  return <>
    <Button type="button" variant="outline" size="sm" className="shrink-0 text-xs" onClick={() => setOpen(true)}><FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />View Form</Button>
    {open && <FormViewDialog title={title} refs={refs} onClose={() => setOpen(false)} />}
  </>;
}
