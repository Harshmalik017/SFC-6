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
    ...(["kshetra-panchayat", "gram-panchayat", "nagar-nikay"] as const).map((type) => ({ title: type === "kshetra-panchayat" ? "Block - Kshetra Panchayat" : type === "gram-panchayat" ? "Gram Panchayat" : "Urban Local Bodies", type, formats: [categoryFormat[type]] })),
  ];
  return <section className="flex flex-col gap-8">
    <header className="space-y-2"><h1 className="flex items-center gap-2 text-3xl font-bold text-amber-950"><FileStack className="h-7 w-7" aria-hidden="true" />Reports</h1></header>
    <ul aria-label="Factsheet formats" className="grid grid-cols-1 gap-4 lg:grid-cols-2">{rows.map((row) => {
        const level = getLevel(row.type)!;
        return <li key={row.title} className="min-w-0">
          <Card className={`h-full rounded-[24px] border-amber-200/75 bg-gradient-to-br ${level.theme?.card ?? "from-orange-200/25 via-amber-100/45 to-[#fffaf0]"} shadow-clay-card`}>
            <CardContent className="flex h-full flex-col gap-4 p-4 sm:p-5">
              <div className="flex min-w-0 items-center gap-3">
                <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${level.theme?.hero ?? "from-orange-600 via-orange-500 to-amber-400"} shadow-clay-soft`}>
                  <LevelIcon k={level.icon} className={`h-5 w-5 ${level.theme?.accent ?? "text-amber-100"}`} />
                </span>
                <h2 className="min-w-0 flex-1 break-words text-base font-semibold leading-snug text-amber-950">{row.title}</h2>
                <Badge variant="outline" className={level.theme?.pill}>{ENTITY_DOMAINS[row.type].formCount} forms</Badge>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-amber-200/70 pt-3">
                {row.formats.map((id) => <Button key={id} variant="outline" size="sm" className="rounded-xl" onClick={() => setFormatId(id)}>
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{row.formats.length > 1 ? id.endsWith("urban") ? "Urban Factsheet" : "Rural Factsheet" : "Factsheet"}</span>
                </Button>)}
              </div>
            </CardContent>
          </Card>
        </li>;
      })}</ul>
    {selectedFormat && <FactsheetFormatDialog key={selectedFormat.id} format={selectedFormat} onClose={() => setFormatId(undefined)} />}
  </section>;
}
