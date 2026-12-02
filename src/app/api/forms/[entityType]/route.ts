import { NextResponse } from "next/server";
import { isPrapatraEntityType } from "@/lib/api/prapatra-types";
import { fetchPrapatraPage, PrapatraApiError } from "@/lib/api/prapatra-client";
import { parsePrapatraQuery } from "@/lib/api/query";
import { errorResponse } from "@/lib/api/http";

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
    return errorResponse(error, "form-definition");
  }
}
