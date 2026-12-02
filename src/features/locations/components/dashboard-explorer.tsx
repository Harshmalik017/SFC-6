"use client";
import { useState } from "react";
import { LocationPicker } from "./location-picker";
import { StateMap } from "./state-map";
import { Card, CardContent } from "@/components/ui/card";
import type { ApiLocationIndex } from "../api-locations";
import type { ApiFailure } from "@/lib/api/errors";

export function DashboardExplorer({ view, initialIndex, initialError }: { view: "rural" | "urban"; initialIndex?: ApiLocationIndex; initialError?: ApiFailure }) {
  const [district, setDistrict] = useState("");
  const [districts, setDistricts] = useState(initialIndex?.districts ?? []);
  return <>
    <LocationPicker view={view} initialIndex={initialIndex} initialError={initialError} district={district} onDistrictChange={setDistrict} onDirectoryChange={setDistricts} />
    <Card><CardContent className="pt-6"><StateMap view={view} districts={districts} selectedSlug={district} onSelect={setDistrict} /></CardContent></Card>
  </>;
}
