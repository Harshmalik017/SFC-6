import { NextResponse } from "next/server";
import { loadDistrictDirectory } from "@/features/locations/master-locations";
import { PrapatraApiError } from "@/lib/api/errors";
import { errorResponse } from "@/lib/api/http";

export async function GET(request: Request) {
  try {
    const district = new URL(request.url).searchParams.get("district")?.trim();
    if (!district) throw new PrapatraApiError(400, "SCOPE_REQUIRED", "Select a district before loading its local bodies.");
    return NextResponse.json(loadDistrictDirectory(district));
  } catch (error) {
    return errorResponse(error, "district directory");
  }
}
