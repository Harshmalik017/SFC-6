import { ENTITY_IDS } from "@/lib/domain/entity-domain";

export const PRAPATRA_ENTITY_TYPES = ENTITY_IDS;

export type PrapatraEntityType = (typeof PRAPATRA_ENTITY_TYPES)[number];
export type PrapatraLanguage = "hi" | "en" | "both";
export const NIKAY_TYPES = [
  "NAGAR_NIGAM",
  "NAGAR_PALIKA_PARISHAD",
  "NAGAR_PANCHAYAT",
] as const;
export type NikayType = (typeof NIKAY_TYPES)[number];

export const PRAPATRA_UNITS = [
  "INR",
  "INR_LAKH",
  "INR_THOUSAND",
  "MIXED",
  "COUNT",
  "KM",
  "HECTARE",
  "SQ_KM",
  "SQ_M",
  "KL",
  "TONNE",
  "PERCENT",
  "YEAR",
  "BOOLEAN",
  "LITRE",
  "RUPEE",
  "RUPEES",
  "TEXT",
  "AREA",
] as const;
export type PrapatraUnit = (typeof PRAPATRA_UNITS)[number];

export type PrapatraValue = number | string | boolean | null;

export type PrapatraEntity = {
  entityId: string;
  entityType: PrapatraEntityType;
  district: string;
  name: string;
  nikayType?: NikayType;
  headName?: string;
  wardCount?: number;
  electedMembers?: number;
  electedWomenMembers?: number;
  formationYear?: string;
  parentEntityId?: string;
};

export type PrapatraColumn = {
  key: string;
  labelHi?: string;
  label?: string;
  group?: string;
};

export type PrapatraItem = {
  head: string;
  subHead: string | null;
  labelHi: string;
  label?: string;
  isTotal?: boolean;
  unit?: PrapatraUnit;
  description?: string;
  values?: Record<string, PrapatraValue> | null;
};

export type PrapatraForm = {
  formNo: number;
  titleHi: string;
  title?: string;
  unit: PrapatraUnit;
  columns: PrapatraColumn[];
  items: PrapatraItem[];
  note?: string | null;
  total?: {
    labelHi: string;
    label?: string;
    values: Record<string, PrapatraValue>;
  };
  check?: Record<
    string,
    { labelHi: string; label?: string; values: Record<string, PrapatraValue> }
  >;
};

export type PrapatraEntityData = {
  entity: PrapatraEntity;
  forms: PrapatraForm[];
};

export type PrapatraPage = {
  pageSize: number;
  returned: number;
  nextCursor: string | null;
};

export type PrapatraResponse = {
  entityType: PrapatraEntityType;
  data: PrapatraEntityData[];
  page: PrapatraPage;
  generatedAt: string;
};

export type PrapatraQuery = {
  district?: string;
  entityId?: string | string[];
  nikayType?: NikayType;
  forms?: number[];
  fy?: string[];
  lang?: PrapatraLanguage;
  includeZero?: boolean;
  updatedSince?: string;
  pageSize?: number;
  cursor?: string;
};

export function isPrapatraEntityType(value: string): value is PrapatraEntityType {
  return PRAPATRA_ENTITY_TYPES.some((type) => type === value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(path: string, expected: string): never {
  throw new TypeError(`Invalid prapatra API response at ${path}: expected ${expected}`);
}

function text(record: Record<string, unknown>, key: string, path: string, optional = false) {
  const value = record[key];
  if (optional && (value === undefined || value === null)) return undefined;
  if (typeof value !== "string") fail(`${path}.${key}`, "string");
  return value;
}

function nullableText(
  record: Record<string, unknown>,
  key: string,
  path: string,
  optional = false,
) {
  const value = record[key];
  if (optional && value === undefined) return undefined;
  if (value !== null && typeof value !== "string") fail(`${path}.${key}`, "string or null");
  return value;
}

function valueRecord(record: Record<string, unknown>, key: string, path: string, nullable = false) {
  const value = record[key];
  if (nullable && value === null) return null;
  if (!isRecord(value)) fail(`${path}.${key}`, "object");
  const entries = Object.entries(value).map(([entryKey, entryValue]) => {
    if (
      entryValue !== null &&
      typeof entryValue !== "number" &&
      typeof entryValue !== "string" &&
      typeof entryValue !== "boolean"
    ) {
      fail(`${path}.${key}.${entryKey}`, "number, string, boolean, or null");
    }
    return [entryKey, entryValue] as const;
  });
  return Object.fromEntries(entries) as Record<string, PrapatraValue>;
}

function parseEntity(
  value: unknown,
  path: string,
  responseEntityType: PrapatraEntityType,
): PrapatraEntity {
  if (!isRecord(value)) fail(path, "object");
  const entityType = value.entityType ?? responseEntityType;
  if (
    typeof entityType !== "string" ||
    !isPrapatraEntityType(entityType)
  ) {
    fail(`${path}.entityType`, "a supported entity type");
  }
  const rawNikayType = text(value, "nikayType", path, true);
  const nikayType = rawNikayType === "नगरनिगम" || rawNikayType === "नगर निगम" ? "NAGAR_NIGAM"
    : rawNikayType === "नगर पालिका परिषद" ? "NAGAR_PALIKA_PARISHAD"
    : rawNikayType === "नगर पंचायत" ? "NAGAR_PANCHAYAT"
    : rawNikayType;
  for (const key of ["entityId", "district", "name"]) {
    if (!text(value, key, path)?.trim()) fail(`${path}.${key}`, "nonempty string");
  }
  if (nikayType !== undefined && !NIKAY_TYPES.includes(nikayType as NikayType)) {
    fail(`${path}.nikayType`, "a supported Nagar Nikay type");
  }
  return {
    entityId: text(value, "entityId", path)!,
    entityType,
    district: text(value, "district", path)!,
    name: text(value, "name", path)!,
    nikayType: nikayType as NikayType | undefined,
    headName: text(value, "headName", path, true),
    wardCount: typeof value.wardCount === "number" ? value.wardCount : undefined,
    electedMembers: typeof value.electedMembers === "number" ? value.electedMembers : undefined,
    electedWomenMembers:
      typeof value.electedWomenMembers === "number" ? value.electedWomenMembers : undefined,
    formationYear: text(value, "formationYear", path, true),
    parentEntityId: text(value, "parentEntityId", path, true),
  };
}

function parseValuesSummary(value: unknown, path: string) {
  if (!isRecord(value)) fail(path, "object");
  const hi = text(value, "labelHi", path, true);
  const en = text(value, "label", path, true);
  if (!hi && !en) fail(path, "at least one label");
  return {
    labelHi: hi ?? "",
    label: en,
    values: valueRecord(value, "values", path)!,
  };
}

function parseForm(value: unknown, path: string): PrapatraForm {
  if (!isRecord(value)) fail(path, "object");
  if (typeof value.formNo !== "number" || !Number.isInteger(value.formNo) || value.formNo < 1) fail(`${path}.formNo`, "positive integer");
  if (!Array.isArray(value.columns)) fail(`${path}.columns`, "array");
  if (!Array.isArray(value.items)) fail(`${path}.items`, "array");
  const columns = value.columns.map((column, index) => {
    const columnPath = `${path}.columns[${index}]`;
    if (!isRecord(column)) fail(columnPath, "object");
    return {
      key: text(column, "key", columnPath)!,
      labelHi: text(column, "labelHi", columnPath, true),
      label: text(column, "label", columnPath, true),
      group: text(column, "group", columnPath, true),
    };
  });
  const items = value.items.map((item, index) => {
    const itemPath = `${path}.items[${index}]`;
    if (!isRecord(item)) fail(itemPath, "object");
    const hi = text(item, "labelHi", itemPath, true);
    const en = text(item, "label", itemPath, true);
    if (!hi && !en) fail(itemPath, "at least one label");
    const unit = text(item, "unit", itemPath, true);
    if (unit !== undefined && !PRAPATRA_UNITS.includes(unit as PrapatraUnit)) {
      fail(`${itemPath}.unit`, "a supported unit");
    }
    return {
      head: nullableText(item, "head", itemPath) ?? "",
      subHead: nullableText(item, "subHead", itemPath)!,
      labelHi: hi ?? "",
      label: en,
      isTotal:
        item.isTotal === undefined
          ? undefined
          : typeof item.isTotal === "boolean"
            ? item.isTotal
            : fail(`${itemPath}.isTotal`, "boolean"),
      unit: unit as PrapatraUnit | undefined,
      description: text(item, "description", itemPath, true),
      values:
        item.values === undefined ? undefined : valueRecord(item, "values", itemPath, true),
    };
  });
  const note = nullableText(value, "note", path, true);
  const titleHi = text(value, "titleHi", path, true);
  const title = text(value, "title", path, true);
  if (!titleHi && !title) fail(path, "at least one title");
  const unit = text(value, "unit", path)!;
  if (!PRAPATRA_UNITS.includes(unit as PrapatraUnit)) fail(`${path}.unit`, "a supported unit");
  const total = value.total === undefined ? undefined : parseValuesSummary(value.total, `${path}.total`);
  const check =
    value.check === undefined
      ? undefined
      : isRecord(value.check)
        ? Object.fromEntries(
            Object.entries(value.check).map(([key, summary]) => [
              key,
              parseValuesSummary(summary, `${path}.check.${key}`),
            ]),
          )
        : fail(`${path}.check`, "object");
  return {
    formNo: value.formNo,
    titleHi: titleHi ?? "",
    title,
    unit: unit as PrapatraUnit,
    columns,
    items,
    note,
    total,
    check,
  };
}

export function parsePrapatraResponse(value: unknown): PrapatraResponse {
  if (!isRecord(value)) fail("response", "object");
  const entityType = value.entityType;
  if (
    typeof entityType !== "string" ||
    !isPrapatraEntityType(entityType)
  ) {
    fail("response.entityType", "a supported entity type");
  }
  if (!Array.isArray(value.data)) fail("response.data", "array");
  if (!isRecord(value.page)) fail("response.page", "object");
  if (
    typeof value.page.pageSize !== "number" || !Number.isInteger(value.page.pageSize) || value.page.pageSize < 1 || value.page.pageSize > 200 ||
    typeof value.page.returned !== "number" || !Number.isInteger(value.page.returned) || value.page.returned < 0 ||
    value.page.returned > value.page.pageSize || value.page.returned !== value.data.length ||
    (value.page.nextCursor !== null && typeof value.page.nextCursor !== "string")
  ) {
    fail("response.page", "valid page metadata");
  }
  if (typeof value.page.nextCursor === "string" && !value.page.nextCursor.trim()) fail("response.page.nextCursor", "nonempty cursor or null");
  const generatedAt = text(value, "generatedAt", "response")!;
  if (!Number.isFinite(Date.parse(generatedAt))) fail("response.generatedAt", "valid datetime");
  const data = value.data.map((entry, index) => {
    const path = `response.data[${index}]`;
    if (!isRecord(entry)) fail(path, "object");
    if (!Array.isArray(entry.forms)) fail(`${path}.forms`, "array");
    const parsedEntity = parseEntity(entry.entity, `${path}.entity`, entityType);
    if (parsedEntity.entityType !== entityType) {
      fail(`${path}.entity.entityType`, `to match response entityType ${entityType}`);
    }
    return {
      entity: parsedEntity,
      forms: entry.forms.map((form, formIndex) =>
        parseForm(form, `${path}.forms[${formIndex}]`),
      ),
    };
  });
  return {
    entityType,
    data,
    page: {
      pageSize: value.page.pageSize,
      returned: value.page.returned,
      nextCursor: value.page.nextCursor,
    },
    generatedAt,
  };
}
