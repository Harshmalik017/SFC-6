"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "./button";

export function Dialog({ title, heading, onClose, children, closeLabel = "Close", wide = true, headerClass = "" }: {
  title: string; heading?: React.ReactNode; onClose: () => void; children: React.ReactNode;
  closeLabel?: string; wide?: boolean; headerClass?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} aria-labelledby={id}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onKeyDown={(event) => { if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); onClose(); } }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    className={`fixed inset-0 m-auto max-h-[92dvh] ${wide ? "w-[min(96vw,1120px)]" : "w-[min(96vw,960px)]"} max-w-none overflow-hidden rounded-[28px] border border-white/80 bg-[#f7f0e4] p-0 text-amber-950 shadow-clay-dialog backdrop:bg-amber-950/50 open:flex open:flex-col`}>
    <header className={`flex shrink-0 items-center justify-between gap-3 border-b border-amber-200/80 bg-gradient-to-r from-orange-100 via-amber-50 to-yellow-100 px-5 py-4 ${headerClass}`}>
      <div className="min-w-0">
        <h2 id={id} className="break-words text-lg font-bold leading-snug">{title}</h2>
        {heading}
      </div>
      <Button variant="outline" size="icon" className="shrink-0 border-red-600 bg-red-600 text-white hover:bg-red-700" aria-label={closeLabel} onClick={onClose} autoFocus><X className="h-4 w-4" aria-hidden="true" /></Button>
    </header>
    <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
  </dialog>;
}
