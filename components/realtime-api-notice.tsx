"use client";

import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RealtimeApiNotice({ onRetry, className = "" }: { onRetry: () => void; className?: string }) {
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 ${className}`}>
      <AlertCircle className="h-5 w-5 shrink-0" />
      <p className="flex-1 font-semibold">Realtime Data API Missing</p>
      <Button variant="outline" className="border-red-300 bg-white text-red-800 hover:bg-red-100" onClick={onRetry}>
        <RotateCcw className="h-4 w-4" />
        Retry
      </Button>
    </div>
  );
}
