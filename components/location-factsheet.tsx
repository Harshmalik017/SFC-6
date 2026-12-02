"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Factsheet } from "@/components/factsheet";
import { ApiLocationNotice, useApiLocations } from "@/components/api-location-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiDistrictPath, apiIdentity, apiLocationCounts, localLocationForPath, resolveApiLocation, type ApiLocation } from "@/lib/api-locations";
import { ENTITY_DOMAINS } from "@/lib/entity-domain";
import { getLevel, type View } from "@/lib/factsheet";

export function LocationFactsheet({ path, levelSlug, view = "rural" }: { path: string; levelSlug: string; view?: View }) {
  const { index, local } = useApiLocations();
  const router = useRouter();
  const identity = apiIdentity(path);
  const resolved = index ? resolveApiLocation(index, path) : undefined;
  const location = resolved?.kind === "entity" ? resolved.location : undefined;
  const localLocation = !location && resolved?.kind !== "district" && local ? localLocationForPath(local.locations, path) : undefined;
  const district = resolved?.kind === "district" ? resolved.district : location?.entity.district ?? localLocation?.district;
  const isDistrict = levelSlug === "district";
  const bodyType = location?.entity.entityType ?? identity?.entityType;
  const level = getLevel(isDistrict ? "district" : bodyType === "kshetra-panchayat" ? "block" : bodyType ?? levelSlug)!;
  const parent = location?.parentEntityId ? index?.locations.find(({ entity }) => entity.entityType === "kshetra-panchayat" && entity.entityId === location.parentEntityId) : undefined;
  const children = index?.locations.filter((item) => isDistrict
    ? item.entity.district === district && (view === "urban" ? item.entity.entityType === "nagar-nikay" : item.entity.entityType === "kshetra-panchayat" || (item.entity.entityType === "gram-panchayat" && !item.parentEntityId))
    : bodyType === "kshetra-panchayat" && item.entity.entityType === "gram-panchayat" && item.entity.district === district && item.parentEntityId === location?.entity.entityId) ?? [];
  useEffect(() => {
    if (!isDistrict && location && path !== location.path) router.replace(location.path);
  }, [isDistrict, location, path, router]);
  const dataPath = isDistrict && district ? apiDistrictPath(district) : location?.path ?? path;
  const title = location?.entity.name ?? localLocation?.name ?? district ?? identity?.entityId ?? level.label;
  const parentPath = location?.legacyPath ?? localLocation?.route;
  const localChildren = local?.locations.filter((item) => {
    if (item.district !== district) return false;
    if (isDistrict) return item.entityType === (view === "urban" ? "nagar-nikay" : "kshetra-panchayat");
    const parts = item.route.split("/");
    return (bodyType === "kshetra-panchayat" || levelSlug === "block") && item.entityType === "gram-panchayat" && `/block/${parts[2]}/${parts[3]}` === parentPath;
  }) ?? [];
  const renderLink = (item: ApiLocation) => <Link key={item.path} href={item.path} className="rounded-full border border-amber-200 bg-[#fffaf0] px-3 py-1.5 text-sm text-amber-950 shadow-clay-soft hover:underline">{item.entity.name}{item.entity.entityType === "gram-panchayat" && isDistrict ? " (parent block unavailable)" : ""}</Link>;
  return <Factsheet
    level={level} title={title} view={bodyType === "nagar-nikay" ? "urban" : view}
    counts={index ? apiLocationCounts(index, district, bodyType === "kshetra-panchayat" ? location?.entity.entityId : undefined) : {}}
    dataPath={dataPath}
    crumbs={[
      { label: "Uttar Pradesh", href: "/" },
      ...(!isDistrict && district ? [{ label: district, href: `${apiDistrictPath(district)}?view=${bodyType === "nagar-nikay" ? "urban" : "rural"}` }] : []),
      ...(parent ? [{ label: parent.entity.name, href: parent.path }] : []),
    ]}
  >
    <ApiLocationNotice />
    {resolved?.kind === "unavailable" && <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">{resolved.message} <Link href="/" className="underline">Open explorer</Link></p>}
    {localLocation && <p className="text-xs text-amber-900">Local location only: {localLocation.name}. No unique department identity or reported values have been assigned.</p>}
    {location && <p className="break-all text-xs text-amber-900">Department ID: {location.entity.entityId} · {ENTITY_DOMAINS[location.entity.entityType].label}{location.localFields.length ? ` · Local supplement: ${location.localFields.join(", ")}` : ""}{location.blockName && !parent ? ` · Parent block name (local): ${location.blockName}; no verified API parent ID` : ""}</p>}
    {(children.length > 0 || localChildren.length > 0) && <Card className="border-amber-200 bg-amber-50/70">
      <CardHeader><CardTitle>{isDistrict ? view === "urban" ? "Select Nagar Nikay" : "Select Block / Gram Panchayat" : "Select Gram Panchayat"}</CardTitle></CardHeader>
      <CardContent className="flex flex-wrap gap-2">{children.map(renderLink)}{localChildren.map((item) => <Link key={item.route} href={item.route} className="rounded-full border border-dashed border-amber-300 bg-white px-3 py-1.5 text-sm text-amber-950 hover:underline">{item.name} (local only)</Link>)}</CardContent>
    </Card>}
  </Factsheet>;
}
