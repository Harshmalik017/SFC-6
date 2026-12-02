import { ENTITY_DOMAINS, ENTITY_IDS, type EntityId } from "./entity-domain";

export const YEARS = ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25"];
const sections: Record<EntityId, string[]> = {
  "gram-panchayat": ["General information", "Taxes / charges / fees", "Income", "Expenditure", "Scheme funds", "Buildings, roads and bridges", "Staff", "Liabilities", "Assets", "SFC grants", "CFC grants", "Tax arrears"],
  "kshetra-panchayat": ["General information and audit", "Receipts", "Expenditure", "Government schemes", "SFC allocation", "CFC allocation"],
  "jila-panchayat": ["General information", "Taxes / charges / fees", "Income", "Expenditure", "Scheme funds", "Infrastructure", "Staff", "Liabilities", "Assets", "SFC grants", "CFC grants", "Tax arrears"],
  "nagar-nikay": ["General information", "Taxes and receipts", "Expenditure", "Scheme funds", "Roads and infrastructure", "Staff", "Loans and liabilities", "Water supply", "Assets", "Waste and sewerage"],
};

export const TIERS = ENTITY_IDS.map((id) => ({
  slug: id,
  name: ENTITY_DOMAINS[id].label,
  icon: ENTITY_DOMAINS[id].icon,
  blurb: `${ENTITY_DOMAINS[id].formCount} documented Prapatra forms. Reported values retain their source units.`,
  sections: sections[id],
}));
