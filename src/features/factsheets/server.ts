import "server-only";
import { fetchAllPrapatraData, PrapatraApiError } from "@/lib/api/prapatra-client";
import { apiEntityPath, apiIdentity, buildApiLocationIndex, districtLocationKey, resolveApiLocation } from "@/features/locations/api-locations";
import { masterDistrictName, matchesMasterUrbanBody, resolveMasterLocation } from "@/features/locations/master-locations";
import { ENTITY_DOMAINS, type EntityId } from "@/lib/domain/entity-domain";
import type { View } from "./model";
import { buildFactsheetData, type FactsheetScope } from "./data";
import { factsheetForms } from "./indicators";

export class AmbiguousDistrictFactsheetError extends PrapatraApiError {
  constructor(public readonly choices: { name: string; path: string }[]) {
    super(409, "AMBIGUOUS_DISTRICT", "The department returned multiple Zila Panchayat records for this district. Select a record below; its district details may need verification.");
  }
}

export class NoPrapatraSubmittedError extends PrapatraApiError {
  constructor() {
    super(404, "NO_PRAPATRA_SUBMITTED", "No Prapatra Submitted");
  }
}

export function legacyFactsheetDistrict(path: string) {
  const [, route, district] = path.split("?")[0].split("/");
  if (!district || !["district", "jila-panchayat", "block", "gp", "nagar-nikay"].includes(route)) return undefined;
  const decoded = decodeURIComponent(district);
  const master = masterDistrictName(decoded);
  if (master) return master;
  return decoded.includes("-") || decoded === decoded.toLowerCase()
    ? decoded.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : decoded;
}

async function loadMasterReport(master: NonNullable<ReturnType<typeof resolveMasterLocation>>, forms: number[], signal?: AbortSignal) {
  if (master.ambiguous || (master.type !== "nagar-nikay" && master.name.includes(","))) {
    throw new PrapatraApiError(409, "AMBIGUOUS_LOCATION", "The department does not provide a unique report identifier for this local body.");
  }
  // Urban names often contain commas, which the department interprets as ID separators.
  const response = await fetchAllPrapatraData(master.type, {
    district: master.district, entityId: master.type === "nagar-nikay" ? undefined : master.name,
    forms, lang: "both", includeZero: true, pageSize: 200,
  }, signal);
  const selected = master.type === "nagar-nikay"
    ? response.data.filter(({ entity }) => matchesMasterUrbanBody(master, entity))
    : response.data;
  if (!selected.length) throw new NoPrapatraSubmittedError();
  if (selected.length !== 1) throw new PrapatraApiError(409, "AMBIGUOUS_LOCATION", "The department returned multiple reports that match this local body. No report was selected.");
  return { ...response, data: selected, page: { ...response.page, returned: 1 } };
}

export async function loadMasterForms(path: string, signal?: AbortSignal) {
  const master = resolveMasterLocation(path);
  if (!master) throw new PrapatraApiError(400, "BAD_REQUEST", "Select a local body from the location directory.");
  const forms = Array.from({ length: ENTITY_DOMAINS[master.type].formCount }, (_, index) => index + 1);
  return loadMasterReport(master, forms, signal);
}

export async function loadFactsheet(path: string, view: View, signal?: AbortSignal) {
  const master = resolveMasterLocation(path);
  if (master) {
    const forms = factsheetForms(master.type);
    const response = await loadMasterReport(master, forms, signal);
    return buildFactsheetData({
      path, district: master.district, types: [master.type], target: response.data[0].entity,
      view: master.type === "nagar-nikay" ? "urban" : "rural", forms,
    }, [response]);
  }
  const identity = apiIdentity(path);
  let scope: FactsheetScope;
  if (identity) {
    scope = { path, district: identity.district, target: identity, types: [identity.entityType], view: identity.entityType === "nagar-nikay" ? "urban" : "rural" };
  } else {
    const parts = path.split("/").slice(1);
    const type: EntityId | undefined = parts[0] === "district" ? view === "urban" ? "nagar-nikay" : "jila-panchayat"
      : parts[0] === "jila-panchayat" ? "jila-panchayat" : parts[0] === "block" ? "kshetra-panchayat" : parts[0] === "nagar-nikay" ? "nagar-nikay" : undefined;
    const expected = parts[0] === "district" || parts[0] === "jila-panchayat" ? 2 : parts[0] === "block" ? 3 : 4;
    if (!type || parts.length !== expected || parts.some((part) => !part)) {
      throw new PrapatraApiError(parts[0] === "gp" ? 409 : 400, parts[0] === "gp" ? "HIERARCHY_UNAVAILABLE" : "BAD_REQUEST",
        parts[0] === "gp" ? "This Gram Panchayat could not be identified from the link. Find it again using the location explorer." : "This factsheet link is invalid. Find the location again using the location explorer.");
    }
    const district = legacyFactsheetDistrict(path);
    scope = { path, district, types: [type], view };
    if (parts[0] === "block" || parts[0] === "nagar-nikay") {
      const directory = await fetchAllPrapatraData(type, { district, forms: [1], lang: "both", pageSize: 200 }, signal);
      const resolved = resolveApiLocation(buildApiLocationIndex([directory]), path);
      if (resolved.kind !== "entity") throw new PrapatraApiError(404, "NOT_FOUND", resolved.kind === "unavailable" ? resolved.message : "This location could not be identified. Find it again using the location explorer.");
      scope = { path, target: { entityType: type, entityId: resolved.location.entity.entityId }, types: [type], view: type === "nagar-nikay" ? "urban" : "rural" };
    }
  }
  scope.forms = factsheetForms(scope.types[0]);
  const responses = await Promise.all(scope.types.map((type) => fetchAllPrapatraData(type, {
    district: scope.district, entityId: scope.target?.entityId, forms: scope.forms, lang: "both", includeZero: true, pageSize: 200,
  }, signal)));
  if (responses.every((response) => response.data.length === 0)) throw new NoPrapatraSubmittedError();
  if (!scope.target && scope.view === "rural" && responses[0].data.length > 1) {
    const records = responses[0].data;
    if (new Set(records.map(({ entity }) => entity.entityId)).size !== records.length) {
      throw new PrapatraApiError(502, "DUPLICATE_ID", "Department records contain duplicate local-body IDs. Contact the portal administrator to verify the records.");
    }
    if (path.startsWith("/jila-panchayat/") && scope.district) {
      const key = districtLocationKey(scope.district);
      const matches = records.filter(({ entity }) => districtLocationKey(entity.name) === key);
      if (matches.length === 1) return buildFactsheetData(scope, [{ ...responses[0], data: matches }]);
    }
    throw new AmbiguousDistrictFactsheetError(records.map(({ entity }) => ({
      name: entity.name,
      path: apiEntityPath(entity.entityType, entity.entityId, entity.district),
    })));
  }
  return buildFactsheetData(scope, responses);
}
