import "server-only";
import { fetchPrapatraPage, PrapatraApiError } from "@/lib/api/prapatra-client";
import { aggregateTables, compactTables, financialComponents, validateBody } from "./indicators";
import { nr, type Tbl, type View } from "./model";
import { headerColumns } from "@/lib/domain/prapatra-view";
import type { EntityId } from "@/lib/domain/entity-domain";
import type { PrapatraEntityData } from "@/lib/api/prapatra-types";
import { createHash } from "node:crypto";
import { apiConfig } from "@/lib/api/config";

const forms: Record<EntityId, number[]> = {
  "jila-panchayat": [3, 4, 10, 11], "kshetra-panchayat": [2, 3, 5, 6],
  "gram-panchayat": [3, 4, 10, 11], "nagar-nikay": [5, 7],
};
const labels = { NAGAR_NIGAM: "Nagar Nigam", NAGAR_PALIKA_PARISHAD: "Nagar Palika Parishad", NAGAR_PANCHAYAT: "Nagar Panchayat" };
type Sum = { value: number; count: number };
type Group = {
  type: EntityId; bodies: number; tables: Map<string, Tbl>; sums: Map<string, Sum>;
  ratios: Map<string, { numerator: number; denominator: number; count: number }>;
  schemas: Map<number, string>;
};

function unsupported(message: string): never {
  throw new PrapatraApiError(502, "STATE_AGGREGATION_REQUIRED", `${message} No partial State total has been published. A backend State-summary service is required for this selection.`);
}

async function scanStateSummary(view: View, signal?: AbortSignal) {
  const types: EntityId[] = view === "urban" ? ["nagar-nikay"] : ["jila-panchayat", "kshetra-panchayat", "gram-panchayat"];
  const groups = new Map<string, Group>();
  const seen = new Set<string>();
  const generated = new Set<string>();
  const budget = AbortSignal.timeout(90_000);
  const activeSignal = signal ? AbortSignal.any([signal, budget]) : budget;
  let pages = 0;
  for (const type of types) {
    let cursor: string | undefined;
    const cursors = new Set<string>();
    do {
      if (++pages > 60 || budget.aborted) unsupported("The State scan exceeded its safe request budget.");
      if (cursor && cursors.has(cursor)) unsupported("The API repeated a pagination cursor.");
      if (cursor) cursors.add(cursor);
      // Pace this explicit bulk operation below the upstream per-token request ceiling.
      if (pages > 1) await new Promise<void>((resolve, reject) => {
        const abort = () => { clearTimeout(timer); reject(new PrapatraApiError(408, "REQUEST_ABORTED", "State summary cancelled; no partial totals were published.")); };
        const timer = setTimeout(() => { activeSignal.removeEventListener("abort", abort); resolve(); }, 600);
        activeSignal.addEventListener("abort", abort, { once: true });
        if (activeSignal.aborted) abort();
      });
      const response = await fetchPrapatraPage(type, { forms: forms[type], includeZero: true, lang: "both", pageSize: 200, cursor }, activeSignal);
      generated.add(response.generatedAt);
      const batches = new Map<string, PrapatraEntityData[]>();
      for (const body of response.data) {
        validateBody(body, forms[type]);
        const id = `${type}:${body.entity.entityId}`;
        if (seen.has(id)) unsupported("Duplicate submissions were returned without revision-selection rules.");
        seen.add(id);
        const group = type === "nagar-nikay" ? body.entity.nikayType ? labels[body.entity.nikayType] : "Unclassified"
          : type === "jila-panchayat" ? "Zila Panchayat" : type === "kshetra-panchayat" ? "Kshetra Panchayat" : "Gram Panchayat";
        batches.set(group, [...(batches.get(group) ?? []), body]);
      }
      for (const [label, bodies] of batches) {
        const group = groups.get(label) ?? { type, bodies: 0, tables: new Map<string, Tbl>(), sums: new Map<string, Sum>(), ratios: new Map(), schemas: new Map<number, string>() };
        group.bodies += bodies.length;
        // A changing schema must not shift row positions and corrupt accumulated sums.
        for (const body of bodies) for (const form of body.forms) {
          const schema = JSON.stringify({ columns: headerColumns(form, "en"), rows: form.items.map((item) => [item.label, item.labelHi, item.head, item.subHead, item.unit]), unit: form.unit });
          const previous = group.schemas.get(form.formNo);
          if (previous && previous !== schema) unsupported("Incompatible reporting schemas were returned.");
          group.schemas.set(form.formNo, schema);
        }
        const aggregated = aggregateTables(type, bodies, bodies.length, label, forms[type], (tableId, row, column, value, count) => {
          const key = `${tableId}:${row}:${column}`;
          const previous = group.sums.get(key) ?? { value: 0, count: 0 };
          group.sums.set(key, { value: previous.value + value, count: previous.count + count });
        });
        for (const table of aggregated.tables) {
          if (!group.tables.has(table.id)) group.tables.set(table.id, { ...table, data: undefined });
        }
        for (const [key, components] of financialComponents(type, bodies)) {
          const previous = group.ratios.get(key) ?? { numerator: 0, denominator: 0, count: 0 };
          group.ratios.set(key, { numerator: previous.numerator + components.numerator, denominator: previous.denominator + components.denominator, count: previous.count + components.count });
        }
        groups.set(label, group);
      }
      cursor = response.page.nextCursor ?? undefined;
    } while (cursor);
  }
  if (!seen.size) throw new PrapatraApiError(404, "NOT_FOUND", "No reported submissions were returned for this State view.");
  const tables = [...groups.entries()].flatMap(([label, group]) => {
    const populated = [...group.tables.values()].map((table): Tbl => ({
      ...table,
      note: `Reported ${label} submissions only. Coverage denominator is ${group.bodies} API-returned bodies, not all eligible bodies. Yearly reporting cohorts can differ. Gross same-tier amounts only; transfers across tiers can overlap.`,
      data: table.rows.map((row, rowIndex) => table.cols.map((_, columnIndex) => {
        const key = (table.columnKeys ?? table.cols)[columnIndex];
        if (table.id.endsWith("-calculated")) {
          const pair = group.ratios.get(`${nr(row).l}::${key}`);
          return pair && pair.denominator > 0 ? `${(pair.numerator / pair.denominator * 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })} [${pair.count}/${group.bodies}]` : `Unavailable [${pair?.count ?? 0}/${group.bodies}]`;
        }
        const sum = group.sums.get(`${table.id}:${rowIndex}:${key}`);
        return sum ? `${sum.value.toLocaleString("en-IN", { maximumFractionDigits: 2 })} [${sum.count}/${group.bodies}]` : `Not reported [0/${group.bodies}]`;
      })),
    }));
    return compactTables(group.type, populated);
  });
  return { tables, bodies: seen.size, generatedAt: [...generated].sort(), note: "Reported submissions only. Not a certified State census or consolidated cross-tier total. Coverage and reporting cohorts vary by indicator and year." };
}

type StateSummary = Awaited<ReturnType<typeof scanStateSummary>>;
const cached = new Map<string, { expires: number; value: StateSummary }>();
const pending = new Map<string, Promise<StateSummary>>();

export async function loadStateSummary(view: View, signal?: AbortSignal): Promise<StateSummary> {
  if (signal?.aborted) throw new PrapatraApiError(408, "REQUEST_ABORTED", "State summary request cancelled.");
  const config = apiConfig();
  const key = createHash("sha256").update(JSON.stringify([config.baseUrl, config.token, view])).digest("hex");
  for (const [id, entry] of cached) if (entry.expires <= Date.now()) cached.delete(id);
  const hit = cached.get(key);
  if (hit) return hit.value;
  let task = pending.get(key);
  if (!task) {
    if (pending.size >= 1) throw new PrapatraApiError(429, "SERVER_BUSY", "A State summary is already being calculated. Retry after it completes.", 5);
    // Shared scans keep their own bounded budget; one disconnected viewer must not cancel other viewers.
    task = scanStateSummary(view).then((value) => {
      if (config.cacheTtlMs > 0 && Buffer.byteLength(JSON.stringify(value)) <= 2 * 1024 * 1024) {
        cached.clear();
        cached.set(key, { value, expires: Date.now() + config.cacheTtlMs });
      }
      return value;
    }).finally(() => pending.delete(key));
    pending.set(key, task);
  }
  if (!signal) return task;
  if (signal.aborted) throw new PrapatraApiError(408, "REQUEST_ABORTED", "State summary request cancelled.");
  return new Promise<StateSummary>((resolve, reject) => {
    const abort = () => reject(new PrapatraApiError(408, "REQUEST_ABORTED", "State summary request cancelled."));
    signal.addEventListener("abort", abort, { once: true });
    task.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}
