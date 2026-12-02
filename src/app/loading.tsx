import { LoadingOverlay } from "@/components/shared/loading-overlay";

export default function Loading() {
  return <LoadingOverlay message="Loading selected page..." restoreFocus={false} />;
}
