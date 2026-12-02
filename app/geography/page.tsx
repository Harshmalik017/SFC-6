import { ChevronRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
const chains = [
  ["API district", "Kshetra Panchayat", "Gram Panchayat (verified parent link)"],
  ["API district", "Nagar Nikay"],
];
export default function Geography() {
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">Geography</h1><p className="text-sm text-muted-foreground">API identities with explicitly marked local hierarchy supplements.</p></div>
      <Card><CardHeader><CardTitle>Navigation hierarchy</CardTitle><CardDescription>Rural District factsheets use the district Zila Panchayat&apos;s own forms, not summed Block or Gram Panchayat accounts.</CardDescription></CardHeader><CardContent className="space-y-4">{chains.map((chain) => <div key={chain.join("-")} className="flex flex-wrap items-center gap-2">{chain.map((c, i) => <span key={c} className="flex items-center gap-2"><Badge variant="secondary">{c}</Badge>{i < chain.length - 1 && <ChevronRight className="h-4 w-4" />}</span>)}</div>)}</CardContent></Card>
      <Card><CardHeader><CardTitle>API first, local gap filling</CardTitle></CardHeader><CardContent className="space-y-2 text-sm leading-relaxed">
        <p>Department entity IDs, names, districts, classifications and reported values remain authoritative. API bodies without a local match are still available by their exact API IDs.</p>
        <p>Missing parent block relationships and Nagar Nikay classifications may use a unique local name/district/body-type match or an explicit verified crosswalk. Such supplements are marked; ambiguous or conflicting matches are not used.</p>
        <p>Unlinked API Gram Panchayats remain selectable under &quot;Parent block unavailable&quot;. Missing locations and API outages retain clearly marked &quot;local only&quot; navigation to unloaded formats, never fabricated API submissions. Counts describe API coverage rather than the complete local master.</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Fields to request from the department</CardTitle><CardDescription>The documented data contract lacks these hierarchy guarantees. No external request has been sent by this application.</CardDescription></CardHeader><CardContent><ul className="list-inside list-disc space-y-2 text-sm">
        <li>A dedicated, paginated location directory that includes bodies without submissions.</li>
        <li>Stable district IDs, consistent entity IDs across APIs, and each body&apos;s district ID.</li>
        <li>Gram Panchayat parent Kshetra Panchayat entity IDs and explicit parent relationships.</li>
        <li>Complete Nagar Nikay classifications, active status, and boundary/rename effective dates.</li>
      </ul></CardContent></Card>
    </div>
  );
}
