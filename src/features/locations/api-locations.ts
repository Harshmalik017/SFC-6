import { isEntityId, type EntityId } from "@/lib/domain/entity-domain";
import { NIKAY_TYPES, type PrapatraEntity, type PrapatraResponse } from "@/lib/api/prapatra-types";
import { PrapatraApiError } from "@/lib/api/errors";

export type ApiLocation = { entity: PrapatraEntity; path: string; parentEntityId?: string };
export type ApiLocationIndex = {
  locations: ApiLocation[];
  districts: string[];
  warnings: string[];
  generatedAt: string[];
  pages: Partial<Record<EntityId, { nextCursor: string | null; returned: number }>>;
};
export const apiEntityPath = (type: EntityId, id: string, district?: string) =>
  `/factsheet/${type}/${encodeURIComponent(id)}${district ? `?${new URLSearchParams({ district })}` : ""}`;
export const apiDistrictPath = (district: string) => `/district/${encodeURIComponent(district)}`;
export const locationSlug = (value: string) => value.normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

export function uniqueZilaForDistrict(index: ApiLocationIndex | undefined, district: string) {
  if (index?.pages["jila-panchayat"]?.nextCursor !== null) return undefined;
  const matches = index.locations.filter((location) =>
    location.entity.entityType === "jila-panchayat" &&
    location.entity.district.trim().toLocaleLowerCase() === district.trim().toLocaleLowerCase());
  if (matches.length === 1) return matches[0];
  const namedMatches = matches.filter(({ entity }) =>
    entity.name.trim().toLocaleLowerCase() === district.trim().toLocaleLowerCase());
  return namedMatches.length === 1 ? namedMatches[0] : undefined;
}

export function explorerDestination(view: "rural" | "urban", zilaPath: string, second: string, bodyPath: string) {
  if (!zilaPath) return "";
  if (bodyPath) return bodyPath;
  if (view === "urban") return "";
  return second.startsWith("/factsheet/") ? second : second ? "" : zilaPath;
}

export function apiIdentity(path: string) {
  const [pathname, search = ""] = path.split("?");
  const match = /^\/factsheet\/([^/]+)\/([^/]+)$/.exec(pathname);
  if (!match || !isEntityId(match[1])) return undefined;
  const params = new URLSearchParams(search);
  if (params.getAll("district").length > 1 || (params.has("district") && !params.get("district")?.trim())) {
    throw new PrapatraApiError(400, "BAD_REQUEST", "This location link is invalid. Find the location again using the location explorer.");
  }
  let entityId: string;
  try { entityId = decodeURIComponent(match[2]); } catch { throw new PrapatraApiError(400, "BAD_REQUEST", "This location link is invalid. Find the location again using the location explorer."); }
  if (!entityId.trim()) throw new PrapatraApiError(400, "BAD_REQUEST", "Select a local body using the location explorer.");
  const district = params.get("district");
  return { entityType: match[1], entityId, ...(district ? { district } : {}) };
}

export const nikayLabel = (type?: string) => NIKAY_TYPES.some((value) => value === type)
  ? type!.toLowerCase().split("_").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")
  : "Unclassified";

export function buildApiLocationIndex(responses: PrapatraResponse[]): ApiLocationIndex {
  const seen = new Set<string>();
  const locations = responses.flatMap((response) => response.data.map(({ entity }) => {
    const key = JSON.stringify([entity.entityType, entity.district.toLocaleLowerCase(), entity.entityId]);
    if (entity.entityType !== response.entityType) throw new PrapatraApiError(502, "INVALID_RESPONSE", "The department returned a location of the wrong type. Contact the portal administrator.");
    if (seen.has(key)) throw new PrapatraApiError(502, "DUPLICATE_ID", "The department returned duplicate local-body IDs. These locations cannot be identified safely; contact the portal administrator.");
    seen.add(key);
    return { entity, path: apiEntityPath(entity.entityType, entity.entityId, entity.district), parentEntityId: entity.parentEntityId };
  }));
  return {
    locations,
    districts: [...new Set(locations.map(({ entity }) => entity.district))].sort((a, b) => a.localeCompare(b)),
    generatedAt: responses.map((response) => response.generatedAt),
    pages: Object.fromEntries(responses.map((response) => [response.entityType, { nextCursor: response.page.nextCursor, returned: response.data.length }])),
    warnings: [
      "Counts cover department records currently available to the dashboard, not all local bodies. Counts remain unavailable until the full selected list is loaded.",
      ...(locations.some(({ entity }) => entity.entityType === "gram-panchayat" && !entity.parentEntityId)
        ? ["The block is not confirmed for some Gram Panchayats."] : []),
    ],
  };
}

export function resolveApiLocation(index: ApiLocationIndex, path: string) {
  const identity = apiIdentity(path);
  if (identity) {
    const matches = index.locations.filter(({ entity }) => entity.entityId === identity.entityId && entity.entityType === identity.entityType &&
      (!identity.district || entity.district.toLocaleLowerCase() === identity.district.toLocaleLowerCase()));
    return matches.length === 1 ? { kind: "entity" as const, location: matches[0] } : { kind: "unavailable" as const, message: "This local body could not be identified uniquely. Find it again using the location explorer." };
  }
  const parts = path.split("/").slice(1).map(decodeURIComponent);
  const district = index.districts.filter((name) => locationSlug(name) === locationSlug(parts[1] ?? ""));
  if (parts[0] === "district" && district.length === 1) return { kind: "district" as const, district: district[0] };
  const type = parts[0] === "jila-panchayat" ? "jila-panchayat" : parts[0] === "block" ? "kshetra-panchayat" : parts[0] === "gp" ? "gram-panchayat" : parts[0] === "nagar-nikay" ? "nagar-nikay" : undefined;
  const matches = index.locations.filter(({ entity }) => entity.entityType === type &&
    locationSlug(entity.district) === locationSlug(parts[1] ?? "") &&
    (type === "jila-panchayat" || locationSlug(entity.name) === locationSlug(parts.at(-1) ?? "")));
  if (type !== "gram-panchayat" && matches.length === 1) return { kind: "entity" as const, location: matches[0] };
  return { kind: "unavailable" as const, message: "This location could not be identified from the link. Find it again using the location explorer." };
}
