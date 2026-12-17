"use client";

import { useRouter } from "next/navigation";
import { ThemedSelect } from "@/components/ui/themed-select";
import { zilaDistrictPath } from "../api-locations";

export function DistrictSwitcher({ district, districts }: { district?: string; districts: string[] }) {
  const router = useRouter();
  return <div className="w-full sm:ml-auto sm:w-56">
    <ThemedSelect value={district ?? ""} label="District" placeholder="Select district" searchable clearable={false}
      options={districts.map((name) => ({ slug: name, name }))}
      onChange={(name) => { if (name !== district) router.push(zilaDistrictPath(name)); }} />
  </div>;
}
