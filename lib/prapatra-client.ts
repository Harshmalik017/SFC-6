import "server-only";

import { ENTITY_DOMAINS } from "@/lib/entity-domain";
import {
  parsePrapatraResponse,
  type PrapatraApiErrorBody,
  type PrapatraEntityType,
  type PrapatraQuery,
  type PrapatraResponse,
} from "@/lib/prapatra-types";

const DEFAULT_BASE_URL = "https://sfcapi.onwork.co.in:8082";
const MAX_PAGE_SIZE = 200;
const MAX_CURSOR_PAGES = 10_000;
const MAX_RETRIES = 2;
const MAX_RETRY_DELAY_MS = 10_000;
const responseCache = new Map<string, { expiresAt: number; value: PrapatraResponse }>();

export class PrapatraApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "PrapatraApiError";
  }
}

function endpoint(type: PrapatraEntityType) {
  return ENTITY_DOMAINS[type].endpointPath;
}

function queryString(query: PrapatraQuery) {
  const params = new URLSearchParams();
  const add = (key: string, value: string | number | boolean | undefined) => {
    if (value !== undefined) params.set(key, String(value));
  };
  add("district", query.district);
  add("entityId", Array.isArray(query.entityId) ? query.entityId.join(",") : query.entityId);
  add("nikayType", query.nikayType);
  add("forms", query.forms?.join(","));
  add("fy", query.fy?.join(","));
  add("lang", query.lang);
  add("includeZero", query.includeZero);
  add("updatedSince", query.updatedSince);
  add("pageSize", query.pageSize);
  add("cursor", query.cursor);
  return params.toString();
}

function config() {
  const token = process.env.SFC_API_TOKEN;
  if (!token) {
    throw new PrapatraApiError(
      503,
      "API_NOT_CONFIGURED",
      "The department API token is not configured.",
    );
  }
  const baseUrl = process.env.SFC_API_BASE_URL ?? DEFAULT_BASE_URL;
  const timeoutMs = Number(process.env.SFC_API_TIMEOUT_MS ?? "15000");
  return {
    token,
    baseUrl: baseUrl.replace(/\/$/, ""),
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 15_000,
    cacheTtlMs: Math.max(
      0,
      Number(process.env.SFC_API_CACHE_TTL_SECONDS ?? "60") * 1000 || 0,
    ),
  };
}

function apiError(status: number, body: unknown, response: Response) {
  const retryAfter = Number(response.headers.get("retry-after"));
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof (body as PrapatraApiErrorBody).error === "object"
  ) {
    const error = (body as PrapatraApiErrorBody).error;
    return new PrapatraApiError(
      error.status || status,
      error.code || "API_ERROR",
      error.message || `Department API request failed with status ${status}.`,
      Number.isFinite(retryAfter) ? retryAfter : undefined,
    );
  }
  return new PrapatraApiError(
    status,
    status === 429 ? "RATE_LIMITED" : "API_ERROR",
    `Department API request failed with status ${status}.`,
    Number.isFinite(retryAfter) ? retryAfter : undefined,
  );
}

async function wait(milliseconds: number) {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function fetchPrapatraPage(
  type: PrapatraEntityType,
  query: PrapatraQuery = {},
): Promise<PrapatraResponse> {
  if (query.pageSize !== undefined && (query.pageSize < 1 || query.pageSize > MAX_PAGE_SIZE)) {
    throw new PrapatraApiError(400, "BAD_REQUEST", `pageSize must be between 1 and ${MAX_PAGE_SIZE}.`);
  }
  const { token, baseUrl, timeoutMs, cacheTtlMs } = config();
  const search = queryString(query);
  const url = `${baseUrl}${endpoint(type)}${search ? `?${search}` : ""}`;
  const cached = responseCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (cached) responseCache.delete(url);
  try {
    let body: unknown = null;
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
          cache: "no-store",
        });
        body = await response.json().catch(() => null);
        if (!response.ok) {
          const error = apiError(response.status, body, response);
          if (response.status !== 429 || attempt >= MAX_RETRIES) throw error;
          await wait(Math.min((error.retryAfterSeconds ?? 1) * 1000, MAX_RETRY_DELAY_MS));
          continue;
        }
        break;
      } finally {
        clearTimeout(timeout);
      }
    }
    const parsed = parsePrapatraResponse(body);
    if (parsed.entityType !== type) {
      throw new PrapatraApiError(
        502,
        "INVALID_RESPONSE",
        `Department API returned ${parsed.entityType} data for a ${type} request.`,
      );
    }
    if (cacheTtlMs > 0) {
      responseCache.set(url, {
        expiresAt: Date.now() + cacheTtlMs,
        value: parsed,
      });
    }
    return parsed;
  } catch (error) {
    if (error instanceof PrapatraApiError || error instanceof TypeError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new PrapatraApiError(
        504,
        "API_TIMEOUT",
        `Department API did not respond within ${timeoutMs} ms.`,
      );
    }
    throw new PrapatraApiError(
      502,
      "NETWORK_ERROR",
      "The department API could not be reached.",
    );
  }
}

export async function fetchAllPrapatraData(
  type: PrapatraEntityType,
  query: Omit<PrapatraQuery, "cursor"> = {},
): Promise<PrapatraResponse> {
  const responses: PrapatraResponse[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < MAX_CURSOR_PAGES; page += 1) {
    if (cursor && seen.has(cursor)) {
      throw new PrapatraApiError(502, "INVALID_CURSOR", "Department API repeated a pagination cursor.");
    }
    if (cursor) seen.add(cursor);
    const response = await fetchPrapatraPage(type, { ...query, cursor });
    responses.push(response);
    cursor = response.page.nextCursor ?? undefined;
    if (!cursor) break;
  }
  if (!responses.length) {
    throw new PrapatraApiError(502, "INVALID_RESPONSE", "Department API returned no pages.");
  }
  if (cursor) {
    throw new PrapatraApiError(502, "PAGINATION_LIMIT", "Department API exceeded the safe pagination limit.");
  }
  const first = responses[0];
  return {
    ...first,
    data: responses.flatMap((response) => response.data),
    page: {
      pageSize: query.pageSize ?? first.page.pageSize,
      returned: responses.reduce((total, response) => total + response.page.returned, 0),
      nextCursor: null,
    },
  };
}
