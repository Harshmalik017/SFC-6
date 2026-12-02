import { numericValue } from "./numbers";

export function spreadsheetValue(value: string) {
  return /^\s*[=+@-]/.test(value) && numericValue(value) === undefined ? `'${value}` : value;
}

export function csvText(head: string[], rows: string[][]) {
  return [head, ...rows].map((row) => row.map((value) => `"${spreadsheetValue(value).replace(/"/g, '""')}"`).join(",")).join("\n");
}
