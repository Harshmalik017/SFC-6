"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { usePathname } from "next/navigation";
import type { ApiLocationIndex, LocalLocationDirectory } from "@/lib/api-locations";

type DirectoryState = { index: ApiLocationIndex | null; local: LocalLocationDirectory | null; error: string; loading: boolean; retry: () => void; loadDistrict: (district: string) => void };
const DirectoryContext = createContext<DirectoryState | undefined>(undefined);

export function ApiLocationProvider({ children }: { children: React.ReactNode }) {
  const [index, setIndex] = useState<ApiLocationIndex | null>(null);
  const [local, setLocal] = useState<LocalLocationDirectory | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [district, loadDistrict] = useState("");
  const pathname = usePathname();
  const path = /^\/(?:factsheet|district|block|gp|nagar-nikay|jila-panchayat)\//.test(pathname) ? pathname : "";
  const enabled = pathname === "/" || Boolean(path);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setLoading(true);
    setIndex(null);
    setError("");
    async function load() {
      try {
        const query = new URLSearchParams(path ? { path } : district ? { district } : {});
        const response = await fetch(`/api/locations?${query}`, { cache: "no-store", signal: controller.signal });
        const result = await response.json();
        if (!controller.signal.aborted) setLocal(result.local ?? null);
        if (!response.ok) throw new Error(result.error || "Department locations could not be loaded.");
        if (!controller.signal.aborted) setIndex(result);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Department locations could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt, district, path, enabled]);
  return <DirectoryContext.Provider value={{ index, local, error, loading, retry, loadDistrict }}>{children}</DirectoryContext.Provider>;
}

export function useApiLocations() {
  const context = useContext(DirectoryContext);
  if (!context) throw new Error("API locations require ApiLocationProvider.");
  return context;
}

export function ApiLocationNotice() {
  const { index, error, loading, retry } = useApiLocations();
  if (loading) return <p role="status" className="mb-4 text-sm text-amber-900">Loading department locations...</p>;
  if (error) return <div role="alert" className="mb-4 space-y-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
    <p>{error}</p><p>API locations are unavailable. Clearly labeled local locations remain available for navigation and unloaded formats only; local IDs and figures are not substituted for department data.</p>
    <Button variant="outline" onClick={retry}>Retry department locations</Button>
  </div>;
  return <div>
    {!!index?.unavailableTypes?.length && <div role="alert" className="mb-3 space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      <p>Some department location endpoints could not be loaded. Available API locations remain usable; missing counts show &quot;-&quot;.</p>
      <Button variant="outline" onClick={retry}>Retry missing department locations</Button>
    </div>}
    <details className="mb-4 rounded-2xl border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-950">
    <summary className="cursor-pointer font-semibold">API locations and local gap filling</summary>
    <p className="mt-2">Locations marked &quot;local only&quot; have no unique API identity. They open unloaded formats, not verified API submissions.</p>
    <ul className="mt-2 list-inside list-disc space-y-1">{index?.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
    </details>
  </div>;
}
