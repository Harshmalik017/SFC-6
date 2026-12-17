"use client";
import { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { PrapatraFormTable } from "@/features/reports/components/prapatra-form-table";
import type { FormRef } from "../form-refs";
import { useFormSchema } from "./use-form-schema";
import { useFactsheetLanguage } from "./factsheet-language";
import { apiFailure, readApiFailure, PrapatraApiError, type ApiFailure } from "@/lib/api/errors";
import { parsePrapatraResponse, type PrapatraEntity, type PrapatraForm } from "@/lib/api/prapatra-types";
import { ENTITY_DOMAINS } from "@/lib/domain/entity-domain";

type SelectedEntity = Pick<PrapatraEntity, "entityType" | "entityId" | "district">;

export async function fetchSelectedForms(entity: SelectedEntity, signal: AbortSignal, masterPath?: string) {
  const endpoint = masterPath ? `/api/factsheet?${new URLSearchParams({ path: masterPath, include: "forms" })}`
    : `/api/prapatra/${entity.entityType}?${new URLSearchParams({ district: entity.district, entityId: entity.entityId, lang: "both", includeZero: "true", pageSize: "200" })}`;
  const response = await fetch(endpoint, { signal, cache: "no-store" });
  const body: unknown = await response.json();
  if (!response.ok) {
    const failure = readApiFailure(body, response.status);
    throw new PrapatraApiError(failure.status, failure.code, failure.message);
  }
  const parsed = parsePrapatraResponse(body);
  if (parsed.entityType !== entity.entityType || parsed.data.length !== 1 || parsed.page.nextCursor ||
      parsed.data[0].entity.entityId !== entity.entityId ||
      parsed.data[0].entity.district.toLocaleLowerCase() !== entity.district.toLocaleLowerCase()) {
    throw new PrapatraApiError(409, "AMBIGUOUS_LOCATION", "The selected local body could not be identified uniquely. Find it again using the location explorer.");
  }
  const received = parsed.data[0].forms;
  if (new Set(received.map((form) => form.formNo)).size !== received.length) {
    throw new PrapatraApiError(502, "INVALID_RESPONSE", "The department returned repeated forms. Contact the portal administrator.");
  }
  return received;
}

function FormPane({ form: ref }: { form: Pick<FormRef, "type" | "formNo"> }) {
  const { language, text } = useFactsheetLanguage();
  const { form, error, retry } = useFormSchema(ref.type, ref.formNo);
  return <>
    {error && <RealtimeApiNotice error={error} onRetry={retry} />}
    {!form && !error && <p role="status">{text("Loading selected form…")}</p>}
    {form && <PrapatraFormTable form={form} language={language} entityId={ref.type} entityType={ref.type} showDownloads={false} mode="schema" />}
  </>;
}

function ReportedForms({ entity, masterPath }: { entity: SelectedEntity; masterPath?: string }) {
  const { language, text } = useFactsheetLanguage();
  const { entityType, entityId, district } = entity;
  const [forms, setForms] = useState<PrapatraForm[]>();
  const [error, setError] = useState<ApiFailure>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const received = await fetchSelectedForms({ entityType, entityId, district }, controller.signal, masterPath);
        if (!controller.signal.aborted) setForms(received);
      } catch (cause) {
        if (!controller.signal.aborted) setError(apiFailure(cause));
      }
    }
    setForms(undefined);
    setError(undefined);
    void load();
    return () => controller.abort();
  }, [entityType, entityId, district, attempt, masterPath]);
  if (error) return <RealtimeApiNotice error={error} onRetry={() => setAttempt((value) => value + 1)} />;
  if (!forms) return <p role="status">{text("Loading selected form…")}</p>;
  const missing = Array.from({ length: ENTITY_DOMAINS[entityType].formCount }, (_, index) => index + 1)
    .filter((number) => !forms.some((form) => form.formNo === number));
  return <>
    {!!missing.length && <p role="status">Department forms unavailable: {missing.join(", ")}.</p>}
    {forms.map((form) => <PrapatraFormTable key={form.formNo} form={form} language={language} entityId={entityId} entityType={entityType} />)}
  </>;
}

function FormViewDialog({ title, refs, entity, masterPath, onClose }: { title: string; refs: FormRef[]; entity?: SelectedEntity; masterPath?: string; onClose: () => void }) {
  const { text } = useFactsheetLanguage();
  const formats = [...new Set(refs.map((ref) => ref.type))].flatMap((type) =>
    Array.from({ length: ENTITY_DOMAINS[type].formCount }, (_, index) => ({ type, formNo: index + 1 })));
  return <Dialog title={`${text(title)} - ${text("Complete form")}`} heading={<p className="text-xs">{entity ? text("Department forms for the selected local body") : text("Blank example layouts; labels may vary by location. No reported values.")}</p>} closeLabel={text("Close forms")} onClose={onClose}>
    {entity ? <ReportedForms entity={entity} masterPath={masterPath} /> : formats.map((ref) => <section key={`${ref.type}-${ref.formNo}`} aria-label={`Form ${ref.formNo} - ${ref.type}`} className="space-y-3">
      <FormPane form={ref} />
    </section>)}
  </Dialog>;
}

export function FormViewButton({ title, refs, entity, masterPath }: { title: string; refs: FormRef[]; entity?: SelectedEntity; masterPath?: string }) {
  const [open, setOpen] = useState(false);
  const { text } = useFactsheetLanguage();
  if (!refs.length && !entity) return null;
  return <>
    <Button type="button" variant="outline" className="shrink-0 border-blue-600 bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500" onClick={() => setOpen(true)}><Eye className="h-4 w-4 shrink-0" aria-hidden="true" />{text("View Form")}</Button>
    {open && <FormViewDialog title={title} refs={refs} entity={entity} masterPath={masterPath} onClose={() => setOpen(false)} />}
  </>;
}
