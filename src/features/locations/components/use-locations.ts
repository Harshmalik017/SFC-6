"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFailure, readApiFailure, PrapatraApiError, type ApiFailure } from "@/lib/api/errors";
import { parsePrapatraResponse, type NikayType, type PrapatraEntityType } from "@/lib/api/prapatra-types";
import { buildApiLocationIndex, type ApiLocationIndex } from "../api-locations";

export function useLocations(initialIndex?: ApiLocationIndex, initialError?: ApiFailure) {
  const [index, setIndex] = useState(initialIndex);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  const indexRef = useRef(initialIndex);
  const load = useCallback(async (type: PrapatraEntityType, district?: string, cursor?: string, nikayType?: NikayType) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(undefined);
    if (!cursor) { setIndex(undefined); indexRef.current = undefined; }
    try {
      const params = new URLSearchParams({ type, ...(district ? { district } : {}), ...(cursor ? { cursor } : {}), ...(nikayType ? { nikayType } : {}) });
      const response = await fetch(`/api/locations?${params}`, { cache: "no-store", signal: controller.signal });
      const body: unknown = await response.json();
      if (!response.ok) {
        const failure = readApiFailure(body, response.status);
        throw new PrapatraApiError(failure.status, failure.code, failure.message);
      }
      const parsed = parsePrapatraResponse(body);
      if (parsed.entityType !== type || (district && parsed.data.some(({ entity }) => entity.district !== district))) throw new Error("Location response did not match the selection.");
      const next = buildApiLocationIndex([parsed]);
      if (!controller.signal.aborted) {
        const previous = indexRef.current;
        const locations = cursor && previous ? [...previous.locations, ...next.locations] : next.locations;
        if (new Set(locations.map((location) => location.path)).size !== locations.length) {
          throw new PrapatraApiError(502, "DUPLICATE_ID", "A local-body record appears more than once in the list. Reload the list.");
        }
        const merged = { ...next, locations, districts: [...new Set([...(cursor ? previous?.districts ?? [] : []), ...next.districts])] };
        indexRef.current = merged;
        setIndex(merged);
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(apiFailure(cause));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => () => request.current?.abort(), []);
  return { index, error, loading, load };
}
