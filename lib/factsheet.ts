import type { Counts } from "./locations";
import { canonicalEntityId } from "./entity-domain";
import { districtTemplates, factsheetTemplates, FACTSHEET_YEARS, numericValue } from "./prapatra-factsheet";
export const DISCLAIMER ="This portal is an analytical demonstration environment — not an official Government of Uttar Pradesh website. Original information is drawn from Department for representation and visualization. For authoritative records and official transactions, refer to department's designated channels.";
export const COPYRIGHT = "© 2026 Developer Details (Data Consultant). All Rights Reserved.";
export type Cat = "Demography & Profile" | "Revenue & Receipts" | "Expenditure & Utilisation" | "Grants (SFC / CFC)" | "Government Schemes" | "Infrastructure & Services" | "Human Resources" | "Liabilities & Assets" | "Audit & Governance";
export const CATS: Cat[] = ["Demography & Profile", "Revenue & Receipts", "Expenditure & Utilisation", "Grants (SFC / CFC)", "Government Schemes", "Infrastructure & Services", "Human Resources", "Liabilities & Assets", "Audit & Governance"];
export type Row = string | [string, string, string?, string?];
export const nr = (r: Row) => (typeof r === "string" ? { l: r, u: undefined, n: undefined, d: undefined } : { l: r[0], u: r[1], n: r[2], d: r[3] });
export function formatFactValue(value: string, unit: string) {
  if (!value || value === "Not loaded" || value === "—") return "-";
  if (unit !== "%") return value;
  const parts = /^(.+?)(\s+\[\d+\/\d+\])?$/.exec(value);
  return parts && numericValue(parts[1]) !== undefined ? `${parts[1]}%${parts[2] ?? ""}` : value;
}
export type Tbl = { id: string; title: string; cat: Cat; src: string; sourceLabel?: string; unit: string; cols: string[]; columnKeys?: string[]; rows: Row[]; data?: string[][]; contexts?: string[]; note?: string };
export type KPI = { label: string; value?: string };
export type View = "rural" | "urban";
export type Theme = { hero: string; pill: string; accent: string; heading: string; card: string; glow: string };
export type Level = { slug: string; label: string; icon: string; blurb: string; kpis: KPI[]; tables: Tbl[]; views?: Record<View, { kpis: KPI[]; tables: Tbl[] }>; checks: string[]; theme?: Theme };
const STATE_THEME: Theme = { hero: "from-orange-600 via-orange-500 to-amber-400", pill: "bg-orange-100 text-orange-950 ring-orange-200", accent: "text-yellow-200", heading: "text-orange-800", card: "from-amber-300/25 via-orange-100/55 to-[#fffaf0]", glow: "shadow-orange-500/15" };
const DISTRICT_THEME: Theme = { hero: "from-rose-700 via-red-600 to-orange-500", pill: "bg-rose-100 text-rose-950 ring-rose-200", accent: "text-rose-200", heading: "text-rose-800", card: "from-rose-200/25 via-orange-100/45 to-[#fffaf0]", glow: "shadow-rose-500/15" };
const BLOCK_THEME: Theme = { hero: "from-emerald-700 via-green-600 to-lime-500", pill: "bg-emerald-100 text-emerald-950 ring-emerald-200", accent: "text-lime-200", heading: "text-emerald-800", card: "from-lime-200/30 via-amber-100/45 to-[#fffaf0]", glow: "shadow-emerald-500/15" };
const GP_THEME: Theme = { hero: "from-sky-700 via-cyan-600 to-teal-500", pill: "bg-sky-100 text-sky-950 ring-sky-200", accent: "text-cyan-200", heading: "text-sky-800", card: "from-sky-200/25 via-cyan-100/45 to-[#fffaf0]", glow: "shadow-sky-500/15" };
const URBAN_THEME: Theme = { hero: "from-violet-700 via-purple-600 to-fuchsia-500", pill: "bg-violet-100 text-violet-950 ring-violet-200", accent: "text-fuchsia-200", heading: "text-violet-800", card: "from-violet-200/25 via-fuchsia-100/45 to-[#fffaf0]", glow: "shadow-violet-500/15" };
export const resolve = (l: Level, v: View, counts: Counts = {}) => {
  const s = l.views ? l.views[v] : { kpis: l.kpis, tables: l.tables };
  return { kpis: s.kpis.map((k) => ({ ...k, value: counts[k.label] ?? k.value })), tables: s.tables };
};
const Y = FACTSHEET_YEARS, NOW = ["As on 31 Mar 2025"], LK = "₹ lakh", CNT = "Number";
const p = (l: string, n: string, d: string): Row => [l, "%", n, d];
const T = (id: string, title: string, cat: Cat, src: string, unit: string, cols: string[], rows: Row[]): Tbl => ({ id, title, cat, src, unit, cols, rows });
const roll = (id: string, title: string, cat: Cat, u: string, rows: Row[]): Tbl => ({
  ...T(id, title, cat, "", u, Y, rows),
  sourceLabel: `State (${id.startsWith("r-") ? "Rural" : "Urban"} summary)`,
  data: rows.map(() => Y.map(() => "-")),
});
const RR: Tbl[] = [
  roll("r-rec", "Rural receipts by tier", "Revenue & Receipts", LK, ["Zila Panchayat", "Kshetra Panchayat", "Gram Panchayat", "Rural total", p("Zila Panchayat share of rural receipts (%)", "Zila Panchayat receipts", "Rural total receipts"), p("Kshetra Panchayat share of rural receipts (%)", "Kshetra Panchayat receipts", "Rural total receipts"), p("Gram Panchayat share of rural receipts (%)", "Gram Panchayat receipts", "Rural total receipts")]),
  roll("r-exp", "Rural expenditure by tier", "Expenditure & Utilisation", LK, ["Zila Panchayat", "Kshetra Panchayat", "Gram Panchayat", "Rural total", p("Spending rate – Zila Panchayat (%)", "Zila Panchayat expenditure", "Zila Panchayat receipts"), p("Spending rate – Kshetra Panchayat (%)", "Kshetra Panchayat expenditure", "Kshetra Panchayat receipts"), p("Spending rate – Gram Panchayat (%)", "Gram Panchayat expenditure", "Gram Panchayat receipts"), p("Spending rate – rural (%)", "Rural expenditure", "Rural receipts")]),
  roll("r-gr", "Rural SFC & CFC grants", "Grants (SFC / CFC)", LK, ["SFC received – rural", "CFC received – rural", p("SFC utilisation – rural (%)", "SFC expenditure", "SFC received"), p("CFC utilisation – rural (%)", "CFC expenditure", "CFC received")]),
  roll("r-aud", "Audit coverage by tier", "Audit & Governance", "%", [p("Zila Panchayats audited (%)", "Zila Panchayats audited", "Zila Panchayats due"), p("Kshetra Panchayats audited (%)", "Kshetra Panchayats audited", "Kshetra Panchayats due"), p("Gram Panchayats audited (%)", "Gram Panchayats audited", "Gram Panchayats due")]),
];
const UR: Tbl[] = [
  roll("u-rec", "Nagar Nikay receipts by body type", "Revenue & Receipts", LK, ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Nagar Nikay total", p("Nagar Nigam share of urban receipts (%)", "Nagar Nigam receipts", "Nagar Nikay total receipts"), p("Nagar Palika Parishad share of urban receipts (%)", "Nagar Palika Parishad receipts", "Nagar Nikay total receipts"), p("Nagar Panchayat share of urban receipts (%)", "Nagar Panchayat receipts", "Nagar Nikay total receipts"), p("Own-source share of Nagar Nikay receipts (%)", "Own-source revenue", "Nagar Nikay total receipts")]),
  roll("u-exp", "Nagar Nikay expenditure by body type", "Expenditure & Utilisation", LK, ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Nagar Nikay total", p("Spending rate – Nagar Nigam (%)", "Nagar Nigam expenditure", "Nagar Nigam receipts"), p("Spending rate – Nagar Palika Parishad (%)", "Nagar Palika Parishad expenditure", "Nagar Palika Parishad receipts"), p("Spending rate – Nagar Panchayat (%)", "Nagar Panchayat expenditure", "Nagar Panchayat receipts"), p("Spending rate – urban (%)", "Nagar Nikay expenditure", "Nagar Nikay receipts")]),
  roll("u-gr", "Urban SFC & CFC grants", "Grants (SFC / CFC)", LK, ["SFC received – urban", "CFC received – urban", p("SFC utilisation – urban (%)", "SFC expenditure", "SFC received"), p("CFC utilisation – urban (%)", "CFC expenditure", "CFC received")]),
  roll("u-aud", "Audit coverage by body type", "Audit & Governance", "%", [p("Nagar Nigams audited (%)", "Nagar Nigams audited", "Nagar Nigams due"), p("Palika Parishads audited (%)", "Palika Parishads audited", "Palika Parishads due"), p("Nagar Panchayats audited (%)", "Nagar Panchayats audited", "Nagar Panchayats due")]),
];
const cnt = (id: string, rows: string[]): Tbl => ({
  ...T(id, "API-reported local-body coverage", "Demography & Profile", "Department API location directory", CNT, ["API response"], rows),
  sourceLabel: "State (API location coverage)",
  note: "Counts cover bodies returned by the API, not the full local master or a certified statewide total. Missing hierarchy/classification may use uniquely matched local locations.",
});
export type Check = { id: string; name: string; rule: string; tables: string; method: string };
export const CHECKS: Check[] = [
  { id: "c1", name: "Receipts vs expenditure", rule: "Total expenditure ≤ total receipts + opening balance (tolerance ±5%)", tables: "Receipts ↔ Expenditure", method: "Arithmetic reconciliation" },
  { id: "c2", name: "SFC received vs utilised", rule: "Opening balance + receipts + interest/adjustments − expenditure − refunds = closing balance", tables: "SFC receipts ↔ expenditure ↔ balances", method: "Reconcile only when all components are reported" },
  { id: "c3", name: "CFC received vs utilised", rule: "Opening balance + receipts + interest/adjustments − expenditure − refunds = closing balance", tables: "CFC receipts ↔ expenditure ↔ balances", method: "Reconcile only when all components are reported" },
  { id: "c4", name: "Scheme funds", rule: "Compare expenditure with available scheme funds, including opening balances and adjustments", tables: "Scheme income ↔ expenditure ↔ balances", method: "Require all components before checking" },
  { id: "c5", name: "Geographic aggregation", rule: "Sum comparable body records within each tier/type and geography; KP/ZP own accounts are not child-body roll-ups", tables: "Body records ↔ district tier/type summaries", method: "Report gross totals and coverage; do not infer consolidated totals" },
  { id: "c6", name: "Hierarchy count", rule: "Identify bodies by API entity type and ID; disclose API coverage separately from local-master completeness", tables: "API identities ↔ Verified local hierarchy supplements", method: "Unique identity and provenance check" },
  { id: "c7", name: "Population cross-check", rule: "Reported Census 2011 population within ±10% of reference population", tables: "Profile ↔ Census 2011 / location master", method: "External reference" },
  { id: "c8", name: "Audit vs finance", rule: "Years with audit certificate must have non-blank receipts and expenditure", tables: "Audit status ↔ Receipts / Expenditure", method: "Completeness check" },
  { id: "c9", name: "Unit sanity", rule: "Values ×100 or ×1,000 away from peer median flagged (₹ thousand vs ₹ lakh)", tables: "All amount tables", method: "Unit-error detection" },
  { id: "c10", name: "Year-on-year jump", rule: "Change above ±50% over previous year flagged for review", tables: "Year-wise tables", method: "Outlier detection" },
  { id: "c11", name: "Peer outlier", rule: "Per-capita value beyond 3 standard deviations of peer group (same tier & district class)", tables: "Receipts, Expenditure, Infrastructure", method: "Statistical outlier" },
];
export const LEVELS: Level[] = [
  { slug: "state", label: "State", icon: "landmark", blurb: "", kpis: [], tables: [], checks: ["c5", "c6", "c9", "c10", "c11"], theme: STATE_THEME, views: {
    rural: { kpis: [{ label: "Districts (number)" }, { label: "Kshetra Panchayats (blocks)" }, { label: "Gram Panchayats (number)" }, { label: "Nagar Nikay (number)" }, { label: "Nagar Nigam" }, { label: "Nagar Palika Parishad" }, { label: "Nagar Panchayat" }], tables: [cnt("counts-rural", ["Districts", "Zila Panchayats", "Kshetra Panchayats (blocks)", "Gram Panchayats"]), ...RR] },
    urban: { kpis: [{ label: "Districts (number)" }, { label: "Kshetra Panchayats (blocks)" }, { label: "Gram Panchayats (number)" }, { label: "Nagar Nikay (number)" }, { label: "Nagar Nigam" }, { label: "Nagar Palika Parishad" }, { label: "Nagar Panchayat" }], tables: [cnt("counts-urban", ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Not yet classified"]), ...UR] } } },
  { slug: "district", label: "District", icon: "map", blurb: "", kpis: [], tables: [], checks: ["c1", "c2", "c3", "c5", "c6", "c8", "c10", "c11"], theme: DISTRICT_THEME, views: {
    rural: { kpis: [], tables: districtTemplates("rural") },
    urban: { kpis: [], tables: districtTemplates("urban") } } },
  { slug: "jila-panchayat", label: "Zila Panchayat", icon: "landmark", blurb: "Key indicators from Zila Panchayat forms.", kpis: [], tables: factsheetTemplates("jila-panchayat"), checks: [], theme: DISTRICT_THEME },
  { slug: "block", label: "Block (Kshetra Panchayat)", icon: "blocks", blurb: "Key indicators from Kshetra Panchayat forms.", kpis: [], tables: factsheetTemplates("kshetra-panchayat"), checks: [], theme: BLOCK_THEME },
  { slug: "gram-panchayat", label: "Gram Panchayat", icon: "tree", blurb: "Key indicators from Gram Panchayat forms.", kpis: [], tables: factsheetTemplates("gram-panchayat"), checks: [], theme: GP_THEME },
  { slug: "nagar-nikay", label: "Nagar Nikay", icon: "city", blurb: "Key indicators from Nagar Nikay forms.", kpis: [], tables: factsheetTemplates("nagar-nikay"), checks: [], theme: URBAN_THEME },
];
export const getLevel = (s: string) => {
  const canonical = canonicalEntityId(s);
  const slug = canonical === "kshetra-panchayat" ? "block" : canonical ?? s;
  return LEVELS.find((l) => l.slug === slug);
};
