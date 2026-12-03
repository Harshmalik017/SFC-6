import "server-only";
import { CATS, getLevel, resolve, type Level, type Tbl, type View } from "./model";
import type { FactsheetFormat } from "./formats";
import { districtTemplates, factsheetTemplates, formCategory } from "./indicators";
import { ENTITY_IDS } from "@/lib/domain/entity-domain";
import { categorySubsections } from "./headings";
import schemas from "./form-schemas.json";
import type { PrapatraForm } from "@/lib/api/prapatra-types";

const formsOf = (id: string) => (schemas as unknown as { id: string; forms: PrapatraForm[] }[]).find((entry) => entry.id === id)?.forms ?? [];

export function coverageSubsections() {
  const forms = ENTITY_IDS.flatMap((id) => formsOf(id).flatMap((form) => {
    const formHeading = { en: form.title, hi: form.titleHi };
    return [{ cat: formCategory(id, form.formNo), formHeading }, ...(form.formNo === 1 ? [{ cat: "Audit & Governance" as const, formHeading }] : [])];
  }));
  // Gram, Kshetra, Zila and Nagar titles share English names, so one entry per English title keeps the list short.
  return Object.fromEntries(CATS.map((category) => [category, categorySubsections(category, forms, "en")]));
}

// Blank layouts are generated from the bundled form schemas, so they always match the current factsheet rules.
export async function loadLevel(slug: string, view: View): Promise<Level> {
  const level = getLevel(slug);
  if (!level) throw new Error(`Unknown factsheet level: ${slug}`);
  const key = level.slug === "district" ? view === "urban" ? "district-urban" : "jila-panchayat"
    : level.slug === "block" ? "kshetra-panchayat" : level.slug;
  let tables: Tbl[];
  switch (key) {
    case "district-urban": tables = districtTemplates("urban", formsOf("nagar-nikay")); break;
    case "jila-panchayat":
    case "kshetra-panchayat":
    case "gram-panchayat":
    case "nagar-nikay": tables = factsheetTemplates(key, formsOf(key)); break;
    default: throw new Error(`Unknown factsheet layout: ${key}`);
  }
  return { ...level, views: undefined, tables };
}

export async function loadFactsheetFormat(format: FactsheetFormat) {
  const level = await loadLevel(format.levelSlug, format.view);
  return { level, tables: resolve(level, format.view).tables };
}
