import "server-only";
import { createHash } from "node:crypto";
import { apiConfig } from "./config";
import { PrapatraApiError, retryAfterSeconds } from "./errors";

type Config = ReturnType<typeof apiConfig>;
const tokens = new Map<string, string>();
const logins = new Map<string, Promise<string>>();
const MAX_TOKENS = 128;

export function authKey(config: Config) {
  const credentials = config.auth.kind === "token"
    ? [config.auth.token]
    : [config.auth.username, config.auth.password];
  return createHash("sha256").update(JSON.stringify([config.baseUrl, ...credentials])).digest("hex");
}

export function invalidateToken(key: string, token: string) {
  if (tokens.get(key) === token) tokens.delete(key);
}

export async function accessToken(config: Config, key: string, signal: AbortSignal): Promise<string> {
  if (config.auth.kind === "token") return config.auth.token;
  const cached = tokens.get(key);
  if (cached) return cached;
  let login = logins.get(key);
  if (!login) {
    const auth = config.auth;
    login = (async () => {
      const response = await fetch(`${config.baseUrl}/api/PrapatraData/login`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ username: auth.username, password: auth.password }),
        cache: "no-store",
        signal: AbortSignal.timeout(config.timeoutMs),
      });
      if (!response.ok) {
        const retryAfter = retryAfterSeconds(response.headers);
        await response.body?.cancel();
        if (response.status === 429) {
          throw new PrapatraApiError(429, "RATE_LIMITED", "Department records are temporarily unavailable. Please try again shortly.", retryAfter);
        }
        const status = response.status === 401 || response.status === 403 ? response.status : 502;
        throw new PrapatraApiError(status, "AUTHENTICATION_FAILED", "Department data access could not be authenticated. Contact the portal administrator.");
      }
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new PrapatraApiError(502, "INVALID_AUTH_RESPONSE", "Department data access could not be authenticated. Contact the portal administrator.");
      }
      if (typeof payload !== "object" || payload === null || ("success" in payload && payload.success !== true)) {
        throw new PrapatraApiError(502, "INVALID_AUTH_RESPONSE", "Department data access could not be authenticated. Contact the portal administrator.");
      }
      const data = "data" in payload ? payload.data : payload;
      if (typeof data !== "object" || data === null || !("token" in data) || typeof data.token !== "string" || !data.token.trim() ||
        ("requiresTwoFactor" in data && data.requiresTwoFactor === true)) {
        throw new PrapatraApiError(502, "INVALID_AUTH_RESPONSE", "Department data access could not be authenticated. Contact the portal administrator.");
      }
      if (tokens.size >= MAX_TOKENS) tokens.delete(tokens.keys().next().value!);
      tokens.set(key, data.token);
      return data.token;
    })();
    logins.set(key, login);
    const pending = login;
    void pending.then(
      () => { if (logins.get(key) === pending) logins.delete(key); },
      () => { if (logins.get(key) === pending) logins.delete(key); },
    );
  }
  if (signal.aborted) throw signal.reason;
  return new Promise((resolve, reject) => {
    const aborted = () => reject(signal.reason);
    signal.addEventListener("abort", aborted, { once: true });
    login.then(resolve, reject).finally(() => signal.removeEventListener("abort", aborted));
  });
}
