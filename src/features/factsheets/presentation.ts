import { FACTSHEET_YEARS, nr, type Cat, type Tbl } from "./model";
import { numericValue, type Counts } from "@/lib/domain/numbers";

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
  observations: Observation[];
};
export type SummaryPanel = { id: string; title: string; category: Cat; unit: string; metrics: Metric[]; years: string[]; chart: boolean; kind: "line" | "bar" | "donut" | "table" };
export type FactsheetPresentation = { panels: SummaryPanel[]; cards: Metric[]; metrics: Metric[]; represented: number; total: number; years: string[] };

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

const priority = (metric: Metric) => /grand total|^total$|total population|own revenue total|own.source share|expenditure \/ receipts|amount received/i.test(metric.label) ? 0
  : /total|population|grant|sfc|cfc|balance|road length|working|water/i.test(metric.label) ? 1 : 2;

export function buildPresentation(tables: Tbl[], counts: Counts = {}, forPdf = false): FactsheetPresentation {
  const metrics: Metric[] = [];
  const candidates: SummaryPanel[] = [];
  tables.forEach((table) => {
    const keys = table.columnKeys ?? table.cols;
    const annual = keys.some((key) => /^\d{4}-\d{2}(?:\.|$)/.test(key));
    const dimensions = annual ? [...new Set(keys.filter((key) => /^\d{4}-\d{2}(?:\.|$)/.test(key)).map((key) => key.slice(7)))] : [""];
    const tableMetrics: Metric[] = [];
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
          label, context: table.contexts?.[rowIndex], unit: u ?? table.unit,
          source: table.sourceLabel ?? table.src, category: table.cat, annual, dimension: dimension.replace(/^\./, "").replace(/_/g, " "),
          observations,
        };
        metrics.push(metric);
        tableMetrics.push(metric);
      });
    });
    const groups = new Map<string, Metric[]>();
    for (const metric of tableMetrics) {
      const key = `${metric.annual ? metric.unit : "snapshot"}:${metric.dimension}`;
      groups.set(key, [...(groups.get(key) ?? []), metric]);
    }
    for (const [key, values] of groups) {
      const ranked = [...values].sort((a, b) => priority(a) - priority(b));
      const chunkSize = annual ? 4 : 6;
      for (let offset = 0; offset < (forPdf ? Math.min(chunkSize, ranked.length) : ranked.length); offset += chunkSize) {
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
  // Give every category a place before spending the remaining fixed PDF budget.
  const grouped = new Map<string, SummaryPanel[]>();
  for (const panel of candidates) {
    const key = panel.kind === "donut" ? panel.id : panel.title.replace(/^(Nagar Nigam|Nagar Palika Parishad|Nagar Panchayat|Unclassified|Not yet classified) \/ /, "");
    grouped.set(`${panel.category}:${key}:${panel.unit}`, [...(grouped.get(`${panel.category}:${key}:${panel.unit}`) ?? []), panel]);
  }
  const compact = forPdf ? [...grouped.values()].map((panels): SummaryPanel => panels.length === 1 ? panels[0] : ({
    ...panels[0], title: panels[0].title.replace(/^[^/]+ \/ /, ""),
    years: [...new Set(panels.flatMap((panel) => panel.years))].sort(),
    metrics: panels.flatMap((panel) => panel.metrics.slice(0, 1).map((metric) => ({
      ...metric, label: `${panel.title.split(" / ")[0]}: ${metric.label}`,
    }))),
  })) : candidates;
  const selected: SummaryPanel[] = [];
  const categories = [...new Set(compact.map((panel) => panel.category))];
  for (const category of categories) {
    const first = compact.find((panel) => panel.category === category);
    if (first) selected.push(first);
  }
  for (const panel of compact) if (selected.length < 20 && !selected.includes(panel)) selected.push(panel);
  const order = new Map(compact.map((panel, index) => [panel.id, index]));
  selected.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  const visible = forPdf ? selected : compact;
  const represented = new Set(visible.flatMap((panel) => panel.metrics.map((metric) => metric.indicatorId))).size;
  const uniqueByIndicator = new Map<string, Metric>();
  for (const metric of metrics) if (!uniqueByIndicator.has(metric.indicatorId)) uniqueByIndicator.set(metric.indicatorId, metric);
  const unique = [...uniqueByIndicator.values()];
  const ranked = [...unique].sort((a, b) => priority(a) - priority(b));
  const cardCategories: Cat[] = ["Demography & Profile", "Revenue & Receipts", "Expenditure & Utilisation", "Grants (SFC / CFC)", "Infrastructure & Services", "Human Resources"];
  const cards = cardCategories.flatMap((category) => ranked.find((metric) => metric.category === category) ?? []);
  for (const metric of ranked) if (cards.length < 6 && !cards.includes(metric)) cards.push(metric);
  return { panels: visible, metrics, cards, represented, total: unique.length, years: reportingYears(metrics.filter((metric) => metric.annual).flatMap((metric) => metric.observations.map((item) => item.period)), false) };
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
