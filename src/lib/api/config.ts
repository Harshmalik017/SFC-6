import "server-only";
import { PrapatraApiError } from "./errors";

function setting(name: string, fallback: number, maximum: number, allowZero = false) {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!raw.trim() || !Number.isInteger(value) || value < (allowZero ? 0 : 1) || value > maximum) {
    throw new PrapatraApiError(503, "API_CONFIGURATION_INVALID", `${name} must be ${allowZero ? "a nonnegative" : "a positive"} integer no greater than ${maximum}.`);
  }
  return value;
}

export function apiConfig() {
  const base = process.env.SFC_API_BASE_URL?.trim();
  const token = process.env.SFC_API_TOKEN?.trim();
  if (!base || !token) {
    throw new PrapatraApiError(503, "API_NOT_CONFIGURED", "Department API access is not configured. Contact the portal administrator; no local submissions have been substituted.");
  }
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new PrapatraApiError(503, "API_CONFIGURATION_INVALID", "SFC_API_BASE_URL must be a valid HTTPS URL.");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.username || url.password || url.search || url.hash) {
    throw new PrapatraApiError(503, "API_CONFIGURATION_INVALID", "SFC_API_BASE_URL must use HTTPS without embedded credentials, query parameters, or a fragment.");
  }
  return {
    baseUrl: base.replace(/\/+$/, ""),
    token,
    timeoutMs: setting("SFC_API_TIMEOUT_MS", 15_000, 60_000),
    cacheTtlMs: setting("SFC_API_CACHE_TTL_SECONDS", 60, 3600, true) * 1000,
  };
}
