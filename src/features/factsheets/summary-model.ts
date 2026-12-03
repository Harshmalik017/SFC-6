import { buildPresentation, observation, sumMetrics, type Metric } from "./presentation";
import { CATS, type Cat, type Tbl } from "./model";
import type { Counts } from "@/lib/domain/numbers";
import { MONEY_SCALE } from "@/lib/domain/currency";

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
export type YearTable = { id: string; title: string; unit: string; source: string; years: string[]; rows: YearRow[]; reported: boolean; totalOnly?: boolean; includes?: string[]; financeKey?: string; financeTitle?: string };
export type FinanceCard = { period: string; income?: YearCell; spending?: YearCell; percentage?: number; unavailableReason?: string };
export type FinanceComparison = { id: string; title: string; kind?: "grants" | "schemes"; income?: YearTable; spending?: YearTable; cards: FinanceCard[] };
export type SectionCategory = Cat | "Income & Spending";
export type Answer = { period: string; answer: "yes" | "no" | "missing"; yes?: number; total?: number };
export type AnswerTable = { id: string; title: string; source: string; years: string[]; rows: { id: string; label: string; cells: Answer[] }[] };
export type CategorySection = {
  category: SectionCategory; categories: Cat[]; groups: CardGroup[]; yearTables: YearTable[]; answerTables: AnswerTable[]; comparisons: FinanceComparison[]; indicators: number; reported: number;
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

function spendingShare(income: YearCell | undefined, spending: YearCell | undefined, incomeUnit?: string, spendingUnit?: string, grants = false): Pick<FinanceCard, "percentage" | "unavailableReason"> {
  const received = income && observation(income.display, income.period);
  const spent = spending && observation(spending.display, spending.period);
  if (received?.value === undefined || spent?.value === undefined) return { unavailableReason: grants ? "Both received and used amounts must be reported for this year." : "Both income and spending must be reported for this year." };
  if (received.value <= 0) return { unavailableReason: `A positive ${grants ? "received amount" : "income"} is required to calculate this percentage.` };
  const incomeScale = MONEY_SCALE[incomeUnit ?? ""], spendingScale = MONEY_SCALE[spendingUnit ?? ""];
  if (!incomeScale || !spendingScale) return { unavailableReason: `${grants ? "Received and used amounts" : "Income and spending"} need compatible monetary units.` };
  // Equal partial counts do not prove that the same bodies reported both amounts.
  if ((received.coverage || spent.coverage) && (received.coverage !== spent.coverage || !/^(\d+)\/\1$/.test(received.coverage ?? ""))) {
    return { unavailableReason: "Reporting coverage must be complete and match for both amounts." };
  }
  const percentage = spent.value * spendingScale / (received.value * incomeScale) * 100;
  return Number.isFinite(percentage) ? { percentage } : { unavailableReason: "The reported amounts exceed the supported calculation range." };
}

function comparisonCards(group: FinanceComparison): FinanceComparison {
  return {
    ...group,
    cards: [...new Set([...(group.income?.years ?? []), ...(group.spending?.years ?? [])])].sort().map((period): FinanceCard => {
      const income = group.income?.rows[0]?.cells.find((cell) => cell.period === period);
      const spending = group.spending?.rows[0]?.cells.find((cell) => cell.period === period);
      return { period, income, spending, ...spendingShare(income, spending, group.income?.unit, group.spending?.unit, !!group.kind) };
    }),
  };
}

function comparisonSeries(metric: Metric | undefined, reference: Metric, years: string[], label: string): YearTable {
  const id = `${reference.indicatorId}:${label}`;
  return {
    id, title: label, unit: metric?.unit ?? reference.unit, source: metric?.source ?? reference.source, years,
    reported: !!metric?.observations.some((item) => item.value !== undefined),
    rows: [{ id, label, total: isTotalLabel(metric?.label ?? label), cells: years.map((period) => ({ period, display: metric?.observations.find((item) => item.period === period)?.display ?? "-", change: metric && yearChange(metric, period) })) }],
  };
}

function schemeComparisons(metrics: Metric[], tables: Map<string, Tbl>): FinanceComparison[] {
  const groups = new Map<string, Metric[]>();
  for (const metric of metrics.filter((metric) => metric.annual)) {
    groups.set(metric.indicatorId, [...(groups.get(metric.indicatorId) ?? []), metric]);
  }
  return [...groups].map(([id, group]) => {
    const reference = group[0], table = tables.get(tableOf(reference))!;
    const received = group.find((metric) => metric.dimension === "received")
      ?? (/nagar-nikay-form-6$/.test(table.id) ? group.find((metric) => !metric.dimension) : undefined);
    const used = group.find((metric) => metric.dimension === "used");
    const years = [...new Set(group.flatMap((metric) => metric.observations.map((item) => item.period)))].sort();
    return comparisonCards({
      id, title: `${table.title.includes(" / ") ? `${table.title.split(" / ")[0]} / ` : ""}${reference.label}`,
      kind: "schemes", income: comparisonSeries(received, reference, years, "Received"), spending: comparisonSeries(used, reference, years, "Used"), cards: [],
    });
  });
}

function grantComparisons(metrics: Metric[], tables: Map<string, Tbl>, displayMetrics: Metric[]): FinanceComparison[] {
  const groups = new Map<string, Metric[]>();
  for (const metric of metrics.filter((metric) => metric.annual && MONEY_SCALE[metric.unit])) {
    const id = tableOf(metric);
    groups.set(id, [...(groups.get(id) ?? []), metric]);
  }
  return [...groups].flatMap(([id, group]) => {
    const table = tables.get(id)!;
    const state = /^(?:r|u)-gr$/.test(id);
    return (state ? ["SFC", "CFC"] : [""]).map((commission): FinanceComparison => {
      const scope = commission ? group.filter((metric) => metric.label.startsWith(`${commission} `)) : group;
      const received = scope.some((metric) => metric.dimension === "received")
        ? overallTotal(scope.filter((metric) => metric.dimension === "received"))
        : scope.find((metric) => /^(?:Amount received|(?:SFC|CFC) received\b)/i.test(metric.label));
      let used = scope.some((metric) => metric.dimension === "used")
        ? overallTotal(scope.filter((metric) => metric.dimension === "used"))
        : scope.find((metric) => /^Total expenditure\b|^(?:SFC|CFC) (?:used|expenditure)\b/i.test(metric.label) || metric.context === "API check: totalExpenditure");
      if (!used && !scope.some((metric) => metric.dimension)) {
        const leaves = scope.filter((metric) => /^व्यय(?:\s*\/|$)/.test(metric.context ?? "") && !/\b(?:sub-?total|total)\b|योग|कुल/i.test(metric.label));
        if (leaves.length) used = sumMetrics(leaves, "Used");
      }
      const years = [...new Set(scope.flatMap((metric) => metric.observations.map((item) => item.period)))].sort();
      const reference = scope[0] ?? group[0];
      const heads = displayMetrics.filter((metric) => tableOf(metric) === id && MONEY_SCALE[metric.unit] && (!commission || metric.label.startsWith(`${commission} `)));
      const receivedHeads = heads.filter((metric) => metric.dimension === "received" && (metric.label === "Others total" || !isTotalLabel(metric.label)));
      const usedHeads = heads.filter((metric) => (metric.dimension === "used" || !metric.dimension && /^व्यय(?:\s*\/|$)/.test(metric.context ?? "")) && (metric.label === "Others total" || !/\b(?:sub-?total|total)\b|योग|कुल/i.test(metric.label)));
      return comparisonCards({
        id: `${id}:${commission}`, title: commission ? `${commission === "SFC" ? "State" : "Central"} Finance Commission grants` : table.title,
        kind: "grants",
        income: { ...comparisonSeries(received, reference, years, "Received"), includes: receivedHeads.length ? receivedHeads.map((metric) => metric.label) : received ? [received.label] : [] },
        spending: { ...comparisonSeries(used, reference, years, "Used"), includes: usedHeads.length ? usedHeads.map((metric) => metric.label) : used ? [used.label] : [] },
        cards: [],
      });
    });
  });
}

function mergeFinance(sections: CategorySection[]): CategorySection[] {
  const income = sections.find((section) => section.category === "Revenue & Receipts");
  const spending = sections.find((section) => section.category === "Expenditure & Utilisation");
  if (!income || !spending) return sections;
  const groups = new Map<string, FinanceComparison>();
  for (const [kind, section] of [["income", income], ["spending", spending]] as const) {
    for (const table of section.yearTables) {
      const id = table.financeKey ?? table.id;
      const group = groups.get(id) ?? { id, title: table.financeTitle ?? "Yearly income and spending", cards: [] };
      if (group[kind]) throw new Error(`Multiple ${kind} totals were returned for ${group.title}.`);
      group[kind] = table;
      groups.set(id, group);
    }
  }
  const comparisons = [...groups.values()].map(comparisonCards);
  const combined: CategorySection = {
    category: "Income & Spending", categories: TOTAL_ONLY, comparisons,
    groups: [...income.groups, ...spending.groups], yearTables: [],
    answerTables: [...income.answerTables, ...spending.answerTables],
    indicators: income.indicators + spending.indicators, reported: income.reported + spending.reported,
  };
  return sections.flatMap((section) => section === income ? [combined] : section === spending ? [] : [section]);
}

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
  const { metrics, sourceMetrics } = buildPresentation(tables, counts);
  const sections = CATS.flatMap((category): CategorySection[] => {
    const inCategory = metrics.filter((metric) => metric.category === category);
    if (!inCategory.length) return [];
    const answers = inCategory.filter(isAnswerMetric);
    const grants = category === "Grants (SFC / CFC)";
    const schemes = category === "Government Schemes";
    const rest = grants || schemes ? [] : inCategory.filter((metric) => !isAnswerMetric(metric));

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
        financeKey: totalOnly && table ? `${table.id.replace(/-form-\d+$/, "").replace(/-(?:rec|exp)$/, "")}|${group[0].dimension}` : undefined,
        financeTitle: table?.title.includes(" / ") ? table.title.split(" / ")[0] : undefined,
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
    return [{ category, categories: [category], groups, yearTables, answerTables, comparisons: grants ? grantComparisons(sourceMetrics.filter((metric) => metric.category === category), byId, inCategory) : schemes ? schemeComparisons(inCategory, byId) : [], indicators: indicators.size, reported: reported.size }];
  });
  return mergeFinance(sections);
}
