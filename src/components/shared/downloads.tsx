"use client";

import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

function save(name: string, mime: string, body: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff", body], { type: `${mime};charset=utf-8` }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Downloads({ base, json }: { base: string; json: unknown }) {
  return <div className="flex flex-wrap items-center gap-2">
    <Button size="sm" variant="accent" onClick={() => save(`${base}.json`, "application/json", JSON.stringify(json, null, 2))}><FileText className="h-4 w-4" aria-hidden="true" />JSON</Button>
  </div>;
}
