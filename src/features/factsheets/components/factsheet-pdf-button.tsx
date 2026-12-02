"use client";

import { useState } from "react";
import { FileDown, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FactsheetPdfOptions } from "@/features/factsheets/pdf/factsheet-pdf";

let fontRequest: Promise<NonNullable<FactsheetPdfOptions["fonts"]>> | undefined;
function pdfFonts() {
  if (!fontRequest) fontRequest = Promise.all(["Regular", "Bold"].map(async (weight) => {
    const response = await fetch(`/fonts/Hind-${weight}.ttf`);
    if (!response.ok) throw new Error("Unable to load the bilingual PDF font. Please retry.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    for (let index = 0; index < bytes.length; index += 8192) binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
    return btoa(binary);
  })).then(([regular, bold]) => ({ regular, bold })).catch((error: unknown) => { fontRequest = undefined; throw error; });
  return fontRequest;
}

export function FactsheetPdfButton({ label = "Generate Factsheet", ...props }: FactsheetPdfOptions & { label?: string }) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const downloadPdf = async () => {
    setGenerating(true);
    setError("");
    try {
      const { createFactsheetPdf } = await import("@/features/factsheets/pdf/factsheet-pdf");
      const doc = createFactsheetPdf({ ...props, fonts: await pdfFonts() });
      const url = URL.createObjectURL(doc.output("blob"));
      const anchor = document.createElement("a");
      anchor.href = url;
      const activeView = props.levelSlug === "nagar-nikay" ? "urban" : props.view;
      const name = `${props.title}-${props.levelLabel}${activeView ? `-${activeView}` : ""}`;
      anchor.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-factsheet.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to generate the PDF.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" variant="accent" onClick={downloadPdf} disabled={generating}>
        {generating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
        {generating ? "Generating PDF…" : label}
      </Button>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
