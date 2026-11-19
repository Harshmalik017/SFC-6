import { NextResponse } from "next/server";
import {
  fetchPrapatraPage,
  PrapatraApiError,
} from "@/lib/prapatra-client";
import {
  isPrapatraEntityType,
  type NikayType,
  type PrapatraLanguage,
} from "@/lib/prapatra-types";

export const dynamic = "force-dynamic";

const NIKAY_TYPES = new Set<NikayType>([
  "NAGAR_NIGAM",
  "NAGAR_PALIKA_PARISHAD",
  "NAGAR_PANCHAYAT",
]);
const LANGUAGES = new Set<PrapatraLanguage>(["hi", "en", "both"]);

function integer(value: string | null, field: string) {
  if (value === null) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) throw new PrapatraApiError(400, "BAD_REQUEST", `${field} must be an integer.`);
  return parsed;
}

function list(value: string | null) {
  return value?.split(",").map((entry) => entry.trim()).filter(Boolean);
}

export async function GET(
  request: Request,
  { params }: { params: { entityType: string } },
) {
  if (!isPrapatraEntityType(params.entityType)) {
    return NextResponse.json(
      {
        error: {
          status: 400,
          code: "BAD_REQUEST",
          message: `Unknown entity type: ${params.entityType}`,
        },
      },
      { status: 400 },
    );
  }

  try {
    const url = new URL(request.url);
    const nikayType = url.searchParams.get("nikayType") as NikayType | null;
    const lang = url.searchParams.get("lang") as PrapatraLanguage | null;
    if (nikayType && !NIKAY_TYPES.has(nikayType)) {
      throw new PrapatraApiError(400, "BAD_REQUEST", `Unknown nikayType: ${nikayType}`);
    }
    if (lang && !LANGUAGES.has(lang)) {
      throw new PrapatraApiError(400, "BAD_REQUEST", `Unknown lang: ${lang}`);
    }
    const response = await fetchPrapatraPage(params.entityType, {
      district: url.searchParams.get("district") ?? undefined,
      entityId: list(url.searchParams.get("entityId")),
      nikayType: nikayType ?? undefined,
      forms: list(url.searchParams.get("forms"))?.map((form) => integer(form, "forms")!),
      fy: list(url.searchParams.get("fy")),
      lang: lang ?? undefined,
      includeZero:
        url.searchParams.get("includeZero") === null
          ? undefined
          : url.searchParams.get("includeZero") === "true",
      updatedSince: url.searchParams.get("updatedSince") ?? undefined,
      pageSize: integer(url.searchParams.get("pageSize"), "pageSize"),
      cursor: url.searchParams.get("cursor") ?? undefined,
    });
    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof PrapatraApiError) {
      return NextResponse.json(
        {
          error: {
            status: error.status,
            code: error.code,
            message: error.message,
          },
        },
        {
          status: error.status,
          headers:
            error.retryAfterSeconds === undefined
              ? undefined
              : { "Retry-After": String(error.retryAfterSeconds) },
        },
      );
    }
    return NextResponse.json(
      {
        error: {
          status: 500,
          code: "INTERNAL_ERROR",
          message: "The department data request could not be completed.",
        },
      },
      { status: 500 },
    );
  }
}
