"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ApiFailure } from "@/lib/api/errors";

export function RealtimeApiNotice({ error, onRetry, className = "" }: { error: ApiFailure; onRetry?: () => void; className?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <div role="alert" className={`flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 ${className}`}>
    <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
    <p className="min-w-0 flex-1 break-words font-semibold">{error.message}</p>
    <Button variant="outline" disabled={pending} className="border-red-300 bg-white text-red-800 hover:bg-red-100" onClick={() => startTransition(() => onRetry ? onRetry() : router.refresh())}>
      <RotateCcw className="h-4 w-4" aria-hidden="true" />{pending ? "Retrying…" : "Retry"}
    </Button>
  </div>;
}
