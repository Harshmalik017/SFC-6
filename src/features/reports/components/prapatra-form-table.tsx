 "use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Downloads } from "@/components/shared/downloads";
import {
  displayValue,
  displaySummaryValue,
  formForDownload,
  formTableBlocks,
  headerGroups,
  localized,
  UNIT_LABELS,
} from "@/lib/domain/prapatra-view";
import type { FormTableBlock } from "@/lib/domain/prapatra-view";
import type { PrapatraEntityType, PrapatraForm, PrapatraLanguage } from "@/lib/api/prapatra-types";
import { cn } from "@/lib/utils";
import { factsheetTranslator, formTranslations } from "@/features/factsheets/language";

function BlockTable({
  block,
  form,
  language,
  showValues,
}: {
  block: FormTableBlock;
  form: PrapatraForm;
  language: PrapatraLanguage;
  showValues: boolean;
}) {
  const { columns } = block;
  const text = factsheetTranslator([{ translations: formTranslations(form) }], language);
  const groups = headerGroups(columns);
  const hasGroupedColumns = columns.some((column) => column.grouped);
  return (
    <div className="space-y-2">
        <div tabIndex={0} role="region" aria-label={`Form ${form.formNo} table, scroll horizontally if needed`} className="overflow-x-auto rounded-2xl border border-amber-200/80 bg-[#fffdf8] focus-visible:ring-2 focus-visible:ring-orange-500">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            {block.additionalFields && <caption className="px-3 py-2 text-left text-xs text-amber-900/70">{localized("अतिरिक्त घोषित फ़ील्ड जिनके लिए कोई मद डेटा नहीं है", "Additional declared fields with no item data", language)}</caption>}
            <thead className="bg-gradient-to-r from-orange-600 to-amber-500 text-white">
              {hasGroupedColumns && (
                <tr>
                  <th scope="col"
                    rowSpan={2}
                    className="border-b border-r border-white/20 px-3 py-2 text-left text-xs font-semibold"
                  >
                    {localized("मद", "Item", language)}
                  </th>
                  {groups.map((group, index) =>
                    group.grouped ? (
                      <th scope="colgroup"
                        key={`${group.key}-${index}`}
                        colSpan={group.colspan}
                        className="border-b border-r border-white/20 px-2 py-2 text-center text-xs font-semibold"
                      >
                        {group.label}
                      </th>
                    ) : (
                      <th scope="col"
                        key={`${group.key}-${index}`}
                        rowSpan={2}
                        className="border-b border-r border-white/20 px-2 py-2 text-center text-xs font-semibold"
                      >
                        {columns.find((column) => column.key === group.key)!.label}
                      </th>
                    ),
                  )}
                  <th scope="col"
                    rowSpan={2}
                    className="border-b border-white/20 px-2 py-2 text-center text-xs font-semibold"
                  >
                    {localized("इकाई", "Unit", language)}
                  </th>
                </tr>
              )}
              <tr>
                {!hasGroupedColumns && (
                  <th scope="col" className="border-b border-r border-white/20 px-3 py-2 text-left text-xs font-semibold">
                    {localized("मद", "Item", language)}
                  </th>
                )}
                {columns.map((column) =>
                  !hasGroupedColumns || column.grouped ? (
                    <th scope="col"
                      key={column.key}
                      className="border-b border-r border-white/20 px-2 py-2 text-center text-xs font-semibold"
                    >
                      {column.label}
                    </th>
                  ) : null,
                )}
                {!hasGroupedColumns && (
                  <th scope="col" className="border-b border-white/20 px-2 py-2 text-center text-xs font-semibold">
                    {localized("इकाई", "Unit", language)}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, position) => {
                if (row.kind !== "item") {
                  const isHead = row.kind === "head";
                  return (
                    <tr key={`${row.kind}-${position}`} className={cn("border-b border-amber-200/80", isHead ? "bg-amber-100" : "bg-amber-50/80")}>
                      <th scope="colgroup" colSpan={columns.length + 2} className={cn("px-3 py-2 text-left", isHead ? "text-sm font-bold text-amber-950" : "pl-6 text-xs font-semibold text-amber-900/80")}>
                        {language === "en" ? text(row.text) : row.text}
                      </th>
                    </tr>
                  );
                }
                const { item, index: rowIndex, nested, serial } = row;
                return (
                <tr
                  key={`${item.head}-${item.subHead}-${item.labelHi}-${rowIndex}`}
                  className={cn(
                    "border-b border-amber-100/80 last:border-0",
                    item.isTotal && "bg-orange-100/70 font-semibold",
                  )}
                >
                  <td className={cn("min-w-[300px] border-r border-amber-100/80 px-3 py-2 align-top text-amber-950", nested && "pl-8")}>
                    <div>{serial && <span className="mr-1 text-amber-900/60">{serial}</span>}{localized(item.labelHi, item.label, language)}</div>
                    {item.description && (
                      <div className="mt-1 text-xs text-amber-900/60">{text(item.description)}</div>
                    )}
                  </td>
                  {columns.map((column) => {
                    const value = displayValue(item, column.key);
                    const display = value.raw === undefined ? value.display : displaySummaryValue(value.raw);
                    return (
                      <td
                        key={column.key}
                        className={cn(
                          "border-r border-amber-100/80 px-2 py-2 text-right",
                          showValues && value.state === "value"
                            ? "font-medium text-orange-900"
                            : "text-amber-900/45",
                        )}
                      >
                        {showValues ? display : "—"}
                      </td>
                    );
                  })}
                  <td className="px-2 py-2 text-center text-xs text-amber-900/60">
                    {text(UNIT_LABELS[item.unit ?? form.unit])}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
    </div>
  );
}

export function PrapatraFormTable({
  form,
  language = "both",
  entityId,
  showDownloads = true,
  mode = "reported",
}: {
  form: PrapatraForm;
  language?: PrapatraLanguage;
  entityId: string;
  entityType?: PrapatraEntityType;
  showDownloads?: boolean;
  mode?: "reported" | "schema";
}) {
  const showValues = mode === "reported";
  const text = factsheetTranslator([{ translations: formTranslations(form) }], language);
  const blocks = formTableBlocks(form, language);
  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{text(`Form ${form.formNo}`)}</Badge>
            <Badge variant="outline">{text(UNIT_LABELS[form.unit])}</Badge>
          </div>
          <CardTitle>{localized(form.titleHi, form.title, language)}</CardTitle>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showDownloads && showValues && (
            <Downloads
              base={`${entityId}-form-${form.formNo}-${language}`}
              json={{ entityId, form: formForDownload(form) }}
            />
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {blocks.map((block, index) => <BlockTable key={index} block={block} form={form} language={language} showValues={showValues} />)}
        {showValues && form.note && <p className="mt-3 text-xs text-amber-900/65">{form.note}</p>}
        {(form.total || form.check) && (
          <div className="mt-3 grid gap-2 lg:grid-cols-2">
            {form.total && (
              <div className="rounded-xl bg-amber-100/70 px-3 py-2">
                <p className="text-xs font-semibold text-amber-950">{localized(form.total.labelHi, form.total.label, language)}</p>
                <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-amber-900/70">
                  {Object.entries(form.total.values).map(([key, value]) => <div key={key} className="contents"><dt>{key}</dt><dd className="text-right">{showValues ? displaySummaryValue(value) : "—"}</dd></div>)}
                </dl>
              </div>
            )}
            {form.check && Object.entries(form.check).map(([key, summary]) => (
              <div key={key} className="rounded-xl border border-amber-200/80 bg-[#fffaf0] px-3 py-2">
                <p className="text-xs font-semibold text-amber-950">{localized(summary.labelHi, summary.label, language)}</p>
                <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-amber-900/70">
                  {Object.entries(summary.values).map(([valueKey, value]) => <div key={valueKey} className="contents"><dt>{valueKey}</dt><dd className="text-right">{showValues ? displaySummaryValue(value) : "—"}</dd></div>)}
                </dl>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
