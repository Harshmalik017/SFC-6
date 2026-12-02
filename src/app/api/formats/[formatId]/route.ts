import { NextResponse } from "next/server";
import { FACTSHEET_FORMATS } from "@/features/factsheets/formats";
import { loadFactsheetFormat } from "@/features/factsheets/templates";
import { PrapatraApiError } from "@/lib/api/errors";
import { errorResponse } from "@/lib/api/http";

export async function GET(_request: Request, { params }: { params: Promise<{ formatId: string }> }) {
  try {
    const { formatId } = await params;
    const format = FACTSHEET_FORMATS.find(({ id }) => id === formatId);
    if (!format) throw new PrapatraApiError(404, "NOT_FOUND", "Unknown factsheet format.");
    const { tables } = await loadFactsheetFormat(format);
    return NextResponse.json({ tables }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error, "format");
  }
}
