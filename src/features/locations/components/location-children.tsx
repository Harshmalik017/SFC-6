import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SelectOption } from "@/components/ui/themed-select";
import type { DistrictDirectory } from "../district-directory";

function LocationPills({ options }: { options: SelectOption[] }) {
  if (!options.length) return <p className="text-sm text-amber-900">No locations listed.</p>;
  return <ul className="flex flex-wrap gap-2">
    {options.map(({ name, slug }) => <li key={slug}>
      <Link prefetch={false} href={slug} className="inline-flex rounded-full border border-orange-200 bg-white px-3 py-1.5 text-sm font-medium text-amber-950 shadow-sm hover:border-orange-400 hover:bg-orange-50 focus-visible:ring-2 focus-visible:ring-orange-500">{name}</Link>
    </li>)}
  </ul>;
}

function LocationCard({ label, children }: { label: string; children: React.ReactNode }) {
  return <Card>
    <CardHeader><CardTitle className="text-base">{label}</CardTitle></CardHeader>
    <CardContent>{children}</CardContent>
  </Card>;
}

export function LocationChildren({ directory, block }: { directory: DistrictDirectory; block?: string }) {
  const heading = block !== undefined ? "Explore Gram Panchayats in this Kshetra Panchayat" : "Explore local bodies in this district";
  const villagesByBlock = new Map<string, SelectOption[]>();
  for (const village of directory.villages) {
    const group = villagesByBlock.get(village.block);
    if (group) group.push(village);
    else villagesByBlock.set(village.block, [village]);
  }
  return <section aria-label={heading} className="space-y-3">
    <h2 className="text-lg font-bold text-amber-950">{heading}</h2>
    {block === undefined && <LocationCard label="Kshetra Panchayat"><LocationPills options={directory.blocks} /></LocationCard>}
    <LocationCard label="Gram Panchayat">
      {block !== undefined ? (block
        ? <LocationPills options={villagesByBlock.get(block) ?? []} />
        : <p className="text-sm text-amber-900">The workbook does not uniquely identify this Kshetra Panchayat.</p>)
        : directory.villages.length ? <div className="max-h-80 space-y-4 overflow-y-auto overscroll-contain p-1" role="region" aria-label="Gram Panchayats by Kshetra Panchayat" tabIndex={0}>
          {directory.blocks.map(({ slug, name }) => <div key={slug}>
            <h3 className="mb-2 text-sm font-semibold text-amber-900">{name}</h3>
            <LocationPills options={villagesByBlock.get(slug) ?? []} />
          </div>)}
        </div> : <LocationPills options={[]} />}
    </LocationCard>
    {block === undefined && <LocationCard label="Urban Local Body"><LocationPills options={directory.urban} /></LocationCard>}
  </section>;
}
