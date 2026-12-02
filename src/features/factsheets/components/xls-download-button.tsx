"use client";
import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Tbl } from "../model";
import type { Counts } from "@/lib/domain/numbers";
import { factsheetWorkbook } from "../xls";

export function XlsDownloadButton({ tables, counts, title, label }: { tables: Tbl[]; counts?: Counts; title: string; label: string }) {
  const download = () => {
    const url = URL.createObjectURL(new Blob([factsheetWorkbook(tables, counts, title)], { type: "application/vnd.ms-excel;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${`${title}-${label}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}.xls`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <Button type="button" variant="outline" size="sm" className="shrink-0 text-xs" onClick={download}><FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />XLS</Button>;
}
