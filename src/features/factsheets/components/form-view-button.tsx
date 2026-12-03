"use client";
import { useState } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { PrapatraFormTable } from "@/features/reports/components/prapatra-form-table";
import type { FormRef } from "../form-refs";
import { useFormSchema } from "./use-form-schema";
import { useFactsheetLanguage } from "./factsheet-language";

function FormPane({ form: ref }: { form: FormRef }) {
  const { language, text } = useFactsheetLanguage();
  const { form, error, retry } = useFormSchema(ref.type, ref.formNo);
  return <>
    {error && <RealtimeApiNotice error={error} onRetry={retry} />}
    {!form && !error && <p role="status">{text("Loading selected form…")}</p>}
    {form && <PrapatraFormTable form={form} language={language} entityId={ref.type} entityType={ref.type} showDownloads={false} mode="schema" />}
  </>;
}

function FormViewDialog({ title, refs, onClose }: { title: string; refs: FormRef[]; onClose: () => void }) {
  const { text } = useFactsheetLanguage();
  return <Dialog title={`${text(title)} - ${text("Complete form")}`} heading={<p className="text-xs">{text(`All ${refs.length} source forms, with every section`)}</p>} closeLabel={text("Close forms")} onClose={onClose}>
    {refs.map((ref) => <section key={`${ref.type}-${ref.formNo}`} aria-label={`Form ${ref.formNo} - ${ref.type}`} className="space-y-3">
      <FormPane form={ref} />
    </section>)}
  </Dialog>;
}

export function FormViewButton({ title, refs }: { title: string; refs: FormRef[] }) {
  const [open, setOpen] = useState(false);
  const { text } = useFactsheetLanguage();
  if (!refs.length) return null;
  return <>
    <Button type="button" variant="outline" className="shrink-0 border-blue-600 bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500" onClick={() => setOpen(true)}><Eye className="h-4 w-4 shrink-0" aria-hidden="true" />{text("View Form")}</Button>
    {open && <FormViewDialog title={title} refs={refs} onClose={() => setOpen(false)} />}
  </>;
}
