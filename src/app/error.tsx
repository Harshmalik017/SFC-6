"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("Page rendering failed", { digest: error.digest }); }, [error]);
  return <section role="alert" className="space-y-4 rounded-2xl bg-red-50 p-5 text-red-900"><h1 className="text-xl font-bold">This page could not be loaded</h1><p>Retry the selected page or contact the portal administrator.</p><Button onClick={reset}>Retry page</Button></section>;
}
