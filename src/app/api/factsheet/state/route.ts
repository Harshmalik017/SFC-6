import { NextResponse } from "next/server";
import { loadStateSummary } from "@/features/factsheets/state-summary";
import { errorResponse } from "@/lib/api/http";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(request: Request) {
  try {
    const view = new URL(request.url).searchParams.get("view");
    if (view !== "rural" && view !== "urban") return NextResponse.json({ error: { status: 400, code: "BAD_REQUEST", message: "Choose a Rural or Urban State summary." } }, { status: 400 });
    return NextResponse.json(await loadStateSummary(view, request.signal), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error, "state-factsheet");
  }
}
