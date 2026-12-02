"use client";

import { FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { csvText, spreadsheetValue } from "@/lib/domain/exports";

function save(name: string, mime: string, body: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff", body], { type: `${mime};charset=utf-8` }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Downloads({ base, head, body, json }: { base: string; head: string[]; body: string[][]; json?: unknown }) {
  const escape = (value: string) => spreadsheetValue(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const xls = () => save(`${base}.xls`, "application/vnd.ms-excel", `<table><tr>${head.map((cell) => `<th>${escape(cell)}</th>`).join("")}</tr>${body.map((row) => `<tr>${row.map((cell) => `<td>${escape(cell)}</td>`).join("")}</tr>`).join("")}</table>`);
  return <div className="flex flex-wrap items-center gap-2">
    <Button size="sm" variant="accent" onClick={xls}><FileSpreadsheet className="h-4 w-4" aria-hidden="true" />Excel</Button>
    <Button size="sm" variant="accent" onClick={() => save(`${base}.csv`, "text/csv", csvText(head, body))}><FileText className="h-4 w-4" aria-hidden="true" />CSV</Button>
    {json !== undefined && <Button size="sm" variant="accent" onClick={() => save(`${base}.json`, "application/json", JSON.stringify(json, null, 2))}><FileText className="h-4 w-4" aria-hidden="true" />JSON</Button>}
  </div>;
}
