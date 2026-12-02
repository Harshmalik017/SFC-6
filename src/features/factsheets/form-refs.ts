import { nr, type Tbl } from "./model";
import { ENTITY_IDS, type EntityId } from "@/lib/domain/entity-domain";

export type FormRef = { type: EntityId; formNo: number; title: string; indicators: { label: string; labelHi?: string }[] };

// Source forms behind a set of factsheet tables, taken from the `<entity>-form-<n>` table ids.
export function formRefs(tables: Tbl[]): FormRef[] {
  const refs = new Map<string, FormRef>();
  for (const table of tables) {
    const match = /(gram-panchayat|kshetra-panchayat|jila-panchayat|nagar-nikay)-form-(\d+)(?:-audit|-calculated)?$/.exec(table.id);
    const type = ENTITY_IDS.find((id) => id === match?.[1]);
    if (!match || !type) continue;
    const key = `${type}:${match[2]}`;
    const ref = refs.get(key) ?? { type, formNo: Number(match[2]), title: table.title.split(" / ")[0], indicators: [] };
    table.rows.forEach((row, index) => {
      const label = nr(row).l;
      if (!ref.indicators.some((item) => item.label === label)) ref.indicators.push({ label, labelHi: table.contexts?.[index] });
    });
    refs.set(key, ref);
  }
  return [...refs.values()].sort((a, b) => a.type.localeCompare(b.type) || a.formNo - b.formNo);
}
