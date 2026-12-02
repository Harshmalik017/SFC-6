import { notFound } from "next/navigation";
import { LocationFactsheet } from "@/components/location-factsheet";
import { apiEntityPath } from "@/lib/api-locations";
import { isEntityId } from "@/lib/entity-domain";

export default function EntityFactsheet({ params }: { params: { entityType: string; entityId: string } }) {
  if (!isEntityId(params.entityType)) notFound();
  const type = params.entityType;
  return <LocationFactsheet path={apiEntityPath(type, params.entityId)} levelSlug={type === "kshetra-panchayat" ? "block" : type} view={type === "nagar-nikay" ? "urban" : "rural"} />;
}
