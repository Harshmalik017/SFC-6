import { isEntityId } from "@/lib/domain/entity-domain";
import { parsePrapatraQuery } from "@/lib/api/query";
import { PrapatraApiError } from "@/lib/api/errors";
import type { NikayType, PrapatraEntityType, PrapatraLanguage } from "@/lib/api/prapatra-types";

export type Filters = {
  entityType: PrapatraEntityType; district: string; entityId: string; nikayType: NikayType | "";
  forms: string; fy: string; language: PrapatraLanguage; includeZero: boolean; updatedSince: string;
};
export const INITIAL_FILTERS: Filters = {
  entityType: "gram-panchayat", district: "", entityId: "", nikayType: "", forms: "1",
  fy: "", language: "both", includeZero: true, updatedSince: "",
};

export function queryFor(filters: Filters, cursor?: string) {
  const query = new URLSearchParams({ lang: filters.language, includeZero: String(filters.includeZero), pageSize: "25" });
  if (filters.district.trim()) query.set("district", filters.district.trim());
  if (filters.entityId.trim()) query.set("entityId", filters.entityId.trim());
  if (filters.entityType === "nagar-nikay" && filters.nikayType) query.set("nikayType", filters.nikayType);
  if (filters.forms.trim()) query.set("forms", filters.forms.trim());
  if (filters.fy.trim()) query.set("fy", filters.fy.trim());
  if (filters.updatedSince.trim()) query.set("updatedSince", `${filters.updatedSince.trim()}:00+05:30`);
  if (cursor) query.set("cursor", cursor);
  return query.toString();
}

export function filtersFromQuery(search: string) {
  const params = new URLSearchParams(search);
  const entityType = params.get("entityType") ?? INITIAL_FILTERS.entityType;
  if (params.getAll("entityType").length > 1) throw new PrapatraApiError(400, "BAD_REQUEST", "This report link is invalid. Open Reports and select your filters again.");
  if (!isEntityId(entityType)) throw new PrapatraApiError(400, "BAD_REQUEST", "Select a valid local body type.");
  params.delete("entityType");
  const query = parsePrapatraQuery(entityType, params);
  const updatedSince = query.updatedSince
    ? new Date(Date.parse(query.updatedSince) + 330 * 60_000).toISOString().slice(0, 16) : "";
  const filters: Filters = {
    entityType, district: query.district ?? "", entityId: Array.isArray(query.entityId) ? query.entityId.join(",") : query.entityId ?? "",
    nikayType: query.nikayType ?? "", forms: query.forms?.join(",") ?? "1", fy: query.fy?.join(",") ?? "",
    language: query.lang ?? "both", includeZero: query.includeZero ?? true, updatedSince,
  };
  return { filters, cursor: query.cursor };
}
