"use client";

import { useState } from "react";
import { LocationPicker } from "@/components/location-picker";
import { StateMap } from "@/components/state-map";
import { Card, CardContent } from "@/components/ui/card";

export function DashboardExplorer({ view }: { view: "rural" | "urban" }) {
  const [selectedDistrict, setSelectedDistrict] = useState("");

  return (
    <>
      <LocationPicker
        key={view}
        view={view}
        district={selectedDistrict}
        onDistrictChange={setSelectedDistrict}
      />
      <Card>
        <CardContent className="pt-6">
          <StateMap
            view={view}
            selectedSlug={selectedDistrict}
            onSelect={setSelectedDistrict}
          />
        </CardContent>
      </Card>
    </>
  );
}
