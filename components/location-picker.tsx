"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Building2, Compass, RotateCcw, TreePine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemedSelect } from "@/components/themed-select";
import { DISTRICTS } from "@/lib/districts";
import { BODY_TYPES, type LocationDetail } from "@/lib/location-types";
export function LocationPicker({ district = "", view = "rural", onDistrictChange }: { district?: string; view?: "rural" | "urban"; onDistrictChange?: (district: string) => void }) {
  const r = useRouter();
  const [d, setD] = useState(district); const [b, setB] = useState(""); const [g, setG] = useState("");
  useEffect(() => setD(district), [district]);
  const [loaded, setLoaded] = useState<{ district: string; detail: LocationDetail } | null>(null);
  useEffect(() => {
    if (!d) return;
    let stale = false;
    fetch(`/locations/${d}.json`).then((res) => res.json()).then((detail: LocationDetail) => { if (!stale) setLoaded({ district: d, detail }); });
    return () => { stale = true; };
  }, [d]);
  const detail = loaded?.district === d ? loaded.detail : null;
  const selectDistrict = (next: string) => {
    setD(next);
    setB("");
    setG("");
    onDistrictChange?.(next);
  };
  const hasFilters = Boolean(d || b || g);
  const clearFilters = () => {
    setD("");
    setB("");
    setG("");
    onDistrictChange?.("");
  };
  const go = () => {
    if (view === "rural") r.push(g ? `/gp/${d}/${b}/${g}` : b ? `/block/${d}/${b}` : `/district/${d}?view=rural`);
    else r.push(g ? `/nagar-nikay/${d}/${b}/${g}` : `/district/${d}?view=urban`);
  };
  const l2 = view === "rural"
    ? (detail?.blocks ?? [])
    : BODY_TYPES.filter((type) => type.slug !== "not-yet-classified");
  const l3 = view === "rural"
    ? (detail?.blocks.find((x) => x.slug === b)?.gps ?? [])
    : (detail?.localBodies.filter((x) => x.typeSlug === b) ?? []);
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
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-5">
        <ThemedSelect
          value={d}
          onChange={selectDistrict}
          options={DISTRICTS}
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
          options={l3}
          placeholder={view === "rural" ? "Gram Panchayat" : "Local body name"}
          label={view === "rural" ? "Gram Panchayat" : "Local body name"}
          disabled={!b}
          searchable
        />
        <Button variant="accent" className="h-12 min-w-0 text-xs sm:text-sm lg:px-3" disabled={!d} onClick={go}>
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
