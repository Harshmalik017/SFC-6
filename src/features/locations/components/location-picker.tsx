"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Compass, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemedSelect } from "@/components/ui/themed-select";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import { LoadingIndicator } from "@/components/shared/loading-overlay";
import { apiFailure, PrapatraApiError, readApiFailure, type ApiFailure } from "@/lib/api/errors";
import { explorerDestination, zilaDistrictPath } from "../api-locations";
import { isDistrictDirectory, type DistrictDirectory } from "../district-directory";

type Area = "rural" | "urban";

export function LocationPicker({ initialView, districts, district, onSelect }: {
  initialView: Area; districts: string[]; district: string; onSelect: (district: string) => void;
}) {
  const [view, setView] = useState(initialView);
  return <div className="rounded-[28px] border border-white/80 bg-gradient-to-br from-[#fffdf8] via-[#fbf1df] to-[#f7e5c4] p-5 shadow-clay-card">
    <div className="mb-4 flex items-center justify-between gap-3">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-orange-800"><Compass className="h-3.5 w-3.5" aria-hidden="true" />Quick explorer</p>
      <div className="relative h-20 w-28 shrink-0"><Image src={district && view === "rural" ? "/images/rural-panchayat-meeting.png" : "/images/location-discovery.png"} alt="Illustration of location exploration" fill sizes="112px" className="rounded-xl object-contain" /></div>
    </div>
    <DistrictFields key={district} district={district} view={view}
      onViewChange={setView} onClear={() => onSelect("")}>
      <ThemedSelect value={district} onChange={onSelect} options={districts.map((name) => ({ slug: name, name }))} placeholder="Zila Panchayat" label="Zila Panchayat" searchable />
    </DistrictFields>
  </div>;
}

function DistrictFields({ district, view, onViewChange, onClear, children }: {
  district: string; view: Area; onViewChange: (view: Area) => void;
  onClear: () => void; children: React.ReactNode;
}) {
  const router = useRouter();
  const [block, setBlock] = useState("");
  const [village, setVillage] = useState("");
  const [urban, setUrban] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; directory?: DistrictDirectory; error?: ApiFailure }>();
  const directory = result?.attempt === attempt ? result.directory : undefined;
  const error = result?.attempt === attempt ? result.error : undefined;
  const loading = !!district && !directory && !error;
  useEffect(() => {
    if (!district) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`/api/locations/directory?${new URLSearchParams({ district })}`, { signal: controller.signal });
        const body: unknown = await response.json();
        if (!response.ok) {
          const failure = readApiFailure(body, response.status);
          throw new PrapatraApiError(failure.status, failure.code, failure.message);
        }
        if (!isDistrictDirectory(body)) throw new Error("Invalid location directory");
        if (!controller.signal.aborted) setResult({ attempt, directory: body });
      } catch (cause) {
        if (!controller.signal.aborted) setResult({ attempt, error: apiFailure(cause) });
      }
    };
    void load();
    return () => controller.abort();
  }, [district, attempt]);
  const villages = block ? directory?.villages.filter((entry) => entry.block === block) ?? [] : [];
  const destination = explorerDestination(view, district ? zilaDistrictPath(district) : "", block, view === "rural" ? village : urban);
  return <>
    {error && <RealtimeApiNotice className="mb-4" error={error} onRetry={() => setAttempt((value) => value + 1)} />}
    {loading && <div className="mb-4 rounded-2xl bg-white/80 p-5 text-center text-amber-900"><LoadingIndicator message="Loading district records..." /></div>}
    <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${view === "urban" ? district ? "lg:grid-cols-5" : "lg:grid-cols-4" : district ? "lg:grid-cols-6" : "lg:grid-cols-5"}`}>
      {children}
      <div className="flex min-h-12 items-center gap-1 rounded-2xl bg-[#f7f0e4] p-1.5" role="group" aria-label="Filter by area">
        {(["rural", "urban"] as const).map((area) => <button type="button" key={area} onClick={() => onViewChange(area)} aria-pressed={area === view} className={`flex-1 rounded-xl px-2 py-2 text-center text-sm font-semibold focus-visible:ring-2 focus-visible:ring-orange-500 ${area === view ? "bg-gradient-to-br from-orange-600 to-amber-400 text-white shadow-clay-button" : "text-amber-950 hover:bg-white"}`}>{area === "rural" ? "Rural" : "Urban"}</button>)}
      </div>
      {view === "rural" && <>
        <ThemedSelect value={block} onChange={(value) => { setBlock(value); setVillage(""); }} options={directory?.blocks ?? []} placeholder="Kshetra Panchayat" label="Kshetra Panchayat" disabled={!directory} searchable />
        <ThemedSelect key={block} value={village} onChange={setVillage} options={villages} placeholder="Gram Panchayat" label="Gram Panchayat" disabled={!directory || !block} searchable />
      </>}
      {view === "urban" && <ThemedSelect key="urban" value={urban} onChange={setUrban} options={directory?.urban ?? []} placeholder="Urban Local Body" label="Urban Local Body" disabled={!directory} searchable />}
      <div className={district ? "flex min-w-0 gap-3 sm:col-span-2" : "min-w-0"}>
        <Button className="h-12 w-full min-w-0 flex-1" variant="accent" disabled={!destination} onClick={() => { if (destination) router.push(destination); }}><span className="truncate">Open factsheet</span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Button>
        {district && <Button variant="ghost" className="h-12 min-w-0 flex-1 border border-red-800 bg-red-700 text-white shadow-clay-button hover:bg-red-800 hover:shadow-clay-button-hover active:shadow-clay-button-pressed" onClick={onClear}><RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">Clear filters</span></Button>}
      </div>
    </div>
    {view === "urban" && directory && !directory.urban.length && <p role="status" className="mt-3 text-sm text-amber-900">No urban local bodies are listed for this district.</p>}
  </>;
}
