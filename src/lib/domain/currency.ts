import { numericValue } from "./numbers";

export const CRORE_UNIT = "₹ Cr.";
export type MoneyDisplayUnit = typeof CRORE_UNIT | "₹ lakh";
export const MONEY_SCALE: Readonly<Record<string, number>> = {
  "₹": 1,
  "₹ thousand": 1000,
  "₹ lakh": 100000,
  [CRORE_UNIT]: 10000000,
};

export function displayUnit(unit: string, category?: string, targetUnit?: MoneyDisplayUnit) {
  return MONEY_SCALE[unit] ? targetUnit ?? (category === "Government Schemes" ? "₹ lakh" : CRORE_UNIT) : unit;
}

export function unitForColumn(unit: string, key: string, keys: string[]) {
  if (key === "lastRevisionFy") return "year";
  if (unit !== "Mixed units") return unit;
  const dimension = key.split(".").at(-1);
  // Mixed source forms encode rupee salary/maintenance, and asset values beside count/maintenance.
  if (dimension === "salary" || dimension === "maintenance" || key === "value" && keys.includes("count") && keys.includes("maintenance")) return "₹";
  if (dimension === "sanctioned" || dimension === "working" || dimension === "count") return "Number";
  return unit;
}

export function amountForDisplay(value: number, unit: string, category?: string, targetUnit?: MoneyDisplayUnit) {
  if (!MONEY_SCALE[unit]) return value;
  const amount = Number((value * (MONEY_SCALE[unit] / MONEY_SCALE[displayUnit(unit, category, targetUnit)])).toFixed(2));
  return Object.is(amount, -0) ? 0 : amount;
}

export function formatAmount(display: string, unit: string, category?: string, targetUnit?: MoneyDisplayUnit) {
  if (!MONEY_SCALE[unit]) return display;
  const parts = /^(.*?)(\s+\[\d+\/\d+\])?$/.exec(display);
  const value = numericValue(parts?.[1]);
  return value === undefined ? display
    : `${amountForDisplay(value, unit, category, targetUnit).toLocaleString("en-IN", { maximumFractionDigits: 2 })}${parts?.[2] ?? ""}`;
}
