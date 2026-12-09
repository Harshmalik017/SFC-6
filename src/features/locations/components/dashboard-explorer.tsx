"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocationPicker } from "./location-picker";
import { StateMap } from "./state-map";
import { Card, CardContent } from "@/components/ui/card";
import { useLocations } from "./use-locations";
import { uniqueZilaForDistrict, type ApiLocationIndex } from "../api-locations";
import type { ApiFailure } from "@/lib/api/errors";

export function DashboardExplorer({ view, initialIndex, initialError }: { view: "rural" | "urban"; initialIndex?: ApiLocationIndex; initialError?: ApiFailure }) {
  const router = useRouter();
  const directory = useLocations(initialIndex, initialError);
  const [selectedPath, setSelectedPath] = useState("");
  const [mapDistrict, setMapDistrict] = useState("");
  const selected = directory.index?.locations.find((location) => location.path === selectedPath);
  const selectLocation = (path: string) => {
    const location = directory.index?.locations.find((entry) => entry.path === path);
    setSelectedPath(location?.path ?? "");
    setMapDistrict(location?.entity.district ?? "");
  };
  const selectDistrict = (district: string) => {
    const location = uniqueZilaForDistrict(directory.index, district);
    setMapDistrict(district);
    setSelectedPath(location?.path ?? "");
    if (location) router.push(location.path);
  };
  return <>
    <LocationPicker key={`${view}:${selectedPath}`} view={view} directory={directory} selectedPath={selectedPath} district={selected?.entity.district ?? ""} onSelect={selectLocation} />
    <Card><CardContent className="pt-6">
      {mapDistrict && !selected && <p role="status" className="mb-3 text-sm text-amber-900">Select a Zila Panchayat above to continue; the map does not uniquely identify a record.</p>}
      <StateMap districts={directory.index?.districts ?? []} selectedSlug={mapDistrict} onSelect={selectDistrict} />
    </CardContent></Card>
  </>;
}
