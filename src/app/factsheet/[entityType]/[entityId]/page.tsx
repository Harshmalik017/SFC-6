import { notFound } from "next/navigation";
import { LocationFactsheet } from "@/features/factsheets/components/location-factsheet";
import { apiEntityPath } from "@/features/locations/api-locations";
import { isEntityId } from "@/lib/domain/entity-domain";

export default async function EntityFactsheet({ params: pendingParams, searchParams }: { params: Promise<{ entityType: string; entityId: string }>; searchParams: Promise<{ demo?: string; directory?: string | string[]; district?: string | string[] }> }) {
  const [params, query] = await Promise.all([pendingParams, searchParams]);
  if (!isEntityId(params.entityType) || Array.isArray(query.district) || (query.district !== undefined && !query.district.trim())) notFound();
  const type = params.entityType;
  let entityId: string;
  try { entityId = decodeURIComponent(params.entityId); } catch { notFound(); }
  if (query.directory !== undefined && (query.directory !== "master" || !query.district || type === "jila-panchayat")) notFound();
  const path = apiEntityPath(type, entityId, query.district) + (query.directory === "master" ? "&directory=master" : "");
  return <LocationFactsheet path={path} levelSlug={type === "kshetra-panchayat" ? "block" : type} view={type === "nagar-nikay" ? "urban" : "rural"} demo={query.demo === "1"} />;
}
