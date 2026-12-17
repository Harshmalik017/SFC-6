"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "./button";

export function Dialog({ title, heading, icon, headerActions, onClose, children, closeLabel = "Close", wide = true, headerClass = "", loading = false, compact = false, restoreFocus = true }: {
  title: string; heading?: React.ReactNode; icon?: React.ReactNode; headerActions?: React.ReactNode; onClose?: () => void; children?: React.ReactNode;
  closeLabel?: string; wide?: boolean; headerClass?: string; loading?: boolean; compact?: boolean; restoreFocus?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [initiallyLoading] = useState(loading);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    if (!dialog) return;
    if (dialog.open) dialog.close();
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (restoreFocus && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [restoreFocus]);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog?.open && !dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });
  }, [loading]);
  return <dialog ref={ref} open={initiallyLoading || undefined} aria-labelledby={id} tabIndex={-1}
    onCancel={(event) => { event.preventDefault(); onClose?.(); }}
    onKeyDown={(event) => { if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); onClose?.(); } }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose?.(); }}
    className={loading
      ? "fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none items-center justify-center overflow-y-auto border-0 bg-amber-950/60 p-4 text-amber-950 backdrop:bg-transparent open:flex"
      : `fixed inset-0 m-auto max-h-[92dvh] ${compact ? "w-[min(92vw,420px)] backdrop:backdrop-blur-sm" : wide ? "w-[min(96vw,1120px)]" : "w-[min(96vw,960px)]"} max-w-none overflow-hidden rounded-[28px] border border-white/80 bg-[#f7f0e4] p-0 text-amber-950 shadow-clay-dialog backdrop:bg-amber-950/50 open:flex open:flex-col`}>
    <header className={loading ? "sr-only" : `flex shrink-0 flex-wrap items-center justify-between gap-3 ${children ? "border-b border-amber-200/80" : ""} bg-gradient-to-r from-orange-100 via-amber-50 to-yellow-100 px-5 py-4 ${headerClass}`}>
      <div className="flex min-w-0 items-center gap-3">
        {icon && <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/70 bg-white/70 shadow-clay-soft">{icon}</span>}
        <div className="min-w-0">
          <h2 id={id} className="break-words text-lg font-bold leading-snug">{title}</h2>
          {heading}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-3">
        {!loading && headerActions}
        {!loading && onClose && <Button variant="outline" size="icon" className="shrink-0 border-red-600 bg-red-600 text-white hover:bg-red-700" aria-label={closeLabel} onClick={onClose} autoFocus><X className="h-4 w-4" aria-hidden="true" /></Button>}
      </div>
    </header>
    {(children || loading) && <div className={loading ? "w-full max-w-sm rounded-[28px] bg-[#fffaf0] p-8 text-center shadow-clay-dialog" : "min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5"}>{children}
      {loading && onClose && <Button variant="outline" className="mt-5" onClick={onClose}>{closeLabel}</Button>}
    </div>}
  </dialog>;
}
