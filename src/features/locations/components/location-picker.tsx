"use client";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Compass, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemedSelect } from "@/components/ui/themed-select";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { explorerDestination } from "../api-locations";
import { useLocations } from "./use-locations";

export function LocationPicker({ view, directory, selectedPath, district, onSelect }: {
  view: "rural" | "urban"; directory: ReturnType<typeof useLocations>; selectedPath: string; district: string; onSelect: (path: string) => void;
}) {
  const router = useRouter();
  const bodies = useLocations();
  const villages = useLocations();
  const loadBodies = bodies.load;
  const loadVillages = villages.load;
  useEffect(() => {
    if (district) void loadBodies(view === "urban" ? "nagar-nikay" : "kshetra-panchayat", district);
  }, [district, view, loadBodies]);
  useEffect(() => {
    if (district && view === "rural") void loadVillages("gram-panchayat", district);
  }, [district, view, loadVillages]);
  const [second, setSecond] = useState("");
  const [third, setThird] = useState("");
  const type = view === "urban" ? "nagar-nikay" : "kshetra-panchayat";
  const zilaLocations = directory.index?.locations ?? [];
  const zilaOptions = zilaLocations.map(({ entity, path }) => ({
    slug: path,
    name: zilaLocations.filter((location) => location.entity.name === entity.name).length > 1
      ? `${entity.name} (${entity.district}; ${entity.entityId})`
      : entity.name,
  }));
  const locations = bodies.index?.locations ?? [];
  const secondOptions = locations.filter(({ entity }) => entity.entityType === "kshetra-panchayat")
    .map((location) => ({ slug: location.path, name: location.entity.name }));
  const thirdOptions = (view === "rural" ? villages.index?.locations ?? [] : locations)
    .map((location) => ({ slug: location.path, name: location.entity.name }));
  const changeSecond = (value: string) => {
    setSecond(value); setThird("");
  };
  const changeThird = (value: string) => {
    setThird(value);
    if (view === "rural" && value) setSecond("");
  };
  const cursor = bodies.index?.pages[type]?.nextCursor;
  const villageCursor = villages.index?.pages["gram-panchayat"]?.nextCursor;
  const destination = explorerDestination(view, selectedPath, second, third);
  const go = () => { if (destination) router.push(destination); };
  return <div className="rounded-[28px] border border-white/80 bg-gradient-to-br from-[#fffdf8] via-[#fbf1df] to-[#f7e5c4] p-5 shadow-clay-card">
    <div className="mb-4 flex items-center justify-between gap-3">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-orange-800"><Compass className="h-3.5 w-3.5" aria-hidden="true" />Quick explorer</p>
      <div className="relative h-20 w-28 shrink-0"><Image src={district && view === "rural" ? "/images/rural-panchayat-meeting.png" : "/images/location-discovery.png"} alt="Illustration of location exploration" fill sizes="112px" className="rounded-xl object-contain" /></div>
    </div>
    {directory.error && <RealtimeApiNotice className="mb-4" error={directory.error} onRetry={() => void directory.load("jila-panchayat")} />}
    {bodies.error && <RealtimeApiNotice className="mb-4" error={bodies.error} onRetry={() => void bodies.load(type, district)} />}
    {view === "rural" && villages.error && <RealtimeApiNotice className="mb-4" error={villages.error} onRetry={() => void villages.load("gram-panchayat", district)} />}
    {(directory.loading || bodies.loading || (view === "rural" && villages.loading)) && <p role="status" className="mb-3 text-sm">Loading selected locations…</p>}
    <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${view === "urban" ? district ? "lg:grid-cols-5" : "lg:grid-cols-4" : district ? "lg:grid-cols-6" : "lg:grid-cols-5"}`}>
      <ThemedSelect value={selectedPath} onChange={onSelect} options={zilaOptions} placeholder="Zila Panchayat" label="Zila Panchayat" searchable />
      <div className="flex min-h-12 items-center gap-1 rounded-2xl bg-[#f7f0e4] p-1.5" role="group" aria-label="Filter by area">
        {(["rural", "urban"] as const).map((area) => <Link prefetch={false} key={area} href={`?view=${area}`} aria-current={area === view ? "page" : undefined} className={`flex-1 rounded-xl px-2 py-2 text-center text-sm font-semibold focus-visible:ring-2 focus-visible:ring-orange-500 ${area === view ? "bg-gradient-to-br from-orange-600 to-amber-400 text-white shadow-clay-button" : "text-amber-950 hover:bg-white"}`}>{area === "rural" ? "Rural" : "Urban"}</Link>)}
      </div>
      {view === "rural" && <ThemedSelect value={second} onChange={changeSecond} options={secondOptions} placeholder="Kshetra Panchayat" label="Kshetra Panchayat" disabled={!district || bodies.loading} />}
      <ThemedSelect value={third} onChange={changeThird} options={thirdOptions} placeholder={view === "rural" ? "Gram Panchayat" : "Select Urban Local Bodies"} label={view === "rural" ? "Gram Panchayat" : "Select Urban Local Bodies"} disabled={!district || (view === "rural" ? villages.loading : bodies.loading)} searchable />
      <div className={district ? "flex min-w-0 gap-3 sm:col-span-2" : "min-w-0"}>
        <Button className="h-12 w-full min-w-0 flex-1" variant="accent" disabled={!destination || bodies.loading || (view === "rural" && villages.loading)} onClick={go}><span className="truncate">Open factsheet</span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Button>
        {district && <Button variant="ghost" className="h-12 min-w-0 flex-1 border border-red-800 bg-red-700 text-white shadow-clay-button hover:bg-red-800 hover:shadow-clay-button-hover active:shadow-clay-button-pressed" onClick={() => onSelect("")}><RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">Clear filters</span></Button>}
      </div>
    </div>
    {view === "rural" && district && bodies.index && !secondOptions.length && !cursor && <p role="status" className="mt-3 text-sm text-amber-900">No Kshetra Panchayats were returned for this district.</p>}
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      {directory.index?.pages["jila-panchayat"]?.nextCursor && <Button variant="outline" disabled={directory.loading} onClick={() => void directory.load("jila-panchayat", undefined, directory.index?.pages["jila-panchayat"]?.nextCursor ?? undefined)}>More Zila Panchayats</Button>}
      {cursor && <Button variant="outline" disabled={bodies.loading} onClick={() => void bodies.load(type, district, cursor)}>{view === "rural" ? "More Kshetra Panchayats" : "More locations"}</Button>}
      {view === "rural" && villageCursor && <Button variant="outline" disabled={villages.loading} onClick={() => void villages.load("gram-panchayat", district, villageCursor)}>More Gram Panchayats</Button>}
    </div>
  </div>;
}
