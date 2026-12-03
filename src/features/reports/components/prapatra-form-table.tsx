 "use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Downloads } from "@/components/shared/downloads";
import {
  displayValue,
  displaySummaryValue,
  formForDownload,
  headerGroups,
  headerColumns,
  localized,
  tableBlocks,
  UNIT_LABELS,
} from "@/lib/domain/prapatra-view";
import type { FormTableBlock } from "@/lib/domain/prapatra-view";
import type { PrapatraEntityType, PrapatraForm, PrapatraLanguage } from "@/lib/api/prapatra-types";
import { formCategory } from "@/features/factsheets/indicators";
import { cn } from "@/lib/utils";
import { displayUnit, unitForColumn } from "@/lib/domain/currency";
import { factsheetTranslator, formTranslations } from "@/features/factsheets/language";

const SHAPE_CAPTIONS = {
  single: ["एकल प्रविष्टियाँ", "Single entries"],
  yearly: ["वर्षवार प्रविष्टियाँ", "Year-wise entries"],
  split: ["वर्गवार प्रविष्टियाँ", "Category-wise entries"],
} as const;

function BlockTable({
  block,
  form,
  language,
  showValues,
  caption,
  category,
}: {
  block: FormTableBlock;
  form: PrapatraForm;
  language: PrapatraLanguage;
  showValues: boolean;
  caption?: string;
  category?: string;
}) {
  const { columns } = block;
  const text = factsheetTranslator([{ translations: formTranslations(form) }], language);
  const groups = headerGroups(columns);
  const hasGroupedColumns = columns.some((column) => column.grouped);
  const keys = headerColumns(form, language).map((column) => column.key);
  const columnLabel = (column: FormTableBlock["columns"][number]) => {
    const unit = unitForColumn(UNIT_LABELS[form.unit], column.key, keys);
    return <>{text(column.label)}{unit !== UNIT_LABELS[form.unit] && <span className="block text-[11px] font-normal">{text(displayUnit(unit, category))}</span>}</>;
  };
  return (
    <div className="space-y-2">
      {caption && <h3 className="text-xs font-bold uppercase tracking-wide text-orange-800">{caption}</h3>}
        <div tabIndex={0} role="region" aria-label={`Form ${form.formNo} ${caption ?? "table"}, scroll horizontally if needed`} className="overflow-x-auto rounded-2xl border border-amber-200/80 bg-[#fffdf8] focus-visible:ring-2 focus-visible:ring-orange-500">
          <table className="w-full min-w-[720px] border-collapse text-sm">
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
                        {group.label && text(group.label)}
                      </th>
                    ) : (
                      <th scope="col"
                        key={`${group.key}-${index}`}
                        rowSpan={2}
                        className="border-b border-r border-white/20 px-2 py-2 text-center text-xs font-semibold"
                      >
                        {columnLabel(columns.find((column) => column.key === group.key)!)}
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
                      {columnLabel(column)}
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
                        {text(row.text)}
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
                    const display = value.raw === undefined ? value.display : displaySummaryValue(value.raw, unitForColumn(UNIT_LABELS[item.unit ?? form.unit], column.key, keys), category);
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
                    {text(displayUnit(UNIT_LABELS[item.unit ?? form.unit], category))}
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
  entityType,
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
  const category = entityType && formCategory(entityType, form.formNo);
  const blocks = tableBlocks(form, language);
  const keys = headerColumns(form, language).map((column) => column.key);
  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{text(`Form ${form.formNo}`)}</Badge>
            <Badge variant="outline">{text(displayUnit(UNIT_LABELS[form.unit], category))}</Badge>
          </div>
          <CardTitle>{text(localized(form.titleHi, form.title, language))}</CardTitle>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showDownloads && showValues && (
            <Downloads
              base={`${entityId}-form-${form.formNo}-${language}`}
              json={{ entityId, form: formForDownload(form, category) }}
            />
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {blocks.map((block, position) => (
          <BlockTable
            key={position}
            block={block}
            form={form}
            language={language}
            showValues={showValues}
            category={category}
            caption={blocks.length > 1 ? localized(SHAPE_CAPTIONS[block.shape][0], SHAPE_CAPTIONS[block.shape][1], language) : undefined}
          />
        ))}
        {showValues && form.note && <p className="mt-3 text-xs text-amber-900/65">{form.note}</p>}
        {(form.total || form.check) && (
          <div className="mt-3 grid gap-2 lg:grid-cols-2">
            {form.total && (
              <div className="rounded-xl bg-amber-100/70 px-3 py-2">
                <p className="text-xs font-semibold text-amber-950">{localized(form.total.labelHi, form.total.label, language)}</p>
                <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-amber-900/70">
                  {Object.entries(form.total.values).map(([key, value]) => <div key={key} className="contents"><dt>{key}</dt><dd className="text-right">{showValues ? displaySummaryValue(value, unitForColumn(UNIT_LABELS[form.unit], key, keys), category) : "—"}</dd></div>)}
                </dl>
              </div>
            )}
            {form.check && Object.entries(form.check).map(([key, summary]) => (
              <div key={key} className="rounded-xl border border-amber-200/80 bg-[#fffaf0] px-3 py-2">
                <p className="text-xs font-semibold text-amber-950">{localized(summary.labelHi, summary.label, language)}</p>
                <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-amber-900/70">
                  {Object.entries(summary.values).map(([valueKey, value]) => <div key={valueKey} className="contents"><dt>{valueKey}</dt><dd className="text-right">{showValues ? displaySummaryValue(value, unitForColumn(UNIT_LABELS[form.unit], valueKey, keys), category) : "—"}</dd></div>)}
                </dl>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
