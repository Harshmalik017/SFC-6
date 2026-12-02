import { apiEntityPath, apiIdentity, nikayLabel, resolveApiLocation, type ApiLocationIndex } from "./api-locations";
import { ENTITY_DOMAINS, type EntityId } from "./entity-domain";
import { aggregateTables, bodyTables, compactTables, validateBody } from "./prapatra-factsheet";
import type { Tbl, View } from "./factsheet";
import type { PrapatraEntityData, PrapatraResponse } from "./prapatra-types";

export type FactsheetScope = {
  path: string;
  district?: string;
  types: EntityId[];
  target?: { entityId: string; entityType: EntityId };
  locations?: ApiLocationIndex;
  view: View;
};
export type FactsheetData = {
  tables: Tbl[];
  warnings: string[];
  source: string;
  bodies: { name: string; path: string; type: string; forms: number }[];
};

export function factsheetScope(path: string, view: View, locations?: ApiLocationIndex): FactsheetScope {
  const identity = apiIdentity(path);
  if (identity) return { path, target: identity, types: [identity.entityType], view: identity.entityType === "nagar-nikay" ? "urban" : "rural" };
  if (!locations) throw new Error("API locations must be loaded before resolving a district or legacy link.");
  const resolved = resolveApiLocation(locations, path);
  if (resolved.kind === "unavailable") throw new Error(resolved.message);
  if (resolved.kind === "district") return { path, district: resolved.district, view, locations, types: view === "urban" ? ["nagar-nikay"] : ["jila-panchayat"] };
  const { entityId, entityType } = resolved.location.entity;
  return { path, target: { entityId, entityType }, types: [entityType], view: entityType === "nagar-nikay" ? "urban" : "rural" };
}

export function buildFactsheetData(
  scope: FactsheetScope,
  responses: PrapatraResponse[],
): FactsheetData {
  const warnings: string[] = [];
  const matched: PrapatraEntityData[] = [];
  for (const type of scope.types) {
    const pages = responses.filter((response) => response.entityType === type);
    if (pages.length !== 1) throw new Error(`Expected one complete ${type} API response.`);
    const seen = new Set<string>();
    for (const data of pages[0].data) {
      if (data.entity.entityType !== type) throw new Error("The API returned a body of the wrong entity type.");
      if (seen.has(data.entity.entityId)) throw new Error(`Duplicate API body ${data.entity.entityId}; approval/revision metadata is required before selecting a record.`);
      seen.add(data.entity.entityId);
      if (scope.target && data.entity.entityId !== scope.target.entityId) throw new Error("The API returned an entity ID different from the requested factsheet.");
      if (scope.district && data.entity.district !== scope.district) throw new Error("The API returned a body outside the requested district.");
      warnings.push(...validateBody(data));
      matched.push(data);
    }
  }
  const source = `SFC Prapatra API. Generated ${responses.map((response) => response.generatedAt).join("; ")}. Approval and revision status are not supplied by this API contract; no status is inferred.`;
  if (scope.target || scope.view === "rural") {
    if (matched.length !== 1) throw new Error(matched.length ? "Multiple department bodies were returned for this own-account factsheet; no submission was selected." : "No department submission was returned for this location.");
    const selected = matched[0];
    return { tables: compactTables(selected.entity.entityType, bodyTables(selected)), warnings: [...new Set(warnings)], source, bodies: [] };
  }
  const tables: Tbl[] = [];
  const localNikayTypes = new Map((scope.locations?.locations ?? []).filter(({ entity }) => entity.entityType === "nagar-nikay").map(({ entity }) => [entity.entityId, entity.nikayType]));
  for (const type of scope.types) {
    const effectiveType = (data: PrapatraEntityData) => data.entity.nikayType ?? localNikayTypes.get(data.entity.entityId);
    const types = type === "nagar-nikay" ? ["NAGAR_NIGAM", "NAGAR_PALIKA_PARISHAD", "NAGAR_PANCHAYAT", undefined] : [undefined];
    for (const bodyType of types) {
      const included = matched.filter((entry) => entry.entity.entityType === type && effectiveType(entry) === bodyType);
      if (!included.length) continue;
      const group = type === "nagar-nikay" ? nikayLabel(bodyType) : ENTITY_DOMAINS[type].label;
      const result = aggregateTables(type, included, included.length, group);
      tables.push(...compactTables(type, result.tables));
      warnings.push(...result.warnings);
    }
  }
  if (!matched.length) throw new Error("No department submissions were returned for this district.");
  warnings.push("District totals cover only bodies returned by the API, not all local-master bodies. API-missing classifications may be supplemented from uniquely matched local locations.");
  return {
    tables, source, warnings: [...new Set(warnings)],
    bodies: matched.map((data) => ({
      name: data.entity.name, path: apiEntityPath(data.entity.entityType, data.entity.entityId),
      type: ENTITY_DOMAINS[data.entity.entityType].label, forms: data.forms.length,
    })),
  };
}
