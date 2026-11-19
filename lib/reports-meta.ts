import { ENTITY_DOMAINS, ENTITY_IDS } from "./entity-domain";

export const REPORTS = ENTITY_IDS.map((id) => ({
  id,
  label: ENTITY_DOMAINS[id].reportLabel,
  icon: id === "jila-panchayat" ? "map" : id === "kshetra-panchayat" ? "blocks" : ENTITY_DOMAINS[id].icon,
}));
