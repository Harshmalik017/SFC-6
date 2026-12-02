import { isEntityId, type EntityId } from "./entity-domain";
import { createEntityReconciler, type EntityCrosswalkOverride, type LocationCandidate } from "./entity-crosswalk";
import { NIKAY_TYPES, type NikayType, type PrapatraEntity, type PrapatraResponse } from "./prapatra-types";
import type { Counts } from "./locations";

export type ApiLocation = {
  entity: Pick<PrapatraEntity, "entityId" | "entityType" | "name" | "district" | "nikayType" | "wardCount">;
  path: string;
  legacyPath?: string;
  blockName?: string;
  parentEntityId?: string;
  localFields: string[];
};
export type ApiLocationIndex = {
  locations: ApiLocation[];
  districts: string[];
  warnings: string[];
  generatedAt: string[];
  coverage?: { state: Counts; districts: Record<string, Counts> };
  local?: LocalLocationDirectory;
  unavailableTypes?: EntityId[];
};
export type LocalLocationDirectory = { locations: LocationCandidate[]; districts: string[] };
export type LocationResolution =
  | { kind: "entity"; location: ApiLocation }
  | { kind: "district"; district: string }
  | { kind: "unavailable"; message: string };

export const apiEntityPath = (type: EntityId, id: string) => `/factsheet/${type}/${encodeURIComponent(id)}`;
export const apiDistrictPath = (district: string) => `/district/${encodeURIComponent(district)}`;
export function apiIdentity(path: string) {
  const match = /^\/factsheet\/([^/]+)\/([^/]+)$/.exec(path);
  if (!match || !isEntityId(match[1])) return undefined;
  const entityId = decodeURIComponent(match[2]);
  if (!entityId.trim()) throw new Error("An API entity ID is required.");
  return { entityType: match[1], entityId };
}
const nikayType = (value?: string): value is NikayType => NIKAY_TYPES.some((type) => type === value);
export function localLocationForPath(candidates: LocationCandidate[], path: string) {
  const legacy = path.replace(/^\/jila-panchayat\//, "/district/");
  const district = /^\/district\/([^/]+)$/.exec(legacy)?.[1];
  return candidates.find((candidate) => candidate.route === legacy || (
    district && candidate.entityType === "jila-panchayat" && candidate.district === decodeURIComponent(district)
  ));
}
export function localLocationDirectory(candidates: LocationCandidate[], district?: string, apiLocations: ApiLocation[] = []): LocalLocationDirectory {
  const matched = new Set(apiLocations.map((location) => location.legacyPath).filter(Boolean));
  return {
    districts: [...new Set(candidates.map((candidate) => candidate.district))].sort((a, b) => a.localeCompare(b)),
    locations: candidates.filter((candidate) => !matched.has(candidate.route) && (candidate.entityType !== "gram-panchayat" || candidate.district === district)),
  };
}
export const nikayLabel = (type?: string) => nikayType(type)
  ? type.toLowerCase().split("_").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")
  : "Unclassified";

export function buildApiLocationIndex(
  responses: PrapatraResponse[],
  candidates: LocationCandidate[],
  overrides: EntityCrosswalkOverride[] = [],
): ApiLocationIndex {
  const reconcile = createEntityReconciler(candidates, overrides);
  const seen = new Set<string>();
  const matched = responses.flatMap((response) => response.data.map(({ entity }) => {
    if (entity.entityType !== response.entityType) throw new Error("API location entity type does not match its endpoint.");
    if (![entity.entityId, entity.name, entity.district].every((value) => value.trim())) throw new Error("API location identity is incomplete.");
    const key = JSON.stringify([entity.entityType, entity.entityId]);
    if (seen.has(key)) throw new Error(`Duplicate API location ${entity.entityId}; no identity was selected.`);
    seen.add(key);
    return reconcile(entity);
  }));
  const routeUses = new Map<string, number>();
  for (const result of matched) if (result.matched) routeUses.set(result.matched.route, (routeUses.get(result.matched.route) ?? 0) + 1);
  const locations: ApiLocation[] = matched.map(({ entity, matched: candidate }) => {
    const local = candidate && routeUses.get(candidate.route) === 1 ? candidate : undefined;
    const localType = !entity.nikayType && local && nikayType(local.nikayType) ? local.nikayType : undefined;
    return {
      entity: {
        entityId: entity.entityId, entityType: entity.entityType, name: entity.name, district: entity.district,
        nikayType: entity.nikayType ?? localType, wardCount: entity.wardCount,
      },
      path: apiEntityPath(entity.entityType, entity.entityId),
      legacyPath: local?.route,
      blockName: entity.entityType === "gram-panchayat" ? local?.block : undefined,
      localFields: [...(local?.block ? ["parent block name"] : []), ...(localType ? ["Nagar Nikay classification"] : [])],
    };
  });
  const localRoutes = new Map(locations.filter((location) => location.legacyPath).map((location) => [location.legacyPath!, location]));
  for (const location of locations) {
    if (location.entity.entityType !== "gram-panchayat" || !location.legacyPath) continue;
    const parts = location.legacyPath.split("/");
    const parent = localRoutes.get(`/block/${parts[2]}/${parts[3]}`);
    if (parent?.entity.entityType === "kshetra-panchayat" && parent.entity.district === location.entity.district) {
      location.parentEntityId = parent.entity.entityId;
      location.blockName = parent.entity.name;
      location.localFields = [...location.localFields.filter((field) => field !== "parent block name"), "parent block relationship"];
    }
  }
  const supplemented = locations.filter((location) => location.localFields.length).length;
  const unlinked = locations.filter((location) => location.entity.entityType === "gram-panchayat" && !location.parentEntityId).length;
  const ambiguous = matched.filter((result) => result.status === "ambiguous" || (result.matched && routeUses.get(result.matched.route)! > 1)).length;
  return {
    locations,
    districts: [...new Set(locations.map((location) => location.entity.district))].sort((a, b) => a.localeCompare(b)),
    generatedAt: responses.map((response) => response.generatedAt),
    warnings: [
      "Location counts cover API-returned bodies only; they are not certified statewide or district totals.",
      ...(supplemented ? [`${supplemented} API locations have clearly matched local hierarchy/classification supplements. API IDs and reported values are unchanged.`] : []),
      ...(unlinked ? [`${unlinked} Gram Panchayats have no verified API parent block link; they remain available under “Parent block unavailable”.`] : []),
      ...(ambiguous ? [`${ambiguous} ambiguous local matches were not used. These API locations remain accessible by their API IDs.`] : []),
    ],
  };
}

export function resolveApiLocation(index: ApiLocationIndex, path: string): LocationResolution {
  const identity = apiIdentity(path);
  if (identity) {
    const location = index.locations.find(({ entity }) => entity.entityType === identity.entityType && entity.entityId === identity.entityId);
    return location ? { kind: "entity", location } : { kind: "unavailable", message: "This entity ID was not returned by the department API." };
  }
  const district = /^\/district\/([^/]+)$/.exec(path);
  if (district) {
    const name = decodeURIComponent(district[1]);
    if (index.districts.includes(name)) return { kind: "district", district: name };
    const names = [...new Set(index.locations.filter((location) => location.legacyPath?.split("/")[2] === name).map((location) => location.entity.district))];
    if (names.length === 1) return { kind: "district", district: names[0] };
    return { kind: "unavailable", message: "This local district link has no unique API district match. Select a department location in the explorer." };
  }
  const legacy = path.replace(/^\/jila-panchayat\//, "/district/");
  const matches = index.locations.filter((location) => location.legacyPath === legacy);
  return matches.length === 1 ? { kind: "entity", location: matches[0] }
    : { kind: "unavailable", message: "This local location has no unique API identity. No submission or parent relationship has been guessed; select an API location in the explorer." };
}

export function apiLocationCounts(index: ApiLocationIndex, district?: string, parentId?: string): Counts {
  if (!parentId && index.coverage) return district ? index.coverage.districts[district] ?? {} : index.coverage.state;
  const locations = index.locations.filter(({ entity }) => !district || entity.district === district);
  const count = (type: EntityId) => index.unavailableTypes?.includes(type) ? "-" : locations.filter(({ entity }) => entity.entityType === type).length.toLocaleString("en-IN");
  const gp = count("gram-panchayat");
  const kp = count("kshetra-panchayat");
  const nn = count("nagar-nikay");
  return {
    "__data-status": "API location coverage",
    "__data-note": "Counts cover API-returned bodies only, not the full local master. Parent block relationships may be supplemented from uniquely matched local locations.",
    Districts: index.districts.length.toLocaleString("en-IN"),
    "Districts (number)": index.districts.length.toLocaleString("en-IN"),
    "Zila Panchayats": count("jila-panchayat"),
    "Kshetra Panchayats (blocks)": kp,
    "Kshetra Panchayats in district (number)": kp,
    "Gram Panchayats": gp,
    "Gram Panchayats (number)": parentId && gp !== "-" ? locations.filter((location) => location.parentEntityId === parentId).length.toLocaleString("en-IN") : gp,
    "Gram Panchayats in district (number)": gp,
    "Gram Panchayats in block (number)": gp === "-" ? "-" : locations.filter((location) => location.parentEntityId === parentId && parentId !== undefined).length.toLocaleString("en-IN"),
    "Nagar Nikay (number)": nn,
    "Not yet classified": nn === "-" ? "-" : locations.filter(({ entity }) => entity.entityType === "nagar-nikay" && !entity.nikayType).length.toLocaleString("en-IN"),
    ...Object.fromEntries(NIKAY_TYPES.map((type) => [nikayLabel(type), nn === "-" ? "-" : locations.filter(({ entity }) => entity.entityType === "nagar-nikay" && entity.nikayType === type).length.toLocaleString("en-IN")])),
  };
}
