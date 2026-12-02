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
  return !entity.nikayType || !candidate.nikayType || entity.nikayType === candidate.nikayType;
}

export function createEntityReconciler(
  candidates: LocationCandidate[],
  overrides: EntityCrosswalkOverride[] = [],
) {
  const names = new Map<string, LocationCandidate[]>();
  const codes = new Map<string, LocationCandidate[]>();
  const explicit = new Map<string, EntityCrosswalkOverride[]>();
  const key = (...parts: (string | number)[]) => JSON.stringify(parts);
  for (const candidate of candidates) {
    const nameKey = key(candidate.entityType, normalize(candidate.district), normalize(candidate.name));
    names.set(nameKey, [...(names.get(nameKey) ?? []), candidate]);
    const codeKey = key(candidate.entityType, candidate.code);
    codes.set(codeKey, [...(codes.get(codeKey) ?? []), candidate]);
  }
  for (const override of overrides) {
    const overrideKey = key(override.entityType, override.entityId);
    explicit.set(overrideKey, [...(explicit.get(overrideKey) ?? []), override]);
  }
  return (entity: PrapatraEntity): CrosswalkResult => {
    const overridesForEntity = explicit.get(key(entity.entityType, entity.entityId)) ?? [];
    if (overridesForEntity.length > 1) return { entity, candidates: [], status: "ambiguous" };
    const override = overridesForEntity[0];
    const district = normalize(entity.district);
    const name = normalize(entity.name);
    const matches = override
      ? codes.get(key(override.entityType, override.locationCode)) ?? []
      : district && name
        ? (names.get(key(entity.entityType, district, name)) ?? []).filter((candidate) => compatibleType(entity, candidate))
        : [];
    return {
      entity,
      candidates: matches,
      status: matches.length === 1 ? "matched" : matches.length ? "ambiguous" : "unresolved",
      ...(matches.length === 1 ? { matched: matches[0] } : {}),
    };
  };
}

export function reconcileEntity(
  entity: PrapatraEntity,
  candidates: LocationCandidate[],
  overrides: EntityCrosswalkOverride[] = [],
): CrosswalkResult {
  return createEntityReconciler(candidates, overrides)(entity);
}

export function reconcileEntities(
  entities: PrapatraEntity[],
  candidates: LocationCandidate[],
  overrides: EntityCrosswalkOverride[] = [],
) {
  const reconcile = createEntityReconciler(candidates, overrides);
  const results = entities.map(reconcile);
  return {
    matched: results.filter((result) => result.status === "matched"),
    ambiguous: results.filter((result) => result.status === "ambiguous"),
    unresolved: results.filter((result) => result.status === "unresolved"),
  };
}
