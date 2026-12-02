import { NextResponse } from "next/server";
import { loadFactsheet } from "@/features/factsheets/server";
import { errorResponse } from "@/lib/api/http";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    return NextResponse.json(await loadFactsheet(params.get("path") ?? "", params.get("view") === "urban" ? "urban" : "rural", request.signal), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error, "factsheet");
  }
}
