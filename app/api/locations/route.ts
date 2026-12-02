import { NextResponse } from "next/server";
import { loadApiLocations } from "@/lib/api-location-loader";
import { PrapatraApiError } from "@/lib/prapatra-client";
import { apiLocationCounts, localLocationDirectory, localLocationForPath, resolveApiLocation } from "@/lib/api-locations";
import { locationCandidates } from "@/lib/locations";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const candidates = locationCandidates();
  const query = new URL(request.url).searchParams;
  const path = query.get("path");
  let localDistrict = query.get("district") || undefined;
  try {
    localDistrict ??= path ? localLocationForPath(candidates, path)?.district : undefined;
    const index = await loadApiLocations();
    const resolved = path ? resolveApiLocation(index, path) : undefined;
    const district = query.get("district") || (resolved?.kind === "district" ? resolved.district : resolved?.kind === "entity" ? resolved.location.entity.district : undefined);
    const knownLocalDistrict = localDistrict && candidates.some((candidate) => candidate.district === localDistrict);
    if (district && !index.districts.includes(district) && !knownLocalDistrict) return NextResponse.json({ error: "Unknown API or local district." }, { status: 400 });
    const coverage = {
      state: apiLocationCounts(index),
      districts: Object.fromEntries(index.districts.map((name) => [name, apiLocationCounts(index, name)])),
    };
    return NextResponse.json({
      ...index, coverage, local: localLocationDirectory(candidates, localDistrict ?? district, index.locations),
      locations: index.locations.filter(({ entity }) => entity.entityType !== "gram-panchayat" || entity.district === district),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("API location directory failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Department locations could not be loaded.", local: localLocationDirectory(candidates, localDistrict) },
      { status: error instanceof PrapatraApiError ? error.status : 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
