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
  TEXT: "Text",
  AREA: "Area (unit unspecified)",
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
      display: raw.toLocaleString("en-IN", { maximumFractionDigits: 20 }),
      raw,
    };
  }
  return { state: "value", display: raw, raw };
}

export function displaySummaryValue(value: PrapatraValue) {
  if (value === null) return "Not reported";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    return value.toLocaleString("en-IN", { maximumFractionDigits: 20 });
  }
  return value;
}

export function formForDownload(form: PrapatraForm) {
  return form;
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

export function headerColumns(form: PrapatraForm, language: PrapatraLanguage, sourceOnly = false) {
  const declared = form.columns.map<HeaderColumn>((column) => ({
    column,
    key: column.key,
    label: sourceOnly && (column.labelHi || column.label)
      ? localized(column.labelHi ?? "", column.label, language)
      : localized(column.labelHi || KEY_LABELS[column.key]?.[0] || "", column.label || KEY_LABELS[column.key]?.[1] || column.key, language),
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
  additionalFields?: boolean;
};

export function formTableBlocks(form: PrapatraForm, language: PrapatraLanguage): FormTableBlock[] {
  const columns = headerColumns(form, language, true);
  const chunks: { keys: string[]; items: PrapatraItem[] }[] = [];
  for (const item of form.items) {
    const keys = Object.keys(item.values ?? {});
    const previous = chunks.at(-1);
    if (previous && keys.length === previous.keys.length && keys.every((key) => previous.keys.includes(key))) {
      previous.items.push(item);
    } else {
      chunks.push({ keys, items: [item] });
    }
  }
  if (!chunks.length) return [{ columns: columns.filter((column) => form.columns.some((declared) => declared.key === column.key)), rows: [] }];

  const used = new Set(chunks.flatMap((chunk) => chunk.keys));
  const additional = columns.filter((column) => form.columns.some((declared) => declared.key === column.key) && !used.has(column.key));
  const blocks = chunks.map((chunk) => ({
    columns: columns.filter((column) => chunk.keys.includes(column.key)),
    rows: sectionRows(chunk.items),
  }));
  if (blocks.length === 1) {
    blocks[0].columns = columns.filter((column) => used.has(column.key) || additional.includes(column));
  } else if (additional.length) {
    return [...blocks, { columns: additional, rows: [], additionalFields: true }];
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
