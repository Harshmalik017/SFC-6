import "server-only";
import { nr } from "./model";
import { loadLevel } from "./templates";
import { UNIT_LABELS } from "@/lib/domain/prapatra-view";
import schemas from "./form-schemas.json";
import type { PrapatraEntityType, PrapatraForm, PrapatraUnit } from "@/lib/api/prapatra-types";

const unitOf = (label: string | undefined): PrapatraUnit => (Object.entries(UNIT_LABELS).find(([, text]) => text === label)?.[0] as PrapatraUnit | undefined) ?? "MIXED";

// Blank field definitions, used when the department API cannot supply a form. The schema snapshot covers every form; the factsheet layouts are a last resort.
export async function bundledForm(type: PrapatraEntityType, formNo: number): Promise<PrapatraForm | undefined> {
  const snapshot = (schemas as unknown as { id: string; forms: PrapatraForm[] }[]).find((entry) => entry.id === type)?.forms.find((form) => form.formNo === formNo);
  if (snapshot) return snapshot;
  const level = await loadLevel(type === "kshetra-panchayat" ? "block" : type, type === "nagar-nikay" ? "urban" : "rural");
  const table = level.tables.find((entry) => new RegExp(`-form-${formNo}$`).test(entry.id));
  if (!table) return;
  const keys = table.columnKeys ?? table.cols;
  return {
    formNo, titleHi: table.title, title: table.title, unit: unitOf(table.unit),
    columns: keys.map((key, index) => ({ key, label: table.cols[index] ?? key })),
    items: table.rows.map((row, index) => {
      const { l, u } = nr(row);
      return { head: "", subHead: null, labelHi: table.contexts?.[index] ?? l, label: l, unit: unitOf(u ?? table.unit), values: null };
    }),
    note: null,
  };
}
