import { FACTSHEET_YEARS, nr, type Cat, type Tbl } from "./model";

const AUDIT: Cat = "Audit & Governance";
const AUDIT_ROW = /audit|compliance\s*\/\s*disposal|complied|settled/i;
const YES_NO = "Yes / No";

type Pivot = { id: string; title: string; cat: Cat; unit?: string; relabel?: (label: string) => string };

// Rows labelled "<name> – <year>" are turned into one row per name with a column per year.
function pivotByYear(table: Tbl, picked: number[], meta: Pivot): Tbl[] {
  if (!picked.length) return [];
  const keys = table.columnKeys ?? table.cols;
  const rows = table.rows.map(nr);
  const cell = (index: number, key: string) => {
    const column = keys.indexOf(key);
    const value = column < 0 ? undefined : table.data?.[index]?.[column];
    return value === undefined || value === "Not loaded" ? "-" : value;
  };
  const yearKeys = keys.filter((key) => /^\d{4}-\d{2}$/.test(key));
  const valueKey = keys.find((key) => !/^\d{4}-\d{2}$/.test(key) && key !== "total" && key !== "male" && key !== "female") ?? keys[0];
  const grouped = new Map<string, { index: number; cells: Map<string, string> }>();
  for (const index of picked) {
    const named = /^(.*?)[\s–—-]*(\d{4}-\d{2})$/.exec(rows[index].l);
    const label = (meta.relabel?.((named?.[1] || rows[index].l).trim()) ?? (named?.[1] || rows[index].l)).trim();
    const entry = grouped.get(label) ?? { index, cells: new Map<string, string>() };
    if (named) entry.cells.set(named[2], cell(index, valueKey));
    else for (const year of yearKeys) entry.cells.set(year, cell(index, year));
    grouped.set(label, entry);
  }
  const years = [...new Set([...FACTSHEET_YEARS, ...[...grouped.values()].flatMap((entry) => [...entry.cells.keys()])])].sort();
  const prefix = table.title.includes(" / Form ") ? `${table.title.split(" / Form ")[0]} / ` : "";
  const unit = meta.unit ?? rows[picked[0]].u ?? table.unit;
  return [{
    ...table,
    id: `${table.id}-${meta.id}`, title: `${prefix}${meta.title}`, cat: meta.cat, unit,
    cols: years, columnKeys: years,
    rows: [...grouped.keys()].map((label) => [label, unit] as [string, string]),
    contexts: [...grouped.values()].map((entry) => table.contexts?.[entry.index] ?? ""),
    data: [...grouped.values()].map((entry) => years.map((year) => entry.cells.get(year) ?? "-")),
  }];
}

// The source labels are terse ("Audit done", "Years audited"); name what was audited, settled or certified, and by whom.
function auditLabel(label: string, table: Tbl) {
  if (/certificate/i.test(label)) return `Audit certificate issued by ${table.id.startsWith("nagar-nikay") ? "Director, Local Fund Audit" : "Chief Audit Officer"}`;
  if (/complied|settled|compliance|disposal|resolved/i.test(label)) return "Audit objections complied with / settled";
  return "Accounts audited";
}

// Form 1 of every body type records audit answers: either one row per year (GP/ZP) or one row with year columns (KP/NN).
// They are returned as a single Yes / No table with one column per year.
export function auditTable(table: Tbl): Tbl[] {
  if (!/-form-1$/.test(table.id)) return [];
  const picked = table.rows.flatMap((row, index) => AUDIT_ROW.test(nr(row).l) ? [index] : []);
  return pivotByYear(table, picked, { id: "audit", title: "Audit status by year", cat: AUDIT, unit: YES_NO, relabel: (label) => auditLabel(label, table) });
}
