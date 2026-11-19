import fs from "fs";
import path from "path";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ReportsBrowser } from "@/components/reports-browser";

export default function Reports() {
  const note = fs.readFileSync(
    path.join(process.cwd(), "public/docs/Information-Being-Collected-From-Local-Bodies.md"),
    "utf8",
  );
  const blocks = note.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  const samples = [
    { label: "Aaspur — Gram Panchayat", district: "Bareilly", href: "/gp/bareilly/aalampur-jafarabad/aaspur" },
    { label: "Bakshi Ka Talab — Kshetra Panchayat", district: "Lucknow", href: "/block/lucknow/bakshi-ka-talab" },
    { label: "Agra — Jila Panchayat", district: "Agra", href: "/district/agra" },
    { label: "NP Dasna — Nagar Panchayat", district: "Ghaziabad", href: "/urban/ghaziabad/not-yet-classified/dasna" },
  ];

  return (
    <div className="space-y-8">
      <ReportsBrowser />
      <section className="clay-panel rounded-[26px] p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">API response samples</p>
          <h2 className="mt-2 text-xl font-bold text-amber-950">Available prapatra data</h2>
          <p className="mt-1 text-sm text-amber-900/65">Populated records from the supplied department document. Missing source fields remain unreported.</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {samples.map((sample) => <Link key={sample.href} href={sample.href} className="flex items-center justify-between rounded-2xl border border-white/80 bg-[#fffaf0] p-4 text-amber-950 shadow-clay-soft transition hover:-translate-y-0.5 hover:text-orange-800"><span><span className="font-semibold">{sample.label}</span><span className="mt-0.5 block text-xs text-amber-900/60">{sample.district} · Open populated factsheet</span></span><ArrowUpRight className="h-4 w-4" /></Link>)}
        </div>
      </section>
      <details className="clay-panel group rounded-[26px] p-5">
        <summary className="cursor-pointer list-none text-lg font-semibold text-amber-950 marker:hidden">
          <span className="flex items-center justify-between gap-4">
            Information note
            <span className="rounded-full bg-gradient-to-r from-orange-500 to-amber-400 px-3 py-1 text-xs font-bold text-white shadow-sm group-open:rotate-180">
              View note
            </span>
          </span>
          <span className="mt-1 block text-sm font-normal text-amber-900/65">
            How local-body data informs the Sixth State Finance Commission.
          </span>
        </summary>
        <article className="mt-5 max-h-[70vh] space-y-3 overflow-y-auto border-t border-amber-200/80 pt-4">
          {blocks.map((block, index) => {
            if (block.startsWith("## ")) {
              return <h2 key={index} className="pt-3 text-base font-semibold text-amber-950">{block.slice(3)}</h2>;
            }
            if (block.startsWith("# ")) {
              return <h1 key={index} className="text-xl font-bold text-amber-950">{block.slice(2)}</h1>;
            }
            return <p key={index} className="text-sm leading-relaxed text-amber-900/75">{block}</p>;
          })}
        </article>
      </details>
    </div>
  );
}
