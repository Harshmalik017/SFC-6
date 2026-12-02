"use client";
import { useState } from "react";
import { BadgeIndianRupee, Construction, Filter, Landmark, Layers, Scale, ShieldCheck, UserCog, Users, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Theme } from "@/features/factsheets/model";
import { ThemedSelect } from "@/components/ui/themed-select";
const CI: Record<string, typeof Users> = { "Demography & Profile": Users, "Revenue & Receipts": BadgeIndianRupee, "Expenditure & Utilisation": Wallet, "Grants (SFC / CFC)": Landmark, "Government Schemes": Layers, "Infrastructure & Services": Construction, "Human Resources": UserCog, "Liabilities & Assets": Scale, "Audit & Governance": ShieldCheck };
const categoryLabels: Record<string, string> = {
  "Demography & Profile": "Population and basic details",
  "Revenue & Receipts": "Income and funds received",
  "Expenditure & Utilisation": "Spending and use of funds",
  "Grants (SFC / CFC)": "State and Central Finance Commission grants",
  "Government Schemes": "Government schemes",
  "Infrastructure & Services": "Infrastructure and services",
  "Human Resources": "Staff and administration",
  "Liabilities & Assets": "Outstanding payments and assets",
  "Audit & Governance": "Audit and accountability",
};
export function CatFilter({ sections, theme, actions }: { sections: { cat: string; node: React.ReactNode }[]; theme: Theme; actions?: React.ReactNode }) {
  const [sel, setSel] = useState("All");
  const options = [{ slug: "All", name: "All sections" }, ...sections.map((section) => ({ slug: section.cat, name: categoryLabels[section.cat] ?? section.cat }))];
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="hidden items-center gap-1 text-xs font-medium text-amber-900 sm:flex"><Filter className="h-3.5 w-3.5" />Category</span>
          <div className="w-full min-w-0 max-w-72"><ThemedSelect value={sel} onChange={setSel} options={options} placeholder="All categories" label="Filter by category" clearable={false} /></div>
        </div>
        {actions && <div className="shrink-0 self-end">{actions}</div>}
      </div>
      {sections.filter((s) => sel === "All" || s.cat === sel).map((s) => { const I = CI[s.cat] ?? Layers; return <section key={s.cat} className="space-y-4"><h2 className="flex items-center gap-2 border-b pb-2 text-lg font-semibold text-amber-950"><I className={cn("h-5 w-5 shrink-0", theme.heading)} />{categoryLabels[s.cat] ?? s.cat}</h2>{s.node}</section>; })}
    </div>
  );
}
