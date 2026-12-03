import type { FormHeading } from "../headings";

type Props = { id?: string; en: string; hi?: string; eyebrow?: string; subsections?: FormHeading[]; icon: React.ReactNode; actions?: React.ReactNode };

export function SectionHeading({ id, en, hi, eyebrow, subsections = [], icon, actions }: Props) {
  return <header className="border-b border-amber-200 pb-3">
    {eyebrow && <p className="mb-2 w-fit rounded-full border border-amber-300 bg-amber-100/80 px-3 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-950">{eyebrow}</p>}
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h2 id={id} className="flex min-w-0 items-center gap-3">
        {icon}
        <span className="min-w-0">
          <span className="block break-words text-xl font-bold leading-tight tracking-tight text-amber-950">{en}</span>
          {hi && <span lang="hi" className="mt-0.5 block break-words text-sm font-medium leading-snug text-amber-900/80">{hi}</span>}
        </span>
      </h2>
      {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
    </div>
    {subsections.length > 0 && <ul aria-label={`${en} source sections`} className="mt-3 flex flex-wrap gap-1.5">
      {subsections.map(({ en: title, hi: titleHi }) => <li key={`${title}|${titleHi}`} className="max-w-full break-words rounded-full border border-amber-200/80 bg-white/70 px-3 py-1 text-xs leading-snug text-amber-950">
        {title && <span className="font-semibold">{title}</span>}
        {title && titleHi && <span aria-hidden="true" className="px-1.5 text-amber-900/40">·</span>}
        {titleHi && <span lang="hi" className="text-amber-900/80">{titleHi}</span>}
      </li>)}
    </ul>}
  </header>;
}
