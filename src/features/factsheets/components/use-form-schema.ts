"use client";
import { useEffect, useState } from "react";
import { apiFailure, readApiFailure, PrapatraApiError, type ApiFailure } from "@/lib/api/errors";
import { parsePrapatraResponse, type PrapatraForm } from "@/lib/api/prapatra-types";
import type { EntityId } from "@/lib/domain/entity-domain";

type FormState = { form?: PrapatraForm; error?: ApiFailure; bundled: boolean; key: string };

// Loads one form's field definitions; `loading` is derived so a changed form never shows the previous one.
export function useFormSchema(type: EntityId, number: number) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<FormState>({ bundled: false, key: "" });
  const key = `${type}:${number}:${attempt}`;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/forms/${type}?forms=${number}`, { signal: controller.signal, cache: "no-store" });
        const body: unknown = await response.json();
        if (response.ok && typeof body === "object" && body && "bundled" in body && "form" in body) {
          if (!controller.signal.aborted) setState({ form: (body as { form: PrapatraForm }).form, bundled: true, key });
          return;
        }
        if (!response.ok) {
          const failure = readApiFailure(body, response.status);
          throw new PrapatraApiError(failure.status, failure.code, failure.message);
        }
        const selected = parsePrapatraResponse(body).data[0]?.forms.find((entry) => entry.formNo === number);
        if (!selected) throw new PrapatraApiError(404, "NOT_FOUND", "This form was not supplied by the API. Try another form or inspect an individual submission.");
        if (!controller.signal.aborted) setState({ form: selected, bundled: false, key });
      } catch (cause) {
        if (!controller.signal.aborted) setState({ error: apiFailure(cause), bundled: false, key });
      }
    }
    void load();
    return () => controller.abort();
  }, [type, number, key]);
  const current = state.key === key;
  return { form: current ? state.form : undefined, error: current ? state.error : undefined, bundled: current && state.bundled, retry: () => setAttempt((value) => value + 1) };
}
