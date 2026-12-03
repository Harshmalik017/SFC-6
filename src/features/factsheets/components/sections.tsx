import { type Tbl, type Theme } from "../model";
import { buildSections } from "../summary-model";
import type { Counts } from "@/lib/domain/numbers";
import { FactTable } from "./fact-table";

export function factsheetSections(tables: Tbl[], theme: Theme, counts: Counts = {}) {
  return buildSections(tables, counts).map(({ category, categories }) => ({
    cat: category,
    node: <div className="space-y-4">{tables.filter((table) => categories.includes(table.cat)).map((table) => <FactTable key={table.id} t={table} theme={theme} counts={counts} />)}</div>,
  }));
}
