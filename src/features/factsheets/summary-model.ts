import { buildPresentation, type Metric } from "./presentation";
import { CATS, type Cat, type Tbl } from "./model";
import type { Counts } from "@/lib/domain/numbers";

// Every indicator is shown in exactly one way, chosen by its kind:
//  - Yes / No answers  -> small answer table, one column per year
//  - yearly numbers    -> year table with arrows and change on the previous year
//  - all other numbers -> cards (a total card plus part cards with a share-of-total ring)
export type CardModel = {
  id: string; label: string; unit: string; display: string; period?: string;
  ring?: { pct: number; label: string }; total: boolean; text: boolean;
};
export type CardGroup = { id: string; title: string; cards: CardModel[] };
export type Change = { up: boolean; text?: string };
export type YearCell = { period: string; display: string; change?: Change };
export type YearRow = { id: string; label: string; context?: string; total: boolean; cells: YearCell[] };
export type YearTable = { id: string; title: string; unit: string; source: string; years: string[]; rows: YearRow[]; reported: boolean; totalOnly?: boolean; includes?: string[] };
export type Answer = { period: string; answer: "yes" | "no" | "missing"; yes?: number; total?: number };
export type AnswerTable = { id: string; title: string; source: string; years: string[]; rows: { id: string; label: string; cells: Answer[] }[] };
export type CategorySection = {
  category: Cat; groups: CardGroup[]; yearTables: YearTable[]; answerTables: AnswerTable[]; indicators: number; reported: number;
};

const TOTAL_LABEL = /(?:^|[\s–—-])(?:grand total|total)(?:\s*\(.*\))?$/i;
const GENERIC_PERIOD = /^(information|value|total|सूचना)$/i;
export const isTotalLabel = (label: string) => TOTAL_LABEL.test(label.trim());
// Income and spending show only one overall total per year, as year cards, instead of every indicator.
const TOTAL_ONLY: Cat[] = ["Revenue & Receipts", "Expenditure & Utilisation"];
function overallTotal(group: Metric[]) {
  const totals = group.filter((metric) => isTotalLabel(metric.label));
  return totals.find((metric) => /^grand total/i.test(metric.label.trim())) ?? totals.find((metric) => /^total$/i.test(metric.label.trim())) ?? totals.at(-1);
}
const tableOf = (metric: Metric) => metric.indicatorId.slice(0, metric.indicatorId.lastIndexOf(":"));

// "Yes", "No" or a district tally such as "Yes 3/5 reported [5/10]".
export function parseAnswer(display: string): Pick<Answer, "answer" | "yes" | "total"> | undefined {
  const text = display.replace(/\s+\[\d+\/\d+\]$/, "").trim();
  if (/^(yes|हाँ|✓)$/i.test(text)) return { answer: "yes" };
  if (/^(no|नहीं|✗)$/i.test(text)) return { answer: "no" };
  const tally = /^Yes (\d+)\/(\d+) reported/i.exec(text);
  return tally ? { answer: Number(tally[1]) ? "yes" : "no", yes: Number(tally[1]), total: Number(tally[2]) } : undefined;
}

function isAnswerMetric(metric: Metric) {
  const reported = metric.observations.filter((item) => item.state === "value");
  return metric.unit === "Yes / No" || (reported.length > 0 && reported.every((item) => parseAnswer(item.display)));
}

const numeric = (metric: Metric) => metric.observations.filter((item) => item.value !== undefined);

function yearChange(metric: Metric, period: string): Change | undefined {
  const current = metric.observations.find((item) => item.period === period)?.value;
  const earlier = metric.observations.slice(0, metric.observations.findIndex((item) => item.period === period)).reverse().find((item) => item.value !== undefined)?.value;
  if (current === undefined || earlier === undefined || current === earlier) return;
  const text = metric.unit === "%" ? `${Math.abs(current - earlier).toFixed(1)} pp` : earlier === 0 ? undefined : `${Math.abs((current - earlier) / earlier * 100).toFixed(1)}%`;
  return { up: current > earlier, text };
}

function cardsFor(group: Metric[]): CardModel[] {
  const base = new Map<string, number>();
  for (const metric of group) {
    const values = numeric(metric);
    if (isTotalLabel(metric.label) && values.length === 1) base.set(metric.unit, values[0].value!);
  }
  const share = (value: number, unit: string, total = base.get(unit)): CardModel["ring"] =>
    total && total > 0 && value >= 0 && value <= total * 1.0001 ? { pct: value / total * 100, label: "of total" } : undefined;
  const cards: CardModel[] = [];
  for (const metric of group) {
    const values = numeric(metric);
    const named = /population|जनसंख्या/i.test(metric.context ?? "") ? metric.label.replace(/^(.*?)[\s–—-]*total$/i, (_, prefix: string) => `${prefix.trim() ? `${prefix.trim()} – ` : ""}Total population`) : metric.label;
    const heading = `${named}${metric.dimension ? ` (${metric.dimension})` : ""}`;
    if (!values.length) {
      const text = metric.observations.find((item) => item.state === "value" && !parseAnswer(item.display));
      if (text) cards.push({ id: metric.id, label: heading, unit: metric.unit, display: text.display, period: GENERIC_PERIOD.test(text.period) ? undefined : text.period, total: false, text: true });
      continue;
    }
    const whole = values.find((item) => /^total/i.test(item.period));
    if (values.length > 1 && whole) {
      cards.push({ id: metric.id, label: heading, unit: metric.unit, display: whole.display, total: true, text: false });
      for (const part of values.filter((item) => item !== whole)) cards.push({ id: `${metric.id}:${part.period}`, label: `${heading}: ${part.period}`, unit: metric.unit, display: part.display, ring: share(part.value!, metric.unit, whole.value), total: false, text: false });
    } else if (values.length > 1) {
      for (const item of values) cards.push({ id: `${metric.id}:${item.period}`, label: `${heading} · ${item.period}`, unit: metric.unit, display: item.display, total: false, text: false });
    } else {
      const item = values[0], total = isTotalLabel(metric.label);
      const ring = metric.unit === "%" ? item.value! >= 0 && item.value! <= 100 ? { pct: item.value!, label: "rate" } : undefined : total ? undefined : share(item.value!, metric.unit);
      cards.push({ id: metric.id, label: heading, unit: metric.unit, display: item.display, period: GENERIC_PERIOD.test(item.period) ? undefined : item.period, ring, total, text: false });
    }
  }
  // Explicit "Total" rows lead the group; a total with its own parts stays together with them.
  const lead = (card: CardModel) => card.total && isTotalLabel(card.label.replace(/\s+population$/i, ""));
  return [...cards.filter(lead), ...cards.filter((card) => !lead(card))];
}

export function buildSections(tables: Tbl[], counts: Counts = {}): CategorySection[] {
  const byId = new Map(tables.map((table) => [table.id, table]));
  const { metrics } = buildPresentation(tables, counts);
  return CATS.flatMap((category) => {
    const inCategory = metrics.filter((metric) => metric.category === category);
    if (!inCategory.length) return [];
    const answers = inCategory.filter(isAnswerMetric);
    const rest = inCategory.filter((metric) => !isAnswerMetric(metric));

    const answerGroups = new Map<string, Metric[]>();
    for (const metric of answers) answerGroups.set(tableOf(metric), [...(answerGroups.get(tableOf(metric)) ?? []), metric]);
    const answerTables = [...answerGroups].map(([id, group]): AnswerTable => ({
      id, title: byId.get(id)?.title ?? id, source: group[0].source,
      years: [...new Set(group.flatMap((metric) => metric.observations.map((item) => item.period)))].sort(),
      rows: group.map((metric) => ({ id: metric.id, label: metric.label, cells: metric.observations.map((item): Answer => ({ period: item.period, ...(item.state === "value" ? parseAnswer(item.display) : undefined) ?? { answer: "missing" } })) })),
    }));

    const yearGroups = new Map<string, Metric[]>();
    const cardGroups = new Map<string, Metric[]>();
    for (const metric of rest) {
      const map = metric.annual ? yearGroups : cardGroups;
      const key = metric.annual ? `${tableOf(metric)}|${metric.dimension}|${metric.unit}` : `${tableOf(metric)}|${metric.context ?? ""}`;
      map.set(key, [...(map.get(key) ?? []), metric]);
    }
    const totalOnly = TOTAL_ONLY.includes(category);
    const yearTables = [...yearGroups].flatMap(([id, allMetrics]): YearTable[] => {
      const total = totalOnly ? overallTotal(allMetrics) : undefined;
      if (totalOnly && !total) return [];
      const group = total ? [total] : allMetrics;
      const table = byId.get(tableOf(group[0]));
      const years = [...new Set(group.flatMap((metric) => metric.observations.map((item) => item.period)))].sort();
      return [{
        id, title: `${table?.title ?? ""}${group[0].dimension ? ` · ${group[0].dimension}` : ""}`, unit: group[0].unit, source: group[0].source, years, totalOnly, includes: total ? allMetrics.filter((metric) => metric !== total).map((metric) => metric.label) : undefined,
        reported: group.some((metric) => numeric(metric).length > 0),
        rows: group.map((metric) => ({
          id: metric.id, label: metric.label, context: metric.context, total: isTotalLabel(metric.label),
          cells: years.map((period) => ({ period, display: metric.observations.find((item) => item.period === period)?.display ?? "-", change: yearChange(metric, period) })),
        })),
      }];
    });
    const groups = [...cardGroups].map(([id, group]): CardGroup => ({
      id, title: group[0].context || byId.get(tableOf(group[0]))?.title || "", cards: cardsFor(group),
    })).filter((group) => group.cards.length > 0);

    const indicators = new Set(inCategory.map((metric) => metric.indicatorId));
    const reported = new Set(inCategory.filter((metric) => metric.observations.some((item) => item.state === "value")).map((metric) => metric.indicatorId));
    return [{ category, groups, yearTables, answerTables, indicators: indicators.size, reported: reported.size }];
  });
}
