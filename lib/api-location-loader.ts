import "server-only";
import overrides from "@/data/entity-crosswalk-overrides.json";
import { ENTITY_DOMAINS, ENTITY_IDS } from "./entity-domain";
import { buildApiLocationIndex } from "./api-locations";
import { locationCandidates } from "./locations";
import { fetchAllPrapatraData } from "./prapatra-client";

let pending: Promise<ReturnType<typeof buildApiLocationIndex>> | undefined;
export function loadApiLocations() {
  if (!pending) pending = Promise.allSettled(ENTITY_IDS.map((type) => fetchAllPrapatraData(type, {
    forms: [1], lang: "both", includeZero: true, pageSize: 200,
  }))).then((results) => {
    const responses = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
    const unavailableTypes = ENTITY_IDS.filter((_, index) => results[index].status === "rejected");
    if (!responses.length) {
      const failure = results.find((result) => result.status === "rejected");
      throw failure?.reason ?? new Error("No department location endpoint could be loaded.");
    }
    const index = buildApiLocationIndex(responses, locationCandidates(), overrides);
    if (unavailableTypes.length) {
      const warning = `Location directory incomplete: ${unavailableTypes.map((type) => ENTITY_DOMAINS[type].label).join(", ")} could not be loaded. Missing counts remain "-"; local-only navigation is not API data.`;
      console.error(warning);
      index.warnings.unshift(warning);
      index.unavailableTypes = unavailableTypes;
    }
    return index;
  });
  const request = pending;
  return request.finally(() => {
    if (pending === request) pending = undefined;
  });
}
