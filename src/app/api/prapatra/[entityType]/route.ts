import { NextResponse } from "next/server";
import { fetchPrapatraPage, PrapatraApiError } from "@/lib/api/prapatra-client";
import { parsePrapatraQuery } from "@/lib/api/query";
import { isPrapatraEntityType } from "@/lib/api/prapatra-types";
import { errorResponse } from "@/lib/api/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ entityType: string }> }) {
  try {
    const { entityType } = await params;
    if (!isPrapatraEntityType(entityType)) throw new PrapatraApiError(400, "BAD_REQUEST", "Select a valid local body type.");
    const query = parsePrapatraQuery(entityType, new URL(request.url).searchParams);
    return NextResponse.json(await fetchPrapatraPage(entityType, query, request.signal), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error, "prapatra");
  }
}
