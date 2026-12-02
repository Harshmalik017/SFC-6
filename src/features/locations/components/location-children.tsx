"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RealtimeApiNotice } from "@/components/shared/realtime-api-notice";
import type { PrapatraEntityType } from "@/lib/api/prapatra-types";
import { useLocations } from "./use-locations";

export function LocationChildren({ district, type, parentId }: { district: string; type: PrapatraEntityType; parentId?: string }) {
  const { index, error, loading, load } = useLocations();
  const [opened, setOpened] = useState(false);
  const locations = index?.locations.filter((location) => !parentId || !location.parentEntityId || location.parentEntityId === parentId) ?? [];
  const cursor = index?.pages[type]?.nextCursor;
  return <details className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4" onToggle={(event) => {
    if (event.currentTarget.open && !opened) { setOpened(true); void load(type, district); }
  }}>
    <summary className="cursor-pointer font-semibold">Browse {type === "kshetra-panchayat" ? "Blocks" : type === "gram-panchayat" ? "Gram Panchayats" : "Nagar Nikay"}</summary>
    {loading && <p role="status" className="mt-3 text-sm">Loading selected locations…</p>}
    {error && <RealtimeApiNotice className="mt-3" error={error} onRetry={() => void load(type, district)} />}
    {parentId && <p className="mt-3 text-xs">Bodies without API parent IDs are district-level options only; they are not asserted to belong to this block.</p>}
    <div className="mt-3 flex flex-wrap gap-2">{locations.map((location) => <Link prefetch={false} key={location.path} href={location.path} className="rounded-full border border-amber-200 bg-white px-3 py-1.5 text-sm hover:underline">{location.entity.name}{parentId && !location.parentEntityId ? " (parent unavailable)" : ""}</Link>)}</div>
    {index && !locations.length && <p className="mt-3 text-sm">No matching API submissions on this page.</p>}
    {cursor && <Button className="mt-3" variant="outline" disabled={loading} onClick={() => void load(type, district, cursor)}>More locations</Button>}
  </details>;
}
