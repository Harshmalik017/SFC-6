import "server-only";
import { fetchPrapatraPage, PrapatraApiError } from "@/lib/api/prapatra-client";
import { reportApiFailure } from "@/lib/api/errors";
import type { NikayType, PrapatraEntityType } from "@/lib/api/prapatra-types";
import { buildApiLocationIndex } from "./api-locations";

export async function loadLocationPage(query: { type: PrapatraEntityType; district?: string; cursor?: string; nikayType?: NikayType }, signal?: AbortSignal) {
  if (query.type !== "jila-panchayat" && !query.district) throw new PrapatraApiError(400, "SCOPE_REQUIRED", "Select a district before loading its local bodies.");
  const statewide = query.type === "jila-panchayat" && !query.district;
  if (statewide && query.cursor !== undefined) throw new PrapatraApiError(400, "BAD_REQUEST", "Reload the statewide Zila Panchayat directory without a continuation.");
  const fetchPage = () => fetchPrapatraPage(query.type, {
    district: query.district, cursor: query.cursor, nikayType: query.nikayType, forms: [1], lang: "both",
    includeZero: true, pageSize: statewide ? 200 : 25,
  }, signal);
  const page = await fetchPage().catch((cause: unknown) => {
    if (!statewide || signal?.aborted || !(cause instanceof PrapatraApiError) || cause.code !== "API_TIMEOUT") throw cause;
    reportApiFailure(cause, "State explorer directory: retrying");
    return fetchPage();
  });
  if (statewide && page.page.nextCursor !== null) {
    throw new PrapatraApiError(502, "INCOMPLETE_DIRECTORY", "The department did not return the full district list. Please try again.");
  }
  buildApiLocationIndex([page]);
  return page;
}

export async function loadApiLocations(query: Parameters<typeof loadLocationPage>[0], signal?: AbortSignal) {
  return buildApiLocationIndex([await loadLocationPage(query, signal)]);
}
