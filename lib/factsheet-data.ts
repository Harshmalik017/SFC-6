import { reconcileEntity, type EntityCrosswalkOverride, type LocationCandidate } from "./entity-crosswalk";
import { ENTITY_DOMAINS, type EntityId } from "./entity-domain";
import { aggregateTables, bodyTables, compactTables, validateBody } from "./prapatra-factsheet";
import type { Tbl, View } from "./factsheet";
import type { PrapatraEntityData, PrapatraResponse } from "./prapatra-types";

export type FactsheetScope = {
  path: string;
  district: string;
  types: EntityId[];
  target?: LocationCandidate;
  view: View;
};
export type FactsheetData = {
  tables: Tbl[];
  warnings: string[];
  source: string;
  bodies: { name: string; path: string; type: string; forms: number }[];
};

export function factsheetScope(path: string, view: View, candidates: LocationCandidate[]): FactsheetScope {
  const districtSlug = /^\/district\/([^/]+)$/.exec(path)?.[1];
  if (districtSlug) {
    const district = candidates.find((candidate) => candidate.entityType === "jila-panchayat" && candidate.route === path);
    if (!district) throw new Error("Unknown district factsheet.");
    return { path, district: district.district, view, types: view === "urban" ? ["nagar-nikay"] : ["jila-panchayat"], ...(view === "rural" ? { target: district } : {}) };
  }
  const target = candidates.find((candidate) => candidate.route === path || (
    candidate.entityType === "jila-panchayat" && candidate.route.replace("/district/", "/jila-panchayat/") === path
  ));
  if (!target) throw new Error("Unknown location factsheet.");
  return { path, district: target.district, target, types: [target.entityType], view: target.entityType === "nagar-nikay" ? "urban" : "rural" };
}

export function buildFactsheetData(
  scope: FactsheetScope,
  responses: PrapatraResponse[],
  candidates: LocationCandidate[],
  overrides: EntityCrosswalkOverride[] = [],
): FactsheetData {
  const warnings: string[] = [];
  const matched: { data: PrapatraEntityData; location: LocationCandidate }[] = [];
  for (const type of scope.types) {
    const pages = responses.filter((response) => response.entityType === type);
    if (pages.length !== 1) throw new Error(`Expected one complete ${type} API response.`);
    const seen = new Set<string>();
    for (const data of pages[0].data) {
      if (data.entity.entityType !== type) throw new Error("The API returned a body of the wrong entity type.");
      if (seen.has(data.entity.entityId)) throw new Error(`Duplicate API body ${data.entity.entityId}; approval/revision metadata is required before selecting a record.`);
      seen.add(data.entity.entityId);
      warnings.push(...validateBody(data));
      const result = reconcileEntity(data.entity, candidates, overrides);
      if (result.status !== "matched" || !result.matched || result.matched.district !== scope.district) {
        warnings.push(`${data.entity.name}: ${result.status} location match; excluded. Add a verified entity crosswalk before using this record.`);
        continue;
      }
      if (matched.some((entry) => entry.location.route === result.matched!.route)) throw new Error(`Multiple API IDs match ${result.matched.name}; cannot select a submission safely.`);
      matched.push({ data, location: result.matched });
    }
  }
  const source = `SFC Prapatra API. Generated ${responses.map((response) => response.generatedAt).join("; ")}. Approval and revision status are not supplied by this API contract; no status is inferred.`;
  if (scope.target) {
    const selected = matched.find((entry) => entry.location.route === scope.target!.route);
    if (!selected) throw new Error(`No uniquely matched department submission for ${scope.target.name}. ${warnings.join(" ")}`);
    return { tables: compactTables(selected.data.entity.entityType, bodyTables(selected.data)), warnings: [...new Set(warnings)], source, bodies: [] };
  }
  const tables: Tbl[] = [];
  for (const type of scope.types) {
    const eligible = candidates.filter((candidate) => candidate.entityType === type && candidate.district === scope.district);
    const types = type === "nagar-nikay" ? ["NAGAR_NIGAM", "NAGAR_PALIKA_PARISHAD", "NAGAR_PANCHAYAT"] : [undefined];
    for (const bodyType of types) {
      const groupEligible = eligible.filter((candidate) => !bodyType || candidate.nikayType === bodyType);
      const included = matched.filter((entry) => entry.data.entity.entityType === type && (!bodyType || entry.location.nikayType === bodyType));
      if (!groupEligible.length && !included.length) continue;
      const group = bodyType ? bodyType.toLowerCase().split("_").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ") : ENTITY_DOMAINS[type].label;
      const result = aggregateTables(type, included.map((entry) => entry.data), groupEligible.length, group);
      tables.push(...compactTables(type, result.tables));
      warnings.push(...result.warnings);
      if (included.length !== groupEligible.length) warnings.push(`${group}: ${included.length}/${groupEligible.length} location-master bodies matched. Totals are reported totals, not complete district totals.`);
    }
  }
  return {
    tables, source, warnings: [...new Set(warnings)],
    bodies: matched.map(({ data, location }) => ({
      name: data.entity.name, path: location.entityType === "jila-panchayat" ? location.route.replace("/district/", "/jila-panchayat/") : location.route,
      type: ENTITY_DOMAINS[data.entity.entityType].label, forms: data.forms.length,
    })),
  };
}
