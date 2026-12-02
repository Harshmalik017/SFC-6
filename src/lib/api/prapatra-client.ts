import "server-only";
import { createHash } from "node:crypto";
import { ENTITY_DOMAINS } from "@/lib/domain/entity-domain";
import { apiConfig } from "./config";
import { PrapatraApiError } from "./errors";
import { parsePrapatraQuery, prapatraSearch } from "./query";
import { parsePrapatraResponse, type PrapatraEntityType, type PrapatraQuery, type PrapatraResponse } from "./prapatra-types";

export { PrapatraApiError } from "./errors";
const MAX_CACHE_ENTRIES = 128;
const MAX_CACHE_BYTES = 16 * 1024 * 1024;
const cache = new Map<string, { expiresAt: number; bytes: number; value: PrapatraResponse }>();
const pending = new Map<string, Promise<PrapatraResponse>>();
let cacheBytes = 0;
let activeRequests = 0;

function remove(key: string) {
  cacheBytes -= cache.get(key)?.bytes ?? 0;
  cache.delete(key);
}

function expire() {
  for (const [key, entry] of cache) if (entry.expiresAt <= Date.now()) remove(key);
}

function upstreamError(response: Response) {
  const messages: Record<number, [string, string]> = {
    400: ["UPSTREAM_BAD_REQUEST", "The department API rejected these filters. Check the selection and retry."],
    401: ["UNAUTHENTICATED", "Department API access has expired. Contact the portal administrator."],
    403: ["FORBIDDEN", "The department API does not permit access to this selection."],
    404: ["NOT_FOUND", "No department submission was found for this selection."],
    429: ["RATE_LIMITED", "The department API is busy. Wait before retrying."],
  };
  const [code, message] = messages[response.status] ?? ["API_ERROR", `The department API request failed with status ${response.status}. Please retry.`];
  const raw = response.headers.get("retry-after");
  const seconds = raw === null ? undefined : /^\d+$/.test(raw) ? Number(raw) : Math.ceil((Date.parse(raw) - Date.now()) / 1000);
  return new PrapatraApiError(response.status >= 500 ? 502 : response.status, code, message, seconds !== undefined && Number.isFinite(seconds) ? Math.max(1, seconds) : undefined);
}

export async function fetchPrapatraPage(
  type: PrapatraEntityType,
  query: PrapatraQuery = {},
  signal?: AbortSignal,
): Promise<PrapatraResponse> {
  const validated = parsePrapatraQuery(type, prapatraSearch(query));
  const config = apiConfig();
  const url = `${config.baseUrl}${ENTITY_DOMAINS[type].endpointPath}?${prapatraSearch(validated)}`;
  const key = `${createHash("sha256").update(config.token).digest("hex")}:${url}`;
  expire();
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return cached.value;
  }
  if (!signal && pending.has(key)) return pending.get(key)!;
  if (activeRequests >= MAX_CACHE_ENTRIES) throw new PrapatraApiError(429, "SERVER_BUSY", "Too many data requests are in progress. Please retry shortly.", 1);
  const request = async () => {
    const budget = AbortSignal.timeout(config.timeoutMs);
    const activeSignal = signal ? AbortSignal.any([signal, budget]) : budget;
    try {
      for (let attempt = 0; ; attempt += 1) {
        const response = await fetch(url, {
          headers: { Accept: "application/json", Authorization: `Bearer ${config.token}` },
          cache: "no-store",
          signal: activeSignal,
        });
        if (!response.ok) {
          const error = upstreamError(response);
          await response.body?.cancel();
          const delay = (error.retryAfterSeconds ?? 1) * 1000;
          if (response.status !== 429 || attempt >= 2 || delay > 10_000) throw error;
          await new Promise<void>((resolve, reject) => {
            const abort = () => { clearTimeout(timer); reject(activeSignal.reason); };
            const timer = setTimeout(() => { activeSignal.removeEventListener("abort", abort); resolve(); }, delay);
            activeSignal.addEventListener("abort", abort, { once: true });
            if (activeSignal.aborted) abort();
          });
          continue;
        }
        let value: PrapatraResponse;
        try {
          value = parsePrapatraResponse(await response.json());
        } catch {
          throw new PrapatraApiError(502, "INVALID_RESPONSE", "The department API returned an invalid response. Please retry or contact the administrator.");
        }
        if (value.entityType !== type || value.data.some(({ entity }) =>
          (validated.entityId && !(Array.isArray(validated.entityId) ? validated.entityId : [validated.entityId]).includes(entity.entityId)) ||
          (validated.district && entity.district.toLocaleLowerCase() !== validated.district.toLocaleLowerCase()))) {
          throw new PrapatraApiError(502, "INVALID_RESPONSE", "The department API returned records outside the requested selection.");
        }
        if (validated.forms && value.data.some(({ forms }) => forms.some((form) => !validated.forms?.includes(form.formNo)))) {
          throw new PrapatraApiError(502, "INVALID_RESPONSE", "The department API returned forms outside the requested selection.");
        }
        if (validated.nikayType && value.data.some(({ entity }) => entity.nikayType !== validated.nikayType)) {
          throw new PrapatraApiError(502, "INVALID_RESPONSE", "The department API returned a different Nagar Nikay classification.");
        }
        const bytes = Buffer.byteLength(JSON.stringify(value));
        if (config.cacheTtlMs > 0 && bytes <= MAX_CACHE_BYTES) {
          expire();
          while (cache.size >= MAX_CACHE_ENTRIES || cacheBytes + bytes > MAX_CACHE_BYTES) remove(cache.keys().next().value!);
          cache.set(key, { value, bytes, expiresAt: Date.now() + config.cacheTtlMs });
          cacheBytes += bytes;
        }
        return value;
      }
    } catch (error) {
      if (error instanceof PrapatraApiError) throw error;
      if (signal?.aborted) throw new PrapatraApiError(408, "REQUEST_ABORTED", "This request was cancelled. Retry if the data is still needed.");
      if (budget.aborted) throw new PrapatraApiError(504, "API_TIMEOUT", "The department API took too long to respond. Please retry.");
      throw new PrapatraApiError(502, "NETWORK_ERROR", "The department API could not be reached. Please retry.");
    }
  };
  activeRequests += 1;
  const result = request();
  if (!signal) pending.set(key, result);
  try {
    return await result;
  } finally {
    activeRequests -= 1;
    if (pending.get(key) === result) pending.delete(key);
  }
}

export async function fetchAllPrapatraData(
  type: PrapatraEntityType,
  query: Omit<PrapatraQuery, "cursor">,
  signal?: AbortSignal,
): Promise<PrapatraResponse> {
  if (!query.district && !query.entityId) throw new PrapatraApiError(400, "SCOPE_REQUIRED", "Complete pagination requires a selected district or entity.");
  const budget = AbortSignal.timeout(60_000);
  const activeSignal = signal ? AbortSignal.any([signal, budget]) : budget;
  const responses: PrapatraResponse[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    if (cursor && seen.has(cursor)) throw new PrapatraApiError(502, "INVALID_CURSOR", "The department API repeated a pagination cursor.");
    if (cursor) seen.add(cursor);
    if (seen.size >= 1000) throw new PrapatraApiError(502, "PAGINATION_LIMIT", "This selection exceeded the safe pagination limit. No partial total has been shown.");
    if (budget.aborted) throw new PrapatraApiError(504, "API_TIMEOUT", "The selected aggregate exceeded its request budget. No partial total has been shown.");
    let response: PrapatraResponse;
    try {
      response = await fetchPrapatraPage(type, { ...query, cursor }, activeSignal);
    } catch (error) {
      if (budget.aborted) throw new PrapatraApiError(504, "API_TIMEOUT", "The selected aggregate exceeded its request budget. No partial total has been shown.");
      throw error;
    }
    responses.push(response);
    cursor = response.page.nextCursor ?? undefined;
  } while (cursor);
  return {
    ...responses[0],
    data: responses.flatMap((response) => response.data),
    page: { pageSize: query.pageSize ?? responses[0].page.pageSize, returned: responses.reduce((count, response) => count + response.data.length, 0), nextCursor: null },
  };
}
