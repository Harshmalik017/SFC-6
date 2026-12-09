import Link from "next/link";
import { Factsheet } from "./factsheet";
import { loadLevel } from "../templates";
import { AmbiguousDistrictFactsheetError, loadFactsheet } from "../server";
import type { FactsheetData } from "../data";
import type { View } from "../model";
import { demoTables } from "../demo";
import { reportApiFailure } from "@/lib/api/errors";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { LocationChildren } from "@/features/locations/components/location-children";

export async function LocationFactsheet({ path, levelSlug, view = "rural", demo = false }: { path: string; levelSlug: string; view?: View; demo?: boolean }) {
  const level = await loadLevel(levelSlug, view);
  let data: FactsheetData | undefined;
  let error;
  let choices: AmbiguousDistrictFactsheetError["choices"] | undefined;
  try {
    if (!demo) data = await loadFactsheet(path, view);
  } catch (cause) {
    error = reportApiFailure(cause, "Location factsheet");
    if (cause instanceof AmbiguousDistrictFactsheetError) choices = cause.choices;
  }
  const district = data?.district;
  const isDistrict = level.slug === "district";
  const fallbackTitle = decodeURIComponent(path.split("?")[0].split("/").at(-1) ?? level.label).replace(/-/g, " ");
  const title = demo ? `Demo ${level.label}` : isDistrict ? district ?? fallbackTitle : data?.entity?.name ?? fallbackTitle;
  const reported = data?.tables ?? [];
  const tables = demo ? demoTables(level.tables) : data ? [
    ...reported,
    ...level.tables.filter((table) => !reported.some((entry) => entry.id === table.id) && (view !== "urban" || level.slug !== "district" || !reported.length || reported.some((entry) => entry.title.split(" / ")[0] === table.title.split(" / ")[0])))
      .map((table) => ({ ...table, data: table.rows.map(() => table.cols.map(() => "Not reported")), note: "Department information is unavailable for this form." })),
  ] : level.tables;
  return <Factsheet level={{ ...level, views: undefined, tables }} title={title} view={view} dataPath={path} entity={data?.entity}
    crumbs={[{ label: "Uttar Pradesh", href: "/" }, ...(!isDistrict && district && data?.entity?.entityType !== "jila-panchayat" ? [{ label: district }] : [])]}>
    {error && <RealtimeApiNotice error={error} />}
    {choices && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
      <p className="font-semibold">Select a department record</p>
      <ul className="mt-3 flex flex-wrap gap-2">{choices.map((choice) => <li key={choice.path}><Link prefetch={false} href={choice.path} className="inline-block rounded-full border border-amber-200 bg-white px-3 py-1.5 underline">{choice.name}</Link></li>)}</ul>
    </div>}
    {demo && <p role="status" className="rounded-2xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-950">Demo data: illustrative values for layout testing only. They are not reported figures. <Link prefetch={false} href="?" className="font-semibold underline">Exit demo</Link></p>}
    {!!data?.warnings.length && <details className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-950">
      <summary className="cursor-pointer font-semibold">Data Notes ({data.warnings.length})</summary>
      <ul className="mt-2 list-inside list-disc space-y-1">{data.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
    </details>}
    {district && (isDistrict || level.slug === "block") && <LocationChildren district={district} type={isDistrict ? view === "urban" ? "nagar-nikay" : "kshetra-panchayat" : "gram-panchayat"} parentId={isDistrict ? undefined : data?.entity?.entityId} />}
    {!!data?.bodies.length && <details className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
      <summary className="cursor-pointer font-semibold">View Individual Local-Body Reports ({data.bodies.length})</summary>
      <div className="mt-3 flex flex-wrap gap-2">{data.bodies.map((body) => <Link key={body.path} href={body.path} prefetch={false} className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs underline">{body.name}</Link>)}</div>
    </details>}
  </Factsheet>;
}
