import { jsPDF } from "jspdf";
import { buildSections, type Answer, type CardModel, type CategorySection, type Change, type FinanceComparison, type YearTable } from "../summary-model";
import { buildPresentation, type Metric } from "../presentation";
import { formatFactValue, getLevel, type Cat, type Tbl } from "../model";
import { installIndicText } from "./pdf-indic-text";
import { drawFactsheetCategoryIcon, drawFactsheetIcon, palettes, type Color, type FactsheetPdfOptions } from "./factsheet-pdf";
import { categoryHeading } from "../headings";
import { factsheetTranslator } from "../language";

type ValueRow = { period: string; display: string; change?: Change; tone?: "yes" | "no" };
type ValueCard = {
  id: string;
  label: string;
  unit?: string;
  detail?: string;
  values: ValueRow[];
  share?: string;
  category: Cat;
  color: Color;
};
type BodyPart = { group?: string; tables: Tbl[] };
type SectionContext = {
  section: CategorySection;
  group?: string;
  sourceTables: Tbl[];
  color: Color;
};

const BODY_TYPES = ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Unclassified", "Not yet classified"];
const DEFAULT_COLORS = ["#c2410c", "#d97706", "#0f766e", "#7c3aed", "#be123c", "#0369a1"];
const CREAM: Color = [255, 250, 240];

function byBodyType(tables: Tbl[]): BodyPart[] {
  const prefixes = tables.map((table) => table.title.split(" / ")[0]);
  if (!tables.length || !prefixes.every((prefix) => BODY_TYPES.includes(prefix))) return [{ tables }];
  return BODY_TYPES.map((group) => ({
    group,
    tables: tables.filter((_, index) => prefixes[index] === group).map((table) => ({ ...table, title: table.title.slice(group.length + 3) })),
  })).filter((part) => part.tables.length);
}

function parseColor(value: string): Color {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(value);
  return match ? [Number.parseInt(match[1], 16), Number.parseInt(match[2], 16), Number.parseInt(match[3], 16)] : [194, 65, 12];
}

function mixColor(color: Color, other: Color, amount: number): Color {
  return color.map((value, index) => Math.round(value * amount + other[index] * (1 - amount))) as Color;
}

function formatChange(change?: Change) {
  return change?.text ? ` (${change.up ? "+" : "-"}${change.text})` : "";
}

function metricCard(metric: Metric, color: Color, text: (value: string) => string): ValueCard[] {
  const title = `${metric.label}${metric.dimension ? ` (${metric.dimension})` : ""}`;
  const observations = metric.observations.map((item) => ({
    period: item.period,
    display: text(formatFactValue(item.display, metric.unit)),
  }));
  const groups: ValueRow[][] = [];
  for (let index = 0; index < observations.length; index += 8) groups.push(observations.slice(index, index + 8));
  return (groups.length ? groups : [[]]).map((values, index) => ({
    id: `${metric.id}:${index}`,
    label: `${title}${index ? " (continued)" : ""}`,
    unit: metric.unit,
    values,
    category: metric.category,
    color,
  }));
}

function modelCard(card: CardModel, category: Cat, color: Color, text: (value: string) => string): ValueCard {
  return {
    id: card.id,
    label: card.label,
    unit: card.unit,
    detail: card.period,
    values: [{ period: "", display: text(formatFactValue(card.display, card.unit)) }],
    share: card.ring ? `${card.ring.pct.toFixed(1)}% ${text(card.ring.label)}` : undefined,
    category,
    color,
  };
}

function tableCards(table: YearTable, category: Cat, color: Color, text: (value: string) => string): ValueCard[] {
  return table.rows.flatMap((row) => {
    const observations = row.cells.map((cell) => ({
      period: cell.period,
      display: `${text(formatFactValue(cell.display, table.unit))}${formatChange(cell.change)}`,
      change: cell.change,
    }));
    const groups: ValueRow[][] = [];
    for (let index = 0; index < observations.length; index += 8) groups.push(observations.slice(index, index + 8));
    return (groups.length ? groups : [[]]).map((values, index) => ({
      id: `${row.id}:${index}`,
      label: `${row.label}${index ? " (continued)" : ""}`,
      unit: table.unit,
      detail: row.context,
      values,
      category,
      color,
    }));
  });
}

function answerLabel(cell: Answer, text: (value: string) => string) {
  if (cell.yes !== undefined && cell.total !== undefined) {
    return `${text("Yes")}: ${cell.yes}; ${text("No")}: ${cell.total - cell.yes}`;
  }
  if (cell.answer === "yes") return text("Yes");
  if (cell.answer === "no") return text("No");
  return "-";
}

function answerCards(table: CategorySection["answerTables"][number], category: Cat, color: Color, text: (value: string) => string): ValueCard[] {
  return table.rows.map((row) => ({
    id: `${table.id}:${row.id}`,
    label: row.label,
    unit: "",
    values: table.years.map((period) => {
      const cell = row.cells.find((item) => item.period === period) ?? { period, answer: "missing" as const };
      return { period, display: answerLabel(cell, text), tone: cell.answer === "yes" ? "yes" as const : cell.answer === "no" ? "no" as const : undefined };
    }),
    category,
    color,
  }));
}

function comparisonCards(comparison: FinanceComparison, category: Cat, color: Color): { comparison: FinanceComparison; category: Cat; color: Color }[] {
  return comparison.cards.map((card) => ({ comparison: { ...comparison, cards: [card] }, category, color }));
}

function sectionMetricIds(section: CategorySection) {
  const ids = new Set<string>();
  for (const table of section.yearTables) for (const row of table.rows) ids.add(row.id);
  for (const table of section.answerTables) for (const row of table.rows) ids.add(row.id);
  for (const comparison of section.comparisons) {
    for (const series of [comparison.income, comparison.spending]) {
      const rowId = series?.rows[0]?.id;
      if (rowId) ids.add(rowId.slice(0, rowId.lastIndexOf(":")));
    }
  }
  return ids;
}

export function createSummaryPdf(options: FactsheetPdfOptions) {
  const localize = factsheetTranslator(options.tables, options.language);
  const text = (value: string) => localize(value).replace(/₹/g, "INR ").replace(/[–—−]/g, "-");
  const demo = options.tables.some((table) => table.note?.startsWith("Demo data:"));
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const font = options.fonts ? "Hind" : "helvetica";
  if (options.fonts) {
    doc.addFileToVFS("Hind-Regular.ttf", options.fonts.regular);
    doc.addFont("Hind-Regular.ttf", font, "normal");
    doc.addFileToVFS("Hind-Bold.ttf", options.fonts.bold);
    doc.addFont("Hind-Bold.ttf", font, "bold");
    installIndicText(doc, options.fonts);
  }
  const palette = palettes[options.levelSlug] ?? palettes.state;
  const colors = getLevel(options.levelSlug)?.theme?.colors ?? DEFAULT_COLORS;
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = width - margin * 2;
  const bottom = 274;
  const view = options.levelSlug === "nagar-nikay" ? "urban" : options.view;
  const viewLabel = view === "urban" ? "Urban" : "Rural";
  const textHeight = (value: string, maxWidth: number, size = 8, bold = false) => {
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    return Math.max(1, doc.splitTextToSize(text(value), maxWidth).length) * size * 0.353 * 1.15;
  };
  const write = (value: string, x: number, y: number, maxWidth: number, size = 8, bold = false, align: "left" | "right" = "left") => {
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    const lines: string[] = doc.splitTextToSize(text(value), maxWidth);
    doc.text(lines, align === "right" ? x + maxWidth : x, y, { align });
    return Math.max(1, lines.length) * size * 0.353 * 1.15;
  };
  const pill = (value: string, x: number, y: number) => {
    doc.setFont(font, "bold");
    doc.setFontSize(8);
    const label = text(value);
    const pillWidth = doc.getTextWidth(label) + 15;
    doc.setFillColor(...palette.primary);
    doc.roundedRect(x - pillWidth, y, pillWidth, 8, 4, 4, "F");
    drawFactsheetIcon(doc, view === "urban" ? "urban" : "rural", x - pillWidth + 3, y + 2, 4, [255, 255, 255]);
    doc.setTextColor(255, 255, 255);
    doc.text(label, x - pillWidth + 9, y + 5.3);
  };
  const drawIconBadge = (category: Cat, color: Color, x: number, y: number, size = 7) => {
    doc.setFillColor(...color);
    doc.roundedRect(x, y, size, size, 2.5, 2.5, "F");
    drawFactsheetCategoryIcon(doc, category, x + size * 0.23, y + size * 0.23, size * 0.54, [255, 255, 255]);
  };
  const drawCardShell = (x: number, y: number, cardWidth: number, cardHeight: number, color: Color) => {
    const fill = mixColor(color, CREAM, 0.1);
    const border = mixColor(color, CREAM, 0.28);
    doc.setFillColor(...fill);
    doc.setDrawColor(...border);
    doc.roundedRect(x, y, cardWidth, cardHeight, 4, 4, "FD");
    doc.setFillColor(...color);
    doc.roundedRect(x + 0.6, y + 0.6, cardWidth - 1.2, 1.5, 0.75, 0.75, "F");
  };

  const header = (continuation: boolean) => {
    if (continuation) {
      doc.setFillColor(...palette.light);
      doc.roundedRect(margin, 13, contentWidth, 13, 3, 3, "F");
      drawFactsheetIcon(doc, "location", margin + 3, 16, 5, palette.primary);
      doc.setTextColor(...palette.text);
      write(`${options.title} | ${options.levelLabel} factsheet`, margin + 11, 19, contentWidth - 48, 9, true);
      if (view) pill(viewLabel, width - margin - 3, 15.5);
      return;
    }
    doc.setFillColor(...palette.light);
    doc.roundedRect(margin, 13, contentWidth, 40, 5, 5, "F");
    doc.setFillColor(...palette.primary);
    doc.roundedRect(margin + 5, 23, 14, 14, 4, 4, "F");
    drawFactsheetIcon(doc, "location", margin + 8, 26, 8, [255, 255, 255]);
    doc.setTextColor(...palette.text);
    doc.setFont(font, "bold");
    doc.setFontSize(7.5);
    doc.text("SIXTH STATE FINANCE COMMISSION", margin + 23, 21);
    let titleSize = 17;
    let titleLines: string[];
    do {
      doc.setFont(font, "bold");
      doc.setFontSize(titleSize);
      titleLines = doc.splitTextToSize(text(options.title), contentWidth - 66);
      titleSize -= 1;
    } while (titleLines.length > 2 && titleSize > 9);
    doc.text(titleLines, margin + 23, 30);
    doc.setFont(font, "normal");
    doc.setFontSize(9);
    doc.text(`${text(options.levelLabel)} ${options.language === "hi" ? "तथ्यपत्र" : "factsheet"}`, margin + 23, 44);
    if (view) pill(viewLabel, width - margin - 5, 17);
    doc.setFontSize(7);
    doc.setTextColor(100, 91, 82);
    doc.text(`${options.language === "hi" ? "तैयार किया गया" : "Generated"} ${new Date().toLocaleDateString("en-IN")}`, width - margin - 5, 48, { align: "right" });
  };

  let cursorY = 58;
  let activeSection: SectionContext | undefined;
  const headingText = (context: SectionContext) => [context.group, categoryHeading(context.section.category, context.sourceTables, options.language)].filter(Boolean).join(" / ");
  const headingHeight = (context: SectionContext) => Math.max(12, textHeight(headingText(context), contentWidth - 22, 10, true) + 8);
  const drawSectionHeading = (context: SectionContext) => {
    const sectionHeight = headingHeight(context);
    doc.setFillColor(...mixColor(context.color, CREAM, 0.1));
    doc.roundedRect(margin, cursorY, contentWidth, sectionHeight, 4, 4, "F");
    drawIconBadge(context.section.categories[0], context.color, margin + 3, cursorY + (sectionHeight - 7) / 2);
    doc.setTextColor(...palette.text);
    write(headingText(context), margin + 13, cursorY + 5, contentWidth - 18, 10, true);
    cursorY += sectionHeight + 3;
  };
  const newPage = () => {
    doc.addPage();
    header(true);
    cursorY = 32;
    if (activeSection) drawSectionHeading(activeSection);
  };
  const reserve = (space: number) => {
    if (cursorY + space > bottom) newPage();
  };
  const drawSubheading = (label: string, color: Color, category: Cat, followingSpace: number) => {
    const sectionHeight = subheadingHeight(label);
    const lineHeight = sectionHeight - 2;
    reserve(sectionHeight + followingSpace);
    doc.setFillColor(...mixColor(color, CREAM, 0.16));
    doc.setDrawColor(...mixColor(color, CREAM, 0.3));
    doc.roundedRect(margin, cursorY, contentWidth, lineHeight, 3, 3, "FD");
    drawIconBadge(category, color, margin + 2, cursorY + (lineHeight - 6) / 2, 6);
    doc.setTextColor(...palette.text);
    write(label, margin + 11, cursorY + 4.5, contentWidth - 14, 8.5, true);
    cursorY += sectionHeight;
  };
  const subheadingHeight = (label: string) => Math.max(8, textHeight(label, contentWidth - 17, 8.5, true) + 4) + 2;

  const valueCardHeight = (card: ValueCard, cardWidth: number) => {
    const titleHeight = textHeight(card.label, cardWidth - 15, 8.5, true);
    const detailHeight = card.detail ? textHeight(card.detail, cardWidth - 8, 7) + 2 : 0;
    const unitHeight = card.unit && card.unit !== "Number" && card.unit !== "%" ? textHeight(card.unit, cardWidth - 8, 7) + 2 : 0;
    const rowsHeight = card.values.reduce((total, row) => {
      const leftWidth = row.period ? 25 : 0;
      const periodHeight = row.period ? textHeight(row.period, leftWidth, 7) : 0;
      const valueHeight = textHeight(row.display, cardWidth - leftWidth - 12, 8, true);
      return total + Math.max(7, periodHeight, valueHeight) + 4;
    }, 0);
    const shareHeight = card.share ? textHeight(card.share, cardWidth - 8, 7) + 3 : 0;
    return Math.max(28, titleHeight + detailHeight + unitHeight + rowsHeight + shareHeight + 15);
  };
  const valueCardsRowHeight = (cards: ValueCard[]) => {
    if (!cards.length) return 0;
    const cardWidth = (contentWidth - 4) / 2;
    return Math.max(...cards.slice(0, 2).map((card) => valueCardHeight(card, cardWidth))) + 3;
  };
  const drawValueCard = (card: ValueCard, x: number, y: number, cardWidth: number, cardHeight: number) => {
    drawCardShell(x, y, cardWidth, cardHeight, card.color);
    drawIconBadge(card.category, card.color, x + 3, y + 3);
    doc.setTextColor(...palette.text);
    const titleHeight = write(card.label, x + 12, y + 6, cardWidth - 15, 8.5, true);
    let valueY = y + 8 + titleHeight;
    if (card.detail) {
      valueY += write(card.detail, x + 3, valueY, cardWidth - 8, 7) + 2;
    }
    if (card.unit && card.unit !== "Number" && card.unit !== "%") {
      doc.setTextColor(...card.color);
      valueY += write(card.unit, x + 3, valueY, cardWidth - 8, 7, true) + 2;
    }
    for (const row of card.values) {
      const leftWidth = row.period ? 25 : 0;
      const valueHeight = textHeight(row.display, cardWidth - leftWidth - 12, 8, true);
      const periodHeight = row.period ? textHeight(row.period, leftWidth, 7) : 0;
      const rowHeight = Math.max(7, valueHeight, periodHeight) + 3;
      const rowColor: Color = row.tone === "yes" ? [220, 252, 231] : row.tone === "no" ? [255, 228, 230] : mixColor(card.color, CREAM, 0.06);
      doc.setFillColor(...rowColor);
      doc.setDrawColor(...mixColor(card.color, CREAM, 0.18));
      doc.roundedRect(x + 3, valueY, cardWidth - 6, rowHeight, 2, 2, "FD");
      doc.setTextColor(...palette.text);
      if (row.period) write(row.period, x + 5, valueY + 3, leftWidth - 2, 7);
      write(row.display, x + 5 + leftWidth, valueY + 3, cardWidth - leftWidth - 12, 8, true, "right");
      valueY += rowHeight + 1;
    }
    if (card.share) {
      doc.setTextColor(...card.color);
      write(card.share, x + 3, valueY + 2, cardWidth - 8, 7, true);
    }
  };
  const drawValueCards = (cards: ValueCard[]) => {
    const gap = 4;
    const cardWidth = (contentWidth - gap) / 2;
    for (let index = 0; index < cards.length; index += 2) {
      const row = cards.slice(index, index + 2);
      const cardHeight = Math.max(...row.map((card) => valueCardHeight(card, cardWidth)));
      reserve(cardHeight + 3);
      row.forEach((card, column) => drawValueCard(card, margin + column * (cardWidth + gap), cursorY, cardWidth, cardHeight));
      cursorY += cardHeight + 3;
    }
  };

  const populationHeight = (card: CardModel, cardWidth: number) => {
    const title = textHeight(card.label, cardWidth - 15, 8.5, true);
    const total = textHeight(text(formatFactValue(card.display, card.unit)), cardWidth - 10, 10, true);
    const partWidth = (cardWidth - 12) / 2;
    const part = (value: string, share?: number) => textHeight(text(formatFactValue(value, card.unit)), partWidth - 6, 8, true)
      + textHeight(share === undefined ? text("Share unavailable") : `${share.toFixed(0)}% ${text("of total")}`, partWidth - 6, 6.5) + 9;
    const parts = card.population!;
    return title + (card.period ? textHeight(card.period, cardWidth - 10, 7) + 2 : 0) + total + Math.max(part(parts.male, parts.maleShare), part(parts.female, parts.femaleShare)) + 27;
  };
  const drawPopulationCard = (card: CardModel, category: Cat, color: Color, x: number, y: number, cardWidth: number, cardHeight: number) => {
    drawCardShell(x, y, cardWidth, cardHeight, color);
    drawIconBadge(category, color, x + 3, y + 3);
    doc.setTextColor(...palette.text);
    const titleHeight = write(card.label, x + 12, y + 6, cardWidth - 15, 8.5, true);
    let cursor = y + 8 + titleHeight;
    if (card.period) cursor += write(card.period, x + 3, cursor, cardWidth - 8, 7) + 2;
    const totalText = text(formatFactValue(card.display, card.unit));
    const totalHeight = Math.max(10, textHeight(totalText, cardWidth - 10, 10, true) + 5);
    doc.setFillColor(...mixColor(color, CREAM, 0.06));
    doc.setDrawColor(...mixColor(color, CREAM, 0.18));
    doc.roundedRect(x + 3, cursor, cardWidth - 6, totalHeight, 2, 2, "FD");
    doc.setTextColor(...palette.text);
    write(`${text("Total")}: ${totalText}`, x + 5, cursor + 4, cardWidth - 10, 9, true);
    cursor += totalHeight + 2;
    const parts = [
      { label: "Male", value: card.population!.male, share: card.population!.maleShare, color: [219, 234, 254] as Color, ink: [30, 64, 175] as Color },
      { label: "Female", value: card.population!.female, share: card.population!.femaleShare, color: [252, 231, 243] as Color, ink: [157, 23, 77] as Color },
    ];
    const gap = 3, partWidth = (cardWidth - 6 - gap) / 2;
    parts.forEach((part, index) => {
      const px = x + 3 + index * (partWidth + gap);
      const share = part.share === undefined ? text("Share unavailable") : `${part.share.toFixed(0)}% ${text("of total")}`;
      const panelHeight = cardHeight - (cursor - y) - 3;
      doc.setFillColor(...part.color);
      doc.setDrawColor(...mixColor(part.color, CREAM, 0.3));
      doc.roundedRect(px, cursor, partWidth, panelHeight, 2, 2, "FD");
      doc.setTextColor(...part.ink);
      write(text(part.label), px + 3, cursor + 4, partWidth - 6, 7, true);
      write(text(formatFactValue(part.value, card.unit)), px + 3, cursor + 9, partWidth - 6, 8, true);
      write(share, px + 3, cursor + panelHeight - 3, partWidth - 6, 6.5);
    });
  };
  const drawGroups = (section: CategorySection, color: Color, sectionHeading: string) => {
    for (const [groupIndex, group] of section.groups.entries()) {
      const category = section.categories[0];
      const cards = group.population
        ? []
        : group.cards.map((card, index) => modelCard(card, category, parseColor(colors[(groupIndex + index) % colors.length]), text));
      const cardWidth = (contentWidth - 4) / 2;
      const nextRowHeight = group.population
        ? Math.max(...group.cards.slice(0, 2).map((card) => card.population ? populationHeight(card, cardWidth) : valueCardHeight(modelCard(card, category, color, text), cardWidth))) + 3
        : valueCardsRowHeight(cards);
      if (group.title && !sectionHeading.toLocaleLowerCase().includes(group.title.toLocaleLowerCase())) {
        drawSubheading(group.title, color, category, nextRowHeight);
      }
      if (group.population) {
        const cards = group.cards;
        const gap = 4, cardWidth = (contentWidth - gap) / 2;
        for (let index = 0; index < cards.length; index += 2) {
          const row = cards.slice(index, index + 2);
          const cardHeight = Math.max(...row.map((card) => card.population ? populationHeight(card, cardWidth) : valueCardHeight(modelCard(card, category, color, text), cardWidth)));
          reserve(cardHeight + 3);
          row.forEach((card, column) => {
            const x = margin + column * (cardWidth + gap);
            if (card.population) drawPopulationCard(card, category, color, x, cursorY, cardWidth, cardHeight);
            else drawValueCard(modelCard(card, category, color, text), x, cursorY, cardWidth, cardHeight);
          });
          cursorY += cardHeight + 3;
        }
      } else {
        drawValueCards(cards);
      }
    }
  };

  const drawComparisonCard = (comparison: FinanceComparison, category: Cat, color: Color, x: number, y: number, cardWidth: number, cardHeight: number) => {
    const financial = comparison.cards[0];
    const receivedUsed = !!comparison.kind && comparison.income?.title !== "Income";
    const labels = receivedUsed ? ["Received", "Used"] : ["Income", "Spending"];
    const units = [comparison.income?.unit ?? "", comparison.spending?.unit ?? ""];
    const cells = [financial.income, financial.spending];
    const percentLabel = receivedUsed ? "Used as % of received" : "Spending as % of income";
    drawCardShell(x, y, cardWidth, cardHeight, color);
    drawIconBadge(category, color, x + 3, y + 3);
    doc.setTextColor(...palette.text);
    const title = `${comparison.title} · ${financial.period}`;
    const titleHeight = write(title, x + 12, y + 6, cardWidth - 15, 8.5, true);
    const cursor = y + 8 + titleHeight + 2;
    const gap = 3, half = (cardWidth - 6 - gap) / 2;
    const ratioHeight = 8;
    const ratioY = y + cardHeight - ratioHeight - 3;
    const panelHeight = ratioY - cursor - 2;
    cells.forEach((cell, index) => {
      const accent: Color = index === 0 ? [5, 150, 105] : [234, 88, 12];
      const fill = mixColor(accent, CREAM, 0.1);
      const px = x + 3 + index * (half + gap);
      doc.setFillColor(...fill);
      doc.setDrawColor(...mixColor(accent, CREAM, 0.28));
      doc.roundedRect(px, cursor, half, panelHeight, 2, 2, "FD");
      doc.setTextColor(...accent);
      write(text(labels[index]), px + 3, cursor + 4, half - 6, 7, true);
      doc.setTextColor(...palette.text);
      const value = cell ? text(formatFactValue(cell.display, units[index])) : text("Not reported");
      const unit = units[index] && units[index] !== "Number" && units[index] !== "%" ? ` ${text(units[index])}` : "";
      write(`${value}${unit}${formatChange(cell?.change)}`, px + 3, cursor + 9, half - 6, 8, true);
    });
    doc.setFillColor(237, 233, 254);
    doc.setDrawColor(221, 214, 254);
    doc.roundedRect(x + 3, ratioY, cardWidth - 6, ratioHeight, 2, 2, "FD");
    doc.setTextColor(91, 33, 182);
    const percentage = financial.percentage === undefined ? text("Unavailable") : `${financial.percentage.toFixed(1)}%`;
    write(`${text(percentLabel)}: ${percentage}`, x + 5, ratioY + 5, cardWidth - 10, 7, true);
  };
  const comparisonHeight = (comparison: FinanceComparison, cardWidth: number) => {
    const financial = comparison.cards[0];
    const title = `${comparison.title} · ${financial.period}`;
    const textWidth = (cardWidth - 12) / 2;
    const amountHeight = [financial.income, financial.spending].map((cell, index) => {
      const unit = index === 0 ? comparison.income?.unit : comparison.spending?.unit;
      const value = cell ? formatFactValue(cell.display, unit ?? "") : "Not reported";
      const suffix = unit && unit !== "Number" && unit !== "%" ? ` ${unit}` : "";
      return textHeight(value + suffix + formatChange(cell?.change), textWidth, 8, true);
    });
    const titleHeight = textHeight(title, cardWidth - 15, 8.5, true);
    const contentY = 10 + titleHeight;
    const amountPanelHeight = Math.max(17, 9 + Math.max(...amountHeight));
    return contentY + amountPanelHeight + 2 + 8 + 3;
  };
  const firstSectionContentHeight = (context: SectionContext) => {
    const { section } = context;
    if (section.groups.length) {
      const group = section.groups[0];
      let rowHeight: number;
      if (group.population) {
        const cardWidth = (contentWidth - 4) / 2;
        rowHeight = Math.max(...group.cards.slice(0, 2).map((card) =>
          card.population ? populationHeight(card, cardWidth) : valueCardHeight(modelCard(card, section.categories[0], context.color, text), cardWidth),
        )) + 3;
      } else {
        rowHeight = valueCardsRowHeight(group.cards.map((card, index) => modelCard(
          card,
          section.categories[0],
          parseColor(colors[index % colors.length]),
          text,
        )));
      }
      const repeatedTitle = group.title && headingText(context).toLocaleLowerCase().includes(group.title.toLocaleLowerCase());
      return rowHeight + (group.title && !repeatedTitle ? subheadingHeight(group.title) : 0);
    }
    if (section.yearTables.length) {
      const table = section.yearTables[0];
      const cards = tableCards(table, section.categories[0], context.color, text);
      return valueCardsRowHeight(cards) + (table.title ? subheadingHeight(`${table.title} · ${table.unit}`) : 0);
    }
    if (section.comparisons.length) {
      const comparison = section.comparisons[0];
      const cardWidth = (contentWidth - 4) / 2;
      return (comparison.cards.length ? comparisonHeight(comparison, cardWidth) : 24) + 3;
    }
    if (section.answerTables.length) {
      const table = section.answerTables[0];
      const cards = answerCards(table, section.categories[0], context.color, text);
      return valueCardsRowHeight(cards) + subheadingHeight(table.title);
    }
    return 24;
  };

  const drawComparisons = (section: CategorySection, color: Color) => {
    const printedReasons = new Set<string>();
    for (const comparison of section.comparisons) {
      const reason = comparison.cards[0]?.unavailableReason;
      const sharedReason = reason && comparison.cards.every((card) => card.unavailableReason === reason) ? reason : undefined;
      const perYear = comparisonCards(comparison, section.categories[0], color);
      const gap = 4, cardWidth = (contentWidth - gap) / 2;
      for (let index = 0; index < perYear.length; index += 2) {
        const row = perYear.slice(index, index + 2);
        const cardHeight = Math.max(...row.map(({ comparison: item }) => comparisonHeight(item, cardWidth)));
        reserve(cardHeight + 3);
        row.forEach((item, column) => drawComparisonCard(item.comparison, item.category, item.color, margin + column * (cardWidth + gap), cursorY, cardWidth, cardHeight));
        cursorY += cardHeight + 3;
      }
      if (sharedReason && !printedReasons.has(sharedReason)) {
        printedReasons.add(sharedReason);
        const reasonHeight = textHeight(sharedReason, contentWidth - 8, 7) + 4;
        reserve(reasonHeight + 2);
        doc.setTextColor(...palette.text);
        cursorY += write(sharedReason, margin + 3, cursorY + 3, contentWidth - 8, 7) + 3;
      }
      for (const card of comparison.cards) {
        const reasonKey = card.unavailableReason ? `${card.period}: ${card.unavailableReason}` : "";
        if (card.unavailableReason && card.unavailableReason !== sharedReason && !printedReasons.has(reasonKey)) {
          printedReasons.add(reasonKey);
          const reasonHeight = textHeight(reasonKey, contentWidth - 8, 7) + 4;
          reserve(reasonHeight + 2);
          doc.setTextColor(...palette.text);
          cursorY += write(reasonKey, margin + 3, cursorY + 3, contentWidth - 8, 7) + 3;
        }
      }
    }
  };

  doc.setProperties({ title: `${options.title} - ${options.levelLabel} factsheet`, creator: "SFC Dashboard" });
  header(false);
  doc.setTextColor(100, 91, 82);
  cursorY += write(options.language === "hi"
    ? "अनुपलब्ध का अर्थ शून्य नहीं है। [n/N] रिपोर्टिंग कवरेज दिखाता है।"
    : "Missing is not zero. [n/N] shows reporting coverage.", margin, cursorY, contentWidth, 7) + 6;

  const allSources = new Set<string>();
  for (const part of byBodyType(options.tables)) {
    const sections = buildSections(part.tables, options.counts);
    const presentation = buildPresentation(part.tables, options.counts);
    const colorsForSections = getLevel(options.levelSlug)?.theme?.colors ?? DEFAULT_COLORS;
    for (const metric of presentation.sourceMetrics) if (metric.source) allSources.add(metric.source);
    for (const [index, section] of sections.entries()) {
      const sourceTables = part.tables.filter((table) => section.categories.includes(table.cat));
      const context: SectionContext = {
        section,
        group: part.group,
        sourceTables,
        color: parseColor(colorsForSections[index % colorsForSections.length]),
      };
      const currentHeadingHeight = headingHeight(context);
      if (cursorY + currentHeadingHeight + firstSectionContentHeight(context) > bottom) {
        activeSection = undefined;
        newPage();
      }
      activeSection = context;
      drawSectionHeading(context);
      drawGroups(section, context.color, headingText(context));
      if (section.yearTables.length) {
        for (const table of section.yearTables) {
          const cards = tableCards(table, section.categories[0], context.color, text);
          if (table.title) drawSubheading(`${table.title} · ${table.unit}`, context.color, section.categories[0], valueCardsRowHeight(cards));
          drawValueCards(cards);
        }
      }
      drawComparisons(section, context.color);
      if (section.answerTables.length) {
        for (const table of section.answerTables) {
          const cards = answerCards(table, section.categories[0], context.color, text);
          drawSubheading(table.title, context.color, section.categories[0], valueCardsRowHeight(cards));
          drawValueCards(cards);
        }
      }

      const represented = sectionMetricIds(section);
      const financialSection = ["Income & Spending", "Revenue & Receipts", "Expenditure & Utilisation", "Grants (SFC / CFC)", "Government Schemes"].includes(section.category);
      if (financialSection) {
        const details = presentation.metrics.filter((metric) => section.categories.includes(metric.category)
          && metric.annual
          && !represented.has(metric.id)
          && !represented.has(metric.indicatorId));
        const filtered = details.filter((metric) => {
          if (section.category !== "Grants (SFC / CFC)") return true;
          const baseTable = metric.indicatorId.slice(0, metric.indicatorId.lastIndexOf(":"));
          const comparedTable = section.comparisons.some((comparison) => comparison.id.startsWith(`${baseTable}:`));
          const aggregate = /^(?:grand total|total(?:\s*\(.*\))?|amount received|funds received|(?:SFC|CFC) received\b|total expenditure\b)/i.test(metric.label.trim());
          return !(comparedTable && aggregate);
        });
        if (filtered.length) {
          const cards = filtered.flatMap((metric, metricIndex) => metricCard(
            metric,
            parseColor(colorsForSections[(index + metricIndex) % colorsForSections.length]),
            text,
          ));
          drawSubheading(text("Financial breakdown"), context.color, section.categories[0], valueCardsRowHeight(cards));
          drawValueCards(cards);
        }
      }
      activeSection = undefined;
    }
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setDrawColor(...palette.primary);
    doc.setLineWidth(0.3);
    doc.line(margin, height - 14, width - margin, height - 14);
    doc.setFont(font, "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(110, 100, 91);
    const footer = demo ? "Demo data: illustrative only, not reported figures" : "Reported submissions only";
    doc.text(`${text(footer)} | ${page} / ${pages}`, margin, height - 9);
  }
  doc.setProperties({
    subject: [...allSources].join("; "),
    keywords: options.tables.flatMap((table) => table.rows.map((row) => {
      if (typeof row === "string") return "";
      return row[2] && row[3] ? `${row[0]} = ${row[2]} / ${row[3]} x 100` : "";
    })).filter(Boolean).join("; "),
  });
  return doc;
}
