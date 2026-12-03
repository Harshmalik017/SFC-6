import { numericValue } from "@/lib/domain/numbers";
import { formatAmount, type MoneyDisplayUnit } from "@/lib/domain/currency";
import { FACTSHEET_YEARS } from "@/lib/domain/years";
import { canonicalEntityId } from "../../lib/domain/entity-domain";
export { FACTSHEET_YEARS };
export type Cat = "Demography & Profile" | "Revenue & Receipts" | "Expenditure & Utilisation" | "Key Percentages" | "Grants (SFC / CFC)" | "Government Schemes" | "Infrastructure & Services" | "Human Resources" | "Liabilities & Assets" | "Liabilities" | "Assets" | "Dues" | "Audit & Governance";
// Forms still classed as "Infrastructure & Services" are kept for full-form exports; no factsheet selects them.
export const CATS: Cat[] = ["Demography & Profile", "Revenue & Receipts", "Expenditure & Utilisation", "Key Percentages", "Grants (SFC / CFC)", "Government Schemes", "Infrastructure & Services", "Human Resources", "Liabilities & Assets", "Liabilities", "Assets", "Dues", "Audit & Governance"];
export type Row = string | [string, string, string?, string?];
export const nr = (r: Row) => (typeof r === "string" ? { l: r, u: undefined, n: undefined, d: undefined } : { l: r[0], u: r[1], n: r[2], d: r[3] });
export function formatFactValue(value: string, unit: string, category?: string, targetUnit?: MoneyDisplayUnit) {
  if (!value || value === "Not loaded" || value === "—") return "-";
  if (unit !== "%") return formatAmount(value, unit, category, targetUnit);
  const parts = /^(.+?)(\s+\[\d+\/\d+\])?$/.exec(value);
  return parts && numericValue(parts[1]) !== undefined ? `${parts[1]}%${parts[2] ?? ""}` : value;
}
export type Tbl = { id: string; title: string; formHeading?: { en?: string; hi?: string }; translations?: { en: string; hi: string }[]; cat: Cat; src: string; sourceLabel?: string; showDataStatus?: boolean; unit: string; cols: string[]; columnKeys?: string[]; rows: Row[]; data?: string[][]; contexts?: string[]; note?: string };
export type View = "rural" | "urban";
export type Theme = { hero: string; pill: string; accent: string; heading: string; card: string; glow: string; colors?: string[] };
const DISTRICT_THEME: Theme = { hero: "from-rose-700 via-red-600 to-orange-500", pill: "bg-rose-100 text-rose-950 ring-rose-200", accent: "text-rose-200", heading: "text-rose-800", card: "from-rose-200/25 via-orange-100/45 to-[#fffaf0]", glow: "shadow-rose-500/15", colors: ["#be123c", "#ea580c", "#0f766e", "#7c3aed", "#ca8a04", "#0369a1"] };
const BLOCK_THEME: Theme = { hero: "from-emerald-700 via-green-600 to-lime-500", pill: "bg-emerald-100 text-emerald-950 ring-emerald-200", accent: "text-lime-200", heading: "text-emerald-800", card: "from-lime-200/30 via-amber-100/45 to-[#fffaf0]", glow: "shadow-emerald-500/15", colors: ["#047857", "#65a30d", "#d97706", "#0369a1", "#be123c", "#7c3aed"] };
const GP_THEME: Theme = { hero: "from-sky-700 via-cyan-600 to-teal-500", pill: "bg-sky-100 text-sky-950 ring-sky-200", accent: "text-cyan-200", heading: "text-sky-800", card: "from-sky-200/25 via-cyan-100/45 to-[#fffaf0]", glow: "shadow-sky-500/15", colors: ["#0369a1", "#0d9488", "#d97706", "#7c3aed", "#be123c", "#65a30d"] };
const URBAN_THEME: Theme = { hero: "from-violet-700 via-purple-600 to-fuchsia-500", pill: "bg-violet-100 text-violet-950 ring-violet-200", accent: "text-fuchsia-200", heading: "text-violet-800", card: "from-violet-200/25 via-fuchsia-100/45 to-[#fffaf0]", glow: "shadow-violet-500/15", colors: ["#6d28d9", "#c026d3", "#0f766e", "#d97706", "#be123c", "#0369a1"] };
export type Level = { slug: string; label: string; icon: string; blurb: string; tables: Tbl[]; views?: Record<View, { tables: Tbl[] }>; theme?: Theme };
export const resolve = (level: Level, view: View) => level.views ? level.views[view] : { tables: level.tables };
const LEVELS: Level[] = [
  { slug: "district", label: "District", icon: "map", blurb: "", tables: [], theme: DISTRICT_THEME, views: {
    rural: { tables: [] },
    urban: { tables: [] } } },
  { slug: "jila-panchayat", label: "Zila Panchayat", icon: "landmark", blurb: "Key indicators from Zila Panchayat forms.", tables: [], theme: DISTRICT_THEME },
  { slug: "block", label: "Block (Kshetra Panchayat)", icon: "blocks", blurb: "Key indicators from Kshetra Panchayat forms.", tables: [], theme: BLOCK_THEME },
  { slug: "gram-panchayat", label: "Gram Panchayat", icon: "tree", blurb: "Key indicators from Gram Panchayat forms.", tables: [], theme: GP_THEME },
  { slug: "nagar-nikay", label: "Nagar Nikay", icon: "city", blurb: "Key indicators from Nagar Nikay forms.", tables: [], theme: URBAN_THEME },
];
export const getLevel = (s: string) => {
  const canonical = canonicalEntityId(s);
  const slug = canonical === "kshetra-panchayat" ? "block" : canonical ?? s;
  return LEVELS.find((l) => l.slug === slug);
};
