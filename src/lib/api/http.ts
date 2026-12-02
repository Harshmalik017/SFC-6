import { NextResponse } from "next/server";
import { reportApiFailure } from "./errors";

export function errorResponse(cause: unknown, scope: string) {
  const error = reportApiFailure(cause, scope);
  return NextResponse.json({ error }, {
    status: error.status,
    headers: {
      "Cache-Control": "private, no-store",
      ...(error.retryAfterSeconds === undefined ? {} : { "Retry-After": String(error.retryAfterSeconds) }),
    },
  });
}
