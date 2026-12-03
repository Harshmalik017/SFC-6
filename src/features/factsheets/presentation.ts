import { FACTSHEET_YEARS, nr, type Cat, type Tbl } from "./model";
import { numericValue, type Counts } from "@/lib/domain/numbers";
import { unitForColumn } from "@/lib/domain/currency";

export type Observation = {
  period: string;
  display: string;
  value?: number;
  coverage?: string;
  state: "value" | "missing" | "not-applicable" | "unavailable";
};
export type Metric = {
  id: string;
  indicatorId: string;
  label: string;
  context?: string;
  unit: string;
  source: string;
  category: Cat;
  annual: boolean;
  dimension: string;
  itemTotal?: boolean;
  observations: Observation[];
};
export type SummaryPanel = { id: string; title: string; category: Cat; unit: string; metrics: Metric[]; years: string[]; chart: boolean; kind: "line" | "bar" | "donut" | "table" };
export type FactsheetPresentation = { panels: SummaryPanel[]; cards: Metric[]; metrics: Metric[]; sourceMetrics: Metric[]; represented: number; total: number; years: string[] };

export function reportingYears(keys: string[], fallback = true) {
  const years = keys.flatMap((key) => /^(\d{4}-\d{2})(?:\.|$)/.exec(key)?.[1] ?? []);
  return [...new Set([...(fallback ? FACTSHEET_YEARS : []), ...years])].sort();
}

export function observation(display: string, period: string): Observation {
  const match = /^(.*?)\s+\[(\d+\/\d+)\]$/.exec(display);
  const raw = (match?.[1] ?? display).trim();
  const value = numericValue(raw.replace(/%$/, ""));
  return {
    period, display: raw === "—" ? "Not applicable" : display || "-", value, coverage: match?.[2],
    state: value !== undefined ? "value" : raw === "—" ? "not-applicable"
      : /Unavailable|Body-level only/.test(raw) ? "unavailable"
      : !raw || /^(Not loaded|Not reported|-)$/.test(raw) ? "missing" : "value",
  };
}

export function sumMetrics(group: Metric[], label: string, context = group[0]?.context): Metric {
  const first = group[0];
  if (!first) throw new Error("A summary total requires at least one source indicator.");
  const periods = [...new Set(group.flatMap((metric) => metric.observations.map((item) => item.period)))].sort();
  return {
    ...first, label, context,
    observations: periods.map((period) => {
      const values = group.map((metric) => metric.observations.find((item) => item.period === period));
      if (group.some((metric) => metric.unit !== first.unit)) return observation("Unavailable (incompatible units)", period);
      if (values.some((item) => item?.value === undefined)) return observation("Unavailable (incomplete components)", period);
      const coverage = values[0]?.coverage;
      if (group.length > 1 && values.some((item) => item?.coverage !== coverage || coverage && !/^(\d+)\/\1$/.test(coverage))) {
        return observation("Unavailable (incomplete or mismatched reporting coverage)", period);
      }
      const value = values.reduce((sum, item) => sum + item!.value!, 0);
      if (!Number.isFinite(value)) return observation("Unavailable (calculation range exceeded)", period);
      return observation(`${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}${coverage ? ` [${coverage}]` : ""}`, period);
    }),
  };
}

function itemFamily(metric: Metric) {
  if (!/^(?:₹(?: thousand| lakh)?|Number|km|sq km|hectare|sq m|kilolitre|metric tonne|litre)$/.test(metric.unit)) return;
  const parent = metric.context?.replace(/\s*\/\s*\((?:[ivxlcdm]+|\d+)\).*$/i, "") ?? "";
  const work = /^(PDS marketing godown supervision|Multi-Gram Panchayat works)\s*(?:[-–—]\s*item\s+\d+|[-–—]?\s*total)$/i.exec(metric.label);
  if (work && metric.category === "Grants (SFC / CFC)") {
    return { family: work[1].toLowerCase(), total: /\btotal$/i.test(metric.label), parent, label: `${work[1]} total` };
  }
  const match = /^((?:total|कुल|योग)\s+)?(?:others?\b|अन्य)(.*)$/i.exec(metric.label);
  if (!match) return;
  const family = match[2].replace(/,?\s*if any\b/i, "").replace(/\b(?:sub)?total\b/gi, "").split(/\s*[-–—]\s*|\s*\(/)[0].trim().toLowerCase();
  return { family, total: !!match[1] || /\b(?:sub)?total\b/i.test(metric.label), parent, label: metric.category === "Government Schemes" ? "Other schemes total" : "Others total" };
}

function combineItemTotals(metrics: Metric[]): Metric[] {
  const others = metrics.flatMap((metric) => {
    const info = itemFamily(metric);
    return info ? [{ metric, ...info }] : [];
  });
  const groups = new Map<string, typeof others>();
  for (const item of others.filter((item) => !item.total)) {
    const key = JSON.stringify([item.family, item.parent, item.metric.unit, item.metric.dimension, item.metric.annual]);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const replacements = new Map<Metric, Metric | undefined>();
  for (const group of groups.values()) {
    const first = group[0];
    const peers = [...groups.values()].filter(([item]) => item.family === first.family && item.metric.unit === first.metric.unit && item.metric.dimension === first.metric.dimension);
    const totals = others.filter((item) => item.total && item.family === first.family && item.metric.unit === first.metric.unit && item.metric.dimension === first.metric.dimension && (item.parent === first.parent || peers.length === 1));
    const total = totals.length === 1 ? totals[0].metric : undefined;
    if (!total && group.length === 1 && !/\bitem\s+\d+|\((?:[ivxlcdm]+|\d+)\)\s*$/i.test(first.metric.label)) continue;
    for (const item of group) replacements.set(item.metric, undefined);
    const combined = total ? { ...total, label: first.label, context: first.parent } : sumMetrics(group.map((item) => item.metric), first.label, first.parent);
    replacements.set(total ?? first.metric, { ...combined, itemTotal: true });
  }
  return metrics.flatMap((metric) => replacements.has(metric) ? replacements.get(metric) ?? [] : [metric]);
}

const priority = (metric: Metric) => /grand total|^total$|total population|own revenue total|own.source share|expenditure \/ receipts|amount received/i.test(metric.label) ? 0
  : /total|population|grant|sfc|cfc|balance|road length|working|water/i.test(metric.label) ? 1 : 2;

export function buildPresentation(tables: Tbl[], counts: Counts = {}, forPdf = false): FactsheetPresentation {
  const metrics: Metric[] = [];
  const sourceMetrics: Metric[] = [];
  const candidates: SummaryPanel[] = [];
  tables.forEach((table) => {
    if (table.cat === "Key Percentages" || table.id === "nagar-nikay-form-11") return;
    const keys = table.columnKeys ?? table.cols;
    const annual = keys.some((key) => /^\d{4}-\d{2}(?:\.|$)/.test(key));
    const dimensions = annual ? [...new Set(keys.filter((key) => /^\d{4}-\d{2}(?:\.|$)/.test(key)).map((key) => key.slice(7)))] : [""];
    const rawMetrics: Metric[] = [];
    table.rows.forEach((row, rowIndex) => {
      const { l: label, u } = nr(row);
      dimensions.forEach((dimension) => {
        const observations = keys.flatMap((key, index) => {
          if (annual && (!/^\d{4}-\d{2}(?:\.|$)/.test(key) || key.slice(7) !== dimension)) return [];
          const value = table.data?.[rowIndex]?.[index] ?? counts[`${label}::${table.cols[index]}`] ?? (index === 0 && !table.data ? counts[label] : undefined) ?? "-";
          const sourceContext = table.contexts?.[rowIndex] ?? "";
          const reference = /\b(?:19|20)\d{2}(?:-\d{2}-\d{2})?\b/.exec(sourceContext)?.[0];
          return [observation(value, annual ? key.slice(0, 7) : `${table.cols[index]}${reference && !table.cols[index].includes(reference) ? ` (${reference})` : ""}`)];
        });
        const metric: Metric = {
          id: `${table.id}:${rowIndex}:${dimension}`, indicatorId: `${table.id}:${rowIndex}`,
          label, context: table.contexts?.[rowIndex], unit: annual ? unitForColumn(u ?? table.unit, keys.find((key) => /^\d{4}-\d{2}(?:\.|$)/.test(key) && key.slice(7) === dimension)!, keys) : u ?? table.unit,
          source: table.sourceLabel ?? table.src, category: table.cat, annual, dimension: dimension.replace(/^\./, "").replace(/_/g, " "),
          observations,
        };
        rawMetrics.push(metric);
      });
    });
    // Calculations retain source rows even when Other items collapse in the presentation.
    sourceMetrics.push(...rawMetrics);
    const visibleMetrics = table.id === "gram-panchayat-form-5"
      ? rawMetrics.filter((metric) => metric.label !== "Total (1 to 12)")
      : table.id === "nagar-nikay-form-6"
        ? rawMetrics.filter((metric) => !/^(?:grand\s+total|sub-?total|total)\b/i.test(metric.label)) : rawMetrics;
    const tableMetrics = combineItemTotals(visibleMetrics);
    metrics.push(...tableMetrics);
    const groups = new Map<string, Metric[]>();
    for (const metric of tableMetrics) {
      const key = `${metric.annual ? metric.unit : "snapshot"}:${metric.dimension}`;
      groups.set(key, [...(groups.get(key) ?? []), metric]);
    }
    for (const [key, values] of groups) {
      const ranked = [...values].sort((a, b) => priority(a) - priority(b));
      const chunkSize = annual ? 4 : 6;
      for (let offset = 0; offset < ranked.length; offset += chunkSize) {
      const chosen = ranked.slice(offset, offset + chunkSize);
      candidates.push({
        id: `${table.id}:${key}:${offset}`, title: `${table.title}${chosen[0]?.dimension ? ` · ${chosen[0].dimension}` : ""}${offset ? ` · continued` : ""}`,
        category: table.cat, unit: annual ? chosen[0]?.unit ?? table.unit : "Source units",
        metrics: chosen, years: annual ? reportingYears(keys) : [],
        chart: annual, kind: annual ? table.cat === "Revenue & Receipts" || table.unit === "%" ? "line" : "bar" : "table",
      });
      }
    }
    const composition = compositionPanel(table, tableMetrics);
    if (composition) candidates.push(composition);
  });
  let visible = candidates;
  if (forPdf) {
    const bodyPrefix = /^(Nagar Nigam|Nagar Palika Parishad|Nagar Panchayat|Unclassified|Not yet classified) \/ /;
    const grouped = new Map<string, SummaryPanel[]>();
    for (const panel of candidates) {
      const key = panel.kind === "donut" ? panel.id : `${panel.category}:${panel.title.replace(bodyPrefix, "")}:${panel.unit}`;
      grouped.set(key, [...(grouped.get(key) ?? []), panel]);
    }
    visible = [...grouped.values()].flatMap((panels): SummaryPanel[] => {
      if (panels.length === 1 || panels.some((panel) => !bodyPrefix.test(panel.title))) return panels;
      const rows = new Map<string, Metric[]>();
      for (const panel of panels) for (const metric of panel.metrics) {
        const key = `${metric.indicatorId.slice(metric.indicatorId.lastIndexOf(":") + 1)}:${metric.dimension}`;
        rows.set(key, [...(rows.get(key) ?? []), { ...metric, label: `${panel.title.split(" / ")[0]}: ${metric.label}` }]);
      }
      return [...rows].map(([key, metrics]) => ({
        ...panels[0], id: `${panels[0].id}:row:${key}`,
        title: `${panels[0].title.replace(bodyPrefix, "")}${rows.size > 1 ? ` · ${metrics[0].label.slice(metrics[0].label.indexOf(":") + 2)}` : ""}`,
        years: [...new Set(panels.flatMap((panel) => panel.years))].sort(), metrics,
      }));
    });
  }
  const sourceIds = new Set(metrics.map((metric) => metric.indicatorId));
  const represented = new Set(visible.flatMap((panel) => panel.metrics.filter((metric) => sourceIds.has(metric.indicatorId)).map((metric) => metric.indicatorId))).size;
  const uniqueByIndicator = new Map<string, Metric>();
  for (const metric of metrics) if (!uniqueByIndicator.has(metric.indicatorId)) uniqueByIndicator.set(metric.indicatorId, metric);
  const unique = [...uniqueByIndicator.values()];
  const ranked = [...unique].sort((a, b) => priority(a) - priority(b));
  const cardCategories: Cat[] = ["Demography & Profile", "Revenue & Receipts", "Expenditure & Utilisation", "Grants (SFC / CFC)", "Infrastructure & Services", "Human Resources"];
  const cards = cardCategories.flatMap((category) => ranked.find((metric) => metric.category === category) ?? []);
  for (const metric of ranked) if (cards.length < 6 && !cards.includes(metric)) cards.push(metric);
  return { panels: visible, metrics, sourceMetrics, cards, represented, total: unique.length, years: reportingYears(metrics.filter((metric) => metric.annual).flatMap((metric) => metric.observations.map((item) => item.period)), false) };
}

function compositionPanel(table: Tbl, metrics: Metric[]): SummaryPanel | undefined {
  const annual = metrics.filter((metric) => metric.annual && !metric.dimension);
  const total = annual.find((metric) => /^(Grand total(?: \(.*\))?|Total)$/.test(metric.label));
  if (!total) return;
  const income = /Income|income|funds received/.test(table.title) && table.cat === "Revenue & Receipts";
  const spending = table.cat === "Expenditure & Utilisation";
  const names = income ? [
    ["Own revenue total (Tax + Non-tax)", "Own source - subtotal", "Own tax/fee revenue"],
    ["SFC devolution", "SFC funds", "SFC transfers"],
    ["Central FC grant", "Grant under Central FC", "CFC grants"],
  ] : spending ? [
    ["Revenue expenditure total", "Total (Revenue expenditure)"],
    ["Capital expenditure total", "Total (Capital expenditure)"],
  ] : [];
  const parts = names.flatMap((labels) => annual.find((metric) => labels.includes(metric.label)) ?? []);
  if (parts.length < 2 || parts.some((part) => part.unit !== total.unit)) return;
  const period = [...total.observations].reverse().find((item) => {
    if (item.value === undefined || item.value <= 0) return false;
    if (item.coverage && !/^(\d+)\/\1$/.test(item.coverage)) return false;
    const observations = parts.map((part) => part.observations.find((value) => value.period === item.period));
    return observations.every((value) => value?.value !== undefined && value.value >= 0 && value.coverage === item.coverage)
      && observations.reduce((sum, value) => sum + value!.value!, 0) <= item.value;
  });
  if (!period || period.value === undefined) return;
  const slices = parts.map((part): Metric => ({ ...part, observations: part.observations.filter((item) => item.period === period.period) }));
  const remainder = period.value - slices.reduce((sum, part) => sum + part.observations[0].value!, 0);
  if (remainder > 0) slices.push({
    ...total, id: `${total.id}:remainder`, label: "Other reported components (total minus shown parts)",
    observations: [{ ...period, value: remainder, display: `${remainder.toLocaleString("en-IN", { maximumFractionDigits: 2 })}${period.coverage ? ` [${period.coverage}]` : ""}` }],
  });
  return { id: `${table.id}:composition`, title: `${table.title} composition · ${period.period}`, category: table.cat, unit: total.unit, metrics: slices, years: [period.period], chart: true, kind: "donut" };
}

export function donutSlices(panel: SummaryPanel) {
  const total = panel.metrics.reduce((sum, metric) => sum + (metric.observations[0]?.value ?? 0), 0);
  let start = -Math.PI / 2;
  return panel.metrics.map((metric) => {
    const value = metric.observations[0]?.value ?? 0;
    const angle = total > 0 ? value / total * Math.PI * 2 : 0;
    const slice = { metric, start, end: start + angle, percentage: total > 0 ? value / total * 100 : 0 };
    start += angle;
    return slice;
  });
}

export function latestObservation(metric: Metric) {
  return [...metric.observations].reverse().find((item) => item.state === "value") ?? metric.observations.at(-1);
}

export function metricCardTitle(metric: Metric) {
  const category = metric.category === "Demography & Profile" ? "Profile" : metric.category.split(" & ")[0];
  return `${category}: ${metric.label}${metric.dimension ? ` (${metric.dimension})` : ""}`;
}

export const SERIES_COLORS = ["#0369a1", "#b45309", "#7e22ce", "#047857"];
export function chartGeometry(panel: SummaryPanel) {
  const values = panel.metrics.flatMap((metric) => metric.observations.flatMap((item) => item.value === undefined ? [] : [item.value]));
  const min = Math.min(0, ...values), max = Math.max(0, ...values);
  const span = max - min || 1;
  const low = min < 0 ? min - span * 0.1 : 0;
  const high = max + span * 0.1;
  return {
    low, high,
    x: (index: number) => panel.years.length === 1 ? 206 : (panel.kind === "bar" ? 76 : 48) + index * (panel.kind === "bar" ? 264 : 316) / Math.max(1, panel.years.length - 1),
    y: (value: number) => 112 - (value - low) / (high - low) * 96,
  };
}

export function compactNumber(value: number) {
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
