import type { Tbl } from "./model";
import type { PrapatraLanguage } from "@/lib/api/prapatra-types";
import { factsheetTranslator } from "./language";

export const CATEGORY_LABELS: Record<string, string> = {
  "Demography & Profile": "Population and basic details / जनसंख्या एवं सामान्य सूचना",
  "Revenue & Receipts": "Income and funds received / आय एवं प्राप्त धनराशि",
  "Expenditure & Utilisation": "Spending and use of funds / व्यय एवं धनराशि का उपयोग",
  "Income & Spending": "Income and spending / आय एवं व्यय",
  "Key Percentages": "Key financial percentages / प्रमुख वित्तीय प्रतिशत",
  "Grants (SFC / CFC)": "State and Central Finance Commission grants / राज्य एवं केन्द्रीय वित्त आयोग अनुदान",
  "Government Schemes": "Government schemes / सरकारी योजनाएं",
  "Infrastructure & Services": "Infrastructure and services / आधारभूत संरचना एवं सेवाएं",
  "Human Resources": "Staff and administration / कर्मचारी एवं प्रशासन",
  "Liabilities & Assets": "Outstanding payments and assets / देयताएं एवं परिसम्पत्तियां",
  Liabilities: "Liabilities / देयताएं",
  Assets: "Assets / परिसम्पत्तियां",
  Dues: "Dues / बकाया",
  "Audit & Governance": "Audit and accountability / लेखा परीक्षा एवं उत्तरदायित्व",
};

export type FormHeading = { en?: string; hi?: string };

// "English / हिन्दी" label -> separate parts, so each language can be styled on its own.
export function categoryTitle(category: string, tables: Pick<Tbl, "cat" | "formHeading">[] = []) {
  const headings = categorySubsections(category, tables);
  if (headings.length) return {
    en: [...new Set(headings.map((heading) => heading.en).filter(Boolean))].join(" | "),
    hi: [...new Set(headings.map((heading) => heading.hi).filter(Boolean))].join(" | "),
  };
  const [en, hi] = (CATEGORY_LABELS[category] ?? category).split(" / ");
  return { en, hi };
}

// Source-form headings of a category, one entry per distinct form title.
export function categorySubsections(category: string, tables: Pick<Tbl, "cat" | "formHeading">[]): FormHeading[] {
  const categories = category === "Income & Spending" ? ["Revenue & Receipts", "Expenditure & Utilisation"] : [category];
  const seen = new Set<string>();
  const result: FormHeading[] = [];
  for (const table of tables) {
    const heading = table.formHeading;
    if (!categories.includes(table.cat) || !(heading?.en || heading?.hi)) continue;
    const key = `${heading.en}|${heading.hi}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ en: heading.en, hi: heading.hi });
  }
  return result;
}

export function categoryHeading(category: string, tables: Pick<Tbl, "cat" | "formHeading">[], language: PrapatraLanguage = "both") {
  const categories = category === "Income & Spending" ? ["Revenue & Receipts", "Expenditure & Utilisation"] : [category];
  const titles = [...new Set(tables.filter((table) => categories.includes(table.cat)).map((table) =>
    [...new Set((language === "en" ? [table.formHeading?.en || table.formHeading?.hi] : language === "hi" ? [table.formHeading?.hi || table.formHeading?.en] : [table.formHeading?.en, table.formHeading?.hi]).filter(Boolean))].join(" / "),
  ).filter(Boolean))];
  const label = CATEGORY_LABELS[category] ?? category;
  if (titles.length) return factsheetTranslator([], language)(titles.join(" | "));
  const [en, hi] = label.split(" / ");
  return language === "en" ? en : language === "hi" ? hi || factsheetTranslator([], language)(en) : label;
}
