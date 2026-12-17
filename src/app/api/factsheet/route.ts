import { NextResponse } from "next/server";
import { loadFactsheet, loadMasterForms } from "@/features/factsheets/server";
import { errorResponse } from "@/lib/api/http";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    const path = params.get("path") ?? "";
    const data = params.get("include") === "forms" ? await loadMasterForms(path, request.signal)
      : await loadFactsheet(path, params.get("view") === "urban" ? "urban" : "rural", request.signal);
    return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error, "factsheet");
  }
}
