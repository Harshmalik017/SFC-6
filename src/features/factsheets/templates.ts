import "server-only";
import { getLevel, resolve, type Level, type Tbl, type View } from "./model";
import type { FactsheetFormat } from "./formats";

// Retained blank layout contracts preserve PDF parity until a versioned schema API is supplied.
export async function loadLevel(slug: string, view: View): Promise<Level> {
  const level = getLevel(slug);
  if (!level) throw new Error(`Unknown factsheet level: ${slug}`);
  if (level.slug === "state") return level;
  const key = level.slug === "district" ? view === "urban" ? "district-urban" : "jila-panchayat"
    : level.slug === "block" ? "kshetra-panchayat" : level.slug;
  let tables: Tbl[];
  switch (key) {
    case "jila-panchayat": tables = (await import("./layouts/jila-panchayat")).default; break;
    case "district-urban": tables = (await import("./layouts/district-urban")).default; break;
    case "kshetra-panchayat": tables = (await import("./layouts/kshetra-panchayat")).default; break;
    case "gram-panchayat": tables = (await import("./layouts/gram-panchayat")).default; break;
    case "nagar-nikay": tables = (await import("./layouts/nagar-nikay")).default; break;
    default: throw new Error(`Unknown factsheet layout: ${key}`);
  }
  return { ...level, views: undefined, tables };
}

export async function loadFactsheetFormat(format: FactsheetFormat) {
  const level = await loadLevel(format.levelSlug, format.view);
  return { level, tables: resolve(level, format.view).tables };
}
