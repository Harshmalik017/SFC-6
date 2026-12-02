import { NextResponse } from "next/server";
import { loadLocationPage } from "@/features/locations/server";
import { isPrapatraEntityType, NIKAY_TYPES } from "@/lib/api/prapatra-types";
import { PrapatraApiError } from "@/lib/api/errors";
import { errorResponse } from "@/lib/api/http";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    for (const key of params.keys()) if (!["type", "district", "cursor", "nikayType"].includes(key)) throw new PrapatraApiError(400, "BAD_REQUEST", "This location link contains an unsupported filter. Find the location again using the location explorer.");
    const type = params.get("type") ?? "jila-panchayat";
    if (!isPrapatraEntityType(type)) throw new PrapatraApiError(400, "BAD_REQUEST", "Select a valid local body type.");
    const nikayType = NIKAY_TYPES.find((value) => value === params.get("nikayType"));
    if (params.has("nikayType") && (!nikayType || type !== "nagar-nikay")) throw new PrapatraApiError(400, "BAD_REQUEST", "Choose a Nagar Nikay local body before selecting its type.");
    const district = params.get("district")?.trim() || undefined;
    return NextResponse.json(await loadLocationPage({ type, district, nikayType, cursor: params.get("cursor") ?? undefined }, request.signal), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error, "locations");
  }
}
