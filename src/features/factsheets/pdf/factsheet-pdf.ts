import { jsPDF } from "jspdf";
import { autoTable, type HookData } from "jspdf-autotable";
import { CATS, formatFactValue, nr, type Cat, type Tbl, type View } from "../model";
import type { Counts } from "@/lib/domain/numbers";
import { installIndicText } from "./pdf-indic-text";
import { displayUnit, unitForColumn } from "@/lib/domain/currency";
import { categoryHeading } from "../headings";
import type { PrapatraLanguage } from "@/lib/api/prapatra-types";

export type Color = [number, number, number];
export type Palette = { primary: Color; light: Color; text: Color };
export type FactsheetPdfOptions = {
  title: string;
  levelLabel: string;
  levelSlug: string;
  view?: View;
  tables: Tbl[];
  counts: Counts;
  fonts?: { regular: string; bold: string };
  language?: PrapatraLanguage;
};

export const palettes: Record<string, Palette> = {
  state: { primary: [234, 88, 12], light: [255, 247, 237], text: [124, 45, 18] },
  district: { primary: [190, 24, 54], light: [255, 241, 242], text: [136, 19, 55] },
  "jila-panchayat": { primary: [190, 24, 54], light: [255, 241, 242], text: [136, 19, 55] },
  block: { primary: [5, 120, 87], light: [236, 253, 245], text: [6, 78, 59] },
  "gram-panchayat": { primary: [2, 132, 199], light: [240, 249, 255], text: [7, 89, 133] },
  "nagar-nikay": { primary: [124, 58, 237], light: [250, 245, 255], text: [88, 28, 135] },
};

type Icon = "location" | "people" | "revenue" | "wallet" | "building" | "layers" | "tools" | "staff" | "scale" | "shield" | "rural" | "urban";
const categoryIcons: Record<Cat, Icon> = {
  "Demography & Profile": "people",
  "Revenue & Receipts": "revenue",
  "Expenditure & Utilisation": "wallet",
  "Key Percentages": "scale",
  "Grants (SFC / CFC)": "building",
  "Government Schemes": "layers",
  "Infrastructure & Services": "tools",
  "Human Resources": "staff",
  "Liabilities & Assets": "scale",
  Liabilities: "scale",
  Assets: "building",
  Dues: "revenue",
  "Audit & Governance": "shield",
};

const text = (value: string) => value
  .replace(/^Not loaded$/, "-")
  .replace(/₹/g, "INR ")
  .replace(/[–—−]/g, "-")
  .replace(/÷/g, "/")
  .replace(/×/g, "x")
  .replace(/✓/g, "Yes")
  .replace(/✗/g, "No");

// Draw vector icons directly so they remain sharp without web fonts or image requests.
export function drawFactsheetIcon(doc: jsPDF, name: Icon, x: number, y: number, size: number, color: Color) {
  icon(doc, name, x, y, size, color);
}
function icon(doc: jsPDF, name: Icon, x: number, y: number, size: number, color: Color) {
  doc.setDrawColor(...color);
  doc.setLineWidth(0.35);
  doc.setLineCap("round");
  doc.setLineJoin("round");
  const line = (a: number, b: number, c: number, d: number) =>
    doc.line(x + a * size, y + b * size, x + c * size, y + d * size);
  const circle = (a: number, b: number, r: number) => doc.circle(x + a * size, y + b * size, r * size, "S");
  const rect = (a: number, b: number, w: number, h: number) =>
    doc.roundedRect(x + a * size, y + b * size, w * size, h * size, size * 0.06, size * 0.06, "S");
  switch (name) {
    case "location":
      circle(0.5, 0.35, 0.25); circle(0.5, 0.35, 0.07);
      line(0.28, 0.48, 0.5, 0.9); line(0.72, 0.48, 0.5, 0.9);
      break;
    case "people":
    case "staff":
      circle(0.38, 0.28, 0.15); circle(0.77, 0.35, 0.11);
      line(0.1, 0.85, 0.1, 0.66); line(0.1, 0.66, 0.23, 0.53);
      line(0.23, 0.53, 0.53, 0.53); line(0.53, 0.53, 0.66, 0.66);
      line(0.66, 0.66, 0.66, 0.85); line(0.78, 0.57, 0.91, 0.67); line(0.91, 0.67, 0.91, 0.85);
      break;
    case "revenue":
      circle(0.5, 0.5, 0.4);
      line(0.3, 0.3, 0.7, 0.3); line(0.3, 0.43, 0.7, 0.43);
      line(0.55, 0.3, 0.61, 0.43); line(0.61, 0.43, 0.49, 0.56);
      line(0.49, 0.56, 0.32, 0.56); line(0.32, 0.56, 0.64, 0.77);
      break;
    case "wallet":
      rect(0.1, 0.25, 0.8, 0.6); rect(0.59, 0.43, 0.33, 0.22);
      line(0.13, 0.25, 0.72, 0.12); circle(0.7, 0.54, 0.025);
      break;
    case "building":
    case "urban":
      if (name === "building") {
        line(0.1, 0.3, 0.5, 0.08); line(0.5, 0.08, 0.9, 0.3); line(0.1, 0.3, 0.9, 0.3);
        for (const column of [0.25, 0.5, 0.75]) line(column, 0.4, column, 0.77);
        line(0.1, 0.9, 0.9, 0.9);
      } else {
        rect(0.15, 0.1, 0.55, 0.8); rect(0.7, 0.4, 0.2, 0.5);
        for (const row of [0.3, 0.5, 0.7]) line(0.3, row, 0.5, row);
      }
      break;
    case "layers":
      for (const row of [0.15, 0.4, 0.65]) {
        line(0.1, row + 0.1, 0.5, row + 0.3); line(0.5, row + 0.3, 0.9, row + 0.1);
      }
      line(0.1, 0.25, 0.5, 0.05); line(0.5, 0.05, 0.9, 0.25);
      break;
    case "tools":
      line(0.2, 0.15, 0.85, 0.8); line(0.15, 0.8, 0.8, 0.15);
      line(0.65, 0.1, 0.85, 0.1); line(0.85, 0.1, 0.9, 0.3);
      break;
    case "scale":
      line(0.5, 0.12, 0.5, 0.9); line(0.2, 0.25, 0.8, 0.25);
      for (const side of [0.25, 0.75]) {
        line(side, 0.25, side - 0.15, 0.65); line(side, 0.25, side + 0.15, 0.65);
        line(side - 0.15, 0.65, side + 0.15, 0.65);
      }
      line(0.3, 0.9, 0.7, 0.9);
      break;
    case "shield":
      line(0.1, 0.2, 0.5, 0.07); line(0.5, 0.07, 0.9, 0.2);
      line(0.1, 0.2, 0.2, 0.65); line(0.9, 0.2, 0.8, 0.65);
      line(0.2, 0.65, 0.5, 0.95); line(0.8, 0.65, 0.5, 0.95);
      line(0.32, 0.48, 0.46, 0.62); line(0.46, 0.62, 0.7, 0.36);
      break;
    case "rural":
      line(0.5, 0.05, 0.12, 0.65); line(0.5, 0.05, 0.88, 0.65);
      line(0.12, 0.65, 0.88, 0.65); line(0.5, 0.65, 0.5, 0.95);
      break;
  }
}

export function drawFactsheetCategoryIcon(doc: jsPDF, category: Cat, x: number, y: number, size: number, color: Color) {
  icon(doc, categoryIcons[category], x, y, size, color);
}

export function createFactsheetPdf({ title, levelLabel, levelSlug, view, tables, counts, fonts }: FactsheetPdfOptions) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const font = fonts ? "Hind" : "helvetica";
  if (fonts) {
    doc.addFileToVFS("Hind-Regular.ttf", fonts.regular);
    doc.addFont("Hind-Regular.ttf", font, "normal");
    doc.addFileToVFS("Hind-Bold.ttf", fonts.bold);
    doc.addFont("Hind-Bold.ttf", font, "bold");
    installIndicText(doc, fonts);
  }
  const palette = palettes[levelSlug] ?? palettes.state;
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = width - margin * 2;
  const bottom = height - 19;
  const activeView = levelSlug === "nagar-nikay" ? "urban" : view;
  let cursorY = 62;
  let lastTableY = cursorY;
  doc.setProperties({ title: `${title} - ${levelLabel} factsheet`, creator: "SFC Dashboard" });

  const newPage = () => {
    doc.addPage();
    cursorY = 35;
  };
  const reserve = (space: number) => {
    if (cursorY + space > bottom) newPage();
  };
  const pill = (value: string, x: number, y: number) => {
    doc.setFont(font, "bold");
    doc.setFontSize(8);
    const pillWidth = doc.getTextWidth(value) + 15;
    doc.setFillColor(...palette.primary);
    doc.roundedRect(x - pillWidth, y, pillWidth, 8, 4, 4, "F");
    icon(doc, activeView === "urban" ? "urban" : "rural", x - pillWidth + 3, y + 2, 4, [255, 255, 255]);
    doc.setTextColor(255, 255, 255);
    doc.text(value, x - pillWidth + 9, y + 5.3);
  };

  doc.setFillColor(...palette.light);
  doc.roundedRect(margin, 13, contentWidth, 40, 5, 5, "F");
  doc.setFillColor(...palette.primary);
  doc.roundedRect(margin + 5, 23, 14, 14, 4, 4, "F");
  icon(doc, "location", margin + 8, 26, 8, [255, 255, 255]);
  doc.setTextColor(...palette.text);
  doc.setFont(font, "bold");
  doc.setFontSize(7.5);
  doc.text("SIXTH STATE FINANCE COMMISSION", margin + 23, 21);
  doc.setFontSize(20);
  let titleLines: string[] = doc.splitTextToSize(text(title), contentWidth - 66);
  while (titleLines.length > 2 && doc.getFontSize() > 10) {
    doc.setFontSize(doc.getFontSize() - 1);
    titleLines = doc.splitTextToSize(text(title), contentWidth - 66);
  }
  doc.text(titleLines, margin + 23, 30);
  doc.setFont(font, "normal");
  doc.setFontSize(9);
  doc.text(`${levelLabel} factsheet`, margin + 23, 44);
  if (activeView) pill(activeView === "urban" ? "Urban" : "Rural", width - margin - 5, 17);
  doc.setFontSize(7);
  doc.setTextColor(100, 91, 82);
  doc.text(`Generated ${new Date().toLocaleDateString("en-IN")}`, width - margin - 5, 48, { align: "right" });

  const trackTableEnd = (data: HookData) => {
    if (data.cursor) lastTableY = data.cursor.y;
  };

  const printTables = tables.flatMap((table) => {
    const fiveYearComparison = table.cols.length === 5 && (table.columnKeys ?? table.cols).every((key) => /^\d{4}-\d{2}$/.test(key));
    const panelWidth = fiveYearComparison ? 5 : 4;
    const panels = Math.max(1, Math.ceil(table.cols.length / panelWidth));
    return Array.from({ length: panels }, (_, index) => ({
      ...table,
      title: `${table.title}${panels > 1 ? ` (${index + 1}/${panels})` : ""}`,
      cols: table.cols.slice(index * panelWidth, (index + 1) * panelWidth),
      columnKeys: table.columnKeys ?? table.cols,
      data: table.data?.map((row) => row.slice(index * panelWidth, (index + 1) * panelWidth)),
      columnOffset: index * panelWidth,
      calculations: index === panels - 1,
    }));
  });
  for (const category of CATS) {
    for (const table of printTables.filter((item) => item.cat === category)) {
      doc.setFont(font, "bold");
      doc.setFontSize(10);
      const headingLines: string[] = doc.splitTextToSize(text(`${categoryHeading(category, [table])}\n${table.title}`), contentWidth - 16);
      const headingHeight = 14 + headingLines.length * 4.5;
      reserve(headingHeight + 23);
      const rows = table.rows.map(nr);
      const calculations = table.calculations ? rows.filter((row) => row.n && row.d) : [];
      const heading = (data: HookData) => {
        if (!data.cursor) return;
        const top = data.cursor.y - headingHeight;
        doc.setFillColor(...palette.light);
        doc.roundedRect(margin, top, contentWidth, headingHeight - 2, 3, 3, "F");
        icon(doc, categoryIcons[category], margin + 3, top + 5, 6, palette.primary);
        doc.setTextColor(...palette.primary);
        doc.setFont(font, "bold");
        doc.setFontSize(7);
        doc.text(category.toUpperCase(), margin + 12, top + 5);
        doc.setTextColor(...palette.text);
        doc.setFontSize(10);
        doc.text(headingLines, margin + 12, top + 11);
      };
      autoTable(doc, {
        startY: cursorY + headingHeight,
        margin: { left: margin, right: margin, top: 35 + headingHeight, bottom: 19 },
        head: [["Indicator", "Unit", ...table.cols.map((column, index) => {
          const unit = unitForColumn(table.unit, table.columnKeys[table.columnOffset + index], table.columnKeys);
          return text(unit !== table.unit ? `${column} (${displayUnit(unit, category)})` : column);
        })]],
        body: rows.map((row, rowIndex) => [
          text([row.l, table.contexts?.[rowIndex]].filter(Boolean).join("\n")),
          text(displayUnit(row.u ?? table.unit, category)),
          ...table.cols.map((column, index) => text(formatFactValue(
            table.data?.[rowIndex]?.[index] ?? counts[`${row.l}::${column}`] ?? (table.columnOffset + index === 0 ? counts[row.l] : undefined) ?? "-",
            unitForColumn(row.u ?? table.unit, table.columnKeys[table.columnOffset + index], table.columnKeys),
            category,
          ))),
        ]),
        theme: "plain",
        styles: {
          font, fontSize: 8, cellPadding: 2.5,
          textColor: [61, 43, 31], overflow: "linebreak",
          lineWidth: { bottom: 0.15 }, lineColor: [233, 227, 220],
        },
        headStyles: { font, fontStyle: "bold", fillColor: palette.primary, textColor: [255, 255, 255], fontSize: 8, valign: "middle" },
        columnStyles: {
          0: { cellWidth: table.cols.length > 2 ? 65 : 97 },
          1: { cellWidth: 22, textColor: [107, 98, 89], fontSize: 7 },
        },
        alternateRowStyles: { fillColor: palette.light },
        rowPageBreak: "avoid",
        willDrawPage: heading,
        didDrawPage: trackTableEnd,
        didParseCell: (data) => {
          if (data.column.index >= 2) data.cell.styles.halign = "right";
        },
      });
      cursorY = lastTableY + 4;
      if (table.sourceLabel || table.src || table.note) {
        reserve(15);
        autoTable(doc, {
          startY: cursorY, margin: { left: margin, right: margin, top: 35, bottom: 19 },
          body: [[text([table.sourceLabel ?? table.src, table.note].filter(Boolean).join("\n"))]],
          theme: "plain",
          styles: { font, fontSize: 7, cellPadding: 2, textColor: [100, 91, 82], overflow: "linebreak" },
          didDrawPage: trackTableEnd,
        });
        cursorY = lastTableY + 4;
      }
      if (calculations.length) {
        reserve(29);
        autoTable(doc, {
          startY: cursorY,
          margin: { left: margin, right: margin, top: 35, bottom: 19 },
          head: [[{ content: "Calculation details", colSpan: 3 }]],
          body: calculations.map((row) => [
            text(row.l), `Numerator: ${text(row.n!)}`, `Denominator: ${text(row.d!)}`,
          ]),
          theme: "plain",
          styles: {
            font, fontSize: 7, cellPadding: 3.5,
            textColor: [12, 74, 110], fillColor: [240, 249, 255],
            valign: "middle", overflow: "linebreak",
          },
          headStyles: {
            fillColor: [224, 242, 254], textColor: [3, 105, 161],
            cellPadding: { left: 10, right: 3, top: 3, bottom: 3 },
          },
          columnStyles: { 0: { cellWidth: 62, fontStyle: "bold" }, 1: { cellWidth: 60 } },
          pageBreak: "avoid",
          rowPageBreak: "avoid",
          willDrawCell: (data) => {
            if (data.section === "body" && data.column.index > 0) {
              doc.setFillColor(224, 242, 254);
              doc.roundedRect(data.cell.x + 1, data.cell.y + 1, data.cell.width - 2, data.cell.height - 2, 3, 3, "F");
              data.cell.styles.fillColor = false;
            }
          },
          didDrawCell: (data) => {
            if (data.section === "head") {
              doc.setDrawColor(3, 105, 161);
              doc.setLineWidth(0.3);
              doc.circle(data.cell.x + 5, data.cell.y + 4, 2, "S");
              doc.setFontSize(7);
              doc.text("i", data.cell.x + 5, data.cell.y + 4.8, { align: "center" });
            }
          },
          didDrawPage: trackTableEnd,
        });
        cursorY = lastTableY + 4;
      }
      cursorY += 4;
    }
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    if (page > 1) {
      doc.setFillColor(...palette.light);
      doc.roundedRect(margin, 13, contentWidth, 13, 3, 3, "F");
      icon(doc, "location", margin + 3, 16, 5, palette.primary);
      doc.setFont(font, "bold");
      doc.setFontSize(9);
      doc.setTextColor(...palette.text);
      const headerLines: string[] = doc.splitTextToSize(`${text(title)} | ${levelLabel} factsheet`, contentWidth - 48);
      doc.text(headerLines, margin + 11, 19);
      if (activeView) pill(activeView === "urban" ? "Urban" : "Rural", width - margin - 3, 15.5);
    }
    doc.setDrawColor(...palette.primary);
    doc.setLineWidth(0.3);
    doc.line(margin, height - 14, width - margin, height - 14);
    doc.setFont(font, "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(110, 100, 91);
    doc.text(`${page} / ${pages}`, width - margin, height - 9, { align: "right" });
  }
  return doc;
}
