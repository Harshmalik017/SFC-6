import fs from "fs";
import path from "path";
import { FactsheetFormatsBrowser } from "@/features/factsheets/components/factsheet-formats-browser";
import { InformationNoteDialog } from "@/features/reports/components/information-note-dialog";
import { coverageSubsections } from "@/features/factsheets/templates";

export default function Reports() {
  const note = fs.readFileSync(
    path.join(process.cwd(), "public/docs/Information-Being-Collected-From-Local-Bodies.md"),
    "utf8",
  );
  const blocks = note.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  return (
    <div className="space-y-8">
      <FactsheetFormatsBrowser subsections={coverageSubsections()} />
      <InformationNoteDialog blocks={blocks} />
    </div>
  );
}
