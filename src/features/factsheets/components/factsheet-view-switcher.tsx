"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Building2, TreePine } from "lucide-react";
import { LoadingOverlay } from "@/components/shared/loading-overlay";
import type { View } from "../model";

export function FactsheetViewSwitcher({ view }: { view: View }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <>
    <div className="flex w-fit items-center gap-1 rounded-2xl border border-white/25 bg-white/15 p-1.5 shadow-clay-soft" role="group" aria-label="Factsheet view">
      {(["rural", "urban"] as const).map((area) => <Link key={area} href={`?view=${area}`} prefetch={false} scroll={false}
        onNavigate={(event) => {
          event.preventDefault();
          if (area !== view) startTransition(() => router.push(`?view=${area}`, { scroll: false }));
        }}
        aria-current={area === view ? "page" : undefined}
        className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${area === view ? "bg-white text-amber-950 shadow-clay-button" : "text-white/80 hover:bg-white/10 hover:text-white"}`}>
        {area === "rural" ? <TreePine className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
        {area === "rural" ? "Rural" : "Urban"}
      </Link>)}
    </div>
    {pending && <LoadingOverlay message="Loading factsheet..." restoreFocus={false} />}
  </>;
}
