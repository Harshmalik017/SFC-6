import { CATS, type Tbl, type Theme } from "../model";
import type { Counts } from "@/lib/domain/numbers";
import { FactTable } from "./fact-table";

export function factsheetSections(tables: Tbl[], theme: Theme, counts: Counts = {}) {
  return CATS.filter((category) => tables.some((table) => table.cat === category)).map((category) => ({
    cat: category,
    node: <div className="space-y-4">{tables.filter((table) => table.cat === category).map((table) => <FactTable key={table.id} t={table} theme={theme} counts={counts} />)}</div>,
  }));
}
