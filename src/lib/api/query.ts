import { ENTITY_DOMAINS } from "@/lib/domain/entity-domain";
import { NIKAY_TYPES, type NikayType, type PrapatraEntityType, type PrapatraLanguage, type PrapatraQuery } from "./prapatra-types";
import { PrapatraApiError } from "./errors";

function invalid(message: string): never {
  throw new PrapatraApiError(400, "BAD_REQUEST", message);
}

export function parsePrapatraQuery(type: PrapatraEntityType, params: URLSearchParams): PrapatraQuery {
  for (const key of params.keys()) {
    if (!ENTITY_DOMAINS[type].supportedFilters.includes(key)) invalid(`Unsupported ${type} filter: ${key}.`);
    if (params.getAll(key).length > 1) invalid(`Supply ${key} only once.`);
  }
  const text = (key: string) => {
    const value = params.get(key);
    if (value === null) return undefined;
    if (!value.trim() || value.length > 2000) invalid(`${key} must contain between 1 and 2000 characters.`);
    return value.trim();
  };
  const list = (key: string) => {
    const value = text(key);
    if (value === undefined) return undefined;
    const entries = value.split(",").map((entry) => entry.trim());
    if (entries.some((entry) => !entry) || entries.length > 200) invalid(`${key} must be a comma-separated list of at most 200 nonempty values.`);
    return [...new Set(entries)];
  };
  const forms = list("forms")?.map((value) => {
    const number = Number(value);
    if (!/^\d+$/.test(value) || number < 1 || number > ENTITY_DOMAINS[type].formCount) invalid(`forms must be between 1 and ${ENTITY_DOMAINS[type].formCount}.`);
    return number;
  });
  const fy = list("fy");
  if (fy?.some((year) => !/^\d{4}-\d{2}$/.test(year) || (Number(year.slice(0, 4)) + 1) % 100 !== Number(year.slice(5)))) invalid("fy must contain valid financial years such as 2024-25.");
  const language = text("lang");
  if (language && !["hi", "en", "both"].includes(language)) invalid("lang must be hi, en, or both.");
  const nikayType = text("nikayType");
  if (nikayType && !NIKAY_TYPES.some((value) => value === nikayType)) invalid("Unknown nikayType.");
  const includeZero = text("includeZero");
  if (includeZero !== undefined && includeZero !== "true" && includeZero !== "false") invalid("includeZero must be true or false.");
  const pageSize = text("pageSize");
  if (pageSize !== undefined && (!/^\d+$/.test(pageSize) || Number(pageSize) < 1 || Number(pageSize) > 200)) invalid("pageSize must be between 1 and 200.");
  const updatedSince = text("updatedSince");
  if (updatedSince && (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(updatedSince) || !Number.isFinite(Date.parse(updatedSince)))) invalid("updatedSince must be an ISO datetime with a timezone.");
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
