"use client";
import { useState } from "react";
import { MousePointerClick } from "lucide-react";
import { useRouter } from "next/navigation";
import map from "@/lib/up-map.json";
export function StateMap({ selectedSlug = "", onSelect }: { selectedSlug?: string; onSelect?: (slug: string) => void }) {
  const router = useRouter();
  const [hovered, setHovered] = useState<string | null>(null);
  const [internalSelected, setInternalSelected] = useState("");
  const selected = onSelect ? selectedSlug : internalSelected;
  const active = hovered ?? selected;
  const selectedDistrict = map.districts.find((district) => district.slug === selected);
  const choose = (slug: string) => {
    if (onSelect) onSelect(slug);
    else setInternalSelected(slug);
  };
  return (
    <div>
      <p className="mb-3 flex items-center gap-2 text-sm text-amber-900/65">
        <MousePointerClick className="h-4 w-4 text-orange-600" />
        {selectedDistrict
          ? <span><b className="text-amber-950">{selectedDistrict.name}</b> selected</span>
          : hovered
            ? <b className="text-amber-950">{map.districts.find((district) => district.slug === hovered)?.name}</b>
            : "Hover a district; click to open its factsheet"}
      </p>
      <svg viewBox={`0 0 ${map.w} ${map.h}`} className="mx-auto h-auto w-full max-w-4xl" role="group" aria-label="Uttar Pradesh district map">
        {map.districts.map((district) => {
          const isSelected = selected === district.slug;
          const isHovered = active === district.slug;
          const muted = Boolean(selected) && !isSelected;
          return (
            <path
              key={district.slug}
              d={district.d}
              tabIndex={0}
              role="button"
              aria-label={`Select ${district.name}`}
              aria-pressed={isSelected}
              onMouseEnter={() => setHovered(district.slug)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(district.slug)}
              onBlur={() => setHovered(null)}
              onClick={() => {
                choose(district.slug);
                router.push(`/district/${district.slug}`);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  choose(district.slug);
                  router.push(`/district/${district.slug}`);
                }
              }}
              className={`cursor-pointer fill-amber-100 stroke-white outline-none transition-all duration-200 focus:outline-none ${muted ? "opacity-20 [filter:blur(0.7px)]" : "opacity-100"} ${isSelected ? "stroke-orange-600" : isHovered ? "stroke-orange-400" : "stroke-white"}`}
              strokeWidth={isSelected ? 3.5 : isHovered ? 2.5 : 1.5}
            />
          );
        })}
        {map.districts.map((district) => {
          const isSelected = selected === district.slug;
          const isActive = active === district.slug;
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
              {district.name}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
