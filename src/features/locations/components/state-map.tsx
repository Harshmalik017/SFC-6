"use client";
import { useState } from "react";
import Link from "next/link";
import { MousePointerClick } from "lucide-react";
import map from "@/assets/maps/up-map.json";
import { districtLocationKey, zilaDistrictPath } from "../api-locations";

export function StateMap({ districts, selectedDistrict }: {
  districts: string[]; selectedDistrict: string;
}) {
  const districtNames = new Map(districts.map((name) => [districtLocationKey(name), name]));
  const shapes = map.districts.map((district) => ({
    ...district,
    match: districtNames.get(districtLocationKey(district.name)),
  }));
  const [hovered, setHovered] = useState<string | null>(null);
  return (
    <div>
      <p className="mb-3 flex items-center justify-end gap-2 text-right text-sm font-semibold text-red-700">
        <MousePointerClick className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className={hovered || selectedDistrict ? undefined : "motion-safe:animate-pulse"}>
          {hovered ?? (selectedDistrict ? `${selectedDistrict} selected` : "Select a district to open its Zila Panchayat factsheet.")}
        </span>
      </p>
      <svg viewBox={`0 0 ${map.w} ${map.h}`} className="mx-auto h-auto w-full max-w-4xl" role="group" aria-label="Uttar Pradesh district map">
        {shapes.map((district) => {
          const { match, name } = district;
          const isSelected = !!match && match === selectedDistrict;
          const path = (
            <path
              d={district.d}
              onMouseEnter={() => setHovered(match ? name : `${name} (district record unavailable)`)}
              onMouseLeave={() => setHovered(null)}
              className={`${match ? "cursor-pointer fill-amber-100" : "fill-stone-200"} group-focus-visible:stroke-orange-700 group-focus-visible:[stroke-width:3px] ${isSelected ? "stroke-orange-600" : "stroke-white group-hover:stroke-orange-400"}`}
              strokeWidth={isSelected ? 3.5 : 1.5}
            />
          );
          if (match) return (
            <Link key={district.slug} href={zilaDistrictPath(match)} prefetch={false} aria-label={`Open ${name} Zila Panchayat factsheet`}
              onFocus={() => setHovered(name)} onBlur={() => setHovered(null)} className="group">
              {path}
            </Link>
          );
          return <g key={district.slug} aria-label={`${name}: district record unavailable`}>{path}</g>;
        })}
        {shapes.map((district) => (
            <text
              key={district.slug}
              x={district.cx}
              y={district.cy}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={8}
              fontWeight={500}
              style={{ pointerEvents: "none", paintOrder: "stroke" }}
              stroke="#fffaf0"
              strokeWidth={2.5}
              className="fill-amber-950"
            >
              {district.name}
            </text>
        ))}
      </svg>
    </div>
  );
}
