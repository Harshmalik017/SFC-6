import { isEntityId, type EntityId } from "@/lib/domain/entity-domain";
import { NIKAY_TYPES, type PrapatraEntity, type PrapatraResponse } from "@/lib/api/prapatra-types";
import type { Counts } from "@/lib/domain/numbers";
import { PrapatraApiError } from "@/lib/api/errors";

export type ApiLocation = { entity: PrapatraEntity; path: string; parentEntityId?: string };
export type ApiLocationIndex = {
  locations: ApiLocation[];
  districts: string[];
  warnings: string[];
  generatedAt: string[];
  pages: Partial<Record<EntityId, { nextCursor: string | null; returned: number }>>;
};
export const apiEntityPath = (type: EntityId, id: string) => `/factsheet/${type}/${encodeURIComponent(id)}`;
export const apiDistrictPath = (district: string) => `/district/${encodeURIComponent(district)}`;
export const locationSlug = (value: string) => value.normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

export function apiIdentity(path: string) {
  const match = /^\/factsheet\/([^/]+)\/([^/]+)$/.exec(path);
  if (!match || !isEntityId(match[1])) return undefined;
  let entityId: string;
  try { entityId = decodeURIComponent(match[2]); } catch { throw new PrapatraApiError(400, "BAD_REQUEST", "The entity ID has invalid URL encoding."); }
  if (!entityId.trim()) throw new PrapatraApiError(400, "BAD_REQUEST", "An API entity ID is required.");
  return { entityType: match[1], entityId };
}

export const nikayLabel = (type?: string) => NIKAY_TYPES.some((value) => value === type)
  ? type!.toLowerCase().split("_").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")
  : "Unclassified";

export function buildApiLocationIndex(responses: PrapatraResponse[]): ApiLocationIndex {
  const seen = new Set<string>();
  const locations = responses.flatMap((response) => response.data.map(({ entity }) => {
    const key = `${entity.entityType}:${entity.entityId}`;
    if (entity.entityType !== response.entityType || seen.has(key)) throw new Error("Duplicate API location or mismatched entity type; no identity was selected.");
    seen.add(key);
    return { entity, path: apiEntityPath(entity.entityType, entity.entityId), parentEntityId: entity.parentEntityId };
  }));
  return {
    locations,
    districts: [...new Set(locations.map(({ entity }) => entity.district))].sort((a, b) => a.localeCompare(b)),
    generatedAt: responses.map((response) => response.generatedAt),
    pages: Object.fromEntries(responses.map((response) => [response.entityType, { nextCursor: response.page.nextCursor, returned: response.data.length }])),
    warnings: [
      "Lists contain API-returned submissions, not a complete census of local bodies. Unloaded or paginated counts remain unavailable.",
      ...(locations.some(({ entity }) => entity.entityType === "gram-panchayat" && !entity.parentEntityId)
        ? ["The API has not supplied a verified parent block for some Gram Panchayats. No relationship has been guessed."] : []),
    ],
  };
}

export function resolveApiLocation(index: ApiLocationIndex, path: string) {
  const identity = apiIdentity(path);
  if (identity) {
    const location = index.locations.find(({ entity }) => entity.entityId === identity.entityId && entity.entityType === identity.entityType);
    return location ? { kind: "entity" as const, location } : { kind: "unavailable" as const, message: "This entity ID was not returned by the department API." };
  }
  const parts = path.split("/").slice(1).map(decodeURIComponent);
  const district = index.districts.filter((name) => locationSlug(name) === locationSlug(parts[1] ?? ""));
  if (parts[0] === "district" && district.length === 1) return { kind: "district" as const, district: district[0] };
  const type = parts[0] === "jila-panchayat" ? "jila-panchayat" : parts[0] === "block" ? "kshetra-panchayat" : parts[0] === "gp" ? "gram-panchayat" : parts[0] === "nagar-nikay" ? "nagar-nikay" : undefined;
  const matches = index.locations.filter(({ entity }) => entity.entityType === type &&
    locationSlug(entity.district) === locationSlug(parts[1] ?? "") &&
    (type === "jila-panchayat" || locationSlug(entity.name) === locationSlug(parts.at(-1) ?? "")));
  if (type !== "gram-panchayat" && matches.length === 1) return { kind: "entity" as const, location: matches[0] };
  return { kind: "unavailable" as const, message: "This legacy link has no verified API identity or parent relationship. Select the location by its API ID in the explorer." };
}

export function apiLocationCounts(index: ApiLocationIndex, district?: string): Counts {
  const locations = index.locations.filter(({ entity }) => !district || entity.district === district);
  const count = (type: EntityId) => {
    const page = index.pages[type];
    return !page || page.nextCursor ? "-" : locations.filter(({ entity }) => entity.entityType === type).length.toLocaleString("en-IN");
  };
  const nn = count("nagar-nikay");
  return {
    "__data-status": "API submission coverage",
    "__data-note": index.warnings[0],
    Districts: index.pages["jila-panchayat"] && !index.pages["jila-panchayat"]?.nextCursor ? index.districts.length.toLocaleString("en-IN") : "-",
    "Zila Panchayats": count("jila-panchayat"),
    "Kshetra Panchayats (blocks)": count("kshetra-panchayat"),
    "Gram Panchayats": count("gram-panchayat"),
    "Nagar Nikay (number)": nn,
    "Not yet classified": nn === "-" ? "-" : String(locations.filter(({ entity }) => entity.entityType === "nagar-nikay" && !entity.nikayType).length),
    ...Object.fromEntries(NIKAY_TYPES.map((type) => [nikayLabel(type), nn === "-" ? "-" : String(locations.filter(({ entity }) => entity.nikayType === type).length)])),
  };
}
