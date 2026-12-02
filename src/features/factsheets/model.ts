import { numericValue } from "@/lib/domain/numbers";
import { FACTSHEET_YEARS } from "@/lib/domain/years";
import { canonicalEntityId } from "../../lib/domain/entity-domain";
export { FACTSHEET_YEARS };
export type Cat = "Demography & Profile" | "Revenue & Receipts" | "Expenditure & Utilisation" | "Key Percentages" | "Grants (SFC / CFC)" | "Government Schemes" | "Infrastructure & Services" | "Human Resources" | "Liabilities & Assets" | "Liabilities" | "Assets" | "Dues" | "Audit & Governance";
// Forms still classed as "Infrastructure & Services" are kept for full-form exports; no factsheet selects them.
export const CATS: Cat[] = ["Demography & Profile", "Revenue & Receipts", "Expenditure & Utilisation", "Key Percentages", "Grants (SFC / CFC)", "Government Schemes", "Infrastructure & Services", "Human Resources", "Liabilities & Assets", "Liabilities", "Assets", "Dues", "Audit & Governance"];
export type Row = string | [string, string, string?, string?];
export const nr = (r: Row) => (typeof r === "string" ? { l: r, u: undefined, n: undefined, d: undefined } : { l: r[0], u: r[1], n: r[2], d: r[3] });
export function formatFactValue(value: string, unit: string) {
  if (!value || value === "Not loaded" || value === "—") return "-";
  if (unit !== "%") return value;
  const parts = /^(.+?)(\s+\[\d+\/\d+\])?$/.exec(value);
  return parts && numericValue(parts[1]) !== undefined ? `${parts[1]}%${parts[2] ?? ""}` : value;
}
export type Tbl = { id: string; title: string; cat: Cat; src: string; sourceLabel?: string; showDataStatus?: boolean; unit: string; cols: string[]; columnKeys?: string[]; rows: Row[]; data?: string[][]; contexts?: string[]; note?: string };
export type View = "rural" | "urban";
export type Theme = { hero: string; pill: string; accent: string; heading: string; card: string; glow: string; colors?: string[] };
const STATE_THEME: Theme = { hero: "from-orange-600 via-orange-500 to-amber-400", pill: "bg-orange-100 text-orange-950 ring-orange-200", accent: "text-yellow-200", heading: "text-orange-800", card: "from-amber-300/25 via-orange-100/55 to-[#fffaf0]", glow: "shadow-orange-500/15", colors: ["#c2410c", "#d97706", "#0f766e", "#7c3aed", "#be123c", "#0369a1"] };
const DISTRICT_THEME: Theme = { hero: "from-rose-700 via-red-600 to-orange-500", pill: "bg-rose-100 text-rose-950 ring-rose-200", accent: "text-rose-200", heading: "text-rose-800", card: "from-rose-200/25 via-orange-100/45 to-[#fffaf0]", glow: "shadow-rose-500/15", colors: ["#be123c", "#ea580c", "#0f766e", "#7c3aed", "#ca8a04", "#0369a1"] };
const BLOCK_THEME: Theme = { hero: "from-emerald-700 via-green-600 to-lime-500", pill: "bg-emerald-100 text-emerald-950 ring-emerald-200", accent: "text-lime-200", heading: "text-emerald-800", card: "from-lime-200/30 via-amber-100/45 to-[#fffaf0]", glow: "shadow-emerald-500/15", colors: ["#047857", "#65a30d", "#d97706", "#0369a1", "#be123c", "#7c3aed"] };
const GP_THEME: Theme = { hero: "from-sky-700 via-cyan-600 to-teal-500", pill: "bg-sky-100 text-sky-950 ring-sky-200", accent: "text-cyan-200", heading: "text-sky-800", card: "from-sky-200/25 via-cyan-100/45 to-[#fffaf0]", glow: "shadow-sky-500/15", colors: ["#0369a1", "#0d9488", "#d97706", "#7c3aed", "#be123c", "#65a30d"] };
const URBAN_THEME: Theme = { hero: "from-violet-700 via-purple-600 to-fuchsia-500", pill: "bg-violet-100 text-violet-950 ring-violet-200", accent: "text-fuchsia-200", heading: "text-violet-800", card: "from-violet-200/25 via-fuchsia-100/45 to-[#fffaf0]", glow: "shadow-violet-500/15", colors: ["#6d28d9", "#c026d3", "#0f766e", "#d97706", "#be123c", "#0369a1"] };
export type Level = { slug: string; label: string; icon: string; blurb: string; tables: Tbl[]; views?: Record<View, { tables: Tbl[] }>; theme?: Theme };
export const resolve = (level: Level, view: View) => level.views ? level.views[view] : { tables: level.tables };
const Y = FACTSHEET_YEARS, LK = "₹ lakh", CNT = "Number";
const p = (l: string, n: string, d: string): Row => [l, "%", n, d];
const T = (id: string, title: string, cat: Cat, src: string, unit: string, cols: string[], rows: Row[]): Tbl => ({ id, title, cat, src, unit, cols, rows });
const roll = (id: string, title: string, cat: Cat, u: string, rows: Row[]): Tbl => ({
  ...T(id, title, cat, "", u, Y, rows),
  showDataStatus: false,
  data: rows.map(() => Y.map(() => "-")),
});
const RR: Tbl[] = [
  roll("r-rec", "Rural income by local-body level", "Revenue & Receipts", LK, ["Zila Panchayat", "Kshetra Panchayat", "Gram Panchayat", "Rural total", p("Zila Panchayat share of rural receipts (%)", "Zila Panchayat receipts", "Rural total receipts"), p("Kshetra Panchayat share of rural receipts (%)", "Kshetra Panchayat receipts", "Rural total receipts"), p("Gram Panchayat share of rural receipts (%)", "Gram Panchayat receipts", "Rural total receipts")]),
  roll("r-exp", "Rural spending by local-body level", "Expenditure & Utilisation", LK, ["Zila Panchayat", "Kshetra Panchayat", "Gram Panchayat", "Rural total", p("Spending rate – Zila Panchayat (%)", "Zila Panchayat expenditure", "Zila Panchayat receipts"), p("Spending rate – Kshetra Panchayat (%)", "Kshetra Panchayat expenditure", "Kshetra Panchayat receipts"), p("Spending rate – Gram Panchayat (%)", "Gram Panchayat expenditure", "Gram Panchayat receipts"), p("Spending rate – rural (%)", "Rural expenditure", "Rural receipts")]),
  roll("r-gr", "Finance Commission grants for rural areas", "Grants (SFC / CFC)", LK, ["SFC received – rural", "CFC received – rural", p("SFC utilisation – rural (%)", "SFC expenditure", "SFC received"), p("CFC utilisation – rural (%)", "CFC expenditure", "CFC received")]),
  roll("r-aud", "Audit completion by local-body level", "Audit & Governance", "%", [p("Zila Panchayats audited (%)", "Zila Panchayats audited", "Zila Panchayats due"), p("Kshetra Panchayats audited (%)", "Kshetra Panchayats audited", "Kshetra Panchayats due"), p("Gram Panchayats audited (%)", "Gram Panchayats audited", "Gram Panchayats due")]),
];
const UR: Tbl[] = [
  roll("u-rec", "Urban income by local-body type", "Revenue & Receipts", LK, ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Nagar Nikay total", p("Nagar Nigam share of urban receipts (%)", "Nagar Nigam receipts", "Nagar Nikay total receipts"), p("Nagar Palika Parishad share of urban receipts (%)", "Nagar Palika Parishad receipts", "Nagar Nikay total receipts"), p("Nagar Panchayat share of urban receipts (%)", "Nagar Panchayat receipts", "Nagar Nikay total receipts"), p("Own-source share of Nagar Nikay receipts (%)", "Own-source revenue", "Nagar Nikay total receipts")]),
  roll("u-exp", "Urban spending by local-body type", "Expenditure & Utilisation", LK, ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Nagar Nikay total", p("Spending rate – Nagar Nigam (%)", "Nagar Nigam expenditure", "Nagar Nigam receipts"), p("Spending rate – Nagar Palika Parishad (%)", "Nagar Palika Parishad expenditure", "Nagar Palika Parishad receipts"), p("Spending rate – Nagar Panchayat (%)", "Nagar Panchayat expenditure", "Nagar Panchayat receipts"), p("Spending rate – urban (%)", "Nagar Nikay expenditure", "Nagar Nikay receipts")]),
  roll("u-gr", "Finance Commission grants for urban areas", "Grants (SFC / CFC)", LK, ["SFC received – urban", "CFC received – urban", p("SFC utilisation – urban (%)", "SFC expenditure", "SFC received"), p("CFC utilisation – urban (%)", "CFC expenditure", "CFC received")]),
  roll("u-aud", "Audit completion by urban local-body type", "Audit & Governance", "%", [p("Nagar Nigams audited (%)", "Nagar Nigams audited", "Nagar Nigams due"), p("Palika Parishads audited (%)", "Palika Parishads audited", "Palika Parishads due"), p("Nagar Panchayats audited (%)", "Nagar Panchayats audited", "Nagar Panchayats due")]),
];
const cnt = (id: string, rows: string[]): Tbl => ({
  ...T(id, "Local-body coverage", "Demography & Profile", "", CNT, ["Available coverage"], rows),
  showDataStatus: false,
  note: "Counts cover department records currently available to the dashboard, not all local bodies in the state. Missing counts are shown as unavailable.",
});
const LEVELS: Level[] = [
  { slug: "state", label: "State", icon: "landmark", blurb: "", tables: [], theme: STATE_THEME, views: {
    rural: { tables: [cnt("counts-rural", ["Districts", "Zila Panchayats", "Kshetra Panchayats (blocks)", "Gram Panchayats"]), ...RR] },
    urban: { tables: [cnt("counts-urban", ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Not yet classified"]), ...UR] } } },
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
