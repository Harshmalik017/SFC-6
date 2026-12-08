import { ENTITY_DOMAINS, type EntityId } from "../../lib/domain/entity-domain";
import { displayValue, headerColumns, UNIT_LABELS } from "../../lib/domain/prapatra-view";
import { numericValue } from "@/lib/domain/numbers";
import { FACTSHEET_YEARS } from "@/lib/domain/years";
import type { Cat, Row, Tbl } from "./model";
import type { PrapatraEntityData, PrapatraForm, PrapatraItem, PrapatraUnit } from "../../lib/api/prapatra-types";
import { reportingYears } from "./presentation";
import { auditTable } from "./reclassify";
import { formTranslations } from "./language";

const categories: Record<EntityId, Cat[]> = {
  "gram-panchayat": ["Demography & Profile", "Revenue & Receipts", "Revenue & Receipts", "Expenditure & Utilisation", "Government Schemes", "Infrastructure & Services", "Human Resources", "Liabilities", "Assets", "Grants (SFC / CFC)", "Grants (SFC / CFC)", "Dues"],
  "kshetra-panchayat": ["Demography & Profile", "Revenue & Receipts", "Expenditure & Utilisation", "Government Schemes", "Grants (SFC / CFC)", "Grants (SFC / CFC)"],
  "jila-panchayat": ["Demography & Profile", "Revenue & Receipts", "Revenue & Receipts", "Expenditure & Utilisation", "Government Schemes", "Infrastructure & Services", "Human Resources", "Liabilities & Assets", "Liabilities & Assets", "Grants (SFC / CFC)", "Grants (SFC / CFC)", "Revenue & Receipts"],
  "nagar-nikay": ["Demography & Profile", "Demography & Profile", "Revenue & Receipts", "Revenue & Receipts", "Revenue & Receipts", "Government Schemes", "Expenditure & Utilisation", "Expenditure & Utilisation", "Infrastructure & Services", "Infrastructure & Services", "Human Resources", "Revenue & Receipts", "Liabilities & Assets", "Infrastructure & Services", "Liabilities & Assets", "Liabilities & Assets", "Revenue & Receipts", "Infrastructure & Services", "Infrastructure & Services"],
};

const financialForms: Record<EntityId, number[]> = {
  "gram-panchayat": [3, 4, 5, 10, 11],
  "kshetra-panchayat": [2, 3, 4, 5, 6],
  "jila-panchayat": [3, 4, 5, 10, 11],
  "nagar-nikay": [4, 5, 6, 7, 8, 12, 18],
};

const moneyScale: Partial<Record<PrapatraUnit, number>> = {
  INR: 1, RUPEE: 1, RUPEES: 1, INR_THOUSAND: 1000, INR_LAKH: 100000,
};
const numberText = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const label = (item: PrapatraItem) => item.label || item.labelHi;
const context = (item: PrapatraItem) => [item.head, item.subHead].filter(Boolean).join(" / ");
const withoutWhitespace = (value: string) => value.replace(/\s+/g, "");
const factsheetColumnKey = (key: string) =>
  key.replace(/^year_(\d{4})_(\d{2})(?:_(income|expense))?$/, (_, year: string, suffix: string, dimension?: string) =>
    `${year}-${suffix}${dimension ? `.${dimension}` : ""}`);
const nonAdditive = /percent|pct|rate|per.capita|average|ratio|प्रतिशत|दर/i;
const additiveUnits: Partial<Record<PrapatraUnit, { scale: number; label: string }>> = {
  COUNT: { scale: 1, label: "Number" }, KM: { scale: 1, label: "km" },
  SQ_KM: { scale: 1, label: "sq km" }, HECTARE: { scale: 0.01, label: "sq km" }, SQ_M: { scale: 0.000001, label: "sq km" },
};

export function formCategory(type: EntityId, formNo: number): Cat {
  return categories[type][formNo - 1] ?? "Demography & Profile";
}

function formSourceLabel(type: EntityId, numbers: number[]) {
  const forms = [...new Set(numbers)].sort((a, b) => a - b);
  return `${ENTITY_DOMAINS[type].label} (${forms.length === 1 ? "Form" : "Forms"} ${forms.join(", ")})`;
}

export function formTable(type: EntityId, form: PrapatraForm, preview = false): Tbl {
  const columns = headerColumns(form, "en");
  const columnKeys = columns.map((column) => factsheetColumnKey(column.key));
  if (new Set(columnKeys).size !== columnKeys.length) throw new Error(`Ambiguous reporting years in Form ${form.formNo}.`);
  const extra = [
    ...(form.total ? [{ ...form.total, head: "", subHead: null }] : []),
    ...Object.entries(form.check ?? {}).map(([key, item]) => ({ ...item, head: `API check: ${key}`, subHead: null })),
  ];
  const items: PrapatraItem[] = [...form.items, ...extra];
  return {
    id: `${type}-form-${form.formNo}`,
    title: `Form ${form.formNo}: ${form.title || form.titleHi}`,
    formHeading: { en: form.title, hi: form.titleHi },
    translations: formTranslations(form),
    cat: formCategory(type, form.formNo),
    src: `SFC Prapatra API / ${ENTITY_DOMAINS[type].label} / Form ${form.formNo}`,
    sourceLabel: formSourceLabel(type, [form.formNo]),
    unit: UNIT_LABELS[form.unit],
    cols: columns.map((column) => column.group ? `${column.group} / ${column.label}` : column.label),
    columnKeys,
    rows: items.map((item, index): Row => [`${index + 1}. ${label(item)}`, UNIT_LABELS[item.unit ?? form.unit]]),
    contexts: items.map(context),
    data: items.map((item) => columns.map((column) => preview ? "Not loaded" : displayValue(item, column.key).display)),
    note: form.note || undefined,
  };
}

export function formTemplates(type: EntityId, forms: PrapatraForm[]): Tbl[] {
  return forms.map((form) => formTable(type, form, true));
}

type IndicatorSelection = { title: string; labels: string[]; aliases?: Record<string, string[]>; heads?: string[]; all?: boolean; columns?: string[]; suffixes?: string[] };
export { FACTSHEET_YEARS };
const importantIndicators: Record<EntityId, Record<number, IndicatorSelection>> = {
  "gram-panchayat": {
    1: {
      title: "Basic details", columns: ["value"], labels: [],
      // Only whole form sections: 2011 population, education, health and sanitation counts.
      heads: ["वर्ष 2011 की जनगणना के अनुसार पंचायत की जनसंख्या", "शिक्षण अवस्थापना (संख्या)", "चिकित्सा एवं स्वास्थ्य अवस्थापना (संख्या)", "स्वच्छता एवं सफाई (संख्या)"],
    },
    3: { title: "Income and funds received", labels: ["Grant under Central FC", "SFC devolution", "Grand total"], aliases: { "Grant under Central FC": ["Grant under Central Finance Commission recommendations"], "SFC devolution": ["Funds transferred under State Finance Commission recommendations"], "Grand total": ["Grand total (1 to 8)"] }, all: true },
    4: { title: "Expenditure", labels: ["Total (Revenue expenditure)", "Total (Capital expenditure)", "Road construction", "Drains construction", "Public toilets construction", "Grand total"], aliases: { "Total (Revenue expenditure)": ["Total (revenue expenditure)"], "Total (Capital expenditure)": ["Total (capital expenditure)"], "Drains construction": ["Drain construction"], "Public toilets construction": ["Public toilet construction"], "Grand total": ["Grand total (1 to 5)"] } },
    5: { title: "Key schemes", labels: ["MGNREGA", "Pradhan Mantri Awas Yojana", "Swachh Bharat Mission (Gramin)"], all: true },
    10: { title: "State Finance Commission grants", labels: ["Amount received", "Balance"], aliases: { Balance: ["Balance (1 – 2)"] }, all: true },
    11: { title: "Central Finance Commission grants", labels: ["Amount received", "Drinking water and sanitation", "Solid liquid waste management"], aliases: { "Drinking water and sanitation": ["(7) Drinking water and sanitation facilities"], "Solid liquid waste management": ["(10) Solid and liquid waste management"] }, all: true },
  },
  "kshetra-panchayat": {
    1: { title: "Basic details", labels: ["Total population", "Scheduled Castes", "Scheduled Tribes"], columns: ["female", "male", "total", "value"] },
    2: { title: "Income and funds received", labels: ["SFC funds", "Central FC grant", "State government grant", "Award money", "Own source - subtotal", "Grand total"] },
    3: { title: "Expenditure", labels: ["Spent from SFC funds", "Spent from Central FC grant", "Spent from State government grant", "Spent from award money", "Spent from Own source - subtotal", "Grand total"] },
    4: { title: "Key schemes", labels: ["MGNREGA", "PM Awas Yojana", "Swachh Bharat Mission", "Rural drinking water scheme"], all: true },
    5: { title: "State Finance Commission grants", labels: ["PHC operation", "Grand total"], all: true },
    6: { title: "Central Finance Commission grants", labels: ["Drinking water and sanitation", "Solid liquid waste management", "Grand total"], all: true },
  },
  "jila-panchayat": {
    1: { title: "Basic details", labels: ["Total population", "SC population", "ST population", "Kshetra Panchayats", "Gram Panchayats", "Total area", "Public toilets"], aliases: { "SC population": ["Scheduled Castes"], "ST population": ["Scheduled Tribes"], "Kshetra Panchayats": ["Kshetra Panchayats in district"], "Gram Panchayats": ["Gram Panchayats in district"] }, columns: ["female", "male", "total", "value", "mar2025"] },
    3: { title: "Income and funds received", labels: ["Tax revenue total", "Non-tax total", "Own revenue total (Tax + Non-tax)", "Central FC grant", "SFC devolution", "Grand total (as printed in source)"], aliases: { "Tax revenue total": ["Tax revenue - total"], "Non-tax total": ["Non-tax revenue (a+b) - total"], "Own revenue total (Tax + Non-tax)": ["Own-source income (1+2) - total"], "Central FC grant": ["Central Finance Commission grant"], "SFC devolution": ["Funds transferred under State Finance Commission"], "Grand total (as printed in source)": ["Grand total (1 to 7)"] } },
    4: { title: "Expenditure", labels: ["Revenue expenditure total", "Capital expenditure total", "Maintenance of assets total", "Social services total", "Grand total (1 to 5)"], aliases: { "Revenue expenditure total": ["Revenue expenditure - total"], "Capital expenditure total": ["Capital expenditure - total"], "Maintenance of assets total": ["Maintenance - total"], "Social services total": ["Social services - total"] } },
    5: { title: "Key schemes", labels: ["MGNREGA", "Pradhan Mantri Awas Yojana", "Swachh Bharat Mission (Gramin)", "Grand total"], aliases: { "Pradhan Mantri Awas Yojana": ["PM Awas Yojana"], "Grand total": ["Grand total (1 to 12)"] }, all: true },
    7: { title: "Staffing", labels: ["Grand total"], aliases: { "Grand total": ["Grand total (1+2+3+4+5)"] }, suffixes: [".salary"] },
    10: { title: "State Finance Commission grants", labels: ["Amount received", "Total expenditure (2)", "Balance (1-2)"], aliases: { "Amount received": ["Funds received"] }, all: true },
    11: { title: "Central Finance Commission grants", labels: ["Amount received", "Total expenditure (2)", "Balance (1-2)"], aliases: { "Amount received": ["Funds received"] }, all: true },
  },
  "nagar-nikay": {
    1: { title: "Basic details", labels: ["Population 2011", "Scheduled Caste population", "Scheduled Tribe population", "Area", "Wards", "Slums - count", "Slums - population"], columns: ["male", "female", "total", "value"] },
    5: { title: "Income and grants", labels: ["Own tax/fee revenue", "SFC transfers", "CFC grants", "Total other grants", "Total"] },
    6: { title: "Scheme funds", labels: ["Grand total"], all: true },
    7: { title: "Essential services expenditure", labels: ["Grand total (1 to 8)"], columns: ["total"] },
    11: { title: "Staffing", labels: ["Total"], suffixes: [".salary"] },
  },
};

export function factsheetForms(type: EntityId) {
  return Object.keys(importantIndicators[type]).map(Number).sort((a, b) => a - b);
}

// Money forms always keep every sub-section total (subtotal, "Total (3)", grand total) next to the selected rows.
const SECTION_TOTAL = /^(grand total|subtotal|total)\b|[\s–-](sub-?total|total)(\s*\(.*\))?$/i;
function isSectionTotal(type: EntityId, formNo: number, name: string) {
  const staffing = formNo === 7 && (type === "gram-panchayat" || type === "jila-panchayat");
  return (financialForms[type].includes(formNo) || staffing) && !(type === "nagar-nikay" && formNo === 7) && SECTION_TOTAL.test(name) && !/area|loan|population/i.test(name);
}

// A percentage never mixes forms: ratios inside one form stay with that form's section, ratios across forms (e.g. Form 4 / Form 3) are not shown.
function splitCalculated(table: Tbl): Tbl[] {
  if (!table.id.endsWith("-calculated")) return [table];
  const forms = table.rows.map((row) => {
    const [, , numerator, denominator] = typeof row === "string" ? [] : row;
    const a = /^Form (\d+):/.exec(numerator ?? "")?.[1], b = /^Form (\d+):/.exec(denominator ?? "")?.[1];
    return a && a === b ? Number(a) : undefined;
  });
  if (forms.every((form) => form === undefined)) return [table];
  const type = table.id.replace(/-calculated$/, "") as EntityId;
  return [...new Set(forms.filter((form): form is number => form !== undefined))].map((formNo) => {
    const indexes = forms.flatMap((form, index) => form === formNo ? [index] : []);
    return {
      ...table, id: `${table.id.replace(/-calculated$/, "")}-form-${formNo}-calculated`, cat: "Key Percentages",
      title: `${table.title} · ${formCategory(type, formNo) === "Expenditure & Utilisation" ? "spending" : "income"}`,
      rows: indexes.map((index) => table.rows[index]), data: table.data && indexes.map((index) => table.data![index]),
      contexts: table.contexts && indexes.map((index) => table.contexts![index]),
    };
  });
}

export function compactTables(type: EntityId, rawTables: Tbl[]): Tbl[] {
  const tables = rawTables.flatMap(splitCalculated);
  return [...tables.flatMap((table): Tbl[] => {
    const formNo = Number(/-form-(\d+)$/.exec(table.id)?.[1]);
    const selection = importantIndicators[type][formNo];
    const calculated = table.id.endsWith("-calculated");
    if (!selection && !calculated) return [];
    const keys = table.columnKeys ?? table.cols;
    const available = keys.map((key, index) => ({ key, label: table.cols[index], index }));
    const annual = available.filter(({ key }) => /^\d{4}-\d{2}(?:\.|$)/.test(key));
    const years = reportingYears([...keys, ...(table.contexts ?? []).flatMap((value) => value.match(/\b\d{4}-\d{2}\b/g) ?? [])]);
    const preferred = selection?.columns;
    const suffixes = selection?.suffixes ?? [...new Set(annual.map(({ key }) => key.slice(7)))];
    const columns = preferred ? available.filter(({ key }) => preferred.includes(key))
      : annual.length ? years.flatMap((year) => suffixes.map((suffix) => {
        const key = `${year}${suffix}`;
        const reported = available.find((column) => column.key === key);
        if (reported) return reported;
        const template = annual.find((column) => column.key.endsWith(suffix))!;
        const label = /\d{4}-\d{2}/.test(template.label) ? template.label.replace(/\d{4}-\d{2}/g, year) : `${year} / ${template.label}`;
        return { key, label, index: -1 };
      })) : available;
    if (!columns.length) throw new Error(`No matching factsheet columns for ${ENTITY_DOMAINS[type].label}, Form ${formNo}.`);
    const matchesLabel = (expected: string, name: string) => expected === name || selection?.aliases?.[expected]?.includes(name);
    const selectedRows = table.rows.map((row, index) => ({ row, index, name: (typeof row === "string" ? row : row[0]).replace(/^\d+\.\s*/, "") }))
      .filter(({ name, index }) => calculated || selection.all || selection.labels.some((expected) => matchesLabel(expected, name)) || isSectionTotal(type, formNo, name) || selection.heads?.some((head) => withoutWhitespace(table.contexts?.[index] ?? "").startsWith(withoutWhitespace(head))));
    const missing = selection?.labels.filter((name) => !selectedRows.some((row) => matchesLabel(name, row.name))) ?? [];
    const title = selection ? `${table.title.includes(" / Form ") ? table.title.split(" / Form ")[0] + " / " : ""}${selection.title}` : table.title;
    if (type === "nagar-nikay" && formNo === 7) {
      const byYear = new Map<string, number>();
      const units = new Set(selectedRows.map(({ row }) => typeof row === "string" ? table.unit : row[1]));
      if (units.size > 1) throw new Error("Urban expenditure totals have incompatible units across reporting years.");
      for (const { index } of selectedRows) {
        const year = /\b\d{4}-\d{2}\b/.exec(table.contexts?.[index] ?? "")?.[0];
        if (!year) throw new Error("Urban expenditure totals require an explicit reporting year in their source context.");
        if (byYear.has(year)) throw new Error(`Multiple urban expenditure totals were returned for ${year}.`);
        byYear.set(year, index);
      }
      const totalColumn = columns.find((column) => column.key === "total")!;
      return [{
        ...table, title, cols: years, columnKeys: years,
        rows: [[selection.labels[0], units.values().next().value ?? table.unit]],
        contexts: [],
        data: [years.map((year) => {
          const index = byYear.get(year);
          const value = index === undefined ? "-" : table.data?.[index]?.[totalColumn.index] ?? "Not reported";
          return value === "Not loaded" ? "-" : value;
        })],
        note: [table.note, "Figures are shown for their reported year. '-' means information is unavailable for that period; no values are estimated."].filter(Boolean).join(" "),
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
        ...(missing.length ? ["Some selected indicators could not be matched to the department's form labels and are shown as not reported."] : []),
        ...(columns.some((column) => column.index < 0) ? ["Five-year comparison: '-' means information is unavailable for that period; no values are estimated."] : []),
      ].filter(Boolean).join(" ") || undefined,
    }];
  }), ...tables.flatMap(auditTable)];
}

export function factsheetTemplates(type: EntityId, forms: PrapatraForm[]): Tbl[] {
  const blankForms = forms.map((form) => ({
    ...form, items: form.items.map((item) => ({ ...item, values: null })),
  }));
  const percentages = calculatedTables(type, blankForms)
    .filter((table) => table.id === `${type}-calculated`)
    .map((table) => ({ ...table, data: table.rows.map(() => table.cols.map(() => "-")) }));
  return compactTables(type, [...formTemplates(type, forms), ...percentages]);
}

export function districtTemplates(view: "rural" | "urban", definitions: PrapatraForm[]): Tbl[] {
  if (view === "rural") return factsheetTemplates("jila-panchayat", definitions);
  const type = "nagar-nikay";
  const forms = definitions.map((form) => ({
    ...form, items: form.items.map((item) => ({ ...item, values: null })),
  }));
  return ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat"].flatMap((group) => {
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
  const matches = Object.keys(item.values ?? {}).filter((sourceKey) => factsheetColumnKey(sourceKey) === key);
  const value = matches.length === 1 ? numericValue(item.values?.[matches[0]]) : undefined;
  return scale && value !== undefined ? scale * value : undefined;
}

function financialRows(type: EntityId, forms: PrapatraForm[]) {
  const incomeForm = type === "kshetra-panchayat" ? 2 : type === "nagar-nikay" ? 5 : 3;
  const total = uniqueItem(forms, incomeForm, ["Grand total", "Grand total (as printed in source)", "Grand total (1 to 7)", "Grand total (1 to 8)", "Total"]);
  const own = uniqueItem(forms, incomeForm, ["Own source - subtotal", "Own revenue total (Tax + Non-tax)", "Own-source income (1+2) - total", "Own tax/fee revenue"]);
  const sfc = uniqueItem(forms, incomeForm, ["SFC funds", "SFC devolution", "SFC transfers", "Funds transferred under State Finance Commission", "Funds transferred under State Finance Commission recommendations"]);
  const cfc = uniqueItem(forms, incomeForm, ["Central FC grant", "Grant under Central FC", "CFC grants", "Central Finance Commission grant", "Grant under Central Finance Commission recommendations"]);
  const expenseForm = type === "kshetra-panchayat" ? 3 : 4;
  const expense = type === "nagar-nikay" ? undefined : uniqueItem(forms, expenseForm, ["Grand total", "Grand total (1 to 5)"]);
  const capital = type === "nagar-nikay" ? undefined : uniqueItem(forms, expenseForm, ["Total (Capital expenditure)", "Total (capital expenditure)", "Capital expenditure total", "Capital expenditure - total"]);
  const revenue = type === "nagar-nikay" ? undefined : uniqueItem(forms, expenseForm, ["Total (Revenue expenditure)", "Total (revenue expenditure)", "Revenue expenditure total", "Revenue expenditure - total"]);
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
    const columns = [...new Map(financial.flatMap(({ source, total }) => [
      ...headerColumns(source.form, "en"), ...headerColumns(total.form, "en"),
    ]).map((column) => [factsheetColumnKey(column.key), { ...column, key: factsheetColumnKey(column.key) }])).values()];
    tables.push({
      id: `${type}-calculated`, title: "Key financial percentages", cat: "Key Percentages",
      src: "Calculated from department form entries", unit: "%", cols: columns.map((column) => column.label),
      sourceLabel: formSourceLabel(type, financial.flatMap(({ source, total }) => [source.form.formNo, total.form.formNo])),
      columnKeys: columns.map((column) => column.key),
      rows: financial.map(({ name, source, total }): Row => [name, "%", `Form ${source.form.formNo}: ${label(source.item)}`, `Form ${total.form.formNo}: ${label(total.item)}`]),
      data: financial.map(({ source, total }) => columns.map((column) => ratio(monetaryValue(source.form, source.item, column.key), monetaryValue(total.form, total.item, column.key)))),
      note: "Each percentage is calculated using the amounts shown in Calculation details. It is unavailable when an amount is missing or the amount divided by is zero or negative. Spending as a percentage of receipts is not the share of all available funds spent; opening balances can make it exceed 100%.",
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
      cat: formCategory(type, form.formNo), src: `Department Prapatra records / Form ${form.formNo} / funds received and spent`,
      sourceLabel: formSourceLabel(type, [form.formNo]),
      unit: "%", cols: pairs.map((pair) => pair.received.key.replace(/\.received$/, "")),
      rows: form.items.map((item, index): Row => [`${index + 1}. ${label(item)}`, "%", `Form ${form.formNo}, row ${index + 1}: used`, `Form ${form.formNo}, row ${index + 1}: received`]),
      contexts: form.items.map(context),
      data: form.items.map((item) => pairs.map(({ received, used }) => ratio(monetaryValue(form, item, used!.key), monetaryValue(form, item, received.key)))),
      note: "Spending as a percentage of receipts for the same period, not of allocated or total available funds. The calculation does not assume opening balances, interest or refunds.",
    });
  }
  return tables;
}

export function validateBody(data: PrapatraEntityData, expected?: number[]) {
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
  const missing = (expected ?? Array.from({ length: ENTITY_DOMAINS[data.entity.entityType].formCount }, (_, index) => index + 1)).filter((number) => !seen.has(number));
  if (missing.length) warnings.push(`${data.entity.name}: forms unavailable: ${missing.join(", ")}.`);
  return warnings;
}

export function bodyTables(data: PrapatraEntityData, definitions: PrapatraForm[] = data.forms, expectedForms?: number[]): Tbl[] {
  validateBody(data, expectedForms);
  const type = data.entity.entityType;
  const received = new Set(data.forms.map((form) => form.formNo));
  const missing = definitions.filter((form) => !received.has(form.formNo)).map((form) => {
    const table = formTable(type, form, true);
    return {
      ...table,
      data: table.data?.map((row) => row.map(() => "Not reported")),
      note: "Department information is unavailable for this form. Only the blank form fields are shown.",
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

export function aggregateTables(type: EntityId, bodies: PrapatraEntityData[], eligible: number, group: string, expectedForms?: number[], onValue?: (tableId: string, row: number, column: string, value: number, count: number) => void): { tables: Tbl[]; warnings: string[] } {
  const warnings = bodies.flatMap((body) => validateBody(body, expectedForms));
  const numbers = [...new Set(bodies.flatMap((body) => body.forms.map((form) => form.formNo)))].sort((a, b) => a - b);
  const tables = numbers.map((number): Tbl => {
    const reported = bodies.flatMap((body) => body.forms.filter((form) => form.formNo === number));
    const reference = reported[0];
    const table = formTable(type, reference, true);
    const compatible = reported.filter((form) => schema(form) === schema(reference));
    if (compatible.length !== reported.length) warnings.push(`${group}, Form ${number}: some records use different form layouts and are excluded from these totals. View individual local-body reports for their figures.`);
    const columns = headerColumns(reference, "en");
    return {
      ...table, id: `${group}-${table.id}`, title: `${group} / ${table.title}`,
      src: `${table.src} / reporting bodies ${reported.length}/${eligible}`,
      note: "Totals combine comparable figures only within this local-body type, not across levels of government. Monetary amounts use the source units shown; differing monetary units are not combined. Brackets [n/total] show how many eligible local bodies in the department list reported each value. Rates, percentages and fields that cannot be combined must be viewed in individual reports. Yes/No counts reflect reported answers, not a verified list of bodies due for audit. Subtotals are not added again to their components.",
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
        if (money && compatible.some((form) => {
          const source = form.items[rowIndex];
          return numericValue(source.values?.[column.key]) !== undefined
            && moneyScale[source.unit ?? form.unit] !== money;
        })) return "Unavailable (different source units)";
        const values = compatible.flatMap((form) => {
          const source = form.items[rowIndex];
          const sourceUnit = source.unit ?? form.unit;
          const sourceAdditive = additiveUnits[sourceUnit];
          const scale = money ? (moneyScale[sourceUnit] === money ? 1 : undefined)
            : sourceAdditive?.label === additive?.label ? sourceAdditive?.scale : undefined;
          const value = numericValue(source.values?.[column.key]);
          return scale && value !== undefined ? [value * scale] : [];
        });
        const total = values.reduce((sum, value) => sum + value, 0);
        if (values.length) onValue?.(`${group}-${table.id}`, rowIndex, column.key, total, values.length);
        return values.length ? `${numberText(total)} [${values.length}/${eligible}]` : `Not reported [0/${eligible}]`;
      })),
      unit: table.unit,
      rows: table.rows.map((row, index): Row => {
        const unit = reference.items[index]?.unit ?? reference.unit;
        return [typeof row === "string" ? row : row[0], moneyScale[unit] && financialForms[type].includes(number) ? UNIT_LABELS[unit] : additiveUnits[unit]?.label ?? (unit === "BOOLEAN" ? "Responses" : "Body-level")];
      }),
    };
  });
  const financial = bodies.flatMap((body) => financialRows(type, body.forms));
  const names = [...new Set(financial.map((row) => row.name))];
  if (names.length) {
    const keys = [...new Set(financial.flatMap((row) => headerColumns(row.total.form, "en").map((column) => factsheetColumnKey(column.key))))];
    tables.push({
      id: `${group}-calculated`, title: `${group} / Key financial percentages`, cat: "Key Percentages",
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
      note: "Each percentage includes only local bodies reporting both amounts used in its calculation. Brackets [n/total] show these bodies out of the eligible bodies in the department list. Spending as a percentage of receipts is not the share of all available funds spent.",
    });
  }
  return { tables, warnings };
}
