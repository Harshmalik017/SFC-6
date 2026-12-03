"use client";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Compass, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemedSelect } from "@/components/ui/themed-select";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import type { ApiFailure } from "@/lib/api/errors";
import { apiDistrictPath, type ApiLocationIndex } from "../api-locations";
import { useLocations } from "./use-locations";

export function LocationPicker({ view, initialIndex, initialError, district, onDistrictChange, onDirectoryChange }: {
  view: "rural" | "urban"; initialIndex?: ApiLocationIndex; initialError?: ApiFailure; district: string; onDistrictChange: (value: string) => void;
  onDirectoryChange: (value: string[]) => void;
}) {
  const router = useRouter();
  const directory = useLocations(initialIndex, initialError);
  const bodies = useLocations();
  useEffect(() => { if (directory.index) onDirectoryChange(directory.index.districts); }, [directory.index, onDirectoryChange]);
  const [second, setSecond] = useState("");
  const [third, setThird] = useState("");
  const type = view === "urban" ? "nagar-nikay" : second === "__district_gp__" ? "gram-panchayat" : "kshetra-panchayat";
  const selectDistrict = (value: string) => {
    onDistrictChange(value); setSecond(""); setThird("");
    if (value) void bodies.load(view === "urban" ? "nagar-nikay" : "kshetra-panchayat", value);
  };
  const locations = bodies.index?.locations ?? [];
  const secondOptions = [
    ...(second === "__district_gp__" ? [{ slug: "__blocks__", name: "Browse Blocks" }] : []),
    ...locations.filter(({ entity }) => entity.entityType === "kshetra-panchayat").map((location) => ({ slug: location.path, name: location.entity.name })),
    { slug: "__district_gp__", name: "Browse Gram Panchayats by District" },
  ];
  const thirdOptions = locations.filter(({ entity }) => entity.entityType === (view === "rural" ? "gram-panchayat" : "nagar-nikay"))
    .map((location) => ({ slug: location.path, name: location.entity.name }));
  const changeSecond = (value: string) => {
    setSecond(value === "__blocks__" ? "" : value); setThird("");
    if (district && view === "rural" && (value === "__district_gp__" || value === "__blocks__")) void bodies.load(value === "__district_gp__" ? "gram-panchayat" : "kshetra-panchayat", district);
  };
  const cursor = bodies.index?.pages[type]?.nextCursor;
  const go = () => router.push(third || (second.startsWith("/factsheet/") ? second : `${apiDistrictPath(district)}?view=${view}`));
  return <div className="rounded-[28px] border border-white/80 bg-gradient-to-br from-[#fffdf8] via-[#fbf1df] to-[#f7e5c4] p-5 shadow-clay-card">
    <div className="mb-4 flex items-center justify-between gap-3">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-orange-800"><Compass className="h-3.5 w-3.5" aria-hidden="true" />Quick explorer</p>
      <div className="relative h-20 w-28 shrink-0"><Image src={district && view === "rural" ? "/images/rural-panchayat-meeting.png" : "/images/location-discovery.png"} alt="Illustration of location exploration" fill sizes="112px" className="rounded-xl object-contain" /></div>
    </div>
    {directory.error && <RealtimeApiNotice className="mb-4" error={directory.error} onRetry={() => void directory.load("jila-panchayat")} />}
    {bodies.error && <RealtimeApiNotice className="mb-4" error={bodies.error} onRetry={() => void bodies.load(type, district)} />}
    {(directory.loading || bodies.loading) && <p role="status" className="mb-3 text-sm">Loading selected locations…</p>}
    <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${view === "urban" ? "lg:grid-cols-4" : "lg:grid-cols-5"}`}>
      <ThemedSelect value={district} onChange={selectDistrict} options={(directory.index?.districts ?? []).map((name) => ({ slug: name, name }))} placeholder="District" label="District" searchable />
      <div className="flex min-h-12 items-center gap-1 rounded-2xl bg-[#f7f0e4] p-1.5" role="group" aria-label="Filter by area">
        {(["rural", "urban"] as const).map((area) => <Link prefetch={false} key={area} href={`?view=${area}`} aria-current={area === view ? "page" : undefined} className={`flex-1 rounded-xl px-2 py-2 text-center text-sm font-semibold focus-visible:ring-2 focus-visible:ring-orange-500 ${area === view ? "bg-gradient-to-br from-orange-600 to-amber-400 text-white shadow-clay-button" : "text-amber-950 hover:bg-white"}`}>{area === "rural" ? "Rural" : "Urban"}</Link>)}
      </div>
      {view === "rural" && <ThemedSelect value={second} onChange={changeSecond} options={secondOptions} placeholder="Block / Gram Panchayat" label="Block / Gram Panchayat" disabled={!district || bodies.loading} />}
      <ThemedSelect value={third} onChange={setThird} options={thirdOptions} placeholder={view === "rural" ? "Gram Panchayat" : "Select Urban Local Bodies"} label={view === "rural" ? "Gram Panchayat" : "Select Urban Local Bodies"} disabled={!district || bodies.loading || (view === "rural" && second !== "__district_gp__")} searchable />
      <Button className="h-12 min-w-0" variant="accent" disabled={!district || bodies.loading || (second === "__district_gp__" && !third)} onClick={go}><span className="truncate">Open factsheet</span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Button>
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      {directory.index?.pages["jila-panchayat"]?.nextCursor && <Button variant="outline" disabled={directory.loading} onClick={() => void directory.load("jila-panchayat", undefined, directory.index?.pages["jila-panchayat"]?.nextCursor ?? undefined)}>More districts</Button>}
      {cursor && <Button variant="outline" disabled={bodies.loading} onClick={() => void bodies.load(type, district, cursor)}>More locations</Button>}
      {district && <Button variant="outline" onClick={() => { selectDistrict(""); }}><RotateCcw className="h-4 w-4" aria-hidden="true" />Clear filters</Button>}
    </div>
    <p className="mt-3 text-xs leading-relaxed text-amber-900">Only locations available in department records are listed. Some locations or block details may be missing.</p>
  </div>;
}
