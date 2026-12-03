import type {
  PrapatraColumn,
  PrapatraForm,
  PrapatraItem,
  PrapatraLanguage,
  PrapatraUnit,
  PrapatraValue,
} from "@/lib/api/prapatra-types";
import { amountForDisplay, displayUnit, formatAmount, MONEY_SCALE, unitForColumn } from "./currency";
import { numericValue } from "./numbers";

export type DisplayValueState = "value" | "missing" | "not-applicable";

export type DisplayValue = {
  state: DisplayValueState;
  display: string;
  raw?: PrapatraValue;
};

export const UNIT_LABELS: Record<PrapatraUnit, string> = {
  INR: "₹",
  INR_LAKH: "₹ lakh",
  INR_THOUSAND: "₹ thousand",
  MIXED: "Mixed units",
  COUNT: "Number",
  KM: "km",
  HECTARE: "hectare",
  SQ_KM: "sq km",
  SQ_M: "sq m",
  KL: "kilolitre",
  TONNE: "metric tonne",
  PERCENT: "%",
  YEAR: "year",
  BOOLEAN: "Yes / No",
  LITRE: "litre",
  RUPEE: "₹",
  RUPEES: "₹",
};

export function localized(
  hi: string,
  en: string | undefined,
  language: PrapatraLanguage,
) {
  if (!hi) return en ?? "";
  if (language === "hi") return hi;
  if (language === "en") return en || hi;
  return en && en !== hi ? `${en} / ${hi}` : hi;
}

export function displayValue(
  item: PrapatraItem,
  columnKey: string,
): DisplayValue {
  if (!item.values) return { state: "missing", display: "Not reported" };
  if (!(columnKey in item.values)) return { state: "not-applicable", display: "—" };
  const raw = item.values[columnKey];
  if (raw === null) return { state: "missing", display: "Not reported", raw };
  if (typeof raw === "boolean") return { state: "value", display: raw ? "Yes" : "No", raw };
  if (typeof raw === "number") {
    return {
      state: "value",
      display: raw.toLocaleString("en-IN", { maximumFractionDigits: 2 }),
      raw,
    };
  }
  return { state: "value", display: raw, raw };
}

export function displaySummaryValue(value: PrapatraValue, unit = "", category?: string) {
  if (value === null) return "Not reported";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    return MONEY_SCALE[unit] ? formatAmount(String(value), unit, category) : value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  }
  return formatAmount(value, unit, category);
}

export function formForDownload(form: PrapatraForm, category?: string) {
  const keys = headerColumns(form, "en").map((column) => column.key);
  const unitOf = (unit: PrapatraUnit) => MONEY_SCALE[UNIT_LABELS[unit]] ? category === "Government Schemes" ? "INR_LAKH" : "INR_CRORE" : unit;
  const valuesOf = (values: Record<string, PrapatraValue>, unit: PrapatraUnit): Record<string, PrapatraValue> =>
    Object.fromEntries(Object.entries(values).map(([key, value]) => {
      const number = numericValue(value);
      const sourceUnit = unitForColumn(UNIT_LABELS[unit], key, keys);
      return [key, number !== undefined && MONEY_SCALE[sourceUnit]
        ? typeof value === "number" ? amountForDisplay(number, sourceUnit, category) : String(amountForDisplay(number, sourceUnit, category))
        : value] as const;
    }));
  const valueUnitsOf = (values: Record<string, PrapatraValue> | null | undefined, unit: PrapatraUnit) =>
    Object.keys(values ?? {}).some((key) => unitForColumn(UNIT_LABELS[unit], key, keys) !== UNIT_LABELS[unit])
      ? { valueUnits: Object.fromEntries(Object.keys(values ?? {}).map((key) => [key, displayUnit(unitForColumn(UNIT_LABELS[unit], key, keys), category)])) }
      : {};
  return {
    ...form, unit: unitOf(form.unit),
    items: form.items.map((item) => ({
      ...item, unit: unitOf(item.unit ?? form.unit), ...valueUnitsOf(item.values, item.unit ?? form.unit),
      values: item.values ? valuesOf(item.values, item.unit ?? form.unit) : item.values,
    })),
    total: form.total && { ...form.total, ...valueUnitsOf(form.total.values, form.unit), values: valuesOf(form.total.values, form.unit) },
    check: form.check && Object.fromEntries(Object.entries(form.check).map(([key, check]) => [key, { ...check, ...valueUnitsOf(check.values, form.unit), values: valuesOf(check.values, form.unit) }])),
  };
}

export type HeaderColumn = {
  column?: PrapatraColumn;
  key: string;
  label: string;
  group?: string;
  grouped: boolean;
};

const KEY_LABELS: Record<string, [string, string]> = {
  value: ["सूचना", "Information"],
  male: ["पुरुष", "Male"],
  female: ["महिला", "Female"],
  total: ["योग", "Total"],
  mar2021: ["31 मार्च 2021", "31 Mar 2021"],
  mar2025: ["31 मार्च 2025", "31 Mar 2025"],
};

function keyLabel(key: string, language: PrapatraLanguage) {
  const known = KEY_LABELS[key];
  return known ? localized(known[0], known[1], language) : key;
}

export function headerColumns(form: PrapatraForm, language: PrapatraLanguage) {
  const declared = form.columns.map<HeaderColumn>((column) => ({
    column,
    key: column.key,
    label: localized(column.labelHi || KEY_LABELS[column.key]?.[0] || "", column.label || KEY_LABELS[column.key]?.[1] || column.key, language),
    group: column.group,
    grouped: Boolean(column.group),
  }));
  const keys = new Set(declared.map((column) => column.key));
  const undeclared = [
    ...form.items.flatMap((item) => Object.keys(item.values ?? {})),
    ...Object.keys(form.total?.values ?? {}),
    ...Object.values(form.check ?? {}).flatMap((check) => Object.keys(check.values)),
  ]
    .filter((key) => {
      if (keys.has(key)) return false;
      keys.add(key);
      return true;
    })
    .map<HeaderColumn>((key) => ({
      key,
      label: keyLabel(key, language),
      grouped: false,
    }));
  return [...declared, ...undeclared];
}

export function headerGroups(columns: HeaderColumn[]) {
  const groups: Array<{
    key: string;
    label?: string;
    colspan: number;
    grouped: boolean;
  }> = [];
  for (const column of columns) {
    const key = column.group ?? column.key;
    const previous = groups.at(-1);
    if (previous && previous.key === key && previous.grouped === Boolean(column.group)) {
      previous.colspan += 1;
    } else {
      groups.push({
        key,
        label: column.group,
        colspan: 1,
        grouped: Boolean(column.group),
      });
    }
  }
  return groups;
}

export type FormSectionRow =
  | { kind: "head" | "subHead"; text: string }
  | { kind: "item"; item: PrapatraItem; index: number; nested: boolean; serial?: string };

// Sub-heads such as "(i)", "3(ii)" or "1.(?)" only number a row; they are not sections.
const SERIAL = /^(?:[\s.]|\(?(?:\d+|[ivx]+|[कखगघ])\)?)+$/i;

// Turns the flat printed rows into section / sub-section headings followed by their rows.
// A heading that carries its own value is a single row, so it is not repeated as a section.
export function sectionRows(items: PrapatraItem[]): FormSectionRow[] {
  const rows: FormSectionRow[] = [];
  const runEnd = (from: number, same: (item: PrapatraItem) => boolean) => {
    let end = from;
    while (end < items.length && same(items[end])) end += 1;
    return end;
  };
  let head: string | undefined;
  let subHead: string | null | undefined;
  items.forEach((item, index) => {
    if (item.head !== head) {
      head = item.head;
      subHead = undefined;
      const own = runEnd(index, (entry) => entry.head === head) === index + 1 && !item.subHead && item.labelHi === head;
      if (head && !own) rows.push({ kind: "head", text: head });
    }
    const sub = item.subHead ?? null;
    const serial = sub && SERIAL.test(sub) ? sub : undefined;
    if (!serial && sub !== subHead) {
      subHead = sub;
      const end = runEnd(index, (entry) => entry.head === head && (entry.subHead ?? null) === sub);
      const repeatsRow = end === index + 1 && item.labelHi === sub;
      if (sub && sub !== head && !repeatsRow) rows.push({ kind: "subHead", text: sub });
    }
    rows.push({ kind: "item", item, index, nested: Boolean(sub) && !serial, serial });
  });
  return rows;
}

export type FormTableBlock = {
  columns: HeaderColumn[];
  rows: FormSectionRow[];
  shape: "single" | "yearly" | "split";
};

const YEAR_KEY = /^(\d{4}-\d{2}|\d{4}-\d{2}-\d{2}|mar\d{4})/;
const YEAR_SUFFIX = /^(.*?)[\s–—-]*(\d{4}-\d{2})$/;

// Rows printed once per year ("Total loan amount – 2020-21", "Audit completed – 2021-22") become one row with a column per year.
export function pivotYearRows(items: PrapatraItem[]): PrapatraItem[] {
  const single = (item: PrapatraItem) => Object.keys(item.values ?? {}).join() === "value" && YEAR_SUFFIX.test(item.label ?? "");
  const group = (item: PrapatraItem) => `${item.head}|${item.subHead ?? ""}|${YEAR_SUFFIX.exec(item.label ?? "")?.[1].trim()}`;
  const counts = new Map<string, Set<string>>();
  for (const item of items) if (single(item)) counts.set(group(item), (counts.get(group(item)) ?? new Set()).add(YEAR_SUFFIX.exec(item.label!)![2]));
  const pivoted = new Map<string, PrapatraItem>();
  const result: PrapatraItem[] = [];
  for (const item of items) {
    if (!single(item) || (counts.get(group(item))?.size ?? 0) < 2) { result.push(item); continue; }
    const [, base, year] = YEAR_SUFFIX.exec(item.label!)!;
    const key = group(item);
    let row = pivoted.get(key);
    if (!row) {
      const hiBase = YEAR_SUFFIX.exec(item.labelHi)?.[1].trim();
      row = { ...item, label: base.trim(), labelHi: hiBase || item.subHead || base.trim(), values: {} };
      pivoted.set(key, row);
      result.push(row);
    }
    row.values![year] = item.values!.value;
  }
  return result;
}

// Rows of one prapatra can carry different input shapes (single values, male/female/total, year columns).
// Rows with the same value keys share one table (in printed order), so each table only shows its own columns.
export function tableBlocks(form: PrapatraForm, language: PrapatraLanguage): FormTableBlock[] {
  const items = pivotYearRows(form.items);
  const columns = headerColumns({ ...form, items }, language);
  const signatures = items.map((item) => (item.values ? Object.keys(item.values).sort().join("|") : undefined));
  let carried: string | undefined;
  const filled = signatures.map((signature) => (carried = signature ?? carried));
  const first = filled.find((signature) => signature !== undefined);
  const resolved = filled.map((signature) => signature ?? first);
  if (first === undefined) return [{ columns, rows: sectionRows(items), shape: "split" }];
  const groups = new Map<string, PrapatraItem[]>();
  items.forEach((item, index) => {
    const signature = resolved[index] as string;
    groups.set(signature, [...(groups.get(signature) ?? []), item]);
  });
  const blocks: FormTableBlock[] = [];
  for (const [signature, items] of groups) {
    const keys = new Set(signature.split("|").filter(Boolean));
    const own = columns.filter((column) => keys.has(column.key));
    const shown = own.length ? own : columns;
    blocks.push({
      columns: shown,
      rows: sectionRows(items),
      shape: shown.length === 1 ? "single" : shown.some((column) => column.grouped || YEAR_KEY.test(column.key)) ? "yearly" : "split",
    });
  }
  return blocks;
}

export function hasReportedValues(form: PrapatraForm) {
  return form.items.some(
    (item) =>
      item.values &&
      Object.values(item.values).some((value) => value !== null && value !== undefined),
  );
}
