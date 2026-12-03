"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { PrapatraLanguage } from "@/lib/api/prapatra-types";
import { factsheetTranslator, type FactsheetLanguage } from "../language";
import type { Tbl } from "../model";

const LanguageContext = createContext({ language: "both" as PrapatraLanguage, text: factsheetTranslator([]) });

export function FactsheetLanguageProvider({ language, tables, children }: { language: FactsheetLanguage; tables: Tbl[]; children: ReactNode }) {
  const value = useMemo(() => ({ language, text: factsheetTranslator(tables, language) }), [language, tables]);
  return <LanguageContext.Provider value={value}><div lang={language} className="contents">{children}</div></LanguageContext.Provider>;
}

export const useFactsheetLanguage = () => useContext(LanguageContext);

export function FactsheetLanguageSwitch({ language, onChange }: { language: FactsheetLanguage; onChange: (language: FactsheetLanguage) => void }) {
  return <fieldset className="flex items-center gap-1 rounded-full border border-amber-300 bg-white/80 p-1">
    <legend className="sr-only">Language / भाषा</legend>
    {(["en", "hi"] as const).map((value) => <label key={value} className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold focus-within:ring-2 focus-within:ring-orange-500 ${language === value ? "bg-amber-900 text-white" : "text-amber-950"}`}>
      <input type="radio" name="factsheet-language" value={value} checked={language === value} onChange={() => onChange(value)} className="sr-only" />
      <span lang={value}>{value === "en" ? "English" : "हिन्दी"}</span>
    </label>)}
  </fieldset>;
}
