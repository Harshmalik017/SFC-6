import { notFound } from "next/navigation";
import { LocationFactsheet } from "@/features/factsheets/components/location-factsheet";
import { apiEntityPath } from "@/features/locations/api-locations";
import { isEntityId } from "@/lib/domain/entity-domain";

export default async function EntityFactsheet({ params: pendingParams, searchParams }: { params: Promise<{ entityType: string; entityId: string }>; searchParams: Promise<{ demo?: string }> }) {
  const [params, query] = await Promise.all([pendingParams, searchParams]);
  if (!isEntityId(params.entityType)) notFound();
  const type = params.entityType;
  return <LocationFactsheet path={apiEntityPath(type, params.entityId)} levelSlug={type === "kshetra-panchayat" ? "block" : type} view={type === "nagar-nikay" ? "urban" : "rural"} demo={query.demo === "1"} />;
}
