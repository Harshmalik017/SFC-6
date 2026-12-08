import { nr, type Tbl } from "./model";

// Deterministic illustrative values for layout testing only; never mixed with reported API data.
// Values are generated first, then reconciled so the figures stay internally consistent:
// totals equal their parts, used <= received, spending <= income, and demographic groups are
// subsets of the population with male + female = total.
const ANNUAL = /^\d{4}-\d{2}(?:\.|$)/;
const GRAND = /^grand total/i;
const isGrand = (label: string) => GRAND.test(label) || /^total$/i.test(label);
const isAggregate = (label: string) => isGrand(label) || /^total \(.*\)$/i.test(label) || /(?<!sub)total$/i.test(label);

type Row = ReturnType<typeof nr>;
type Entry = { table: Tbl; rows: Row[]; keys: string[]; annual: boolean; group: string; data: string[][] };

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}
const fmt = (value: number, decimals = 0) => value.toLocaleString("en-IN", { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
const num = (value: string) => Number(value.replace(/,/g, ""));
const between = (seed: number, low: number, high: number) => low + seed * (high - low);

// Amounts are generated in rupees, then expressed in the unit the form reports in.
function moneyUnit(unit: string) {
  if (/lakh/i.test(unit)) return { scale: 1e-5, quantum: 0.01, decimals: 2 };
  if (/thousand/i.test(unit)) return { scale: 1e-3, quantum: 1, decimals: 0 };
  return { scale: 1, quantum: 100, decimals: 0 };
}
const isMoney = (unit: string) => /₹|rupee|lakh/i.test(unit);
function money(value: number, unit: string) {
  const { quantum, decimals } = moneyUnit(unit);
  return fmt(Math.round(value / quantum) * quantum, decimals);
}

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
  const moneyCell = isMoney(unit);
  const base = moneyCell ? 400000 + seed * 9000000 : 20 + seed * 480;
  const scale = dimension === "working" ? 0.82 : dimension === "salary" ? 90000 : 1;
  const value = base * scale * Math.pow(1 + growth, column) * (1 + noise * 0.12);
  return moneyCell ? money(value * moneyUnit(unit).scale, unit) : fmt(Math.max(1, Math.round(value)));
}

const unitOf = ({ table, rows }: Entry, index: number) => rows[index].u ?? table.unit;
const sumOf = (entry: Entry, indices: number[], column: number, unit: string) =>
  indices.reduce((total, index) => total + (unitOf(entry, index) === unit && Number.isFinite(num(entry.data[index][column])) ? num(entry.data[index][column]) : 0), 0);

// Zila Panchayat income mixes alternate definitions of the same figure, so its totals are set by name.
function jilaIncome(entry: Entry) {
  const { rows, data } = entry;
  const at = (pattern: RegExp) => rows.findIndex((row) => pattern.test(row.l));
  const [tax, nonTax, own, central, state, grants, grand] = [/^Tax revenue total/i, /^Non-tax total$/i, /^Own revenue total/i, /^Central FC grant/i, /^SFC devolution/i, /^Total grants/i, /^Grand total/i].map(at);
  const unit = unitOf(entry, grand);
  entry.keys.forEach((_, c) => {
    rows.forEach((row, i) => { if (/^Non-tax total \(/i.test(row.l)) data[i][c] = data[nonTax][c]; });
    const ownValue = num(data[tax][c]) + num(data[nonTax][c]);
    const grantsValue = num(data[central][c]) + num(data[state][c]);
    data[own][c] = money(ownValue, unit);
    data[grants][c] = money(grantsValue, unit);
    data[grand][c] = money(ownValue + grantsValue, unit);
  });
}

function documentedIncome(entry: Entry, labels: string[]) {
  const { rows, data } = entry;
  const index = (label: string) => rows.findIndex((row) => row.l === label);
  const indices = labels.map(index);
  if (indices.some((value) => value < 0)) return false;
  const [tax, feesA, feesB, fees, own, state, central, commission, other, grants, grand] = indices;
  const unit = unitOf(entry, grand);
  const sumRange = (start: number, end: number, column: number) =>
    sumOf(entry, Array.from({ length: end - start }, (_, offset) => start + offset), column, unit);
  const put = (row: number, column: number, value: number) => { data[row][column] = money(value, unit); };
  const putRange = (row: number, start: number, column: number) => {
    if (start < row) put(row, column, sumRange(start, row, column));
  };
  entry.keys.forEach((_, c) => {
    putRange(tax, 0, c);
    putRange(feesA, tax + 1, c);
    putRange(feesB, feesA + 1, c);
    put(fees, c, num(data[feesA][c]) + num(data[feesB][c]));
    put(own, c, num(data[tax][c]) + num(data[fees][c]));
    putRange(state, own + 1, c);
    putRange(central, state + 1, c);
    putRange(commission, central + 1, c);
    putRange(other, commission + 1, c);
    put(grants, c, [state, central, commission, other].reduce((sum, row) => sum + num(data[row][c]), 0));
    put(grand, c, num(data[own][c]) + num(data[grants][c]) + sumRange(grants + 1, grand, c));
  });
  return true;
}

// A total is the sum of the rows directly above it (back to the previous total); a grand total is the sum of those totals.
function applyTotals(entry: Entry) {
  const { rows, keys, data } = entry;
  if (entry.table.id === "gram-panchayat-form-3" && documentedIncome(entry, [
    "Total (1) – tax revenue", "Total (2 Ka)", "Total (2 Kha)", "Total (2 Ka + Kha)", "Total (1 + 2)",
    "Total (Ka) – state grants", "Total (Kha) – central grants", "Total (Ga) – Finance Commission grants",
    "Total (Gha) – other grants", "Total grants (Ka+Kha+Ga+Gha)", "Grand total (1 to 8)",
  ])) return;
  if (entry.table.id === "jila-panchayat-form-3" && documentedIncome(entry, [
    "Tax revenue - total", "Non-tax revenue (a) - total", "Non-tax revenue (b) - total",
    "Non-tax revenue (a+b) - total", "Own-source income (1+2) - total", "State grant - total",
    "Central grant - total", "CFC grant - total", "National/international grant - total",
    "Total grants (a+b+c+d)", "Grand total (1 to 7)",
  ])) return;
  if (rows.some((row) => /^Own revenue total/i.test(row.l))) return jilaIncome(entry);
  let grandIndex = -1;
  rows.forEach((row, index) => { if (isGrand(row.l)) grandIndex = index; });
  keys.forEach((_, c) => {
    let block: number[] = [];
    let aggregates = 0;
    let hasAggregate = false;
    rows.forEach((row, i) => {
      if (i === grandIndex || row.n) return;
      const unit = unitOf(entry, i);
      if (unit === "%") return;
      if (isAggregate(row.l)) {
        const sameUnit = block.filter((index) => unitOf(entry, index) === unit);
        if (sameUnit.length) data[i][c] = money(sumOf(entry, sameUnit, c, unit), unit);
        hasAggregate = true;
        aggregates += Number.isFinite(num(data[i][c])) ? num(data[i][c]) : 0;
        block = [];
      } else block.push(i);
    });
    if (grandIndex < 0) return;
    const unit = unitOf(entry, grandIndex);
    const leaves = block.filter((index) => unitOf(entry, index) === unit);
    if (!leaves.length && !hasAggregate) return;
    data[grandIndex][c] = money(aggregates + sumOf(entry, leaves, c, unit), unit);
  });
}

// Used amounts never exceed what was received.
function usedWithinReceived(entry: Entry) {
  const { rows, keys, data, table } = entry;
  keys.forEach((key, c) => {
    if (!key.endsWith(".used")) return;
    const received = keys.indexOf(key.replace(/\.used$/, ".received"));
    if (received < 0) return;
    rows.forEach((row, i) => {
      const unit = unitOf(entry, i);
      if (!isMoney(unit) || isAggregate(row.l) || !Number.isFinite(num(data[i][received]))) return;
      data[i][c] = money(num(data[i][received]) * between(hash(`${table.id}|${row.l}|${key}|used`), 0.55, 0.97), unit);
    });
  });
}

// Grant forms: amount received, works spent from it, and what is left.
function grantBalance(entry: Entry) {
  const { rows, keys, data, table } = entry;
  const at = (pattern: RegExp) => rows.findIndex((row) => pattern.test(row.l));
  const [received, balance, total, subtotal, other] = [/^(Amount|Funds) received/i, /^(Balance|अवशेष)/i, /^(Total expenditure|Total \(2\).*expenditure|योग)/i, /^(?:Subtotal|Operation expenses - subtotal)/i, /^Other expenses/i].map(at);
  if (received !== 0 || balance < 0 || total < 0 || keys.some((key) => key.includes("."))) return false;
  const special = new Set([received, balance, total, subtotal, other]);
  const items = rows.map((_, index) => index).filter((index) => !special.has(index) && !/^total\b/i.test(rows[index].l));
  const unit = unitOf(entry, received);
  keys.forEach((key, c) => {
    const receivedValue = num(data[received][c]);
    const spent = receivedValue * between(hash(`${table.id}|${key}|spent`), 0.6, 0.95);
    const otherValue = other >= 0 ? spent * 0.05 : 0;
    const weights = items.map((index) => Math.max(1, num(data[index][c]) || 1));
    const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
    items.forEach((index, position) => { data[index][c] = money((spent - otherValue) * weights[position] / weightTotal, unit); });
    const itemTotal = sumOf(entry, items, c, unit);
    const subgroup = at(/^Total \(i to vi\)$/i);
    if (subgroup >= 0) data[subgroup][c] = money(sumOf(entry, items.filter((index) => index >= subgroup - 6 && index < subgroup), c, unit), unit);
    if (other >= 0) data[other][c] = money(otherValue, unit);
    if (subtotal >= 0) {
      const start = at(/^Honorarium to panchayat representatives$/i);
      if (start >= 0 && start < subtotal) data[subtotal][c] = money(sumOf(entry, items.filter((index) => index >= start && index < subtotal), c, unit), unit);
    }
    const totalSpent = itemTotal + (other >= 0 ? num(data[other][c]) : 0);
    if (total >= 0) data[total][c] = money(totalSpent, unit);
    data[balance][c] = money(receivedValue - totalSpent, unit);
  });
  return true;
}

// Spending stays below income for the same body and year.
function spendingWithinIncome(entries: Entry[]) {
  const titleOf = ({ table }: Entry) => table.title.replace(/^.* \/ /, "");
  for (const group of new Set(entries.map((entry) => entry.group))) {
    const inGroup = entries.filter((entry) => entry.group === group && entry.annual);
    const income = inGroup.find((entry) => /^Income/i.test(titleOf(entry)));
    const expense = inGroup.find((entry) => /^(Expenditure|Essential services expenditure)$/i.test(titleOf(entry)));
    if (!income || !expense) continue;
    const incomeGrand = income.rows.findIndex((row) => isGrand(row.l));
    const expenseGrand = expense.rows.findIndex((row) => GRAND.test(row.l));
    if (incomeGrand < 0 || expenseGrand < 0) continue;
    if (expense.rows.some((row) => /^Spent from /i.test(row.l))) {
      const incomeRows = new Map(income.rows.map((row, index) => [row.l.toLowerCase(), index]));
      expense.rows.forEach((row, i) => {
        const source = incomeRows.get(row.l.replace(/^Spent from /i, "").toLowerCase());
        if (source === undefined || i === expenseGrand) return;
        expense.keys.forEach((key, c) => {
          expense.data[i][c] = money(num(income.data[source][c]) * between(hash(`${expense.table.id}|${row.l}|${key}`), 0.5, 0.95), unitOf(expense, i));
        });
      });
    } else {
      expense.keys.forEach((key, c) => {
        const current = num(expense.data[expenseGrand][c]);
        const target = num(income.data[incomeGrand][c]) * between(hash(`${group}|${key}|spending`), 0.62, 0.92);
        if (!(current > 0) || !(target > 0)) return;
        expense.rows.forEach((row, i) => {
          const unit = unitOf(expense, i);
          if (isMoney(unit) && Number.isFinite(num(expense.data[i][c]))) expense.data[i][c] = money(num(expense.data[i][c]) * target / current, unit);
        });
      });
    }
    applyTotals(expense);
  }
}

const POPULATION_RANGE: Record<string, [number, number]> = {
  "Nagar Nigam": [500000, 3000000], "Nagar Palika Parishad": [60000, 250000], "Nagar Panchayat": [15000, 55000],
};
const SHARE: Record<string, [number, number]> = { SC: [0.12, 0.26], ST: [0.005, 0.03], OBC: [0.3, 0.48], slums: [0.04, 0.22] };
const WARDS: Record<string, [number, number]> = { "Nagar Nigam": [70, 110], "Nagar Palika Parishad": [25, 60], "Nagar Panchayat": [10, 25] };
const VILLAGE_FACILITIES: [RegExp, [number, number]][] = [
  [/college|institute|Nursing|Medical/i, [0, 2.4]], [/school/i, [1, 6.4]], [/hospital/i, [0, 3.4]], [/ANM|health centre/i, [0, 2.4]],
  [/complex/i, [1, 4.4]], [/toilet/i, [3, 20]], [/^Other$/i, [0, 3.4]],
];

// Caste groups and slum residents are subsets of the population; male + female = total in every row.
function population(entry: Entry) {
  const { table, rows, keys, data, group } = entry;
  if (!/-form-1$/.test(table.id)) return;
  const at = (pattern: RegExp) => rows.findIndex((row) => pattern.test(row.l));
  const seed = (name: string) => hash(`${table.id}|population|${name}`);
  const [low, high] = table.id.startsWith("gram") ? [2800, 6500] : table.id.startsWith("kshetra") ? [150000, 400000] : table.id.startsWith("jila") ? [2500000, 5000000] : POPULATION_RANGE[group] ?? [40000, 400000];
  const share = (name: string) => between(seed(`${name}|share`), ...SHARE[name]);
  const set = (row: number, column: number, value: number) => { data[row][column] = fmt(Math.round(value)); };

  const single = keys.indexOf("value");
  const [male, female, total] = ["male", "female", "total"].map((key) => keys.indexOf(key));
  if (male >= 0 && female >= 0 && total >= 0) {
    const base = at(/^(Total population|Population 2011)$/);
    if (base < 0) return;
    const baseFemale = Math.round(between(seed("total"), low, high) * between(seed("female"), 0.47, 0.5));
    const baseMale = Math.round(baseFemale * between(seed("male"), 1.0, 1.1));
    set(base, female, baseFemale); set(base, male, baseMale); set(base, total, baseFemale + baseMale);
    const groups: [string, RegExp][] = [["SC", /^(Scheduled Castes?( population)?|SC population)$/], ["ST", /^(Scheduled Tribes?( population)?|ST population)$/], ["slums", /^Slums - population$/]];
    for (const [name, pattern] of groups) {
      const row = at(pattern);
      if (row < 0) continue;
      const f = Math.round(baseFemale * share(name) * between(seed(`${name}|f`), 0.95, 1.05));
      const m = Math.round(baseMale * share(name) * between(seed(`${name}|m`), 0.95, 1.05));
      set(row, female, f); set(row, male, m); set(row, total, f + m);
    }
    if (single >= 0) {
      const [wards, slums, area] = [at(/^Wards$/), at(/^Slums - count$/), at(/^Area$/)];
      const [wardLow, wardHigh] = WARDS[group] ?? [10, 80];
      const wardCount = Math.round(between(seed("wards"), wardLow, wardHigh));
      if (wards >= 0) set(wards, single, wardCount);
      if (slums >= 0) set(slums, single, wardCount * between(seed("slums|count"), 0.3, 1.2));
      if (area >= 0) set(area, single, wardCount * between(seed("area"), 1, 3));
    }
    return;
  }
  if (single < 0) return;

  const [femaleRow, maleRow, totalRow] = [at(/^Female$/), at(/^Male$/), at(/^Total$/)];
  if (femaleRow >= 0 && maleRow >= 0 && totalRow >= 0) {
    const f = Math.round(between(seed("total"), low, high) * between(seed("female"), 0.47, 0.5));
    const m = Math.round(f * between(seed("male"), 1.0, 1.1));
    set(femaleRow, single, f); set(maleRow, single, m); set(totalRow, single, f + m);
    for (const name of ["SC", "ST", "OBC"]) {
      const [fRow, mRow, tRow] = [at(new RegExp(`^${name} [–-] Female$`)), at(new RegExp(`^${name} [–-] Male$`)), at(new RegExp(`^${name} [–-] total$`, "i"))];
      if (fRow < 0 || mRow < 0 || tRow < 0) continue;
      const groupFemale = Math.round(f * share(name) * between(seed(`${name}|f`), 0.95, 1.05));
      const groupMale = Math.round(m * share(name) * between(seed(`${name}|m`), 0.95, 1.05));
      set(fRow, single, groupFemale); set(mRow, single, groupMale); set(tRow, single, groupFemale + groupMale);
    }
    // Facilities inside one village: a handful of schools and toilets, rarely a college or hospital.
    rows.forEach((row, index) => {
      const range = VILLAGE_FACILITIES.find(([pattern]) => pattern.test(row.l))?.[1];
      if (range) set(index, single, between(seed(`facility|${row.l}`), range[0], range[1]));
    });
    return;
  }

  const [totalPopulation, sc, st] = [at(/^Total population$/), at(/^SC population$/), at(/^ST population$/)];
  if (totalPopulation >= 0) keys.forEach((_, c) => {
    const people = between(seed("total"), low, high) * (1 + c * 0.01);
    set(totalPopulation, c, people);
    if (sc >= 0) set(sc, c, people * share("SC"));
    if (st >= 0) set(st, c, people * share("ST"));
  });
  const [blocks, villages] = [at(/^Kshetra Panchayats$/), at(/^Gram Panchayats$/)];
  if (blocks >= 0 && villages >= 0) {
    const blockCount = Math.round(between(seed("blocks"), 8, 20));
    keys.forEach((_, c) => { set(blocks, c, blockCount); set(villages, c, blockCount * Math.round(between(seed("villages"), 55, 85))); });
  }
}

// Percentages that are defined from other rows are computed from the generated figures.
function derivedPercentages(entries: Entry[]) {
  const locate = (entry: Entry, reference: string) => {
    const aggregated = /^Sum of matched (.*) \(INR\)$/.exec(reference);
    const match = /^Form (\d+): (.*)$/.exec(reference);
    if (!aggregated && !match) return undefined;
    const [label, formSuffix] = aggregated ? [aggregated[1], ""] : [match![2], `form-${match![1]}`];
    for (const source of entries) {
      if (source === entry || source.group !== entry.group || !source.table.id.endsWith(formSuffix)) continue;
      const row = source.rows.findIndex((candidate) => candidate.l === label);
      if (row >= 0) return { source, row };
    }
    return undefined;
  };
  for (const entry of entries) entry.rows.forEach((row, i) => {
    if (!row.n || !row.d || (row.u ?? entry.table.unit) !== "%") return;
    const [numerator, denominator] = [locate(entry, row.n), locate(entry, row.d)];
    if (!numerator || !denominator) return;
    entry.keys.forEach((key, c) => {
      const [a, b] = [numerator.source.keys.indexOf(key), denominator.source.keys.indexOf(key)];
      if (a < 0 || b < 0) return;
      const [top, bottom] = [num(numerator.source.data[numerator.row][a]), num(denominator.source.data[denominator.row][b])];
      if (Number.isFinite(top) && Number.isFinite(bottom) && bottom > 0) entry.data[i][c] = fmt(top / bottom * 100, 1);
    });
  });
}

function urbanDemoSchemes(table: Tbl): Tbl {
  if (table.id !== "nagar-nikay-form-6") return table;
  const keys = table.columnKeys ?? table.cols;
  const receivedOnly = keys.length > 0 && keys.every((key) => /^\d{4}-\d{2}$/.test(key));
  let unnamed = 0;
  return {
    ...table,
    rows: table.rows.map((row): Tbl["rows"][number] => {
      if (!/^(?:none|not specified|कोई नहीं)?$/i.test(nr(row).l.trim())) return row;
      const label = `Demo scheme ${++unnamed}`;
      return typeof row === "string" ? label : [label, row[1], row[2], row[3]];
    }),
    ...(receivedOnly ? {
      columnKeys: keys.flatMap((year) => [`${year}.received`, `${year}.used`]),
      cols: keys.flatMap((year) => [`${year} / Received`, `${year} / Used (demo)`]),
    } : {}),
  };
}

export function demoTables(tables: Tbl[]): Tbl[] {
  const entries: Entry[] = tables.map(urbanDemoSchemes).map((table) => {
    const keys = table.columnKeys ?? table.cols;
    const annual = keys.some((key) => ANNUAL.test(key));
    const rows = table.rows.map(nr);
    const years = [...new Set(keys.map((key) => key.slice(0, 7)))];
    const data = rows.map((row) => keys.map((key, column) =>
      cell(table, row.l, row.u ?? table.unit, key, annual ? years.indexOf(key.slice(0, 7)) : column, annual ? years.length : keys.length, !!(row.n && row.d))));
    const group = table.title.includes(" / ") ? table.title.split(" / ")[0] : "";
    return { table, rows, keys, annual, group, data };
  });

  for (const entry of entries) {
    // Forms mixing male/female/total columns with a single-value column: each row only uses one of the two shapes.
    const [male, female, total, single] = ["male", "female", "total", "value"].map((key) => entry.keys.indexOf(key));
    if (male >= 0 && female >= 0 && total >= 0 && single >= 0) entry.rows.forEach((row, rowIndex) => {
      if (/population|members|castes|tribes|classes/i.test(row.l)) {
        entry.data[rowIndex][total] = fmt(num(entry.data[rowIndex][male]) + num(entry.data[rowIndex][female]));
        entry.data[rowIndex][single] = "—";
      } else [male, female, total].forEach((column) => { entry.data[rowIndex][column] = "—"; });
    });
    population(entry);
    if (!entry.annual) continue;
    usedWithinReceived(entry);
    if (!grantBalance(entry)) applyTotals(entry);
  }
  spendingWithinIncome(entries);
  derivedPercentages(entries);

  return entries.map(({ table, data }) => ({ ...table, data, showDataStatus: false, note: "Demo data: illustrative values for layout testing only. They are not reported figures." }));
}
