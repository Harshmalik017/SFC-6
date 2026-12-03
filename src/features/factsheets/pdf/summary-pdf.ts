import { jsPDF } from "jspdf";
import { buildPresentation, chartGeometry, donutSlices, latestObservation, metricCardTitle, SERIES_COLORS, type SummaryPanel } from "../presentation";
import { formatFactValue } from "../model";
import { installIndicText } from "./pdf-indic-text";
import { drawFactsheetCategoryIcon, drawFactsheetIcon, palettes, type FactsheetPdfOptions } from "./factsheet-pdf";
import { amountForDisplay, displayUnit, formatAmount } from "@/lib/domain/currency";
import { categoryHeading } from "../headings";
import { factsheetTranslator } from "../language";

export function createSummaryPdf(options: FactsheetPdfOptions) {
  const localize = factsheetTranslator(options.tables, options.language);
  const text = (value: string) => localize(value).replace(/₹/g, "INR ").replace(/[–—−]/g, "-");
  const summary = buildPresentation(options.tables, options.counts, true);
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
  const width = doc.internal.pageSize.getWidth();
  const margin = 12;
  const contentWidth = width - margin * 2;
  doc.setProperties({ title: `${options.title} - ${options.levelLabel} factsheet`, creator: "SFC Dashboard" });
  const textHeight = (value: string, maxWidth: number, size = 9, bold = false) => {
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    return doc.splitTextToSize(text(value), maxWidth).length * size * 0.353 * 1.15;
  };
  const write = (value: string, x: number, y: number, maxWidth: number, size = 9, maxLines = Infinity, bold = false) => {
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    const lines: string[] = doc.splitTextToSize(text(value), maxWidth);
    if (lines.length > maxLines) throw new Error("This factsheet label exceeds its allocated space. No text has been clipped.");
    doc.text(lines, x, y);
    return lines.length * size * 0.353 * 1.15;
  };
  // A cream card with the level's hierarchy-colored accent strip, matching the website's gradient top bar on indicator cards.
  const card = (x: number, y: number, cardWidth: number, cardHeight: number) => {
    doc.setFillColor("#fffaf0");
    doc.setDrawColor("#e6d9c4");
    doc.roundedRect(x, y, cardWidth, cardHeight, 2, 2, "FD");
    doc.setFillColor(...palette.primary);
    doc.roundedRect(x + 0.6, y + 0.6, cardWidth - 1.2, 1.6, 0.8, 0.8, "F");
  };
  const pill = (value: string, view: "rural" | "urban", x: number, y: number) => {
    doc.setFont(font, "bold");
    doc.setFontSize(8);
    const label = localize(value);
    const pillWidth = doc.getTextWidth(label) + 15;
    doc.setFillColor(...palette.primary);
    doc.roundedRect(x - pillWidth, y, pillWidth, 8, 4, 4, "F");
    drawFactsheetIcon(doc, view, x - pillWidth + 3, y + 2, 4, [255, 255, 255]);
    doc.setTextColor(255, 255, 255);
    doc.text(label, x - pillWidth + 9, y + 5.3);
  };
  const chart = (panel: SummaryPanel, x: number, y: number, chartWidth: number) => {
    if (panel.kind === "donut") {
      const cx = x + chartWidth / 2, cy = y + 13, radius = 12;
      for (const [index, slice] of donutSlices(panel).entries()) {
        if (slice.percentage <= 0) continue;
        const steps = Math.max(2, Math.ceil((slice.end - slice.start) * 12));
        const points = Array.from({ length: steps + 1 }, (_, step) => {
          const angle = slice.start + (slice.end - slice.start) * step / steps;
          return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
        });
        const segments: [number, number][] = [[points[0].x - cx, points[0].y - cy], ...points.slice(1).map((point, pointIndex): [number, number] => [point.x - points[pointIndex].x, point.y - points[pointIndex].y])];
        doc.setFillColor(SERIES_COLORS[index % 4]);
        doc.lines(segments, cx, cy, [1, 1], "F", true);
      }
      doc.setFillColor("#fffaf0"); doc.circle(cx, cy, 5, "F");
      doc.setTextColor(...palette.text); doc.setFont(font, "normal"); doc.setFontSize(8);
      doc.text(panel.years[0], cx, cy + 1, { align: "center" });
      return;
    }
    const geometry = chartGeometry(panel);
    const px = (value: number) => x + value / 390 * chartWidth;
    const py = (value: number) => y + value / 146 * 27;
    for (const fraction of [0, 0.5, 1]) {
      const value = geometry.low + fraction * (geometry.high - geometry.low), ordinate = py(geometry.y(value));
      doc.setDrawColor("#d6cbb9"); doc.setLineWidth(0.15);
      doc.line(px(48), ordinate, px(364), ordinate);
      doc.setTextColor(...palette.text); doc.setFont(font, "normal"); doc.setFontSize(8);
      const amount = amountForDisplay(value, panel.unit, panel.category);
      doc.text(amount.toLocaleString("en-IN", { maximumFractionDigits: 2 }), px(43), ordinate + 0.8, { align: "right" });
    }
    if (panel.years.length > 8) throw new Error("This reporting range needs a wider chart to keep every year readable. No years have been removed from the export.");
    panel.years.forEach((year, index) => {
      doc.setFontSize(8);
      doc.text(year, px(geometry.x(index)), py(132 + (panel.years.length > 5 ? index % 2 * 12 : 0)), { align: "center" });
    });
    panel.metrics.forEach((metric, series) => {
      doc.setDrawColor(SERIES_COLORS[series % 4]); doc.setFillColor(SERIES_COLORS[series % 4]); doc.setLineWidth(0.4);
      doc.setLineDashPattern(series % 2 ? [1.5, 0.8] : [], 0);
      let previous: { x: number; y: number } | undefined;
      for (let index = 0; index < panel.years.length; index++) {
        const value = metric.observations.find((item) => item.period === panel.years[index])?.value;
        if (value === undefined) { previous = undefined; continue; }
        const point = { x: px(geometry.x(index)), y: py(geometry.y(value)) };
        if (panel.kind === "bar") {
          const barWidth = Math.min(12, 240 / Math.max(1, panel.years.length * panel.metrics.length));
          const left = point.x + (series - panel.metrics.length / 2) * barWidth / 390 * chartWidth;
          doc.rect(left, Math.min(point.y, py(geometry.y(0))), (barWidth - 1) / 390 * chartWidth, Math.abs(point.y - py(geometry.y(0))), "F");
        } else {
          if (previous) doc.line(previous.x, previous.y, point.x, point.y);
          if (series % 2) doc.rect(point.x - 0.55, point.y - 0.55, 1.1, 1.1, "F");
          else doc.circle(point.x, point.y, 0.65, "F");
        }
        previous = point;
      }
      doc.setLineDashPattern([], 0);
    });
  };
  const panelTitle = (panel: SummaryPanel) => `${localize(panel.title)} (${localize(displayUnit(panel.unit, panel.category))})`;
  const panelValues = (panel: SummaryPanel) => panel.metrics.map((metric, index) => {
    const item = latestObservation(metric);
    const value = item ? `${localize(item.period)}: ${localize(formatFactValue(item.display, metric.unit, metric.category))}` : localize("No reported value");
    const share = panel.kind === "donut" ? ` (${donutSlices(panel)[index].percentage.toFixed(1)}%)` : "";
    return `${panel.chart ? `${index + 1}. ` : ""}${localize(metric.label)} - ${value}${share}${panel.unit === "Source units" ? ` ${localize(displayUnit(metric.unit, metric.category))}` : ""}`;
  });
  const panelHeight = (panel: SummaryPanel) => Math.max(50, 18 + textHeight(panelTitle(panel), 80, 9, true)
    + (panel.chart ? 28 : 0) + panelValues(panel).reduce((sum, value) => sum + textHeight(value, 86) + 1, 0));
  const drawPanel = (panel: SummaryPanel, x: number, y: number, height: number) => {
    card(x, y, 92, height);
    doc.setTextColor(...palette.primary);
    drawFactsheetCategoryIcon(doc, panel.category, x + 3, y + 4, 4, palette.primary);
    const headingHeight = write(panelTitle(panel), x + 9, y + 7, 80, 9, Infinity, true);
    let cursor = y + 8 + headingHeight;
    if (panel.chart) {
      chart(panel, x + 2, cursor, 88);
      cursor += 28;
    }
    for (const [index, value] of panelValues(panel).entries()) {
      if (panel.chart) doc.setTextColor(SERIES_COLORS[index % 4]); else doc.setTextColor(...palette.text);
      cursor += write(value, x + 3, cursor, 86);
      cursor += 1;
    }
  };
  const view = options.levelSlug === "nagar-nikay" ? "urban" : options.view;

  // Hierarchy-colored hero header, matching the website's gradient identity banner.
  doc.setFillColor(...palette.light);
  doc.roundedRect(margin, 13, contentWidth, 40, 5, 5, "F");
  doc.setFillColor(...palette.primary);
  doc.roundedRect(margin + 5, 23, 14, 14, 4, 4, "F");
  drawFactsheetIcon(doc, "location", margin + 8, 26, 8, [255, 255, 255]);
  doc.setTextColor(...palette.primary);
  write("SIXTH STATE FINANCE COMMISSION", margin + 23, 21, contentWidth - 66, 7.5, 1, true);
  doc.setTextColor(...palette.text);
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
  doc.text(`${localize(options.levelLabel)} ${options.language === "hi" ? "तथ्यपत्र" : "factsheet"} | ${summary.years.join(", ")}`, margin + 23, 44);
  if (view) pill(view === "urban" ? "Urban" : "Rural", view, width - margin - 5, 17);
  doc.setFontSize(7);
  doc.setTextColor(100, 91, 82);
  doc.text(`${options.language === "hi" ? "तैयार किया गया" : "Generated"} ${new Date().toLocaleDateString("en-IN")}`, width - margin - 5, 48, { align: "right" });

  const cardValue = (metric: typeof summary.cards[number]) => {
    const item = latestObservation(metric);
    return `${localize(formatAmount(item?.display ?? "-", metric.unit, metric.category))} ${localize(displayUnit(metric.unit, metric.category))} | ${localize(item?.period ?? "")}`;
  };
  let cursorY = 58;
  for (let index = 0; index < summary.cards.length; index += 3) {
    const row = summary.cards.slice(index, index + 3);
    const height = Math.max(...row.map((metric) => 12 + textHeight(metricCardTitle(metric), 56, 9, true) + textHeight(cardValue(metric), 56)));
    row.forEach((metric, column) => {
      const x = margin + column * 63;
      card(x, cursorY, 60, height); doc.setTextColor(...palette.primary);
      const titleHeight = write(metricCardTitle(metric), x + 2, cursorY + 6, 56, 9, Infinity, true);
      doc.setTextColor(...palette.text);
      write(cardValue(metric), x + 2, cursorY + 8 + titleHeight, 56);
    });
    cursorY += height + 3;
  }
  doc.setTextColor(...palette.text);
  cursorY += write(options.language === "hi"
    ? `${summary.represented}/${summary.total} तथ्यपत्र सूचक शामिल हैं। अनुपलब्ध का अर्थ शून्य नहीं है। [n/N] = रिपोर्टिंग कवरेज।`
    : `${summary.represented}/${summary.total} factsheet indicators included. Missing is not zero. [n/N] = reporting coverage.`, margin, cursorY + 2, contentWidth, 8) + 8;
  for (const category of [...new Set(summary.panels.map((panel) => panel.category))]) {
    const panels = summary.panels.filter((panel) => panel.category === category);
    const heading = categoryHeading(category, options.tables, options.language);
    const headingHeight = textHeight(heading, contentWidth - 10, 10, true) + 7;
    const drawHeading = () => {
      doc.setFillColor(...palette.light);
      doc.roundedRect(margin, cursorY, contentWidth, headingHeight, 2, 2, "F");
      doc.setTextColor(...palette.primary);
      write(heading, margin + 4, cursorY + 5, contentWidth - 10, 10, Infinity, true);
      cursorY += headingHeight + 3;
    };
    for (let index = 0; index < panels.length; index += 2) {
      const row = panels.slice(index, index + 2);
      const height = Math.max(...row.map(panelHeight));
      if (height + headingHeight + 3 > 244) throw new Error(`The "${panels[index].title}" panel is too tall for one readable A4 page.`);
      if (cursorY + height + (index === 0 ? headingHeight + 3 : 0) > 274) {
        doc.addPage(); cursorY = 30; drawHeading();
      } else if (index === 0) drawHeading();
      row.forEach((panel, column) => drawPanel(panel, margin + column * 94, cursorY, height));
      cursorY += height + 4;
    }
  }
  const sources = [...new Set(summary.panels.flatMap((panel) => panel.metrics.map((metric) => metric.source).filter(Boolean)))];
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    if (page > 1) {
      doc.setFillColor(...palette.light);
      doc.roundedRect(margin, 13, contentWidth, 13, 3, 3, "F");
      drawFactsheetIcon(doc, "location", margin + 3, 16, 5, palette.primary);
      doc.setTextColor(...palette.text);
      write(`${options.title} | ${options.levelLabel}${view ? ` | ${view}` : ""}`, margin + 11, 19, contentWidth - 48, 9, 2, true);
      if (view) pill(view === "urban" ? "Urban" : "Rural", view, width - margin - 3, 15.5);
    }
    doc.setDrawColor(...palette.primary); doc.setLineWidth(0.3);
    doc.line(margin, 280, width - margin, 280);
    doc.setTextColor(110, 100, 91); doc.setFont(font, "normal"); doc.setFontSize(7.5);
    doc.text(`${localize(demo ? "Demo data: illustrative only, not reported figures" : "Reported submissions only")} | ${page} / ${pages}`, margin, 285);
  }
  // Keep provenance in metadata without repeating source references on printed pages.
  doc.setProperties({ subject: sources.join("; "), keywords: options.tables.flatMap((table) => table.rows.map((row) => {
    if (typeof row === "string") return "";
    return row[2] && row[3] ? `${row[0]} = ${row[2]} / ${row[3]} x 100` : "";
  })).filter(Boolean).join("; ") });
  return doc;
}
