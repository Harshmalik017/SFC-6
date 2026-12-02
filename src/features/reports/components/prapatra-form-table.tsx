 "use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Downloads } from "@/components/shared/downloads";
import {
  displayValue,
  displaySummaryValue,
  exportValue,
  headerColumns,
  headerGroups,
  localized,
  UNIT_LABELS,
} from "@/lib/domain/prapatra-view";
import type { PrapatraForm, PrapatraLanguage } from "@/lib/api/prapatra-types";
import { cn } from "@/lib/utils";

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
  showDownloads?: boolean;
  mode?: "reported" | "schema";
}) {
  const showValues = mode === "reported";
  const columns = headerColumns(form, language);
  const groups = headerGroups(columns);
  const hasGroupedColumns = columns.some((column) => column.grouped);
  const head = [
    localized("मद", "Item", language),
    ...columns.map((column) => column.label),
    language === "both" ? "Unit" : localized("इकाई", "Unit", language),
  ];
  const body = form.items.map((item) => [
    [item.head, item.subHead, localized(item.labelHi, item.label, language)]
      .filter(Boolean)
      .join(" · "),
    ...columns.map((column) => showValues ? exportValue(item, column.key) : ""),
    UNIT_LABELS[item.unit ?? form.unit],
  ]);
  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Form {form.formNo}</Badge>
            <Badge variant="outline">{UNIT_LABELS[form.unit]}</Badge>
          </div>
          <CardTitle>{localized(form.titleHi, form.title, language)}</CardTitle>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showDownloads && showValues && (
            <Downloads
              base={`${entityId}-form-${form.formNo}-${language}`}
              head={head}
              body={body}
              json={{ entityId, form }}
            />
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div tabIndex={0} role="region" aria-label={`Form ${form.formNo} table, scroll horizontally if needed`} className="overflow-x-auto rounded-2xl border border-amber-200/80 bg-[#fffdf8] focus-visible:ring-2 focus-visible:ring-orange-500">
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
                        {group.label}
                      </th>
                    ) : (
                      <th scope="col"
                        key={`${group.key}-${index}`}
                        rowSpan={2}
                        className="border-b border-r border-white/20 px-2 py-2 text-center text-xs font-semibold"
                      >
                        {columns.find((column) => column.key === group.key)?.label}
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
              {form.items.map((item, rowIndex) => (
                <tr
                  key={`${item.head}-${item.subHead}-${item.labelHi}-${rowIndex}`}
                  className={cn(
                    "border-b border-amber-100/80 last:border-0",
                    item.isTotal && "bg-orange-100/70 font-semibold",
                  )}
                >
                  <td className="min-w-[300px] border-r border-amber-100/80 px-3 py-2 align-top text-amber-950">
                    {item.head && <div className="text-xs text-amber-900/55">{item.head}</div>}
                    {item.subHead && <div className="text-xs font-medium text-amber-900/75">{item.subHead}</div>}
                    <div>{localized(item.labelHi, item.label, language)}</div>
                    {item.description && (
                      <div className="mt-1 text-xs text-amber-900/60">{item.description}</div>
                    )}
                  </td>
                  {columns.map((column) => {
                    const value = displayValue(item, column.key);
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
                        {showValues ? value.display : "—"}
                      </td>
                    );
                  })}
                  <td className="px-2 py-2 text-center text-xs text-amber-900/60">
                    {UNIT_LABELS[item.unit ?? form.unit]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
