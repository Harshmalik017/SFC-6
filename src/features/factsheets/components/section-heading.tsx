"use client";

import type { FormHeading } from "../headings";
import { useFactsheetLanguage } from "./factsheet-language";

type Props = { id?: string; en: string; hi?: string; eyebrow?: string; subsections?: FormHeading[]; icon: React.ReactNode; actions?: React.ReactNode };

export function SectionHeading({ id, en, hi, eyebrow, subsections = [], icon, actions }: Props) {
  const { language, text } = useFactsheetLanguage();
  return <header className="border-b border-amber-200 pb-3">
    {eyebrow && <p className="mb-2 w-fit rounded-full border border-amber-300 bg-amber-100/80 px-3 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-950">{text(eyebrow)}</p>}
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h2 id={id} className="flex min-w-0 items-center gap-3">
        {icon}
        <span className="flex min-w-0 flex-wrap gap-1.5">
          {(subsections.length ? subsections : [{ en, hi }]).map(({ en: title, hi: titleHi }) => <span key={`${title}|${titleHi}`} className="max-w-full break-words rounded-full border border-amber-200/80 bg-white/70 px-3 py-1 text-sm leading-snug text-amber-950">
            {language !== "hi" && title && <span lang="en" className="font-semibold">{text(title)}</span>}
            {language === "both" && title && titleHi && <span aria-hidden="true" className="px-1.5 text-amber-900/40">·</span>}
            {language !== "en" && titleHi && <span lang="hi" className="font-medium text-amber-900/80">{titleHi}</span>}
            {language === "hi" && !titleHi && title && text(title)}
            {language === "en" && !title && titleHi && text(titleHi)}
          </span>)}
        </span>
      </h2>
      {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
    </div>
  </header>;
}
