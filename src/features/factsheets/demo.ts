import { nr, type Tbl } from "./model";

// Deterministic illustrative values for layout testing only; never mixed with reported API data.
const ANNUAL = /^\d{4}-\d{2}(?:\.|$)/;
const TOTAL = /^(Grand total(?: \(.*\))?|Total)$/;
const COVERAGE: Record<string, number> = { Districts: 75, "Zila Panchayats": 75, "Kshetra Panchayats (blocks)": 826, "Gram Panchayats": 57694, "Nagar Nigam": 17, "Nagar Palika Parishad": 200, "Nagar Panchayat": 545, "Not yet classified": 12 };

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}
const fmt = (value: number, decimals = 0) => value.toLocaleString("en-IN", { maximumFractionDigits: decimals, minimumFractionDigits: decimals });

function cell(table: Tbl, label: string, unit: string, key: string, column: number, columns: number, ratio: boolean) {
  const seed = hash(`${table.id}|${label}`);
  const noise = hash(`${table.id}|${label}|${key}`) - 0.5;
  if (unit === "Yes / No") return hash(`${table.id}|${label}|${key}|answer`) > 0.3 ? "Yes" : "No";
  const growth = -0.04 + seed * 0.19;
  const dimension = key.split(".")[1];
  if (unit === "%" || ratio) {
    const level = 30 + seed * 58;
    return fmt(Math.max(2, Math.min(99, level + (column - (columns - 1) / 2) * (seed - 0.4) * 5 + noise * 8)), 1);
  }
  const money = /₹|rupee|lakh/i.test(unit);
  const base = money ? 400000 + seed * 9000000 : 20 + seed * 480;
  const scale = dimension === "working" ? 0.82 : dimension === "salary" ? 90000 : 1;
  const value = base * scale * Math.pow(1 + growth, column) * (1 + noise * 0.12);
  return fmt(money ? Math.round(value / 100) * 100 : Math.max(1, Math.round(value)));
}

export function demoTables(tables: Tbl[]): Tbl[] {
  return tables.map((table) => {
    const keys = table.columnKeys ?? table.cols;
    const annual = keys.some((key) => ANNUAL.test(key));
    const rows = table.rows.map(nr);
    const years = [...new Set(keys.map((key) => key.slice(0, 7)))];
    const data = rows.map((row) => keys.map((key, column) => {
      if (COVERAGE[row.l] !== undefined) return fmt(COVERAGE[row.l]);
      return cell(table, row.l, row.u ?? table.unit, key, annual ? years.indexOf(key.slice(0, 7)) : column, annual ? years.length : keys.length, !!(row.n && row.d));
    }));
    const num = (value: string) => Number(value.replace(/,/g, ""));
    rows.forEach((row, rowIndex) => {
      if (!TOTAL.test(row.l)) return;
      const unit = row.u ?? table.unit;
      const parts = rows.map((other, index) => ({ other, index })).filter(({ other, index }) => index !== rowIndex && !TOTAL.test(other.l) && (other.u ?? table.unit) === unit && unit !== "%" && !other.n);
      if (annual) keys.forEach((_, column) => { data[rowIndex][column] = fmt(parts.reduce((sum, { index }) => sum + num(data[index][column]), 0) || num(data[rowIndex][column])); });
      else {
        const sexes = rows.map((other, index) => ({ other, index })).filter(({ other }) => /^(Female|Male|Transgender)$/.test(other.l));
        if (sexes.length >= 2) keys.forEach((_, column) => { data[rowIndex][column] = fmt(sexes.reduce((sum, { index }) => sum + num(data[index][column]), 0)); });
      }
    });
    // Forms mixing male/female/total columns with a single-value column: each row only uses one of the two shapes.
    const [male, female, total, single] = ["male", "female", "total", "value"].map((key) => keys.indexOf(key));
    if (male >= 0 && female >= 0 && total >= 0 && single >= 0) rows.forEach((row, rowIndex) => {
      if (/population|members|castes|tribes|classes/i.test(row.l)) {
        data[rowIndex][total] = fmt(num(data[rowIndex][male]) + num(data[rowIndex][female]));
        data[rowIndex][single] = "—";
      } else [male, female, total].forEach((column) => { data[rowIndex][column] = "—"; });
    });
    return { ...table, data, showDataStatus: false, note: "Demo data: illustrative values for layout testing only. They are not reported figures." };
  });
}
