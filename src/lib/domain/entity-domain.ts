export const ENTITY_IDS = [
  "gram-panchayat",
  "kshetra-panchayat",
  "jila-panchayat",
  "nagar-nikay",
] as const;

export type EntityId = (typeof ENTITY_IDS)[number];
export type EntityIcon = "tree" | "building" | "landmark" | "city";

export type EntityDomain = {
  id: EntityId;
  label: string;
  reportLabel: string;
  short: string;
  formCount: number;
  endpointPath: string;
  icon: EntityIcon;
  supportedFilters: readonly string[];
};

const COMMON_FILTERS = [
  "district",
  "entityId",
  "forms",
  "fy",
  "lang",
  "includeZero",
  "updatedSince",
  "pageSize",
  "cursor",
] as const;

export const ENTITY_DOMAINS: Record<EntityId, EntityDomain> = {
  "gram-panchayat": {
    id: "gram-panchayat",
    label: "Gram Panchayat",
    reportLabel: "Gram Panchayat form",
    short: "GP",
    formCount: 12,
    endpointPath: "/v1/prapatra-data/gram-panchayat",
    icon: "tree",
    supportedFilters: COMMON_FILTERS,
  },
  "kshetra-panchayat": {
    id: "kshetra-panchayat",
    label: "Kshetra Panchayat",
    reportLabel: "Kshetra Panchayat form",
    short: "KP",
    formCount: 6,
    endpointPath: "/v1/prapatra-data/kshetra-panchayat",
    icon: "building",
    supportedFilters: COMMON_FILTERS,
  },
  "jila-panchayat": {
    id: "jila-panchayat",
    label: "Zila Panchayat",
    reportLabel: "Zila Panchayat form",
    short: "ZP",
    formCount: 12,
    endpointPath: "/v1/prapatra-data/jila-panchayat",
    icon: "landmark",
    supportedFilters: COMMON_FILTERS,
  },
  "nagar-nikay": {
    id: "nagar-nikay",
    label: "Nagar Nikay",
    reportLabel: "Nagar Nikay form",
    short: "NN",
    formCount: 19,
    endpointPath: "/v1/prapatra-data/nagar-nikay",
    icon: "city",
    supportedFilters: ["district", "entityId", "nikayType", "forms", "fy", "lang", "includeZero", "updatedSince", "pageSize", "cursor"],
  },
};

const LEGACY_ENTITY_IDS: Record<string, EntityId> = {
  "zila-panchayat": "jila-panchayat",
  "urban-local-body": "nagar-nikay",
  urban: "nagar-nikay",
};

export function canonicalEntityId(id: string): EntityId | undefined {
  if (ENTITY_IDS.includes(id as EntityId)) return id as EntityId;
  return LEGACY_ENTITY_IDS[id];
}

export function isEntityId(id: string): id is EntityId {
  return ENTITY_IDS.includes(id as EntityId);
}
