import Link from "next/link";
import { Factsheet } from "./factsheet";
import { loadLevel } from "../templates";
import { AmbiguousDistrictFactsheetError, legacyFactsheetDistrict, loadFactsheet, NoPrapatraSubmittedError } from "../server";
import type { FactsheetData } from "../data";
import type { View } from "../model";
import { demoTables } from "../demo";
import { reportApiFailure } from "@/lib/api/errors";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { LocationChildren } from "@/features/locations/components/location-children";
import { apiIdentity, locationSlug } from "@/features/locations/api-locations";
import { loadDistrictDirectory, resolveMasterLocation } from "@/features/locations/master-locations";

export async function LocationFactsheet({ path, levelSlug, view = "rural", demo = false }: { path: string; levelSlug: string; view?: View; demo?: boolean }) {
  const level = await loadLevel(levelSlug, view);
  let data: FactsheetData | undefined;
  let error;
  let noSubmission = false;
  let linkedDistrict: string | undefined;
  let identity: ReturnType<typeof apiIdentity>;
  let location: ReturnType<typeof resolveMasterLocation>;
  let choices: AmbiguousDistrictFactsheetError["choices"] | undefined;
  try {
    identity = apiIdentity(path);
    linkedDistrict = identity?.district ?? legacyFactsheetDistrict(path);
    location = resolveMasterLocation(path);
    if (!demo) data = await loadFactsheet(path, view);
  } catch (cause) {
    if (cause instanceof NoPrapatraSubmittedError) noSubmission = true;
    else error = reportApiFailure(cause, "Location factsheet");
    if (cause instanceof AmbiguousDistrictFactsheetError) choices = cause.choices;
  }
  const district = data?.district ?? location?.district ?? linkedDistrict;
  const isDistrict = level.slug === "district";
  const isZila = level.slug === "jila-panchayat";
  const isBlock = level.slug === "block";
  const fallbackLabel = decodeURIComponent(path.split("?")[0].split("/").at(-1) ?? level.label).replace(/-/g, " ");
  const fallbackTitle = /^[\d\s]+$/.test(fallbackLabel) || new URLSearchParams(path.split("?")[1]).has("directory") ? level.label : fallbackLabel;
  const title = demo ? `Demo ${level.label}` : isDistrict ? district ?? fallbackTitle
    : location?.name ?? data?.entity?.name ?? (isZila ? district ?? fallbackTitle : fallbackTitle);
  let directory;
  let directoryError;
  if (!demo && district && (isDistrict || isZila || isBlock)) {
    try { directory = loadDistrictDirectory(district); }
    catch (cause) { directoryError = reportApiFailure(cause, "Factsheet location directory"); }
  }
  const blockOptions = isBlock ? directory?.blocks.filter((option) =>
    location?.type === "kshetra-panchayat" ? apiIdentity(option.slug)?.entityId === identity?.entityId
      : locationSlug(option.name) === locationSlug(title)) : undefined;
  const block = isBlock ? blockOptions?.length === 1 ? blockOptions[0].slug : "" : undefined;
  const reported = data?.tables ?? [];
  const tables = demo ? demoTables(level.tables) : data ? [
    ...reported,
    ...level.tables.filter((table) => !reported.some((entry) => entry.id === table.id) && (view !== "urban" || level.slug !== "district" || !reported.length || reported.some((entry) => entry.title.split(" / ")[0] === table.title.split(" / ")[0])))
      .map((table) => ({ ...table, data: table.rows.map(() => table.cols.map(() => "Not reported")), note: "Department information is unavailable for this form." })),
  ] : level.tables;
  return <Factsheet level={{ ...level, views: undefined, tables }} title={title} view={view} dataPath={path} entity={data?.entity} district={district} noSubmission={noSubmission}
    crumbs={[{ label: "Uttar Pradesh", href: "/" }, ...(!isDistrict && !isZila && district ? [{ label: district }] : [])]}>
    {directory && <LocationChildren directory={directory} block={block} />}
    {directoryError && <RealtimeApiNotice error={directoryError} />}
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
    {!!data?.bodies.length && <details className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
      <summary className="cursor-pointer font-semibold">View Individual Local-Body Reports ({data.bodies.length})</summary>
      <div className="mt-3 flex flex-wrap gap-2">{data.bodies.map((body) => <Link key={body.path} href={body.path} prefetch={false} className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs underline">{body.name}</Link>)}</div>
    </details>}
  </Factsheet>;
}
