"use client";
import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Tbl, Theme } from "../model";
import type { Counts } from "@/lib/domain/numbers";
import { factsheetWorkbook } from "../xls";
import { FactTable } from "./fact-table";
import { useFactsheetLanguage } from "./factsheet-language";

export function XlsDownloadButton({ tables, counts, title, label, theme }: { tables: Tbl[]; counts?: Counts; title: string; label: string; theme: Theme }) {
  const { language, text } = useFactsheetLanguage();
  const [open, setOpen] = useState(false);
  const download = () => {
    const url = URL.createObjectURL(new Blob([factsheetWorkbook(tables, counts, title, language)], { type: "application/vnd.ms-excel;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${`${title}-${label}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}.xls`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <>
    <Button type="button" variant="outline" size="sm" className="shrink-0 text-xs" onClick={() => setOpen(true)}><FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />XLS</Button>
    {open && <Dialog title={text("Table view")} heading={<p className="mt-1 break-words text-xs text-amber-900">{text(title)}</p>} icon={<FileSpreadsheet className="h-5 w-5" />} headerClass={theme.card} closeLabel={text("Close table view")} onClose={() => setOpen(false)} headerActions={<Button type="button" variant="outline" onClick={download}><FileSpreadsheet className="h-4 w-4" aria-hidden="true" />{text("Download XLS")}</Button>}>
      {tables.map((table) => <FactTable key={table.id} t={table} counts={counts} theme={theme} preview />)}
    </Dialog>}
  </>;
}
