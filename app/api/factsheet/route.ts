import { NextResponse } from "next/server";
import overrides from "@/data/entity-crosswalk-overrides.json";
import { factsheetScope, buildFactsheetData } from "@/lib/factsheet-data";
import { locationCandidates } from "@/lib/locations";
import { fetchAllPrapatraData, PrapatraApiError } from "@/lib/prapatra-client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const candidates = locationCandidates();
  let scope;
  try {
    scope = factsheetScope(url.searchParams.get("path") ?? "", url.searchParams.get("view") === "urban" ? "urban" : "rural", candidates);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid factsheet location." }, { status: 400 });
  }
  try {
    const responses = await Promise.all(scope.types.map((type) => fetchAllPrapatraData(type, {
      district: scope.district, lang: "both", includeZero: true, pageSize: 200,
    })));
    return NextResponse.json(buildFactsheetData(scope, responses, candidates, overrides), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Factsheet API request failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Department factsheet data could not be loaded." },
      { status: error instanceof PrapatraApiError ? error.status : 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
