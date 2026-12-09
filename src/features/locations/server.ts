import "server-only";
import { fetchPrapatraPage, PrapatraApiError } from "@/lib/api/prapatra-client";
import type { NikayType, PrapatraEntityType } from "@/lib/api/prapatra-types";
import { buildApiLocationIndex } from "./api-locations";

export async function loadLocationPage(query: { type: PrapatraEntityType; district?: string; cursor?: string; pageSize?: number; nikayType?: NikayType }, signal?: AbortSignal) {
  if (query.type !== "jila-panchayat" && !query.district) throw new PrapatraApiError(400, "SCOPE_REQUIRED", "Select a district before loading its local bodies.");
  const page = await fetchPrapatraPage(query.type, {
    district: query.district, cursor: query.cursor, nikayType: query.nikayType, forms: [1], lang: "both",
    includeZero: true, pageSize: query.pageSize ?? 25,
  }, signal);
  buildApiLocationIndex([page]);
  return page;
}

export async function loadApiLocations(query: Parameters<typeof loadLocationPage>[0], signal?: AbortSignal) {
  return buildApiLocationIndex([await loadLocationPage(query, signal)]);
}
