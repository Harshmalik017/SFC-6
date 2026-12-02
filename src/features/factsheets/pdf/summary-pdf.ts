import { jsPDF } from "jspdf";
import { buildPresentation, chartGeometry, compactNumber, donutSlices, latestObservation, metricCardTitle, SERIES_COLORS, type SummaryPanel } from "../presentation";
import { formatFactValue } from "../model";
import { installIndicText } from "./pdf-indic-text";
import { drawFactsheetCategoryIcon, drawFactsheetIcon, palettes, type FactsheetPdfOptions } from "./factsheet-pdf";

const text = (value: string) => value.replace(/₹/g, "INR ").replace(/[–—−]/g, "-");

export function createSummaryPdf(options: FactsheetPdfOptions) {
  const summary = buildPresentation(options.tables, options.counts, true);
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
  const write = (value: string, x: number, y: number, maxWidth: number, size = 9, maxLines = 2, bold = false) => {
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    const lines: string[] = doc.splitTextToSize(text(value), maxWidth);
    if (lines.length > maxLines) throw new Error("This factsheet has labels or values too long for a readable four-page PDF. Review the source labels before exporting.");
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
    const pillWidth = doc.getTextWidth(value) + 15;
    doc.setFillColor(...palette.primary);
    doc.roundedRect(x - pillWidth, y, pillWidth, 8, 4, 4, "F");
    drawFactsheetIcon(doc, view, x - pillWidth + 3, y + 2, 4, [255, 255, 255]);
    doc.setTextColor(255, 255, 255);
    doc.text(value, x - pillWidth + 9, y + 5.3);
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
      doc.text(compactNumber(value), px(43), ordinate + 0.8, { align: "right" });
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
  const drawPanel = (panel: SummaryPanel, x: number, y: number) => {
    card(x, y, 92, 82);
    doc.setTextColor(...palette.primary);
    drawFactsheetCategoryIcon(doc, panel.category, x + 3, y + 4, 4, palette.primary);
    const headingHeight = write(`${panel.title} (${panel.unit})`, x + 9, y + 7, 80, 9, 3, true);
    let cursor = y + 8 + headingHeight;
    if (panel.chart) {
      chart(panel, x + 2, cursor, 88);
      cursor += 28;
    }
    for (let index = 0; index < panel.metrics.length; index++) {
      const metric = panel.metrics[index], item = latestObservation(metric);
      if (panel.chart) doc.setTextColor(SERIES_COLORS[index % 4]); else doc.setTextColor(...palette.text);
      const value = item ? `${item.period}: ${formatFactValue(item.display, metric.unit)}` : "No reported value";
      const share = panel.kind === "donut" ? ` (${donutSlices(panel)[index].percentage.toFixed(1)}%)` : "";
      cursor += write(`${panel.chart ? `${index + 1}. ` : ""}${metric.label} - ${value}${share}${panel.unit === "Source units" ? ` ${metric.unit}` : ""}`, x + 3, cursor, 86, 9, 3);
      cursor += 1;
    }
    if (cursor > y + 75) throw new Error(`The "${panel.title}" panel exceeds the readable PDF layout (${Math.ceil(cursor - y)} mm). No content has been clipped.`);
    doc.setTextColor(110, 100, 91);
    write([...new Set(panel.metrics.map((metric) => metric.source).filter(Boolean))].join("; ") || "Source reference periods; missing is not zero", x + 3, y + 78, 86, 7.5, 2);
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
  doc.text(`${options.levelLabel} factsheet | ${summary.years.join(", ")}`, margin + 23, 44);
  if (view) pill(view === "urban" ? "Urban" : "Rural", view, width - margin - 5, 17);
  doc.setFontSize(7);
  doc.setTextColor(100, 91, 82);
  doc.text(`Generated ${new Date().toLocaleDateString("en-IN")}`, width - margin - 5, 48, { align: "right" });

  summary.cards.forEach((metric, index) => {
    const x = margin + index % 3 * 63, y = 58 + Math.floor(index / 3) * 22;
    card(x, y, 60, 20); doc.setTextColor(...palette.primary);
    write(metricCardTitle(metric), x + 2, y + 6, 56, 9, 2, true);
    const item = latestObservation(metric);
    doc.setTextColor(...palette.text);
    write(`${item?.display ?? "-"} ${metric.unit} | ${item?.period ?? ""}`, x + 2, y + 16, 56, 9, 2);
  });
  doc.setTextColor(...palette.text);
  write(`${summary.represented}/${summary.total} indicators fit in this PDF. All indicators are visible on the website. Missing is not zero. [n/N] = reporting coverage.`, margin, 104, contentWidth, 8, 2);
  let index = 0;
  for (const panel of summary.panels) {
    if (index === 4 || (index > 4 && (index - 4) % 6 === 0)) doc.addPage();
    const local = index < 4 ? index : (index - 4) % 6;
    const start = index < 4 ? 111 : 24;
    drawPanel(panel, margin + local % 2 * 94, start + Math.floor(local / 2) * 84);
    index++;
  }
  // Source keys are shared between the panel footer and the compact source list.
  const sources = [...new Set(summary.panels.flatMap((panel) => panel.metrics.map((metric) => metric.source).filter(Boolean)))];
  const pages = doc.getNumberOfPages();
  if (pages > 4) throw new Error("The PDF exceeds the four-page factsheet limit.");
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
    doc.text(`Reported submissions only | ${page} / ${pages}`, margin, 285);
    doc.text("Source keys and full calculations: website indicator details", margin, 290);
  }
  // Include source/calculation provenance in searchable document metadata as well.
  doc.setProperties({ subject: sources.join("; "), keywords: options.tables.flatMap((table) => table.rows.map((row) => {
    if (typeof row === "string") return "";
    return row[2] && row[3] ? `${row[0]} = ${row[2]} / ${row[3]} x 100` : "";
  })).filter(Boolean).join("; ") });
  return doc;
}
