"use client";

import { useRef, useState } from "react";
import { FileDown, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingOverlay } from "@/components/shared/loading-overlay";
import type { FactsheetPdfOptions } from "@/features/factsheets/pdf/factsheet-pdf";
import { useFactsheetLanguage } from "./factsheet-language";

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
  const { language, text } = useFactsheetLanguage();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const button = useRef<HTMLButtonElement>(null);

  const downloadPdf = async () => {
    if (busy.current) return;
    busy.current = true;
    setGenerating(true);
    setError("");
    try {
      const [{ createSummaryPdf }, fonts] = await Promise.all([
        import("@/features/factsheets/pdf/summary-pdf"), pdfFonts(),
      ]);
      // Give the modal a painted frame even when the module and fonts are cached.
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (!button.current?.isConnected) return;
      const doc = createSummaryPdf({ ...props, language: props.language ?? language, fonts });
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
      busy.current = false;
      setGenerating(false);
      requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button ref={button} type="button" variant="accent" onClick={downloadPdf} disabled={generating}>
        {generating ? <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <FileDown aria-hidden="true" className="h-4 w-4" />}
        {text(generating ? "Generating PDF…" : label)}
      </Button>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {generating && <LoadingOverlay message={text("Generating PDF...")} restoreFocus={false} />}
    </div>
  );
}
