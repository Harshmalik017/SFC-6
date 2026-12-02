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
    message: "Department data could not be validated. Retry or contact the portal administrator.",
  };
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
