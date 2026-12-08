import { ENTITY_DOMAINS } from "@/lib/domain/entity-domain";
import { NIKAY_TYPES, type NikayType, type PrapatraEntityType, type PrapatraLanguage, type PrapatraQuery } from "./prapatra-types";
import { PrapatraApiError } from "./errors";

function invalid(message: string): never {
  throw new PrapatraApiError(400, "BAD_REQUEST", message);
}

const fieldLabels: Record<string, string> = {
  district: "District", entityId: "Department Record ID", forms: "Form Numbers",
  fy: "Financial Years", lang: "Language", nikayType: "Nikay Type",
  includeZero: "Include Zero Values", updatedSince: "Updated Since",
};

export function parsePrapatraQuery(type: PrapatraEntityType, params: URLSearchParams): PrapatraQuery {
  for (const key of params.keys()) {
    if (!ENTITY_DOMAINS[type].supportedFilters.includes(key)) invalid("This report link contains an unsupported filter. Open Reports and select your filters again.");
    if (params.getAll(key).length > 1) invalid("This report link repeats a filter. Open Reports and select your filters again.");
  }
  const text = (key: string) => {
    const value = params.get(key);
    if (value === null) return undefined;
    if (!value.trim() || value.length > 2000) invalid(fieldLabels[key] ? `${fieldLabels[key]} must contain between 1 and 2000 characters.` : "This report link is invalid. Open Reports and select your filters again.");
    return value.trim();
  };
  const list = (key: string) => {
    const value = text(key);
    if (value === undefined) return undefined;
    const entries = value.split(",").map((entry) => entry.trim());
    if (entries.some((entry) => !entry) || entries.length > 200) invalid(`${fieldLabels[key]} accepts up to 200 entries separated by commas, with no blank entries.`);
    return [...new Set(entries)];
  };
  const forms = list("forms")?.map((value) => {
    const number = Number(value);
    if (!/^\d+$/.test(value) || number < 1 || number > ENTITY_DOMAINS[type].formCount) invalid(`Enter form numbers between 1 and ${ENTITY_DOMAINS[type].formCount}.`);
    return number;
  });
  const fy = list("fy");
  if (fy?.some((year) => !/^\d{4}-\d{2}$/.test(year) || (Number(year.slice(0, 4)) + 1) % 100 !== Number(year.slice(5)))) invalid("Enter a financial year such as 2024-25.");
  const language = text("lang");
  if (language && !["hi", "en", "both"].includes(language)) invalid("Choose Hindi, English or both.");
  const nikayType = text("nikayType");
  if (nikayType && !NIKAY_TYPES.some((value) => value === nikayType)) invalid("Select a valid Nagar Nikay type.");
  const includeZero = text("includeZero");
  if (includeZero !== undefined && includeZero !== "true" && includeZero !== "false") invalid("Choose whether to include zero values using the checkbox in Reports.");
  const pageSize = text("pageSize");
  if (pageSize !== undefined && (!/^\d+$/.test(pageSize) || Number(pageSize) < 1 || Number(pageSize) > 200)) invalid("This report link has an invalid page size. Open Reports and select your filters again.");
  const updatedSince = text("updatedSince");
  if (updatedSince && (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(updatedSince) || !Number.isFinite(Date.parse(updatedSince)))) invalid("Choose a valid date and time in Updated Since.");
  return {
    district: text("district"),
    entityId: list("entityId"),
    nikayType: nikayType as NikayType | undefined,
    forms,
    fy,
    lang: language as PrapatraLanguage | undefined,
    includeZero: includeZero === undefined ? undefined : includeZero === "true",
    updatedSince,
    pageSize: pageSize === undefined ? undefined : Number(pageSize),
    cursor: text("cursor"),
  };
}

export function prapatraSearch(query: PrapatraQuery) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
  return params;
}

export function upstreamPrapatraSearch(type: PrapatraEntityType, query: PrapatraQuery) {
  const params = new URLSearchParams({ EntityType: type });
  const names: Record<string, string> = {
    district: "District", entityId: "EntityId", lang: "Lang",
    includeZero: "IncludeZero", pageSize: "PageSize",
  };
  for (const [key, value] of prapatraSearch(query)) params.set(names[key] ?? key, value);
  return params;
}
