export type ApiFailure = {
  status: number;
  code: string;
  message: string;
  retryAfterSeconds?: number;
};

export class PrapatraApiError extends Error implements ApiFailure {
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

export function retryAfterSeconds(headers: Headers) {
  const raw = headers.get("retry-after");
  if (raw === null) return undefined;
  const seconds = /^\d+$/.test(raw) ? Number(raw) : Math.ceil((Date.parse(raw) - Date.now()) / 1000);
  return Number.isFinite(seconds) ? Math.max(1, seconds) : undefined;
}

export function apiFailure(cause: unknown): ApiFailure {
  if (cause instanceof PrapatraApiError) {
    return {
      status: cause.status,
      code: cause.code,
      message: cause.message,
      ...(cause.retryAfterSeconds === undefined ? {} : { retryAfterSeconds: cause.retryAfterSeconds }),
    };
  }
  return {
    status: 502,
    code: "INVALID_RESPONSE",
    message: "The department records could not be displayed correctly. Try again or contact the portal administrator.",
  };
}

export function reportApiFailure(cause: unknown, scope: string): ApiFailure {
  const error = apiFailure(cause);
  const details = { scope, status: error.status, code: error.code };
  if (cause instanceof PrapatraApiError) console.warn("Department request unavailable", details);
  else console.error("Department request failed", details);
  return error;
}

export function readApiFailure(body: unknown, status: number): ApiFailure {
  if (typeof body === "object" && body !== null && "error" in body) {
    const error = body.error;
    if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
      return {
        status,
        code: "code" in error && typeof error.code === "string" ? error.code : "API_ERROR",
        message: error.message,
      };
    }
  }
  return { status, code: "API_ERROR", message: "The data request failed. Please retry." };
}
