import fs from "fs";
import path from "path";
import { FactsheetFormatsBrowser } from "@/features/factsheets/components/factsheet-formats-browser";
import { InformationNoteDialog } from "@/features/reports/components/information-note-dialog";
import { PrapatraDataBrowser } from "@/features/reports/components/prapatra-data-browser";

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.append(key, value);
    else if (value) for (const entry of value) query.append(key, entry);
  }
  const note = fs.readFileSync(
    path.join(process.cwd(), "public/docs/Information-Being-Collected-From-Local-Bodies.md"),
    "utf8",
  );
  const blocks = note.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  return (
    <div className="space-y-8">
      <FactsheetFormatsBrowser />
      <PrapatraDataBrowser initialQuery={query.toString()} />
      <InformationNoteDialog blocks={blocks} />
    </div>
  );
}
