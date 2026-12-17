"use client";

import { useState } from "react";
import { FileX } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

export function NoPrapatraSubmitted({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  const title = "No Prapatra Submitted";
  if (!open) return <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-950">{title}</p>;
  return <>
    <div inert className="max-h-96 overflow-hidden">{children}</div>
    <Dialog title={title} icon={<FileX className="h-5 w-5" />} onClose={() => setOpen(false)} compact />
  </>;
}
