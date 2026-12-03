"use client";
import { useState } from "react";
import { BookOpen, FileStack, Table2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LevelIcon } from "@/components/shared/level-icon";
import { ENTITY_DOMAINS, type EntityId } from "@/lib/domain/entity-domain";
import { FactsheetFormatDialog } from "./factsheet-format-dialog";
import { getLevel, CATS, type Cat } from "../model";
import { FACTSHEET_FORMATS } from "../formats";
import { factsheetForms, formCategory } from "../indicators";
import { categoryTitle, type FormHeading } from "../headings";

const coverageTypes: EntityId[] = ["gram-panchayat", "kshetra-panchayat", "jila-panchayat", "nagar-nikay"];
const shownForms = coverageTypes.map((type) => new Set(factsheetForms(type)));
const HIDDEN: Cat[] = ["Key Percentages", "Liabilities & Assets", "Liabilities", "Assets", "Dues"];
// Audit status is taken from a form that already belongs to another category.
const derivedForms: Partial<Record<Cat, number[][]>> = {
  "Audit & Governance": [[1], [1], [1], [1]],
};
const coverageAreas = CATS.filter((category) => !HIDDEN.includes(category)).map((category) => ({
  category,
  forms: coverageTypes.map((type, index) => derivedForms[category]?.[index] ?? Array.from({ length: ENTITY_DOMAINS[type].formCount }, (_, form) => form + 1).filter((formNo) => formCategory(type, formNo) === category)),
})).filter((area) => area.forms.some((forms) => forms.length));

// Form numbers that no factsheet indicator is read from are shown in red.
function CoverageCell({ forms, shown }: { forms: number[]; shown: Set<number> }) {
  if (!forms.length) return null;
  return <>{forms.length === 1 ? "Form " : "Forms "}{forms.map((formNo, index) => <span key={formNo}>{index > 0 && ", "}{shown.has(formNo) ? formNo : <span className="font-semibold text-red-600" title="Not shown in this factsheet">{formNo}</span>}</span>)}</>;
}

function CategoryCell({ category, subsections = [] }: { category: string; subsections?: FormHeading[] }) {
  const { en, hi } = categoryTitle(category);
  return <>
    <span className="block text-base font-bold leading-snug text-amber-950">{en}</span>
    {hi && <span lang="hi" className="block text-sm font-medium text-amber-900/80">{hi}</span>}
    {subsections.length > 0 && <ul className="mt-2 space-y-0.5 text-xs font-normal leading-snug text-slate-600">
      {subsections.map(({ en: title, hi: titleHi }) => <li key={`${title}|${titleHi}`} className="flex gap-1.5"><span aria-hidden="true">•</span><span className="min-w-0 break-words">{title ?? titleHi}</span></li>)}
    </ul>}
  </>;
}

const categoryFormat: Record<EntityId, string> = { "gram-panchayat": "gram-panchayat-rural", "kshetra-panchayat": "block-rural", "jila-panchayat": "district-rural", "nagar-nikay": "nagar-nikay-urban" };


export function FactsheetFormatsBrowser({ subsections = {} }: { subsections?: Record<string, FormHeading[]> }) {
  const [formatId, setFormatId] = useState<string>();
  const selectedFormat = FACTSHEET_FORMATS.find(({ id }) => id === formatId);
  const rows: { title: string; type: EntityId; formats: string[] }[] = [
    { title: "District - Zila Panchayat", type: "jila-panchayat", formats: ["district-urban", "district-rural"] },
    ...(["kshetra-panchayat", "gram-panchayat", "nagar-nikay"] as const).map((type) => ({ title: type === "kshetra-panchayat" ? "Block - Kshetra Panchayat" : type === "gram-panchayat" ? "Village - Gram Panchayat" : "Individual Nagar Nikay", type, formats: [categoryFormat[type]] })),
  ];
  return <section className="flex flex-col gap-8">
    <header className="space-y-2"><h1 className="flex items-center gap-2 text-3xl font-bold text-amber-950"><FileStack className="h-7 w-7" aria-hidden="true" />Reports</h1></header>
    <Card><CardHeader><CardTitle as="h2" className="flex items-center gap-2 text-xl"><BookOpen className="h-5 w-5" aria-hidden="true" />Factsheet formats</CardTitle></CardHeader><CardContent>
      <ul className="divide-y divide-amber-200/70">{rows.map((row) => {
        const level = getLevel(row.type)!;
        return <li key={row.title} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <span className="flex min-w-0 flex-1 basis-56 items-center gap-3"><LevelIcon k={level.icon} className="h-6 w-6 shrink-0" /><span className="min-w-0 break-words font-semibold text-amber-950">{row.title}</span></span>
          <Badge className={level.theme?.pill}>{ENTITY_DOMAINS[row.type].formCount} forms</Badge>
          <span className="flex flex-wrap items-center gap-2">{row.formats.map((id) => <Button key={id} variant="outline" size="sm" onClick={() => setFormatId(id)}><BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{row.formats.length > 1 ? id.endsWith("urban") ? "Urban Factsheet" : "Rural Factsheet" : "Factsheet"}</span></Button>)}</span>
        </li>;
      })}</ul>
    </CardContent></Card>
    <section aria-labelledby="forms-cover-title"><h2 id="forms-cover-title" className="mb-4 flex items-center gap-2 text-xl font-bold"><Table2 className="h-5 w-5" aria-hidden="true" />What the forms cover</h2>
      <div tabIndex={0} role="region" aria-label="Form coverage, scroll horizontally if needed" className="overflow-x-auto rounded-2xl border border-slate-300 bg-white focus-visible:ring-2 focus-visible:ring-orange-500"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr>{["Categories / श्रेणियां", "Gram", "Kshetra", "Zila", "Nagar"].map((label, index) => <th scope="col" key={label} className={`px-4 py-3 text-white ${["bg-blue-900", "bg-green-700", "bg-orange-700", "bg-sky-700", "bg-purple-700"][index]}`}>{label}</th>)}</tr></thead><tbody>{coverageAreas.map(({ category, forms }) => <tr key={category} className="border-b border-slate-300"><th scope="row" className="min-w-64 max-w-md px-4 py-3 align-top font-normal"><CategoryCell category={category} subsections={subsections[category]} /></th>{forms.map((cell, index) => <td key={index} className="px-4 py-3 align-top"><CoverageCell forms={cell} shown={shownForms[index]} /></td>)}</tr>)}</tbody></table></div>
      <p className="mt-2 text-xs text-slate-600"><span className="font-semibold text-red-600">Red</span> form numbers are not shown as indicators in that factsheet.</p>
    </section>
    {selectedFormat && <FactsheetFormatDialog key={selectedFormat.id} format={selectedFormat} onClose={() => setFormatId(undefined)} />}
  </section>;
}
