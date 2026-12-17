"use client";
import { useState } from "react";
import { LocationPicker } from "./location-picker";
import { StateMap } from "./state-map";
import { Card, CardContent } from "@/components/ui/card";

export function DashboardExplorer({ view, districts }: { view: "rural" | "urban"; districts: string[] }) {
  const [district, setDistrict] = useState("");
  return <>
    <LocationPicker initialView={view} districts={districts} district={district} onSelect={setDistrict} />
    <Card><CardContent className="pt-6">
      <StateMap districts={districts} selectedDistrict={district} />
    </CardContent></Card>
  </>;
}
