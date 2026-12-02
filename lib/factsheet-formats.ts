import { getLevel, resolve, type View } from "./factsheet";

export type FactsheetFormat = {
  id: string;
  title: string;
  documentTitle: string;
  levelSlug: string;
  view: View;
  description: string;
};

export const FACTSHEET_FORMATS: FactsheetFormat[] = [
  { id: "state-rural", title: "State - Rural", documentTitle: "Uttar Pradesh", levelSlug: "state", view: "rural", description: "Rural coverage and State summary indicator format." },
  { id: "state-urban", title: "State - Urban", documentTitle: "Uttar Pradesh", levelSlug: "state", view: "urban", description: "Urban coverage and State summary indicator format." },
  { id: "district-rural", title: "District - Rural", documentTitle: "District name", levelSlug: "district", view: "rural", description: "Own-account indicators from Zila Panchayat forms." },
  { id: "district-urban", title: "District - Urban", documentTitle: "District name", levelSlug: "district", view: "urban", description: "Reported Nagar Nikay indicators grouped by body type." },
  { id: "block-rural", title: "Block - Kshetra Panchayat", documentTitle: "Block name", levelSlug: "block", view: "rural", description: "Key indicators from Kshetra Panchayat forms." },
  { id: "gram-panchayat-rural", title: "Village - Gram Panchayat", documentTitle: "Gram Panchayat name", levelSlug: "gram-panchayat", view: "rural", description: "Key indicators from Gram Panchayat forms." },
  { id: "nagar-nikay-urban", title: "Individual Nagar Nikay", documentTitle: "Nagar Nikay name", levelSlug: "nagar-nikay", view: "urban", description: "Shared format for Nagar Nigam, Nagar Palika Parishad and Nagar Panchayat." },
];

export function resolveFactsheetFormat(format: FactsheetFormat) {
  const level = getLevel(format.levelSlug);
  if (!level) throw new Error(`Unknown factsheet format level: ${format.levelSlug}`);
  return { level, tables: resolve(level, format.view).tables };
}
