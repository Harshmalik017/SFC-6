"use client";
import { useState } from "react";
import { MousePointerClick } from "lucide-react";
import { useRouter } from "next/navigation";
import map from "@/lib/up-map.json";
import { useApiLocations } from "@/components/api-location-provider";
import { apiDistrictPath, resolveApiLocation } from "@/lib/api-locations";
export function StateMap({ selectedSlug = "", onSelect, view = "rural" }: { selectedSlug?: string; onSelect?: (slug: string) => void; view?: "rural" | "urban" }) {
  const router = useRouter();
  const { index } = useApiLocations();
  const districts = map.districts.map((district) => {
    const resolved = index ? resolveApiLocation(index, apiDistrictPath(district.slug)) : undefined;
    const apiName = index?.districts.includes(district.name) ? district.name : resolved?.kind === "district" ? resolved.district : undefined;
    return { ...district, apiName };
  });
  const [hovered, setHovered] = useState<string | null>(null);
  const [internalSelected, setInternalSelected] = useState("");
  const selected = onSelect ? selectedSlug : internalSelected;
  const active = hovered ?? selected;
  const selectedDistrict = districts.find((district) => district.apiName === selected);
  const choose = (name?: string) => {
    if (!name) return;
    if (onSelect) onSelect(name);
    else setInternalSelected(name);
    router.push(`${apiDistrictPath(name)}?view=${view}`);
  };
  return (
    <div>
      <p className="mb-3 flex items-center gap-2 text-sm text-amber-900/65">
        <MousePointerClick className="h-4 w-4 text-orange-600" />
        {selectedDistrict
          ? <span><b className="text-amber-950">{selectedDistrict.apiName}</b> selected</span>
          : hovered
            ? <b className="text-amber-950">{hovered}</b>
            : "Map geometry is local; only uniquely matched API districts can be opened."}
      </p>
      <svg viewBox={`0 0 ${map.w} ${map.h}`} className="mx-auto h-auto w-full max-w-4xl" role="group" aria-label="Uttar Pradesh district map">
        {districts.map((district) => {
          const isSelected = selected === district.apiName;
          const isHovered = active === district.apiName;
          const muted = Boolean(selected) && !isSelected;
          return (
            <path
              key={district.slug}
              d={district.d}
              tabIndex={district.apiName ? 0 : -1}
              role="button"
              aria-label={district.apiName ? `Select ${district.apiName}` : `${district.name}: API match unavailable`}
              aria-disabled={!district.apiName}
              aria-pressed={isSelected}
              onMouseEnter={() => setHovered(district.apiName ?? `${district.name} (API match unavailable)`)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(district.apiName ?? null)}
              onBlur={() => setHovered(null)}
              onClick={() => {
                choose(district.apiName);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  choose(district.apiName);
                }
              }}
              className={`${district.apiName ? "cursor-pointer fill-amber-100" : "cursor-not-allowed fill-stone-200"} stroke-white outline-none transition-all duration-200 focus:outline-none ${muted ? "opacity-20 [filter:blur(0.7px)]" : "opacity-100"} ${isSelected ? "stroke-orange-600" : isHovered ? "stroke-orange-400" : "stroke-white"}`}
              strokeWidth={isSelected ? 3.5 : isHovered ? 2.5 : 1.5}
            />
          );
        })}
        {districts.map((district) => {
          const isSelected = selected === district.apiName;
          const isActive = active === district.apiName;
          const muted = Boolean(selected) && !isSelected;
          return (
            <text
              key={district.slug}
              x={district.cx}
              y={district.cy}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={isActive ? 11 : 8}
              fontWeight={isActive ? 700 : 500}
              style={{ pointerEvents: "none", paintOrder: "stroke" }}
              stroke={isSelected ? "#fffaf0" : "#fffaf0"}
              strokeWidth={2.5}
              className={`fill-amber-950 transition-opacity duration-200 ${muted ? "opacity-15 [filter:blur(0.5px)]" : "opacity-100"}`}
            >
              {district.apiName ?? district.name}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
