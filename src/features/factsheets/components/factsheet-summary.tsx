import { ArrowDown, ArrowDownLeft, ArrowUp, ArrowUpRight, Check, X } from "lucide-react";
import { formatFactValue, type Tbl, type Theme } from "../model";
import { buildSections, type Answer, type AnswerTable, type CardGroup, type CardModel, type FinanceComparison, type YearTable } from "../summary-model";
import type { Counts } from "@/lib/domain/numbers";
import { CATEGORY_ICONS } from "./category-meta";
import { categorySubsections, categoryTitle } from "../headings";
import { SectionHeading } from "./section-heading";
import { DEFAULT_COLORS, Ring } from "./factsheet-visuals";
import { FormViewButton } from "./form-view-button";
import { formRefs } from "../form-refs";
import { CardIcon } from "./card-icons";
import { XlsDownloadButton } from "./xls-download-button";
import { displayUnit } from "@/lib/domain/currency";

function NumberCard({ card, color, heading, title }: { card: CardModel; color: string; heading: string; title?: string }) {
  return <article className={`clay-panel relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-2xl p-4 ${card.total ? "ring-1 ring-orange-300/60" : ""}`}>
    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: color, opacity: card.total ? 1 : 0.55 }} />
    <div className="flex items-start justify-between gap-3">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-clay-soft" style={{ background: color }}><CardIcon label={card.label} title={title} unit={card.unit} className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1 space-y-1">
        <h4 className={`break-words text-xs font-semibold leading-snug ${heading}`}>{card.label}</h4>
        <p className={`break-words font-bold leading-tight tabular-nums text-amber-950 ${card.text ? "text-lg" : "text-2xl"}`}>{formatFactValue(card.display, card.unit)}</p>
        {(() => { const detail = [card.unit !== "%" && card.unit !== "Number" ? displayUnit(card.unit) : "", card.period && !/^Information\b/i.test(card.period) ? card.period : ""].filter(Boolean).join(" · "); return detail ? <p className="break-words text-[11px] text-amber-900">{detail}</p> : null; })()}
      </div>
      {card.ring && <Ring pct={card.ring.pct} size={64} color={color} caption={card.ring.label} />}
    </div>
  </article>;
}

function CardSet({ group, colors, heading, offset }: { group: CardGroup; colors: string[]; heading: string; offset: number }) {
  return <div className="min-w-0 space-y-2">
    {group.title && <h3 className="break-words text-xs font-semibold text-amber-900">{group.title}</h3>}
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
      {group.cards.map((card, index) => <NumberCard key={card.id} card={card} color={colors[(offset + index) % colors.length]} heading={heading} title={group.title} />)}
    </div>
  </div>;
}

function Change({ up, text }: { up: boolean; text?: string }) {
  const Arrow = up ? ArrowUp : ArrowDown;
  return <span className={`ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-semibold ${up ? "text-emerald-700" : "text-rose-700"}`}><Arrow aria-hidden="true" className="h-3 w-3" /><span className="sr-only">{up ? "Up" : "Down"}</span>{text}</span>;
}

function TotalYearCards({ table, heading, color }: { table: YearTable; heading: string; color: string }) {
  const row = table.rows[0];
  return <article className="min-w-0 space-y-2">
    <div className="space-y-1.5"><h3 className="break-words text-base font-semibold leading-snug text-amber-950">{table.title}</h3><p className={`text-xs ${heading}`}>{row.label} · {displayUnit(table.unit)}</p></div>
    {table.reported ? <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {row.cells.map((cell) => <div key={cell.period} className="clay-panel relative min-w-0 overflow-hidden rounded-2xl p-4">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
        <p className={`text-xs font-semibold ${heading}`}>{cell.period}</p>
        <p className="mt-1 break-words text-xl font-bold leading-tight tabular-nums text-amber-950">{formatFactValue(cell.display, table.unit)}</p>
        <p className="mt-1 min-h-4 text-[11px]">{cell.change ? <Change {...cell.change} /> : <span className="text-amber-900/60">No change shown</span>}</p>
      </div>)}
    </div> : <p className="flex min-h-20 items-center justify-center rounded-xl bg-amber-50 p-4 text-center text-sm text-amber-900">No reported numeric values. Missing periods are not zero.</p>}
  </article>;
}

function SourcePills({ kind, items }: { kind: "income" | "spending" | "received" | "used"; items?: string[] }) {
  if (!items?.length) return null;
  const income = kind === "income" || kind === "received";
  const label = { income: "Income sources", spending: "Spending heads", received: "Received sources", used: "Used heads" }[kind];
  const Icon = income ? ArrowDownLeft : ArrowUpRight;
  const tone = income ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-orange-200 bg-orange-50 text-orange-900";
  return <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start">
    <span className="flex shrink-0 items-center gap-1.5 pt-1 text-[11px] font-semibold text-amber-950 sm:w-28"><Icon aria-hidden="true" className="h-3.5 w-3.5" />{label}</span>
    <ul aria-label={label} className="flex min-w-0 flex-wrap gap-1.5">
      {[...new Set(items)].map((item) => <li key={item} className={`max-w-full break-words rounded-full border px-2.5 py-1 text-[11px] font-medium leading-snug ${tone}`}>{item}</li>)}
    </ul>
  </div>;
}

function ComparisonCards({ comparison, heading, color }: { comparison: FinanceComparison; heading: string; color: string }) {
  const receivedUsed = !!comparison.kind;
  const category = comparison.kind === "schemes" ? "Government Schemes" : undefined;
  const labels = receivedUsed ? { income: "Received", spending: "Used" } : { income: "Income", spending: "Spending" };
  return <article className="min-w-0 space-y-3">
    <h3 className="break-words text-base font-semibold text-amber-950">{comparison.title}</h3>
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {comparison.cards.map((card) => <div key={card.period} className="clay-panel relative min-w-0 overflow-hidden rounded-2xl p-4">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
        <h4 className={`w-fit rounded-full border border-amber-200/70 bg-white/70 px-2.5 py-1 text-xs font-bold ${heading}`}>{card.period}</h4>
        <dl className="mt-3 space-y-2">
          {(["income", "spending"] as const).map((kind) => {
            const Icon = kind === "income" ? ArrowDownLeft : ArrowUpRight;
            const tone = kind === "income" ? "border-emerald-200/70 bg-emerald-50/80 text-emerald-950" : "border-orange-200/70 bg-orange-50/80 text-orange-950";
            return <div key={kind} className={`min-w-0 rounded-xl border p-2.5 ${tone}`}>
              <dt className="flex items-start gap-1 text-[11px] font-medium"><Icon aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0" /><span>{labels[kind]}{comparison[kind]?.unit && ` · ${displayUnit(comparison[kind].unit, category)}`}</span></dt>
              <dd className="mt-1 break-words text-lg font-bold leading-tight tabular-nums">{formatFactValue(card[kind]?.display ?? "-", comparison[kind]?.unit ?? "", category)}{card[kind]?.change && <Change {...card[kind].change} />}</dd>
            </div>;
          })}
          <div className="rounded-xl border border-amber-200/70 bg-white/70 p-2.5">
            <dt className="text-[11px] font-medium text-amber-900">{receivedUsed ? "Used as % of received" : "Spending as % of income"}</dt>
            <dd className={`mt-1 text-xl font-bold tabular-nums ${heading}`}>{card.percentage === undefined ? "Unavailable" : `${card.percentage.toFixed(1)}%`}</dd>
          </div>
        </dl>
        {card.unavailableReason && <p className="mt-2 text-[11px] leading-relaxed text-amber-900">{card.unavailableReason}</p>}
      </div>)}
    </div>
    {comparison.kind !== "schemes" && (!!comparison.income?.includes?.length || !!comparison.spending?.includes?.length) && <div className="space-y-2 rounded-2xl border border-amber-200/70 bg-white/40 p-3">
      <SourcePills kind={receivedUsed ? "received" : "income"} items={comparison.income?.includes} />
      <SourcePills kind={receivedUsed ? "used" : "spending"} items={comparison.spending?.includes} />
    </div>}
  </article>;
}

function YearTableView({ table, heading }: { table: YearTable; heading: string }) {
  return <article className="clay-panel min-w-0 rounded-2xl p-4">
    <h3 className={`break-words text-base font-semibold leading-snug text-amber-950`}>{table.title}</h3>
    <p className={`mt-0.5 text-xs ${heading}`}>Year-on-year change shown beside each value · {displayUnit(table.unit)}</p>
    <div role="region" aria-label={`${table.title} by year`} tabIndex={0} className="relative mt-3 overflow-x-auto rounded-lg border border-amber-200 bg-white/50">
      <table className="w-full text-xs leading-relaxed"><caption className="sr-only">{table.title}, values in {displayUnit(table.unit)}</caption>
        <thead><tr className="bg-amber-100/70"><th scope="col" className="p-2 text-left">Indicator</th>{table.years.map((year) => <th key={year} scope="col" className="whitespace-nowrap p-2 text-right">{year}</th>)}</tr></thead>
        <tbody>{table.rows.map((row) => <tr key={row.id} className={`border-t border-amber-100 ${row.total ? "bg-orange-50/70 font-semibold" : ""}`}>
          <th scope="row" className="min-w-32 p-2 text-left align-top font-medium">{row.label}{row.context && <span className="block font-normal text-amber-900">{row.context}</span>}</th>
          {row.cells.map((cell) => <td key={cell.period} className="whitespace-nowrap p-2 text-right align-top tabular-nums">{formatFactValue(cell.display, table.unit)}{cell.change && <Change {...cell.change} />}</td>)}
        </tr>)}</tbody></table>
    </div>
    {!table.reported && <p className="mt-3 rounded-xl bg-amber-50 p-4 text-center text-sm text-amber-900">No reported numeric values. Missing periods are not zero.</p>}
    {table.source && <p className="mt-2 text-xs leading-relaxed text-amber-900">{table.source}</p>}
  </article>;
}

function AnswerChip({ cell }: { cell: Answer }) {
  if (cell.total !== undefined && cell.yes !== undefined) {
    const no = cell.total - cell.yes;
    return <span className="inline-flex flex-wrap justify-end gap-1">
      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800"><Check aria-hidden="true" className="h-3 w-3" />{cell.yes} Yes</span>
      <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-800"><X aria-hidden="true" className="h-3 w-3" />{no} No</span>
    </span>;
  }
  if (cell.answer === "yes") return <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800"><Check aria-hidden="true" className="h-3 w-3" />Yes</span>;
  if (cell.answer === "no") return <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-800"><X aria-hidden="true" className="h-3 w-3" />No</span>;
  return <span className="text-amber-900/60" aria-label="Not reported">-</span>;
}

function AnswerTableView({ table }: { table: AnswerTable }) {
  return <article className="clay-panel min-w-0 rounded-2xl p-4">
    <h3 className="break-words text-base font-semibold leading-snug text-amber-950">{table.title}</h3>
    <div role="region" aria-label={`${table.title} yes / no answers by year`} tabIndex={0} className="relative mt-3 overflow-x-auto rounded-lg border border-amber-200 bg-white/50">
      <table className="w-full text-xs leading-relaxed"><caption className="sr-only">{table.title}, Yes or No by year</caption>
        <thead><tr className="bg-amber-100/70"><th scope="col" className="p-2 text-left">Item</th>{table.years.map((year) => <th key={year} scope="col" className="whitespace-nowrap p-2 text-right">{year}</th>)}</tr></thead>
        <tbody>{table.rows.map((row) => <tr key={row.id} className="border-t border-amber-100">
          <th scope="row" className="min-w-32 p-2 text-left align-top font-medium">{row.label}</th>
          {table.years.map((year) => <td key={year} className="whitespace-nowrap p-2 text-right align-top"><AnswerChip cell={row.cells.find((cell) => cell.period === year) ?? { period: year, answer: "missing" }} /></td>)}
        </tr>)}</tbody></table>
    </div>
    {table.source && <p className="mt-2 text-xs leading-relaxed text-amber-900">{table.source}</p>}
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

export function FactsheetSummary({ tables, counts = {}, theme, category, title = "Factsheet" }: { tables: Tbl[]; counts?: Counts; theme: Theme; category?: string; title?: string }) {
  const colors = theme.colors ?? DEFAULT_COLORS;
  const showAll = !category || category === "All";
  let position = 0;
  return <div className="min-w-0 space-y-6">
    {byBodyType(tables).flatMap(({ group, tables: partTables }) => {
      const all = buildSections(partTables, counts);
      return all.filter((section) => showAll || section.category === category).map((section) => {
      const sectionId = position++;
      const index = all.indexOf(section);
      const Icon = CATEGORY_ICONS[section.category];
      const color = colors[index % colors.length];
      const sourceTables = partTables.filter((table) => section.categories.includes(table.cat));
      const { en, hi } = categoryTitle(section.category);
      const label = [group, en, hi].filter(Boolean).join(" / ");
      const empty = !section.groups.length && !section.answerTables.length && !section.yearTables.length && !section.comparisons.length;
      return <section key={`${group}|${section.category}`} aria-labelledby={`sec-${sectionId}`} className="min-w-0 space-y-4">
        <SectionHeading
          id={`sec-${sectionId}`}
          en={en}
          hi={hi}
          eyebrow={group}
          subsections={categorySubsections(section.category, sourceTables)}
          icon={<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-clay-soft" style={{ background: color }}><Icon aria-hidden="true" className="h-5 w-5" /></span>}
          actions={<>
            <FormViewButton title={label} refs={formRefs(sourceTables)} />
            {(section.comparisons.length > 0 || section.yearTables.some((table) => table.totalOnly)) && <XlsDownloadButton tables={sourceTables} counts={counts} title={title} label={label} />}
          </>}
        />
        {section.comparisons.map((comparison) => <ComparisonCards key={comparison.id} comparison={comparison} heading={theme.heading} color={color} />)}
        {section.groups.map((cardGroup, offset) => <CardSet key={cardGroup.id} group={cardGroup} colors={colors} heading={theme.heading} offset={index + offset} />)}
        {section.yearTables.length > 0 && <div className="grid min-w-0 grid-cols-1 items-start gap-4">{section.yearTables.map((table) => table.totalOnly ? <TotalYearCards key={table.id} table={table} heading={theme.heading} color={color} /> : <YearTableView key={table.id} table={table} heading={theme.heading} />)}</div>}
        {section.answerTables.length > 0 && <div className="grid min-w-0 grid-cols-1 items-start gap-4">{section.answerTables.map((table) => <AnswerTableView key={table.id} table={table} />)}</div>}
        {empty && <p className="rounded-xl bg-amber-50 p-4 text-center text-sm text-amber-900">No reported values for this section yet. Missing values are not zero.</p>}
      </section>;
      });
    })}
  </div>;
}
