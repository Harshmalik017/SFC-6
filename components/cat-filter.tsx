"use client";
import { useState } from "react";
import { BadgeIndianRupee, Construction, Filter, Landmark, Layers, Scale, ShieldCheck, UserCog, Users, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Theme } from "@/lib/factsheet";
import { ThemedSelect } from "@/components/themed-select";
const CI: Record<string, typeof Users> = { "Demography & Profile": Users, "Revenue & Receipts": BadgeIndianRupee, "Expenditure & Utilisation": Wallet, "Grants (SFC / CFC)": Landmark, "Government Schemes": Layers, "Infrastructure & Services": Construction, "Human Resources": UserCog, "Liabilities & Assets": Scale, "Audit & Governance": ShieldCheck };
export function CatFilter({ sections, theme }: { sections: { cat: string; node: React.ReactNode }[]; theme: Theme }) {
  const [sel, setSel] = useState("All");
  const options = [{ slug: "All", name: "All" }, ...sections.map((section) => ({ slug: section.cat, name: section.cat }))];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground"><Filter className="h-3.5 w-3.5" />Category</span>
        <div className="w-full sm:w-72"><ThemedSelect value={sel} onChange={setSel} options={options} placeholder="All" label="Filter by category" clearable={false} /></div>
      </div>
      {sections.filter((s) => sel === "All" || s.cat === sel).map((s) => { const I = CI[s.cat] ?? Layers; return <section key={s.cat} className="space-y-4"><h2 className="flex items-center gap-2 border-b pb-2 text-lg font-semibold text-amber-950"><I className={cn("h-5 w-5 shrink-0", theme.heading)} />{s.cat}</h2>{s.node}</section>; })}
    </div>
  );
}
