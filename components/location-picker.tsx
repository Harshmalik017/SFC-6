"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Building2, Compass, RotateCcw, TreePine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemedSelect } from "@/components/themed-select";
import { ApiLocationNotice, useApiLocations } from "@/components/api-location-provider";
import { apiDistrictPath, nikayLabel } from "@/lib/api-locations";
import { NIKAY_TYPES } from "@/lib/prapatra-types";
export function LocationPicker({ district = "", view = "rural", onDistrictChange }: { district?: string; view?: "rural" | "urban"; onDistrictChange?: (district: string) => void }) {
  const r = useRouter();
  const { index, local, loadDistrict } = useApiLocations();
  const [d, setD] = useState(district); const [b, setB] = useState(""); const [g, setG] = useState("");
  useEffect(() => {
    setD(district); setB(""); setG("");
  }, [district, view]);
  const locations = index?.locations.filter(({ entity }) => entity.district === d) ?? [];
  const blocks = locations.filter(({ entity }) => entity.entityType === "kshetra-panchayat");
  const gps = locations.filter(({ entity }) => entity.entityType === "gram-panchayat");
  const bodies = locations.filter(({ entity }) => entity.entityType === "nagar-nikay");
  const localLocations = local?.locations.filter((candidate) => candidate.district === d) ?? [];
  const localBlocks = localLocations.filter((candidate) => candidate.entityType === "kshetra-panchayat");
  const localGps = localLocations.filter((candidate) => candidate.entityType === "gram-panchayat");
  const localBodies = localLocations.filter((candidate) => candidate.entityType === "nagar-nikay");
  const districts = [...(index?.districts ?? []), ...(local?.districts.filter((name) => !index?.districts.includes(name)) ?? [])];
  const unlinked = gps.some((location) => !location.parentEntityId);
  const unavailableParent = "__parent_unavailable__";
  const selected = g ? locations.find((location) => location.path === g) : blocks.find((location) => location.path === b);
  const selectedLocal = localLocations.find((candidate) => candidate.route === (g || b));
  const selectDistrict = (next: string) => {
    setD(next);
    loadDistrict(next);
    setB("");
    setG("");
    onDistrictChange?.(next);
  };
  const hasFilters = Boolean(d || b || g);
  const clearFilters = () => {
    setD("");
    loadDistrict("");
    setB("");
    setG("");
    onDistrictChange?.("");
  };
  const go = () => {
    const localDistrict = localLocations.find((candidate) => candidate.entityType === "jila-panchayat")?.route;
    r.push(selected?.path ?? selectedLocal?.route ?? `${index?.districts.includes(d) ? apiDistrictPath(d) : localDistrict ?? apiDistrictPath(d)}?view=${view}`);
  };
  const l2 = view === "rural"
    ? [...blocks.map((location) => ({ slug: location.path, name: location.entity.name })), ...localBlocks.map((candidate) => ({ slug: candidate.route, name: `${candidate.name} (local only)` })), ...(unlinked ? [{ slug: unavailableParent, name: "Parent block unavailable" }] : [])]
    : [...NIKAY_TYPES.map((type) => ({ slug: type, name: nikayLabel(type) })), { slug: "unclassified", name: "Unclassified" }].filter((type) => bodies.some(({ entity }) => (entity.nikayType ?? "unclassified") === type.slug) || localBodies.some((candidate) => (candidate.nikayType ?? "unclassified") === type.slug));
  const block = blocks.find((location) => location.path === b);
  const localParentPath = block?.legacyPath ?? b;
  const l3 = view === "rural"
    ? gps.filter((location) => b === unavailableParent ? !location.parentEntityId : block && location.parentEntityId === block.entity.entityId)
    : bodies.filter(({ entity }) => (entity.nikayType ?? "unclassified") === b);
  const localL3 = view === "rural"
    ? localGps.filter((candidate) => {
      const parts = candidate.route.split("/");
      return `/block/${parts[2]}/${parts[3]}` === localParentPath;
    })
    : localBodies.filter((candidate) => (candidate.nikayType ?? "unclassified") === b);
  return (
    <div className="rounded-[28px] border border-white/80 bg-gradient-to-br from-[#fffdf8] via-[#fbf1df] to-[#f7e5c4] p-5 shadow-clay-card">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-orange-800"><Compass className="h-3.5 w-3.5" />Quick explorer</p>
        </div>
        <div className="flex items-center justify-end gap-3">
          {view === "rural" && d && (
            <div className="relative h-20 w-36 shrink-0 overflow-hidden rounded-xl border border-white/80 shadow-clay-soft">
              <Image
                src="/images/rural-panchayat-meeting.png"
                alt="Community members meeting at a village panchayat building"
                fill
                sizes="144px"
                className="object-cover object-[center_58%]"
              />
            </div>
          )}
          {!d && (
            <div className="relative h-20 w-28 shrink-0 sm:h-24 sm:w-36">
              <Image
                src="/images/location-discovery.png"
                alt="Illustration of a map and magnifying glass for exploring locations"
                fill
                sizes="(max-width: 640px) 112px, 144px"
                className="object-contain"
              />
            </div>
          )}
        </div>
      </div>
      <ApiLocationNotice />
      {index && !index.locations.length && <p className="mb-4 text-sm text-amber-900">No locations were returned by the department API.</p>}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-5">
        <ThemedSelect
          value={d}
          onChange={selectDistrict}
          options={districts.map((name) => ({ name: `${name}${index?.districts.includes(name) ? "" : " (local only)"}`, slug: name }))}
          placeholder="District"
          label="District"
          searchable
        />
        <div className="flex min-h-12 items-center gap-1 rounded-2xl border border-white/80 bg-[#f7f0e4] p-1.5 shadow-[inset_4px_4px_9px_rgba(129,91,37,0.09),inset_-4px_-4px_9px_rgba(255,255,255,0.85)]" role="group" aria-label="Filter by area">
          {(["rural", "urban"] as const).map((area) => (
            <Link key={area} href={`?view=${area}`} scroll={false} aria-current={area === view ? "page" : undefined} className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-xs font-semibold transition sm:px-2 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 ${area === view ? "bg-gradient-to-br from-orange-600 via-orange-500 to-amber-400 text-white shadow-clay-button" : "text-amber-900/65 hover:bg-white/70 hover:text-amber-950"}`}>
              {area === "rural" ? <TreePine className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" /> : <Building2 className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />}
              {area === "rural" ? "Rural" : "Urban"}
            </Link>
          ))}
        </div>
        <ThemedSelect
          value={b}
          onChange={(next) => { setB(next); setG(""); }}
          options={l2}
          placeholder={view === "rural" ? "Block (Kshetra Panchayat)" : "Body type"}
          label={view === "rural" ? "Block (Kshetra Panchayat)" : "Body type"}
          disabled={!d}
        />
        <ThemedSelect
          value={g}
          onChange={setG}
          options={[...l3.map((location) => ({ slug: location.path, name: `${location.entity.name}${b === unavailableParent ? ` [${location.entity.entityId}]` : ""}${location.localFields.length ? " (local hierarchy/classification)" : ""}` })), ...localL3.map((candidate) => ({ slug: candidate.route, name: `${candidate.name} (local only)` }))]}
          placeholder={view === "rural" ? "Gram Panchayat" : "Local body name"}
          label={view === "rural" ? "Gram Panchayat" : "Local body name"}
          disabled={!b}
          searchable
        />
        <Button variant="accent" className="h-12 min-w-0 text-xs sm:text-sm lg:px-3" disabled={!districts.includes(d) || (b === unavailableParent && !g)} onClick={go}>
          <span className="truncate">Open factsheet</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </Button>
        {hasFilters && (
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full text-xs sm:col-span-2 sm:w-auto sm:justify-self-end lg:col-span-5 lg:px-5"
            onClick={clearFilters}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
