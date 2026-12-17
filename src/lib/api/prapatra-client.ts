import "server-only";
import { apiConfig } from "./config";
import { accessToken, authKey, invalidateToken } from "./auth";
import { PrapatraApiError, retryAfterSeconds } from "./errors";
import { parsePrapatraQuery, prapatraSearch, upstreamPrapatraSearch } from "./query";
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
    400: ["UPSTREAM_BAD_REQUEST", "These search options could not be applied. Check your selection and try again."],
    401: ["UNAUTHENTICATED", "Access to department records has expired. Contact the portal administrator."],
    403: ["FORBIDDEN", "Access to these records is restricted. Contact the portal administrator."],
    404: ["NOT_FOUND", "No department records were found for this selection."],
    429: ["RATE_LIMITED", "Department records are temporarily unavailable. Please try again shortly."],
  };
  const [code, message] = messages[response.status] ?? ["API_ERROR", "Department records are temporarily unavailable. Please try again shortly."];
  return new PrapatraApiError(response.status >= 500 ? 502 : response.status, code, message, retryAfterSeconds(response.headers));
}

export async function fetchPrapatraPage(
  type: PrapatraEntityType,
  query: PrapatraQuery = {},
  signal?: AbortSignal,
): Promise<PrapatraResponse> {
  const validated = parsePrapatraQuery(type, prapatraSearch(query));
  const config = apiConfig();
  const params = upstreamPrapatraSearch(type, validated);
  const url = `${config.baseUrl}/api/PrapatraData/GetPrapatraData?${params}`;
  const credentialsKey = authKey(config);
  const key = `${credentialsKey}:${url}`;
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
      let token = await accessToken(config, credentialsKey, activeSignal);
      let refreshed = false;
      for (let attempt = 0; ; attempt += 1) {
        const response = await fetch(url, {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: activeSignal,
        });
        if (!response.ok) {
          if (response.status === 401 && config.auth.kind === "credentials" && !refreshed) {
            await response.body?.cancel();
            invalidateToken(credentialsKey, token);
            token = await accessToken(config, credentialsKey, activeSignal);
            refreshed = true;
            continue;
          }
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
          activeSignal.throwIfAborted();
          throw new PrapatraApiError(502, "INVALID_RESPONSE", "The department records could not be displayed correctly. Try again or contact the portal administrator.");
        }
        if (value.entityType !== type || value.data.some(({ entity }) =>
          (validated.entityId && !(Array.isArray(validated.entityId) ? validated.entityId : [validated.entityId]).includes(entity.entityId)) ||
          (validated.district && entity.district.toLocaleLowerCase() !== validated.district.toLocaleLowerCase()))) {
          throw new PrapatraApiError(502, "INVALID_RESPONSE", "The records received do not match your selection. Try again or contact the portal administrator.");
        }
        if (validated.forms) {
          const selectedForms = validated.forms;
          value = {
            ...value,
            data: value.data.map((record) => ({
              ...record,
              forms: record.forms.filter((form) => selectedForms.includes(form.formNo)),
            })),
          };
        }
        if (validated.nikayType && value.data.some(({ entity }) => entity.nikayType !== validated.nikayType)) {
          throw new PrapatraApiError(502, "INVALID_RESPONSE", "The records received do not match the selected Nagar Nikay type. Try again or contact the portal administrator.");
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
      if (budget.aborted) throw new PrapatraApiError(504, "API_TIMEOUT", "The records took too long to load. Please try again.");
      throw new PrapatraApiError(502, "NETWORK_ERROR", "Unable to connect to department records. Please try again.");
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
  if (!query.district && !query.entityId) throw new PrapatraApiError(400, "SCOPE_REQUIRED", "Select a district or local body first.");
  const budget = AbortSignal.timeout(60_000);
  const activeSignal = signal ? AbortSignal.any([signal, budget]) : budget;
  const responses: PrapatraResponse[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    if (cursor && seen.has(cursor)) throw new PrapatraApiError(502, "INVALID_CURSOR", "The full set of records could not be loaded. Please try again.");
    if (cursor) seen.add(cursor);
    if (seen.size >= 1000) throw new PrapatraApiError(502, "PAGINATION_LIMIT", "Too many records were selected. Narrow your selection and try again.");
    if (budget.aborted) throw new PrapatraApiError(504, "API_TIMEOUT", "The records took too long to load. Please try again.");
    let response: PrapatraResponse;
    try {
      response = await fetchPrapatraPage(type, { ...query, cursor }, activeSignal);
    } catch (error) {
      if (budget.aborted) throw new PrapatraApiError(504, "API_TIMEOUT", "The records took too long to load. Please try again.");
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
