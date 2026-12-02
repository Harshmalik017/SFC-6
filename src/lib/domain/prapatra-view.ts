import type {
  PrapatraColumn,
  PrapatraForm,
  PrapatraItem,
  PrapatraLanguage,
  PrapatraUnit,
  PrapatraValue,
} from "@/lib/api/prapatra-types";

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

export function displaySummaryValue(value: PrapatraValue) {
  if (value === null) return "Not reported";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  }
  return value;
}

export function exportValue(item: PrapatraItem, columnKey: string) {
  return displayValue(item, columnKey).display;
}

export type HeaderColumn = {
  column?: PrapatraColumn;
  key: string;
  label: string;
  group?: string;
  grouped: boolean;
};

export function headerColumns(form: PrapatraForm, language: PrapatraLanguage) {
  const declared = form.columns.map<HeaderColumn>((column) => ({
    column,
    key: column.key,
    label: localized(column.labelHi ?? "", column.label || column.key, language),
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
      label: key,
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

export function hasReportedValues(form: PrapatraForm) {
  return form.items.some(
    (item) =>
      item.values &&
      Object.values(item.values).some((value) => value !== null && value !== undefined),
  );
}
