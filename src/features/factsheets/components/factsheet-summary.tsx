"use client";
import { ArrowDown, ArrowDownLeft, ArrowUp, ArrowUpRight, CalendarDays, Check, CircleAlert, Percent, X } from "lucide-react";
import type { ReactNode } from "react";
import { formatFactValue, type Tbl, type Theme } from "../model";
import { buildSections, type Answer, type AnswerTable, type CardGroup, type CardModel, type FinanceComparison, type YearTable } from "../summary-model";
import type { Counts } from "@/lib/domain/numbers";
import { CATEGORY_ICONS } from "./category-meta";
import { categoryHeading, categorySubsections, categoryTitle } from "../headings";
import { SectionHeading } from "./section-heading";
import { DEFAULT_COLORS, Ring } from "./factsheet-visuals";
import { CardIcon } from "./card-icons";
import { XlsDownloadButton } from "./xls-download-button";
import { useFactsheetLanguage } from "./factsheet-language";

function NumberCard({ card, color, heading, title }: { card: CardModel; color: string; heading: string; title?: string }) {
  const { text } = useFactsheetLanguage();
  const population = card.population;
  if (population) return <article className="clay-panel relative min-w-0 overflow-hidden rounded-2xl p-4 text-center" style={{ background: `color-mix(in srgb, ${color} 10%, #fffaf0)` }}>
    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
    <div className="flex items-center justify-center gap-3">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-clay-soft" style={{ background: color }}><CardIcon label={card.label} title={title} unit={card.unit} className="h-5 w-5" /></span>
      <div className="min-w-0">
        <h4 className={`break-words text-[13px] font-semibold leading-snug ${heading}`}>{text(card.label)}</h4>
        {card.period && <p className="mt-1 break-words text-xs text-amber-900">{text(card.period)}</p>}
      </div>
    </div>
    <dl className="mt-3 grid min-w-0 grid-cols-2 gap-x-3 gap-y-3">
      <div className="col-span-2 min-w-0 rounded-xl border border-amber-200/70 bg-white/50 p-2.5">
        <dt className="flex items-center justify-center gap-1.5 text-xs font-medium text-amber-900"><CardIcon label="Total population" unit={card.unit} className="h-3.5 w-3.5 shrink-0" />{text("Total")}</dt>
        <dd className="mt-1 break-words text-2xl font-bold leading-tight tabular-nums text-amber-950">{text(formatFactValue(card.display, card.unit))}</dd>
      </div>
      {(["male", "female"] as const).map((part) => {
        const share = part === "male" ? population.maleShare : population.femaleShare;
        return <div key={part} className={`min-w-0 rounded-xl border p-2.5 ${part === "male" ? "border-blue-200 bg-blue-50 text-blue-950" : "border-pink-200 bg-pink-50 text-pink-950"}`}>
          <dt className="flex items-center justify-center gap-1.5 text-xs font-medium"><CardIcon label={part} unit={card.unit} className="h-3.5 w-3.5 shrink-0" />{text(part === "male" ? "Male" : "Female")}</dt>
          <dd className="mt-1 break-words text-base font-semibold leading-tight tabular-nums">{text(formatFactValue(population[part], card.unit))}</dd>
          <dd className="mt-1 text-[11px] leading-snug tabular-nums"><span className={`inline-block max-w-full break-words rounded-full border px-2 py-0.5 font-medium ${part === "male" ? "border-blue-200 bg-blue-100" : "border-pink-200 bg-pink-100"}`}>{text(share === undefined ? "Share unavailable" : `${share.toLocaleString("en-IN", { maximumFractionDigits: 0 })}% of total`)}</span></dd>
        </div>;
      })}
    </dl>
  </article>;
  return <article className={`clay-panel relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-2xl p-4 ${card.total ? "ring-1 ring-orange-300/60" : ""}`} style={{ background: `color-mix(in srgb, ${color} 10%, #fffaf0)` }}>
    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: color, opacity: card.total ? 1 : 0.55 }} />
    <div className="flex items-start justify-between gap-3">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-clay-soft" style={{ background: color }}><CardIcon label={card.label} title={title} unit={card.unit} className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1 space-y-1">
        <h4 className={`break-words text-xs font-semibold leading-snug ${heading}`}>{text(card.label)}</h4>
        <p className={`break-words font-bold leading-tight tabular-nums text-amber-950 ${card.text ? "text-lg" : "text-2xl"}`}>{text(formatFactValue(card.display, card.unit))}</p>
        {(() => { const detail = [card.unit !== "%" && card.unit !== "Number" ? card.unit : "", card.period && !/^Information\b/i.test(card.period) ? card.period : ""].filter(Boolean).join(" · "); return detail ? <p className="break-words text-[11px] text-amber-900">{text(detail)}</p> : null; })()}
      </div>
      {card.ring && <Ring pct={card.ring.pct} size={64} color={color} caption={text(card.ring.label)} />}
    </div>
  </article>;
}

function CardSet({ group, colors, heading, offset }: { group: CardGroup; colors: string[]; heading: string; offset: number }) {
  const { text } = useFactsheetLanguage();
  const fourPopulationCards = group.cards.length === 4 && group.cards.every((card) => card.population);
  return <div className="min-w-0 space-y-2">
    {group.title && <h3 className="break-words text-xs font-semibold text-amber-900">{text(group.title)}</h3>}
    <div className={`grid min-w-0 grid-cols-1 gap-3 ${fourPopulationCards ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
      {group.cards.map((card, index) => <NumberCard key={card.id} card={card} color={colors[(offset + index) % colors.length]} heading={heading} title={group.title} />)}
    </div>
  </div>;
}

function CountGroupCard({ group, color, heading }: { group: CardGroup; color: string; heading: string }) {
  const { text } = useFactsheetLanguage();
  const first = group.cards[0];
  const medical = group.cards.some((card) => /medical colleges?|चिकित्सा महाविद्यालय/i.test(card.label));
  const accent = medical ? "#15803d" : color;
  return <article className="clay-panel relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl p-3 text-center" style={{ background: `color-mix(in srgb, ${accent} 10%, #fffaf0)` }}>
    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: accent }} />
    <div className="flex min-h-12 items-center justify-center gap-2">
      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-clay-soft" style={{ background: accent }}><CardIcon label={first.label} title={group.title} unit={first.unit} className="h-4 w-4" /></span>
      <h3 className={`min-w-0 break-words text-xs font-semibold leading-snug sm:text-[13px] ${medical ? "text-green-900" : heading}`}>{text(group.title)}</h3>
    </div>
    <dl className={`mt-2 grid min-w-0 flex-1 auto-rows-fr gap-2 ${group.cards.length === 4 ? "grid-cols-2 xl:grid-cols-4" : group.cards.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
      {group.cards.map((card) => {
        const school = /school|college|पाठशाला|विद्यालय|महाविद्यालय/i.test(card.label);
        const green = medical || school && /government|\bgovt\b|सरकारी|शासकीय/i.test(card.label);
        const blue = school && /private|निजी/i.test(card.label);
        const tone = green ? "border-green-200 bg-green-50 text-green-950" : blue ? "border-blue-200 bg-blue-50 text-blue-950" : "border-amber-200/70 bg-white/50 text-amber-950";
        return <div key={card.id} className={`flex min-w-0 flex-col items-center justify-center rounded-xl border p-2 ${tone}`}>
          <dt className="flex max-w-full items-start justify-center gap-1 text-[11px] font-medium leading-snug"><CardIcon label={card.label} title={group.title} unit={card.unit} className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span className="min-w-0 break-words">{text(card.label)}</span></dt>
          <dd className="mt-1 max-w-full break-words text-lg font-bold leading-tight tabular-nums">{text(formatFactValue(card.display, card.unit))}</dd>
          {(card.unit !== "Number" || card.period) && <dd className="mt-1 max-w-full break-words text-[11px]">{text([card.unit !== "Number" ? card.unit : "", card.period].filter(Boolean).join(" · "))}</dd>}
        </div>;
      })}
    </dl>
  </article>;
}

function SectionCards({ groups, colors, heading, offset }: { groups: CardGroup[]; colors: string[]; heading: string; offset: number }) {
  const population = groups.filter((group) => group.population);
  const other = groups.filter((group) => !group.population);
  const compact = (group: CardGroup) => group.cards.every((card) => !card.text && !card.ring && !card.population);
  const small = other.filter((group) => compact(group) && group.cards.length <= 2);
  const large = other.filter((group) => compact(group) && group.cards.length > 2);
  return <div className="min-w-0 space-y-4">
    {population.map((group, index) => <CardSet key={group.id} group={group} colors={colors} heading={heading} offset={offset + index} />)}
    {other.length > 0 && <div role="group" aria-label="Counts by source section" className="min-w-0 space-y-3">
      {[small, large].map((row, index) => row.length > 0 && <div key={index} role="group" aria-label={index === 0 ? "Compact count sections" : "Detailed count sections"} className={`grid min-w-0 grid-cols-1 items-stretch gap-3 sm:grid-cols-2 ${index === 0 ? "lg:grid-cols-3" : ""}`}>
        {row.map((group) => <CountGroupCard key={group.id} group={group} color={colors[(offset + population.length + other.indexOf(group)) % colors.length]} heading={heading} />)}
      </div>)}
      {other.filter((group) => !compact(group)).map((group) => <CardSet key={group.id} group={group} colors={colors} heading={heading} offset={offset + population.length + other.indexOf(group)} />)}
    </div>}
  </div>;
}

function Change({ up, text }: { up: boolean; text?: string }) {
  const { text: localize } = useFactsheetLanguage();
  const Arrow = up ? ArrowUp : ArrowDown;
  return <span className={`ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-semibold ${up ? "text-emerald-700" : "text-rose-700"}`}><Arrow aria-hidden="true" className="h-3 w-3" /><span className="sr-only">{localize(up ? "Up" : "Down")}</span>{text}</span>;
}

function TimelineYear({ period, color, children }: { period: string; color: string; children: ReactNode }) {
  return <li className="relative grid min-w-0 grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-2">
    <span aria-hidden="true" className="absolute -left-[18px] top-3 h-2 w-2 rounded-full ring-4 ring-[#fff8ed]" style={{ background: color }} />
    <h4 className="break-words pt-2 text-[11px] font-bold tabular-nums text-amber-950">{period}</h4>
    <div className="min-w-0">{children}</div>
  </li>;
}

function TimelineYearHeading() {
  const { text } = useFactsheetLanguage();
  return <span className="flex flex-col items-center justify-center gap-1 rounded-xl border border-amber-200 bg-amber-100/80 px-1 py-2 text-center text-xs font-bold text-amber-950"><CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0" />{text("Year")}</span>;
}

function TotalYearCards({ table, heading, color }: { table: YearTable; heading: string; color: string }) {
  const { text } = useFactsheetLanguage();
  const row = table.rows[0];
  const unit = table.unit;
  return <article className="clay-panel min-w-0 space-y-3 rounded-2xl p-3 sm:p-4">
    <header className="flex items-start gap-2 rounded-xl border p-3" style={{ background: `color-mix(in srgb, ${color} 18%, #fffaf0)`, borderColor: `color-mix(in srgb, ${color} 30%, #fffaf0)` }}>
      <span className="rounded-xl p-2" style={{ color, background: `color-mix(in srgb, ${color} 12%, #fffaf0)` }}><CardIcon label={table.title} unit={table.unit} className="h-4 w-4" /></span>
      <div className="min-w-0 space-y-1"><h3 className="break-words text-sm font-semibold leading-snug text-amber-950">{text(table.title)}</h3><p className={`text-[11px] ${heading}`}>{text(row.label)} · {text(unit)}</p></div>
    </header>
    <div aria-hidden="true" className="ml-[18px] hidden min-w-0 grid-cols-[3.5rem_minmax(0,1fr)] items-stretch gap-2 sm:grid">
      <TimelineYearHeading />
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white/70 p-2 text-xs font-semibold text-amber-950">
        <span className="min-w-0 break-words">{text(row.label)}<span className="mt-1 block text-[11px] font-medium text-amber-900">{text(unit)}</span></span>
        <span className="text-right">{text("Annual change")}</span>
      </div>
    </div>
    <ol aria-label={`${table.title} by year`} className="ml-1 min-w-0 space-y-2 border-l-2 border-amber-200 pl-3">
      {row.cells.map((cell) => <TimelineYear key={cell.period} period={cell.period} color={color}>
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-1 rounded-xl border border-amber-200/70 bg-white/50 p-2">
          <p className="min-w-0 break-words text-base font-bold leading-tight tabular-nums text-amber-950">{text(formatFactValue(cell.display, table.unit))}</p>
          <p className="min-w-0 text-[11px]">{cell.change ? <Change {...cell.change} /> : <span className="text-amber-900/60">{text("No change shown")}</span>}</p>
        </div>
      </TimelineYear>)}
    </ol>
    {!table.reported && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{text("No reported numeric values. Missing periods are not zero.")}</p>}
  </article>;
}

function SourcePills({ kind, items }: { kind: "income" | "spending" | "received" | "used"; items?: string[] }) {
  const { text } = useFactsheetLanguage();
  if (!items?.length) return null;
  const income = kind === "income" || kind === "received";
  const label = { income: "Income sources", spending: "Spending heads", received: "Received sources", used: "Used heads" }[kind];
  const Icon = income ? ArrowDownLeft : ArrowUpRight;
  const tone = income ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-orange-200 bg-orange-50 text-orange-900";
  return <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start">
    <span className="flex shrink-0 items-center gap-1.5 pt-1 text-[11px] font-semibold text-amber-950 sm:w-28"><Icon aria-hidden="true" className="h-3.5 w-3.5" />{text(label)}</span>
    <ul aria-label={text(label)} className="flex min-w-0 flex-wrap gap-1.5">
      {[...new Set(items)].map((item) => <li key={item} className={`max-w-full break-words rounded-full border px-2.5 py-1 text-[11px] font-medium leading-snug ${tone}`}>{text(item)}</li>)}
    </ul>
  </div>;
}

function ComparisonCards({ comparison, heading, color }: { comparison: FinanceComparison; heading: string; color: string }) {
  const { text } = useFactsheetLanguage();
  const receivedUsed = !!comparison.kind && comparison.income?.title !== "Income";
  const labels = receivedUsed ? { income: "Received", spending: "Used" } : { income: "Income", spending: "Spending" };
  const reason = comparison.cards[0]?.unavailableReason;
  const sharedReason = reason && comparison.cards.every((card) => card.unavailableReason === reason) ? reason : undefined;
  return <article className="clay-panel min-w-0 space-y-3 rounded-2xl p-3 sm:p-4">
    <header className="flex min-w-0 items-start gap-2 rounded-xl border p-3" style={{ background: `color-mix(in srgb, ${color} 18%, #fffaf0)`, borderColor: `color-mix(in srgb, ${color} 30%, #fffaf0)` }}>
      <span className="shrink-0 rounded-xl p-2" style={{ color, background: `color-mix(in srgb, ${color} 12%, #fffaf0)` }}><CardIcon label={comparison.title} unit={comparison.income?.unit ?? comparison.spending?.unit ?? "₹"} className="h-4 w-4" /></span>
      <h3 className="min-w-0 flex-1 break-words pt-1.5 text-sm font-semibold leading-snug text-amber-950">{text(comparison.title)}</h3>
      {comparison.kind !== "schemes" && (!!comparison.income?.includes?.length || !!comparison.spending?.includes?.length) && <details className="relative shrink-0" onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}>
        <summary aria-label={`Sources and heads for ${comparison.title}`} className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-full border border-amber-300 bg-amber-100 text-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"><CircleAlert aria-hidden="true" className="h-4 w-4" /></summary>
        <div className="absolute right-0 z-20 mt-2 w-[min(24rem,70vw)] space-y-3 rounded-2xl border border-amber-200 bg-[#fffaf0] p-3 shadow-clay-dialog">
          <SourcePills kind={receivedUsed ? "received" : "income"} items={comparison.income?.includes} />
          <SourcePills kind={receivedUsed ? "used" : "spending"} items={comparison.spending?.includes} />
        </div>
      </details>}
    </header>
    <div aria-hidden="true" className="ml-[18px] hidden min-w-0 grid-cols-[3.5rem_minmax(0,1fr)] items-stretch gap-2 sm:grid">
      <TimelineYearHeading />
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)] gap-2 rounded-xl border border-amber-200/80 bg-white/70 p-2">
        {(["income", "spending"] as const).map((kind) => {
          const Icon = kind === "income" ? ArrowDownLeft : ArrowUpRight;
          return <span key={kind} className={`flex min-w-0 flex-col items-start justify-between gap-1.5 rounded-lg border p-2 ${kind === "income" ? "border-emerald-200 bg-emerald-100/80 text-emerald-950" : "border-orange-200 bg-orange-100/80 text-orange-950"}`}>
            <span className="flex min-w-0 flex-wrap items-center gap-1 text-xs font-bold"><Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span className="min-w-0 break-words">{text(labels[kind])}</span></span>
            {comparison[kind]?.unit && <span className="max-w-full break-words rounded-md bg-white/70 px-1.5 py-0.5 text-[11px] font-medium">{text(comparison[kind].unit)}</span>}
          </span>;
        })}
        <span className="flex min-w-0 flex-col gap-1 rounded-lg border border-violet-200 bg-violet-100/80 p-2 text-[11px] font-semibold leading-snug text-violet-950"><Percent aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span className="break-words">{text(receivedUsed ? "Used as % of received" : "Spending as % of income")}</span></span>
      </div>
    </div>
    <ol aria-label={`${comparison.title} by year`} className="ml-1 min-w-0 space-y-2 border-l-2 border-amber-200 pl-3">
      {comparison.cards.map((card) => <TimelineYear key={card.period} period={card.period} color={color}>
        <dl className="grid min-w-0 grid-cols-2 gap-2 rounded-xl border border-amber-200/70 bg-white/50 p-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
          {(["income", "spending"] as const).map((kind) => {
            const Icon = kind === "income" ? ArrowDownLeft : ArrowUpRight;
            const tone = kind === "income" ? "border-emerald-200/70 bg-emerald-50/80 text-emerald-950" : "border-orange-200/70 bg-orange-50/80 text-orange-950";
            return <div key={kind} className={`min-w-0 rounded-lg border p-1.5 ${tone}`}>
              <dt className="flex flex-col items-start gap-1 text-[11px] font-semibold sm:sr-only"><span className="flex min-w-0 items-start gap-1"><Icon aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0" /><span className="min-w-0 break-words">{text(labels[kind])}</span></span>{comparison[kind]?.unit && <span className="max-w-full break-words rounded-md bg-white/70 px-1.5 py-0.5 font-medium">{text(comparison[kind].unit)}</span>}</dt>
              <dd className="mt-1 break-words text-sm font-bold leading-tight tabular-nums sm:mt-0">{text(formatFactValue(card[kind]?.display ?? "-", comparison[kind]?.unit ?? ""))}{card[kind]?.change && <Change {...card[kind].change} />}</dd>
            </div>;
          })}
          <div className="col-span-2 flex min-w-0 items-center justify-between gap-2 border-t border-amber-200/70 pt-1.5 sm:col-span-1 sm:block sm:border-l sm:border-t-0 sm:pl-2 sm:pt-0">
            <dt className="text-[11px] font-medium text-amber-900 sm:sr-only">{text(receivedUsed ? "Used as % of received" : "Spending as % of income")}</dt>
            <dd className={`break-words text-sm font-bold tabular-nums ${heading}`}>{card.percentage === undefined ? text("Unavailable") : `${card.percentage.toFixed(1)}%`}</dd>
          </div>
        </dl>
        {card.unavailableReason && !sharedReason && <p className="mt-1 text-[11px] leading-snug text-amber-900">{text(card.unavailableReason)}</p>}
      </TimelineYear>)}
    </ol>
    {sharedReason && sharedReason !== "Both received and used amounts must be reported for this year." && sharedReason !== "Both income and spending must be reported for this year." && <p className="text-[11px] leading-snug text-amber-900">{text(sharedReason)}</p>}
  </article>;
}

function YearTableView({ table, heading }: { table: YearTable; heading: string }) {
  const { text } = useFactsheetLanguage();
  return <article className="clay-panel min-w-0 rounded-2xl p-4">
    <h3 className={`break-words text-base font-semibold leading-snug text-amber-950`}>{text(table.title)}</h3>
    <p className={`mt-0.5 text-xs ${heading}`}>{text("Annual change shown beside each value")} · {text(table.unit)}</p>
    <div role="region" aria-label={`${table.title} by year`} tabIndex={0} className="relative mt-3 overflow-x-auto rounded-lg border border-amber-200 bg-white/50">
      <table className="w-full text-xs leading-relaxed"><caption className="sr-only">{table.title}, values in {table.unit}</caption>
        <thead><tr className="bg-amber-100/70"><th scope="col" className="p-2 text-left">{text("Indicator")}</th>{table.years.map((year) => <th key={year} scope="col" className="whitespace-nowrap p-2 text-right">{year}</th>)}</tr></thead>
        <tbody>{table.rows.map((row) => <tr key={row.id} className={`border-t border-amber-100 ${row.total ? "bg-orange-50/70 font-semibold" : ""}`}>
          <th scope="row" className="min-w-32 p-2 text-left align-top font-medium">{text(row.label)}{row.context && <span className="block font-normal text-amber-900">{text(row.context)}</span>}</th>
          {row.cells.map((cell) => <td key={cell.period} className="whitespace-nowrap p-2 text-right align-top tabular-nums">{text(formatFactValue(cell.display, table.unit))}{cell.change && <Change {...cell.change} />}</td>)}
        </tr>)}</tbody></table>
    </div>
    {!table.reported && <p className="mt-3 rounded-xl bg-amber-50 p-4 text-center text-sm text-amber-900">{text("No reported numeric values. Missing periods are not zero.")}</p>}
  </article>;
}

function AnswerChip({ cell }: { cell: Answer }) {
  const { text } = useFactsheetLanguage();
  if (cell.total !== undefined && cell.yes !== undefined) {
    const no = cell.total - cell.yes;
    return <span className="inline-flex flex-wrap justify-end gap-1">
      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800"><Check aria-hidden="true" className="h-3 w-3" />{cell.yes} {text("Yes")}</span>
      <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-800"><X aria-hidden="true" className="h-3 w-3" />{no} {text("No")}</span>
    </span>;
  }
  if (cell.answer === "yes") return <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800"><Check aria-hidden="true" className="h-3 w-3" />{text("Yes")}</span>;
  if (cell.answer === "no") return <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-800"><X aria-hidden="true" className="h-3 w-3" />{text("No")}</span>;
  return <span className="text-amber-900/60" aria-label={text("Not reported")}>-</span>;
}

function AnswerTableView({ table }: { table: AnswerTable }) {
  const { text } = useFactsheetLanguage();
  return <article className="clay-panel min-w-0 rounded-2xl p-4">
    <h3 className="break-words text-base font-semibold leading-snug text-amber-950">{text(table.title)}</h3>
    <div role="region" aria-label={`${table.title} yes / no answers by year`} tabIndex={0} className="relative mt-3 overflow-x-auto rounded-lg border border-amber-200 bg-white/50">
      <table className="w-full text-xs leading-relaxed"><caption className="sr-only">{table.title}, Yes or No by year</caption>
        <thead><tr className="bg-amber-100/70"><th scope="col" className="p-2 text-left">{text("Item")}</th>{table.years.map((year) => <th key={year} scope="col" className="whitespace-nowrap p-2 text-right">{year}</th>)}</tr></thead>
        <tbody>{table.rows.map((row) => <tr key={row.id} className="border-t border-amber-100">
          <th scope="row" className="min-w-32 p-2 text-left align-top font-medium">{text(row.label)}</th>
          {table.years.map((year) => <td key={year} className="whitespace-nowrap p-2 text-right align-top"><AnswerChip cell={row.cells.find((cell) => cell.period === year) ?? { period: year, answer: "missing" }} /></td>)}
        </tr>)}</tbody></table>
    </div>
  </article>;
}

// District Urban tables are titled "<body type> / <table>"; each body type gets its own run of sections.
const BODY_TYPES = ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Unclassified"];
function byBodyType(tables: Tbl[]): { group?: string; tables: Tbl[] }[] {
  const prefixes = tables.map((table) => table.title.split(" / ")[0]);
  if (!tables.length || !prefixes.every((prefix) => BODY_TYPES.includes(prefix))) return [{ tables }];
  return BODY_TYPES.map((group) => ({
    group,
    tables: tables.filter((_, index) => prefixes[index] === group).map((table) => ({ ...table, title: table.title.slice(group.length + 3) })),
  })).filter((part) => part.tables.length);
}

export function FactsheetSummary({ tables, counts = {}, theme, categories, title = "Factsheet" }: { tables: Tbl[]; counts?: Counts; theme: Theme; categories?: string[]; title?: string }) {
  const { language, text } = useFactsheetLanguage();
  const colors = theme.colors ?? DEFAULT_COLORS;
  let position = 0;
  return <div className="min-w-0 space-y-6">
    {byBodyType(tables).flatMap(({ group, tables: partTables }) => {
      const all = buildSections(partTables, counts);
      return all.filter((section) => !categories || categories.includes(section.category)).map((section) => {
      const sectionId = position++;
      const index = all.indexOf(section);
      const Icon = CATEGORY_ICONS[section.category];
      const color = colors[index % colors.length];
      const sourceTables = partTables.filter((table) => section.categories.includes(table.cat));
      const subsections = categorySubsections(section.category, sourceTables);
      const combineGrantHeading = section.category === "Grants (SFC / CFC)" && subsections.length > 1;
      const { en, hi } = categoryTitle(section.category, combineGrantHeading ? [] : sourceTables);
      const label = [group && text(group), categoryHeading(section.category, sourceTables, language)].filter(Boolean).join(" / ");
      const empty = !section.groups.length && !section.answerTables.length && !section.yearTables.length && !section.comparisons.length;
      return <section key={`${group}|${section.category}`} aria-labelledby={`sec-${sectionId}`} className="min-w-0 space-y-4">
        <SectionHeading
          id={`sec-${sectionId}`}
          en={en}
          hi={hi}
          eyebrow={group}
          subsections={combineGrantHeading ? [] : subsections}
          icon={<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-clay-soft" style={{ background: color }}><Icon aria-hidden="true" className="h-5 w-5" /></span>}
          actions={<>
            {(section.comparisons.length > 0 || section.yearTables.some((table) => table.totalOnly)) && <XlsDownloadButton tables={sourceTables} counts={counts} title={title} label={label} theme={theme} />}
          </>}
        />
        {section.comparisons.length > 0 && <div role="group" aria-label={text("Annual comparisons")} className={`grid min-w-0 grid-cols-1 items-start gap-4 ${section.comparisons.length > 1 ? "lg:grid-cols-2" : ""}`}>{section.comparisons.map((comparison) => <ComparisonCards key={comparison.id} comparison={comparison} heading={theme.heading} color={color} />)}</div>}
        {section.groups.length > 0 && <SectionCards groups={section.groups} colors={colors} heading={theme.heading} offset={index} />}
        {section.yearTables.length > 0 && <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-2">{section.yearTables.map((table) => <div key={table.id} className={`min-w-0 ${table.totalOnly && section.yearTables.filter((item) => item.totalOnly).length > 1 ? "" : "col-span-full"}`}>{table.totalOnly ? <TotalYearCards table={table} heading={theme.heading} color={color} /> : <YearTableView table={table} heading={theme.heading} />}</div>)}</div>}
        {section.answerTables.length > 0 && <div className="grid min-w-0 grid-cols-1 items-start gap-4">{section.answerTables.map((table) => <AnswerTableView key={table.id} table={table} />)}</div>}
        {empty && <p className="rounded-xl bg-amber-50 p-4 text-center text-sm text-amber-900">{text("No reported values for this section yet. Missing values are not zero.")}</p>}
      </section>;
      });
    })}
  </div>;
}
