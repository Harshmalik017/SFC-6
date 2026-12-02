import { NextResponse } from "next/server";
import { apiFailure } from "./errors";

export function errorResponse(cause: unknown, scope: string) {
  const error = apiFailure(cause);
  console.error("Department request failed", { scope, status: error.status, code: error.code });
  return NextResponse.json({ error }, {
    status: error.status,
    headers: {
      "Cache-Control": "private, no-store",
      ...(error.retryAfterSeconds === undefined ? {} : { "Retry-After": String(error.retryAfterSeconds) }),
    },
  });
}
