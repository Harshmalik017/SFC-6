"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function InformationNoteDialog({ blocks }: { blocks: string[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <>
      <section className="clay-panel flex flex-col items-start justify-between gap-4 rounded-[26px] p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-amber-950">
            <Info className="h-5 w-5 text-orange-600" />
            Information note
          </h2>
          <p className="mt-1 text-sm text-amber-900/65">
            How local-body data informs the Sixth State Finance Commission.
          </p>
        </div>
        <Button variant="accent" onClick={() => setOpen(true)} className="w-full shrink-0 sm:w-auto">
          <BookOpen className="h-4 w-4" />
          Read information note
        </Button>
      </section>

      <dialog
        ref={dialogRef}
        aria-labelledby="information-note-title"
        onCancel={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
        className="fixed inset-0 m-auto max-h-[92dvh] w-[min(96vw,960px)] max-w-none overflow-hidden rounded-[28px] border border-white/80 bg-[#f7f0e4] p-0 text-amber-950 shadow-clay-dialog backdrop:bg-amber-950/50"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-amber-200/80 bg-gradient-to-r from-orange-100 via-amber-50 to-yellow-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id="information-note-title" className="flex items-center gap-2 text-lg font-bold text-amber-950">
              <Info className="h-5 w-5 text-orange-600" />
              Information note
            </h2>
            <p className="text-xs text-amber-900/60">Local-body data and its relevance for the Sixth State Finance Commission</p>
          </div>
          <Button variant="outline" size="icon" className="border-red-600 bg-red-600 text-white hover:bg-red-700" aria-label="Close information note" onClick={() => setOpen(false)} autoFocus>
            <X className="h-4 w-4" />
          </Button>
        </header>
        <article className="max-h-[calc(92dvh-80px)] space-y-3 overflow-y-auto p-5 sm:p-6">
          {blocks.map((block, index) => {
            if (block.startsWith("## ")) {
              return <h2 key={index} className="pt-3 text-base font-semibold text-amber-950">{block.slice(3)}</h2>;
            }
            if (block.startsWith("# ")) {
              return <h1 key={index} className="text-xl font-bold text-amber-950">{block.slice(2)}</h1>;
            }
            return <p key={index} className="text-sm leading-relaxed text-amber-900/75">{block}</p>;
          })}
        </article>
      </dialog>
    </>
  );
}
