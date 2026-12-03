import { numericValue, type Counts } from "@/lib/domain/numbers";
import { nr, type Tbl } from "./model";
import { amountForDisplay, displayUnit, unitForColumn } from "@/lib/domain/currency";
import { categoryHeading } from "./headings";
import type { PrapatraLanguage } from "@/lib/api/prapatra-types";
import { factsheetTranslator } from "./language";

const escapeXml = (text: string) => text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

function cell(value: string, bold = false, unit = "", category?: string) {
  const style = bold ? ' ss:StyleID="head"' : "";
  const match = /^(.*?)\s+\[(\d+\/\d+)\]$/.exec(value);
  const number = numericValue((match?.[1] ?? value).trim());
  if (number !== undefined) {
    const comment = match ? `<Comment><Data>Reported by ${escapeXml(match[2])} bodies</Data></Comment>` : "";
    return `<Cell${style}><Data ss:Type="Number">${amountForDisplay(number, unit, category)}</Data>${comment}</Cell>`;
  }
  const text = value === "Not loaded" ? "-" : value;
  return `<Cell${style}><Data ss:Type="String">${escapeXml(text)}</Data></Cell>`;
}

function sheetNames(tables: Tbl[]) {
  const used = new Set<string>();
  return tables.map((table) => {
    const base = (table.title.replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim() || "Sheet").slice(0, 28);
    let name = base;
    for (let index = 2; used.has(name.toLowerCase()); index += 1) name = `${base.slice(0, 28 - String(index).length - 1)} ${index}`;
    used.add(name.toLowerCase());
    return name;
  });
}

// Excel 2003 XML workbook (.xls): one sheet per table with every indicator row, so no extra library is needed.
export function factsheetWorkbook(tables: Tbl[], counts: Counts = {}, heading = "", language: PrapatraLanguage = "both") {
  const text = factsheetTranslator(tables, language);
  const names = sheetNames(tables.map((table) => ({ ...table, title: text(table.title) })));
  const localizedCell = (value: string, bold = false, unit = "", category?: string) => cell(text(value), bold, unit, category);
  const sheets = tables.map((table, tableIndex) => {
    const keys = table.columnKeys ?? table.cols;
    const row = (cells: string[], bold = false) => `<Row>${cells.map((value) => localizedCell(value, bold)).join("")}</Row>`;
    const lines = table.rows.map((source, rowIndex) => {
      const { l, u } = nr(source);
      const values = table.cols.map((column, index) => table.data?.[rowIndex]?.[index] ?? counts[`${l}::${column}`] ?? (index === 0 ? counts[l] : undefined) ?? "");
      const unit = u ?? table.unit;
      return `<Row>${[l, displayUnit(unit, table.cat), table.contexts?.[rowIndex] ?? ""].map((value) => localizedCell(value)).join("")}${values.map((value, index) => localizedCell(value, false, unitForColumn(unit, keys[index], keys), table.cat)).join("")}</Row>`;
    });
    const columns = table.cols.map((column, index) => {
      const unit = unitForColumn(table.unit, keys[index], keys);
      return unit !== table.unit ? `${column} (${displayUnit(unit, table.cat)})` : column;
    });
    return `<Worksheet ss:Name="${escapeXml(names[tableIndex])}"><Table><Column ss:Width="260"/><Column ss:Width="70"/><Column ss:Width="200"/>${row([[text(heading), categoryHeading(table.cat, [table], language), text(table.title)].filter(Boolean).join(" · ")], true)}${row(["Indicator", "Unit", "Section", ...columns], true)}${lines.join("")}${table.note ? row([table.note]) : ""}</Table></Worksheet>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="head"><Font ss:Bold="1"/></Style></Styles>${sheets.join("")}</Workbook>`;
}
