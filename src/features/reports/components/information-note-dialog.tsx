"use client";
import { useState } from "react";
import { BookOpen, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export function InformationNoteDialog({ blocks }: { blocks: string[] }) {
  const [open, setOpen] = useState(false);
  return <>
    <section className="clay-panel flex flex-col items-start justify-between gap-4 rounded-[26px] p-5 sm:flex-row sm:items-center"><div><h2 className="flex items-center gap-2 text-lg font-semibold"><Info className="h-5 w-5" aria-hidden="true" />Information note</h2><p className="mt-1 text-sm">How local-body data informs the Sixth State Finance Commission.</p></div><Button variant="accent" onClick={() => setOpen(true)} className="w-full shrink-0 sm:w-auto"><BookOpen className="h-4 w-4" aria-hidden="true" />Read information note</Button></section>
    {open && <Dialog title="Information note" closeLabel="Close information note" wide={false} onClose={() => setOpen(false)}>
      <article className="space-y-3">{blocks.map((block, index) => block.startsWith("# ") ? <h3 key={index} className="text-xl font-bold">{block.slice(2)}</h3> : block.startsWith("## ") ? <h3 key={index} className="pt-3 font-semibold">{block.slice(3)}</h3> : <p key={index} className="text-sm leading-relaxed text-amber-900">{block}</p>)}</article>
    </Dialog>}
  </>;
}
