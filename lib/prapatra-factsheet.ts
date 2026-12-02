import catalog from "../data/prapatra-catalog.json";
import { ENTITY_DOMAINS, type EntityId } from "./entity-domain";
import { displayValue, headerColumns, UNIT_LABELS } from "./prapatra-view";
import type { Cat, Row, Tbl } from "./factsheet";
import type { PrapatraEntityData, PrapatraForm, PrapatraItem, PrapatraUnit, PrapatraValue } from "./prapatra-types";

const categories: Record<EntityId, Cat[]> = {
  "gram-panchayat": ["Demography & Profile", "Revenue & Receipts", "Revenue & Receipts", "Expenditure & Utilisation", "Government Schemes", "Infrastructure & Services", "Human Resources", "Liabilities & Assets", "Liabilities & Assets", "Grants (SFC / CFC)", "Grants (SFC / CFC)", "Revenue & Receipts"],
  "kshetra-panchayat": ["Demography & Profile", "Revenue & Receipts", "Expenditure & Utilisation", "Government Schemes", "Grants (SFC / CFC)", "Grants (SFC / CFC)"],
  "jila-panchayat": ["Demography & Profile", "Revenue & Receipts", "Revenue & Receipts", "Expenditure & Utilisation", "Government Schemes", "Infrastructure & Services", "Human Resources", "Liabilities & Assets", "Liabilities & Assets", "Grants (SFC / CFC)", "Grants (SFC / CFC)", "Revenue & Receipts"],
  "nagar-nikay": ["Demography & Profile", "Demography & Profile", "Revenue & Receipts", "Revenue & Receipts", "Revenue & Receipts", "Government Schemes", "Expenditure & Utilisation", "Expenditure & Utilisation", "Infrastructure & Services", "Infrastructure & Services", "Human Resources", "Revenue & Receipts", "Liabilities & Assets", "Infrastructure & Services", "Liabilities & Assets", "Liabilities & Assets", "Revenue & Receipts", "Infrastructure & Services", "Infrastructure & Services"],
};

const financialForms: Record<EntityId, number[]> = {
  "gram-panchayat": [3, 4, 5, 8, 9, 10, 11, 12],
  "kshetra-panchayat": [2, 3, 4, 5, 6],
  "jila-panchayat": [3, 4, 5, 8, 9, 10, 11, 12],
  "nagar-nikay": [4, 5, 6, 7, 8, 12, 13, 15, 16, 18],
};

const moneyScale: Partial<Record<PrapatraUnit, number>> = {
  INR: 1, RUPEE: 1, RUPEES: 1, INR_THOUSAND: 1000, INR_LAKH: 100000,
};
const numberText = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const label = (item: PrapatraItem) => item.label || item.labelHi;
const context = (item: PrapatraItem) => [item.head, item.subHead].filter(Boolean).join(" / ");
const nonAdditive = /percent|pct|rate|per.capita|average|ratio|प्रतिशत|दर/i;
const additiveUnits: Partial<Record<PrapatraUnit, { scale: number; label: string }>> = {
  COUNT: { scale: 1, label: "Number" }, KM: { scale: 1, label: "km" },
  SQ_KM: { scale: 1, label: "sq km" }, HECTARE: { scale: 0.01, label: "sq km" }, SQ_M: { scale: 0.000001, label: "sq km" },
};

export function numericValue(value: PrapatraValue | undefined): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string" || !/^[+-]?(?:\d+|\d{1,3}(?:,\d{2,3})+)(?:\.\d+)?$/.test(value.trim())) return undefined;
  const parsed = Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function formCategory(type: EntityId, formNo: number): Cat {
  return categories[type][formNo - 1] ?? "Demography & Profile";
}

export function catalogForms(type: EntityId): PrapatraForm[] {
  const entry = catalog.find((category) => category.id === type);
  if (!entry) throw new Error(`No form definitions for ${type}.`);
  return entry.forms as PrapatraForm[];
}

function formSourceLabel(type: EntityId, numbers: number[]) {
  const forms = [...new Set(numbers)].sort((a, b) => a - b);
  return `${ENTITY_DOMAINS[type].label} (${forms.length === 1 ? "Form" : "Forms"} ${forms.join(", ")})`;
}

export function formTable(type: EntityId, form: PrapatraForm, preview = false): Tbl {
  const columns = headerColumns(form, "en");
  const extra = [
    ...(form.total ? [{ ...form.total, head: "", subHead: null }] : []),
    ...Object.entries(form.check ?? {}).map(([key, item]) => ({ ...item, head: `API check: ${key}`, subHead: null })),
  ];
  const items: PrapatraItem[] = [...form.items, ...extra];
  return {
    id: `${type}-form-${form.formNo}`,
    title: `Form ${form.formNo}: ${form.title || form.titleHi}`,
    cat: formCategory(type, form.formNo),
    src: `SFC Prapatra API / ${ENTITY_DOMAINS[type].label} / Form ${form.formNo}`,
    sourceLabel: formSourceLabel(type, [form.formNo]),
    unit: UNIT_LABELS[form.unit],
    cols: columns.map((column) => column.group ? `${column.group} / ${column.label}` : column.label),
    columnKeys: columns.map((column) => column.key),
    rows: items.map((item, index): Row => [`${index + 1}. ${label(item)}`, UNIT_LABELS[item.unit ?? form.unit]]),
    contexts: items.map(context),
    data: items.map((item) => columns.map((column) => preview ? "Not loaded" : displayValue(item, column.key).display)),
    note: form.note || undefined,
  };
}

export function formTemplates(type: EntityId): Tbl[] {
  return catalogForms(type).map((form) => formTable(type, form, true));
}

type IndicatorSelection = { title: string; labels: string[]; columns?: string[] };
export const FACTSHEET_YEARS = ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25"];
const importantIndicators: Record<EntityId, Record<number, IndicatorSelection>> = {
  "gram-panchayat": {
    1: { title: "Basic details", labels: ["Female", "Male", "Total", "Total area", "Inhabited revenue villages", "Wards", "Public toilets", "Handpumps", "Solar street-light poles"], columns: ["value"] },
    3: { title: "Income and funds received", labels: ["Grant under Central FC", "SFC devolution", "Grand total"] },
    4: { title: "Expenditure", labels: ["Total (Revenue expenditure)", "Total (Capital expenditure)", "Road construction", "Drains construction", "Public toilets construction", "Grand total"] },
    5: { title: "Key schemes", labels: ["MGNREGA", "Pradhan Mantri Awas Yojana", "Swachh Bharat Mission (Gramin)"] },
    6: { title: "Infrastructure", labels: ["Non-residential buildings", "Road length"] },
    7: { title: "Staffing", labels: ["Grand total"] },
    8: { title: "Outstanding payments", labels: ["Salary and allowances payable", "Pension payable", "Total"] },
    9: { title: "Assets and deposits", labels: ["Deposits in bank and post office", "Grand total"] },
    10: { title: "State Finance Commission grants", labels: ["Amount received", "Balance"] },
    11: { title: "Central Finance Commission grants", labels: ["Amount received", "Drinking water and sanitation", "Solid liquid waste management"] },
  },
  "kshetra-panchayat": {
    1: { title: "Basic details", labels: ["Total population", "Scheduled Castes", "Scheduled Tribes", "Elected members", "Gram Panchayats in block", "Territorial constituencies/wards (as on 31 March 2025)"], columns: ["total", "value"] },
    2: { title: "Income and funds received", labels: ["SFC funds", "Central FC grant", "State government grant", "Own source - subtotal", "Grand total"] },
    3: { title: "Expenditure", labels: ["Spent from SFC funds", "Spent from Central FC grant", "Spent from Own source - subtotal", "Grand total"] },
    4: { title: "Key schemes", labels: ["MGNREGA", "PM Awas Yojana", "Swachh Bharat Mission", "Rural drinking water scheme"] },
    5: { title: "State Finance Commission grants", labels: ["PHC operation", "Grand total"] },
    6: { title: "Central Finance Commission grants", labels: ["Drinking water and sanitation", "Solid liquid waste management", "Grand total"] },
  },
  "jila-panchayat": {
    1: { title: "Basic details", labels: ["Total population", "SC population", "ST population", "Kshetra Panchayats", "Gram Panchayats", "Total area", "Public toilets"], columns: ["value", "mar2025"] },
    3: { title: "Income and funds received", labels: ["Tax revenue total", "Non-tax total", "Own revenue total (Tax + Non-tax)", "Central FC grant", "SFC devolution", "Grand total (as printed in source)"] },
    4: { title: "Expenditure", labels: ["Revenue expenditure total", "Capital expenditure total", "Maintenance of assets total", "Social services total", "Grand total (1 to 5)"] },
    5: { title: "Key schemes", labels: ["MGNREGA", "Pradhan Mantri Awas Yojana", "Swachh Bharat Mission (Gramin)", "Grand total"] },
    6: { title: "Infrastructure", labels: ["Non-residential buildings", "Road length", "Number of bridges"] },
    7: { title: "Staffing", labels: ["Grand total"] },
    8: { title: "Outstanding payments", labels: ["Salary and Allowances Payable", "Pension Payable", "Total"] },
    9: { title: "Asset details", labels: ["Grand total"] },
    10: { title: "State Finance Commission grants", labels: ["Amount received", "Total expenditure (2)", "Balance (1-2)"] },
    11: { title: "Central Finance Commission grants", labels: ["Amount received", "Total expenditure (2)", "Balance (1-2)"] },
  },
  "nagar-nikay": {
    1: { title: "Basic details", labels: ["Population 2011", "Scheduled Caste population", "Scheduled Tribe population", "Area", "Wards", "Slums - count", "Slums - population"], columns: ["total", "value"] },
    5: { title: "Income and grants", labels: ["Own tax/fee revenue", "SFC transfers", "CFC grants", "Total other grants", "Total"] },
    6: { title: "Scheme funds", labels: ["Grand total"] },
    7: { title: "Essential services expenditure", labels: ["Grand total (1 to 8)"], columns: ["total"] },
    10: { title: "Roads", labels: ["RCC road", "Bitumen road", "New roads constructed", "Total (construction + repair)"] },
    11: { title: "Staffing", labels: ["Total"] },
    13: { title: "Outstanding payments", labels: ["Payable to Electricity Corporation", "Salary and Allowance Liabilities", "Total"] },
    14: { title: "Water supply", labels: ["Annual water production", "Per capita daily drinking water availability", "Domestic connections", "Non-domestic connections"] },
    16: { title: "Immovable assets", labels: ["Total"] },
    19: { title: "Waste and sewerage", labels: ["Estimated waste generated per day", "Total expenditure on waste disposal in 2024-25", "Percentage of total expenditure spent on waste disposal", "Number of Sewage Treatment Plants (STP)"] },
  },
};

export function compactTables(type: EntityId, tables: Tbl[]): Tbl[] {
  return tables.flatMap((table): Tbl[] => {
    const formNo = Number(/-form-(\d+)$/.exec(table.id)?.[1]);
    const selection = importantIndicators[type][formNo];
    const calculated = table.id.endsWith("-calculated");
    if (!selection && !calculated) return [];
    const keys = table.columnKeys ?? table.cols;
    const available = keys.map((key, index) => ({ key, label: table.cols[index], index }));
    const annual = available.filter(({ key }) => /^\d{4}-\d{2}(?:\.|$)/.test(key));
    const preferred = selection?.columns;
    const suffixes = [...new Set(annual.map(({ key }) => key.slice(7)))];
    const columns = preferred ? available.filter(({ key }) => preferred.includes(key))
      : annual.length ? FACTSHEET_YEARS.flatMap((year) => suffixes.map((suffix) => {
        const key = `${year}${suffix}`;
        const reported = available.find((column) => column.key === key);
        if (reported) return reported;
        const template = annual.find((column) => column.key.endsWith(suffix))!;
        const label = /\d{4}-\d{2}/.test(template.label) ? template.label.replace(/\d{4}-\d{2}/g, year) : `${year} / ${template.label}`;
        return { key, label, index: -1 };
      })) : available;
    if (!columns.length) throw new Error(`No matching factsheet columns for ${ENTITY_DOMAINS[type].label}, Form ${formNo}.`);
    const selectedRows = table.rows.map((row, index) => ({ row, index, name: (typeof row === "string" ? row : row[0]).replace(/^\d+\.\s*/, "") }))
      .filter(({ name }) => calculated || selection.labels.includes(name));
    const missing = selection?.labels.filter((name) => !selectedRows.some((row) => row.name === name)) ?? [];
    const title = selection ? `${table.title.includes(" / Form ") ? table.title.split(" / Form ")[0] + " / " : ""}${selection.title}` : table.title;
    if (type === "nagar-nikay" && formNo === 7) {
      const byYear = new Map<string, number>();
      const units = new Set(selectedRows.map(({ row }) => typeof row === "string" ? table.unit : row[1]));
      if (units.size > 1) throw new Error("Urban expenditure totals have incompatible units across reporting years.");
      for (const { index } of selectedRows) {
        const year = /\b\d{4}-\d{2}\b/.exec(table.contexts?.[index] ?? "")?.[0];
        if (!year || !FACTSHEET_YEARS.includes(year)) throw new Error("Urban expenditure totals require an explicit supported reporting year in their source context.");
        if (byYear.has(year)) throw new Error(`Multiple urban expenditure totals were returned for ${year}.`);
        byYear.set(year, index);
      }
      const totalColumn = columns.find((column) => column.key === "total")!;
      return [{
        ...table, title, cols: [...FACTSHEET_YEARS], columnKeys: [...FACTSHEET_YEARS],
        rows: [[selection.labels[0], units.values().next().value ?? table.unit]],
        contexts: [],
        data: [FACTSHEET_YEARS.map((year) => {
          const index = byYear.get(year);
          const value = index === undefined ? "-" : table.data?.[index]?.[totalColumn.index] ?? "Not reported";
          return value === "Not loaded" ? "-" : value;
        })],
        note: [table.note, "Totals are matched to the reporting year in each source row. '-' indicates a period not supplied by the source; no values are estimated."].filter(Boolean).join(" "),
      }];
    }
    return [{
      ...table,
      title,
      cols: columns.map((column) => column.label),
      columnKeys: columns.map((column) => column.key),
      rows: [
        ...selectedRows.map(({ row, name }): Row => typeof row === "string" ? name : [name, row[1], row[2], row[3]]),
        ...missing.map((name): Row => [name, table.unit]),
      ],
      contexts: [...selectedRows.map(({ index }) => table.contexts?.[index] ?? ""), ...missing.map(() => "")],
      data: [
        ...selectedRows.map(({ index }) => columns.map((column) => {
          if (column.index < 0) return "-";
          const value = table.data?.[index]?.[column.index] ?? "Not reported";
          return value === "Not loaded" ? "-" : value;
        })),
        ...missing.map(() => columns.map(() => "Not reported")),
      ],
      note: [
        table.note,
        ...(missing.length ? ["Some selected indicators were not returned under their expected source labels."] : []),
        ...(columns.some((column) => column.index < 0) ? ["Five-year comparison: '-' indicates a period not supplied by the source; no values are estimated."] : []),
      ].filter(Boolean).join(" ") || undefined,
    }];
  });
}

export function factsheetTemplates(type: EntityId): Tbl[] {
  const blankForms = catalogForms(type).map((form) => ({
    ...form, items: form.items.map((item) => ({ ...item, values: null })),
  }));
  const percentages = calculatedTables(type, blankForms)
    .filter((table) => table.id === `${type}-calculated`)
    .map((table) => ({ ...table, data: table.rows.map(() => table.cols.map(() => "-")) }));
  return compactTables(type, [...formTemplates(type), ...percentages]);
}

export function districtTemplates(view: "rural" | "urban"): Tbl[] {
  if (view === "rural") return factsheetTemplates("jila-panchayat");
  const type = "nagar-nikay";
  const forms = catalogForms(type).map((form) => ({
    ...form, items: form.items.map((item) => ({ ...item, values: null })),
  }));
  return ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Unclassified"].flatMap((group) => {
    const format = aggregateTables(type, [{
      entity: { entityId: "format", entityType: type, name: "Format", district: "" }, forms,
    }], 1, group);
    return compactTables(type, format.tables).map((table) => ({
      ...table, data: table.rows.map(() => table.cols.map(() => "-")),
      note: `${table.note ?? ""} Format only: each group applies when that body type is returned by the API; no reported values or coverage are assumed.`,
    }));
  });
}

function uniqueItem(forms: PrapatraForm[], formNo: number, labels: string[]) {
  const form = forms.find((entry) => entry.formNo === formNo);
  const matches = form?.items.filter((item) => labels.includes(item.label ?? "")) ?? [];
  return matches.length === 1 ? { form: form!, item: matches[0] } : undefined;
}

function ratio(numerator: number | undefined, denominator: number | undefined) {
  return numerator !== undefined && denominator !== undefined && denominator > 0
    ? numberText(numerator / denominator * 100)
    : "Unavailable";
}

function monetaryValue(form: PrapatraForm, item: PrapatraItem, key: string) {
  const scale = moneyScale[item.unit ?? form.unit];
  const value = numericValue(item.values?.[key]);
  return scale && value !== undefined ? scale * value : undefined;
}

function financialRows(type: EntityId, forms: PrapatraForm[]) {
  const incomeForm = type === "kshetra-panchayat" ? 2 : type === "nagar-nikay" ? 5 : 3;
  const total = uniqueItem(forms, incomeForm, ["Grand total", "Grand total (as printed in source)", "Total"]);
  const own = uniqueItem(forms, incomeForm, ["Own source - subtotal", "Own revenue total (Tax + Non-tax)", "Own tax/fee revenue"]);
  const sfc = uniqueItem(forms, incomeForm, ["SFC funds", "SFC devolution", "SFC transfers"]);
  const cfc = uniqueItem(forms, incomeForm, ["Central FC grant", "Grant under Central FC", "CFC grants"]);
  const expenseForm = type === "kshetra-panchayat" ? 3 : 4;
  const expense = type === "nagar-nikay" ? undefined : uniqueItem(forms, expenseForm, ["Grand total", "Grand total (1 to 5)"]);
  const capital = type === "nagar-nikay" ? undefined : uniqueItem(forms, expenseForm, ["Total (Capital expenditure)", "Capital expenditure total"]);
  const revenue = type === "nagar-nikay" ? undefined : uniqueItem(forms, expenseForm, ["Total (Revenue expenditure)", "Revenue expenditure total"]);
  return [
    ...(total && own ? [{ name: "Own-source share of receipts (%)", source: own, total }] : []),
    ...(total && expense ? [{ name: "Expenditure / receipts (%)", source: expense, total }] : []),
    ...(total && sfc ? [{ name: "SFC share of receipts (%)", source: sfc, total }] : []),
    ...(total && cfc ? [{ name: "Central FC share of receipts (%)", source: cfc, total }] : []),
    ...(expense && capital ? [{ name: "Capital share of expenditure (%)", source: capital, total: expense }] : []),
    ...(expense && revenue ? [{ name: "Revenue share of expenditure (%)", source: revenue, total: expense }] : []),
  ];
}

export function calculatedTables(type: EntityId, forms: PrapatraForm[]): Tbl[] {
  const financial = financialRows(type, forms);
  const tables: Tbl[] = [];
  if (financial.length) {
    const columns = headerColumns(financial[0].total.form, "en");
    tables.push({
      id: `${type}-calculated`, title: "Key financial percentages", cat: "Revenue & Receipts",
      src: "Calculated from uniquely identified API source rows", unit: "%", cols: columns.map((column) => column.label),
      sourceLabel: formSourceLabel(type, financial.flatMap(({ source, total }) => [source.form.formNo, total.form.formNo])),
      columnKeys: columns.map((column) => column.key),
      rows: financial.map(({ name, source, total }): Row => [name, "%", `Form ${source.form.formNo}: ${label(source.item)}`, `Form ${total.form.formNo}: ${label(total.item)}`]),
      data: financial.map(({ source, total }) => columns.map((column) => ratio(monetaryValue(source.form, source.item, column.key), monetaryValue(total.form, total.item, column.key)))),
      note: "Each percentage is its stated numerator / denominator x 100. Unavailable means a required numeric value is missing or the denominator is not positive. Expenditure / receipts is not available-fund utilisation; opening balances can make it exceed 100%.",
    });
  }
  for (const form of forms) {
    const pairs = form.columns.filter((column) => column.key.endsWith(".received")).map((received) => ({
      received,
      used: form.columns.find((column) => column.key === received.key.replace(/\.received$/, ".used")),
    })).filter((pair) => pair.used !== undefined);
    if (!pairs.length) continue;
    tables.push({
      id: `${type}-form-${form.formNo}-ratios`, title: `Form ${form.formNo}: expenditure / receipts (%)`,
      cat: formCategory(type, form.formNo), src: `SFC Prapatra API / Form ${form.formNo} / received and used columns`,
      sourceLabel: formSourceLabel(type, [form.formNo]),
      unit: "%", cols: pairs.map((pair) => pair.received.key.replace(/\.received$/, "")),
      rows: form.items.map((item, index): Row => [`${index + 1}. ${label(item)}`, "%", `Form ${form.formNo}, row ${index + 1}: used`, `Form ${form.formNo}, row ${index + 1}: received`]),
      contexts: form.items.map(context),
      data: form.items.map((item) => pairs.map(({ received, used }) => ratio(monetaryValue(form, item, used!.key), monetaryValue(form, item, received.key)))),
      note: "Current-period expenditure / receipts, not allocation or available-fund utilisation. Opening balances, interest and refunds are not assumed.",
    });
  }
  return tables;
}

export function validateBody(data: PrapatraEntityData) {
  const seen = new Set<number>();
  const warnings: string[] = [];
  for (const form of data.forms) {
    if (!Number.isInteger(form.formNo) || form.formNo < 1) throw new Error("The API returned an invalid form number.");
    if (seen.has(form.formNo)) throw new Error(`Duplicate Form ${form.formNo} for ${data.entity.name}; revision selection is not provided by the API.`);
    seen.add(form.formNo);
    if (new Set(form.columns.map((column) => column.key)).size !== form.columns.length) {
      throw new Error(`Duplicate columns in Form ${form.formNo} for ${data.entity.name}.`);
    }
  }
  const missing = Array.from({ length: ENTITY_DOMAINS[data.entity.entityType].formCount }, (_, index) => index + 1).filter((number) => !seen.has(number));
  if (missing.length) warnings.push(`${data.entity.name}: forms not returned: ${missing.join(", ")}.`);
  return warnings;
}

export function bodyTables(data: PrapatraEntityData): Tbl[] {
  validateBody(data);
  const type = data.entity.entityType;
  const received = new Set(data.forms.map((form) => form.formNo));
  const missing = catalogForms(type).filter((form) => !received.has(form.formNo)).map((form) => {
    const table = formTable(type, form, true);
    return {
      ...table,
      data: table.data?.map((row) => row.map(() => "Not reported")),
      note: "This form was not returned by the API. Only its field definitions are shown; no sample values are used.",
    };
  });
  return [
    ...[...data.forms.map((form) => formTable(type, form)), ...missing].sort((a, b) => Number(a.id.split("-").at(-1)) - Number(b.id.split("-").at(-1))),
    ...calculatedTables(type, data.forms),
  ];
}

function schema(form: PrapatraForm) {
  return JSON.stringify({
    columns: headerColumns(form, "en").map((column) => column.key),
    rows: form.items.map((item) => [item.head, item.subHead, label(item)]),
  });
}

export function aggregateTables(type: EntityId, bodies: PrapatraEntityData[], eligible: number, group: string): { tables: Tbl[]; warnings: string[] } {
  const warnings = bodies.flatMap(validateBody);
  const numbers = [...new Set([...catalogForms(type).map((form) => form.formNo), ...bodies.flatMap((body) => body.forms.map((form) => form.formNo))])].sort((a, b) => a - b);
  const tables = numbers.map((number): Tbl => {
    const reported = bodies.flatMap((body) => body.forms.filter((form) => form.formNo === number));
    const reference = reported[0] ?? catalogForms(type).find((form) => form.formNo === number)!;
    const table = formTable(type, reference, true);
    const compatible = reported.filter((form) => schema(form) === schema(reference));
    if (compatible.length !== reported.length) warnings.push(`${group}, Form ${number}: incompatible schemas excluded from sums; inspect individual body factsheets.`);
    const columns = headerColumns(reference, "en");
    return {
      ...table, id: `${group}-${table.id}`, title: `${group} / ${table.title}`,
      src: `${table.src} / reporting bodies ${reported.length}/${eligible}`,
      note: "Gross field-wise totals within this tier/body type only; no cross-tier consolidated total. Amounts in INR lakh; counts and area/length use the displayed units. Each value shows reporting coverage against API-listed eligible bodies. Rates, percentages and unclassified fields remain body-level. Yes/No summaries are reported responses, not certified audit-due coverage. Subtotals are not added to components.",
      data: table.rows.map((_, rowIndex) => columns.map((column) => {
        const item = reference.items[rowIndex];
        if (!item) return "Body-level only";
        const unit = item.unit ?? reference.unit;
        const additive = additiveUnits[unit];
        const money = financialForms[type].includes(number) ? moneyScale[unit] : undefined;
        if (unit === "BOOLEAN") {
          const values = compatible.flatMap((form) => {
            const value = form.items[rowIndex].values?.[column.key];
            if (value === true || value === "Yes" || value === "✓") return [true];
            if (value === false || value === "No" || value === "✗") return [false];
            return [];
          });
          return values.length ? `Yes ${values.filter(Boolean).length}/${values.length} reported [${values.length}/${eligible}]` : `Not reported [0/${eligible}]`;
        }
        if ((!money && !additive) || nonAdditive.test(`${column.key} ${column.label} ${label(item)} ${item.head}`)) return "Body-level only";
        const values = compatible.flatMap((form) => {
          const source = form.items[rowIndex];
          const sourceUnit = source.unit ?? form.unit;
          const sourceAdditive = additiveUnits[sourceUnit];
          const scale = money ? (moneyScale[sourceUnit] ? moneyScale[sourceUnit]! / 100000 : undefined)
            : sourceAdditive?.label === additive?.label ? sourceAdditive?.scale : undefined;
          const value = numericValue(source.values?.[column.key]);
          return scale && value !== undefined ? [value * scale] : [];
        });
        return values.length ? `${numberText(values.reduce((sum, value) => sum + value, 0))} [${values.length}/${eligible}]` : `Not reported [0/${eligible}]`;
      })),
      unit: "₹ lakh",
      rows: table.rows.map((row, index): Row => {
        const unit = reference.items[index]?.unit ?? reference.unit;
        return [typeof row === "string" ? row : row[0], moneyScale[unit] && financialForms[type].includes(number) ? "₹ lakh" : additiveUnits[unit]?.label ?? (unit === "BOOLEAN" ? "Responses" : "Body-level")];
      }),
    };
  });
  const financial = bodies.flatMap((body) => financialRows(type, body.forms));
  const names = [...new Set(financial.map((row) => row.name))];
  if (names.length) {
    const keys = [...new Set(financial.flatMap((row) => headerColumns(row.total.form, "en").map((column) => column.key)))];
    tables.push({
      id: `${group}-calculated`, title: `${group} / Key financial percentages`, cat: "Revenue & Receipts",
      src: "Ratio of component totals over the same reporting bodies, not an average of percentages", unit: "%", cols: keys,
      sourceLabel: formSourceLabel(type, financial.flatMap(({ source, total }) => [source.form.formNo, total.form.formNo])),
      columnKeys: keys,
      rows: names.map((name): Row => {
        const definition = financial.find((row) => row.name === name)!;
        return [name, "%", `Sum of matched ${label(definition.source.item)} (INR)`, `Sum of matched ${label(definition.total.item)} (INR)`];
      }),
      data: names.map((name) => keys.map((key) => {
        const pairs = financial.filter((row) => row.name === name).flatMap(({ source, total }) => {
          const numerator = monetaryValue(source.form, source.item, key);
          const denominator = monetaryValue(total.form, total.item, key);
          return numerator !== undefined && denominator !== undefined && denominator >= 0 ? [{ numerator, denominator }] : [];
        });
        return `${ratio(pairs.length ? pairs.reduce((sum, pair) => sum + pair.numerator, 0) : undefined, pairs.length ? pairs.reduce((sum, pair) => sum + pair.denominator, 0) : undefined)} [${pairs.length}/${eligible}]`;
      })),
      note: "Only bodies reporting both components enter each ratio. Coverage is shown against API-listed eligible bodies. Expenditure / receipts is not available-fund utilisation.",
    });
  }
  return { tables, warnings };
}
