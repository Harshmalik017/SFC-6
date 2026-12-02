import type { PrapatraEntity, PrapatraEntityType } from "@/lib/prapatra-types";

export type LocationCandidate = {
  code: number;
  name: string;
  district: string;
  block?: string;
  entityType: PrapatraEntityType;
  nikayType?: string;
  route: string;
};

export type EntityCrosswalkOverride = {
  entityId: string;
  locationCode: number;
  entityType: PrapatraEntityType;
};

export type CrosswalkResult = {
  entity: PrapatraEntity;
  candidates: LocationCandidate[];
  status: "matched" | "ambiguous" | "unresolved";
  matched?: LocationCandidate;
};

const normalize = (value: string) =>
  value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/jila panchayat|zila panchayat|nagar (nigam|palika parishad|panchayat)/g, "")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .trim();

function compatibleType(entity: PrapatraEntity, candidate: LocationCandidate) {
  if (entity.entityType !== candidate.entityType) return false;
  if (entity.entityType !== "nagar-nikay") return true;
  return !entity.nikayType || entity.nikayType === candidate.nikayType;
}

export function reconcileEntity(
  entity: PrapatraEntity,
  candidates: LocationCandidate[],
  overrides: EntityCrosswalkOverride[] = [],
): CrosswalkResult {
  const override = overrides.find(
    (entry) =>
      entry.entityId === entity.entityId &&
      entry.entityType === entity.entityType,
  );
  if (override) {
    const matched = candidates.find(
      (candidate) =>
        candidate.code === override.locationCode &&
        candidate.entityType === override.entityType,
    );
    return matched
      ? { entity, candidates: [matched], status: "matched", matched }
      : { entity, candidates: [], status: "unresolved" };
  }
  const entityDistrict = normalize(entity.district);
  const entityName = normalize(entity.name);
  if (!entityDistrict || !entityName) return { entity, candidates: [], status: "unresolved" };
  const matches = candidates.filter(
    (candidate) =>
      compatibleType(entity, candidate) &&
      normalize(candidate.district) === entityDistrict &&
      normalize(candidate.name) === entityName,
  );
  if (matches.length === 1) {
    return { entity, candidates: matches, status: "matched", matched: matches[0] };
  }
  return {
    entity,
    candidates: matches,
    status: matches.length > 1 ? "ambiguous" : "unresolved",
  };
}

export function reconcileEntities(
  entities: PrapatraEntity[],
  candidates: LocationCandidate[],
  overrides: EntityCrosswalkOverride[] = [],
) {
  const results = entities.map((entity) => reconcileEntity(entity, candidates, overrides));
  return {
    matched: results.filter((result) => result.status === "matched"),
    ambiguous: results.filter((result) => result.status === "ambiguous"),
    unresolved: results.filter((result) => result.status === "unresolved"),
  };
}
