import { LoaderCircle } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

export function LoadingIndicator({ message }: { message: string }) {
  return <div role="status" className="flex flex-col items-center gap-4">
    <LoaderCircle aria-hidden="true" className="h-12 w-12 animate-spin text-orange-700 motion-reduce:animate-none" />
    <p className="text-sm font-semibold">{message}</p>
  </div>;
}

export function LoadingOverlay({ message, restoreFocus = true }: { message: string; restoreFocus?: boolean }) {
  return <Dialog title={message} loading restoreFocus={restoreFocus}>
    <LoadingIndicator message={message} />
  </Dialog>;
}
