import Link from "next/link";
import { Factsheet } from "./factsheet";
import { loadLevel } from "../templates";
import { loadFactsheet } from "../server";
import type { FactsheetData } from "../data";
import type { View } from "../model";
import { apiFailure } from "@/lib/api/errors";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { apiDistrictPath } from "@/features/locations/api-locations";
import { LocationChildren } from "@/features/locations/components/location-children";
import { ENTITY_DOMAINS } from "@/lib/domain/entity-domain";

export async function LocationFactsheet({ path, levelSlug, view = "rural" }: { path: string; levelSlug: string; view?: View }) {
  const level = await loadLevel(levelSlug, view);
  let data: FactsheetData | undefined;
  let error;
  try {
    data = await loadFactsheet(path, view);
  } catch (cause) {
    error = apiFailure(cause);
    console.error("Factsheet page unavailable", { code: error.code, status: error.status });
  }
  const district = data?.district;
  const isDistrict = level.slug === "district";
  const fallbackTitle = decodeURIComponent(path.split("/").at(-1) ?? level.label).replace(/-/g, " ");
  const title = isDistrict ? district ?? fallbackTitle : data?.entity?.name ?? fallbackTitle;
  const reported = data?.tables ?? [];
  const tables = data ? [
    ...reported,
    ...level.tables.filter((table) => !reported.some((entry) => entry.id === table.id) && (view !== "urban" || level.slug !== "district" || !reported.length || reported.some((entry) => entry.title.split(" / ")[0] === table.title.split(" / ")[0])))
      .map((table) => ({ ...table, data: table.rows.map(() => table.cols.map(() => "Not reported")), note: "The API did not return this selected form. No submission values have been substituted." })),
  ] : level.tables;
  return <Factsheet level={{ ...level, views: undefined, tables }} title={title} view={view} dataPath={path}
    crumbs={[{ label: "Uttar Pradesh", href: "/" }, ...(!isDistrict && district ? [{ label: district, href: `${apiDistrictPath(district)}?view=${view}` }] : [])]}>
    {error && <RealtimeApiNotice error={error} />}
    {data?.entity && <p className="break-all text-xs text-amber-900">Department ID: {data.entity.entityId} · {ENTITY_DOMAINS[data.entity.entityType].label}</p>}
    {data?.source && <p className="max-w-3xl break-words text-xs leading-relaxed text-amber-900">{data.source}</p>}
    {!!data?.warnings.length && <details className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-950">
      <summary className="cursor-pointer font-semibold">Coverage and source checks ({data.warnings.length})</summary>
      <ul className="mt-2 list-inside list-disc space-y-1">{data.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
    </details>}
    {district && (isDistrict || level.slug === "block") && <LocationChildren district={district} type={isDistrict ? view === "urban" ? "nagar-nikay" : "kshetra-panchayat" : "gram-panchayat"} parentId={isDistrict ? undefined : data?.entity?.entityId} />}
    {!!data?.bodies.length && <details className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
      <summary className="cursor-pointer font-semibold">Inspect individual submissions ({data.bodies.length})</summary>
      <div className="mt-3 flex flex-wrap gap-2">{data.bodies.map((body) => <Link key={body.path} href={body.path} prefetch={false} className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs underline">{body.name}</Link>)}</div>
    </details>}
  </Factsheet>;
}
