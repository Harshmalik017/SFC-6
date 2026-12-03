"use client";
import { useState } from "react";
import { BookOpen, FileStack } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LevelIcon } from "@/components/shared/level-icon";
import { ENTITY_DOMAINS, type EntityId } from "@/lib/domain/entity-domain";
import { FactsheetFormatDialog } from "./factsheet-format-dialog";
import { getLevel } from "../model";
import { FACTSHEET_FORMATS } from "../formats";

const categoryFormat: Record<EntityId, string> = { "gram-panchayat": "gram-panchayat-rural", "kshetra-panchayat": "block-rural", "jila-panchayat": "district-rural", "nagar-nikay": "nagar-nikay-urban" };


export function FactsheetFormatsBrowser() {
  const [formatId, setFormatId] = useState<string>();
  const selectedFormat = FACTSHEET_FORMATS.find(({ id }) => id === formatId);
  const rows: { title: string; type: EntityId; formats: string[] }[] = [
    { title: "District - Zila Panchayat", type: "jila-panchayat", formats: ["district-urban", "district-rural"] },
    ...(["kshetra-panchayat", "gram-panchayat", "nagar-nikay"] as const).map((type) => ({ title: type === "kshetra-panchayat" ? "Block - Kshetra Panchayat" : type === "gram-panchayat" ? "Village - Gram Panchayat" : "Individual Nagar Nikay", type, formats: [categoryFormat[type]] })),
  ];
  return <section className="flex flex-col gap-8">
    <header className="space-y-2"><h1 className="flex items-center gap-2 text-3xl font-bold text-amber-950"><FileStack className="h-7 w-7" aria-hidden="true" />Reports</h1></header>
    <Card><CardContent className="pt-5">
      <ul aria-label="Factsheet formats" className="divide-y divide-amber-200/70">{rows.map((row) => {
        const level = getLevel(row.type)!;
        return <li key={row.title} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <span className="flex min-w-0 flex-1 basis-56 items-center gap-3"><LevelIcon k={level.icon} className="h-6 w-6 shrink-0" /><span className="min-w-0 break-words font-semibold text-amber-950">{row.title}</span></span>
          <Badge className={level.theme?.pill}>{ENTITY_DOMAINS[row.type].formCount} forms</Badge>
          <span className="flex flex-wrap items-center gap-2">{row.formats.map((id) => <Button key={id} variant="outline" size="sm" onClick={() => setFormatId(id)}><BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{row.formats.length > 1 ? id.endsWith("urban") ? "Urban Factsheet" : "Rural Factsheet" : "Factsheet"}</span></Button>)}</span>
        </li>;
      })}</ul>
    </CardContent></Card>
    {selectedFormat && <FactsheetFormatDialog key={selectedFormat.id} format={selectedFormat} onClose={() => setFormatId(undefined)} />}
  </section>;
}
