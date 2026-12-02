import { NextResponse } from "next/server";
import { factsheetScope, buildFactsheetData } from "@/lib/factsheet-data";
import { apiIdentity } from "@/lib/api-locations";
import { loadApiLocations } from "@/lib/api-location-loader";
import { fetchAllPrapatraData, PrapatraApiError } from "@/lib/prapatra-client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  try {
    const path = url.searchParams.get("path") ?? "";
    if (!/^\/(?:factsheet\/[^/]+\/[^/]+|district\/[^/]+|jila-panchayat\/[^/]+|block\/[^/]+\/[^/]+|gp\/[^/]+\/[^/]+\/[^/]+|nagar-nikay\/[^/]+\/[^/]+\/[^/]+)$/.test(path)) {
      return NextResponse.json({ error: "Invalid factsheet location." }, { status: 400 });
    }
    const index = apiIdentity(path) ? undefined : await loadApiLocations();
    const scope = factsheetScope(path, url.searchParams.get("view") === "urban" ? "urban" : "rural", index);
    const responses = await Promise.all(scope.types.map((type) => fetchAllPrapatraData(type, {
      district: scope.district, entityId: scope.target?.entityId, lang: "both", includeZero: true, pageSize: 200,
    })));
    return NextResponse.json(buildFactsheetData(scope, responses), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Factsheet API request failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Department factsheet data could not be loaded." },
      { status: error instanceof PrapatraApiError ? error.status : 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
