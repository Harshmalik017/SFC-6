import { NextResponse } from "next/server";
import { isPrapatraEntityType } from "@/lib/api/prapatra-types";
import { fetchPrapatraPage, PrapatraApiError } from "@/lib/api/prapatra-client";
import { parsePrapatraQuery } from "@/lib/api/query";
import { errorResponse } from "@/lib/api/http";
import { bundledForm } from "@/features/factsheets/form-fallback";

export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ entityType: string }> }) {
  try {
    const { entityType } = await params;
    if (!isPrapatraEntityType(entityType)) throw new PrapatraApiError(400, "BAD_REQUEST", "Select a valid local body type.");
    const query = parsePrapatraQuery(entityType, new URL(request.url).searchParams);
    if (query.forms?.length !== 1) throw new PrapatraApiError(400, "BAD_REQUEST", "Select one form to inspect its fields.");
    const response = await fetchPrapatraPage(entityType, { ...query, lang: "both", includeZero: true, pageSize: 1 }, request.signal);
    const blank = (values: Record<string, unknown>) => Object.fromEntries(Object.keys(values).map((key) => [key, null]));
    return NextResponse.json({
      ...response,
      data: response.data.map((entry) => ({
        ...entry,
        forms: entry.forms.filter((form) => query.forms?.includes(form.formNo)).map((form) => ({
          ...form,
          note: null,
          items: form.items.map((item) => ({ ...item, description: undefined, values: item.values ? blank(item.values) : item.values })),
          total: form.total ? { ...form.total, values: blank(form.total.values) } : undefined,
          check: form.check ? Object.fromEntries(Object.entries(form.check).map(([key, check]) => [key, { ...check, values: blank(check.values) }])) : undefined,
        })),
      })),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    // Field definitions are static; keep the form browser usable when the live API is unavailable.
    try {
      const { entityType } = await params;
      const number = Number(new URL(request.url).searchParams.get("forms"));
      const form = isPrapatraEntityType(entityType) && Number.isInteger(number) ? await bundledForm(entityType, number) : undefined;
      if (form) return NextResponse.json({ bundled: true, form }, { headers: { "Cache-Control": "private, no-store" } });
      if (isPrapatraEntityType(entityType) && error instanceof PrapatraApiError && error.status >= 500) return errorResponse(new PrapatraApiError(503, "FORM_UNAVAILABLE", "The live department API is unavailable and this form is not in the bundled layouts. Try another form or retry later."), "form-definition");
    } catch { /* fall through to the original error */ }
    return errorResponse(error, "form-definition");
  }
}
