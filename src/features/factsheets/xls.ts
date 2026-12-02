import { numericValue, type Counts } from "@/lib/domain/numbers";
import { nr, type Tbl } from "./model";

const escapeXml = (text: string) => text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

function cell(value: string, bold = false) {
  const style = bold ? ' ss:StyleID="head"' : "";
  const match = /^(.*?)\s+\[(\d+\/\d+)\]$/.exec(value);
  const number = numericValue((match?.[1] ?? value).trim());
  if (number !== undefined) {
    const comment = match ? `<Comment><Data>Reported by ${escapeXml(match[2])} bodies</Data></Comment>` : "";
    return `<Cell${style}><Data ss:Type="Number">${number}</Data>${comment}</Cell>`;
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
export function factsheetWorkbook(tables: Tbl[], counts: Counts = {}, heading = "") {
  const names = sheetNames(tables);
  const sheets = tables.map((table, tableIndex) => {
    const row = (cells: string[], bold = false) => `<Row>${cells.map((value) => cell(value, bold)).join("")}</Row>`;
    const lines = table.rows.map((source, rowIndex) => {
      const { l, u } = nr(source);
      const values = table.cols.map((column, index) => table.data?.[rowIndex]?.[index] ?? counts[`${l}::${column}`] ?? (index === 0 ? counts[l] : undefined) ?? "");
      return row([l, u ?? table.unit, table.contexts?.[rowIndex] ?? "", ...values]);
    });
    return `<Worksheet ss:Name="${escapeXml(names[tableIndex])}"><Table><Column ss:Width="260"/><Column ss:Width="70"/><Column ss:Width="200"/>${[heading, table.title].some(Boolean) ? row([[heading, table.title].filter(Boolean).join(" · ")], true) : ""}${row(["Indicator", "Unit", "Section", ...table.cols], true)}${lines.join("")}${table.note ? row([table.note]) : ""}</Table></Worksheet>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="head"><Font ss:Bold="1"/></Style></Styles>${sheets.join("")}</Workbook>`;
}
