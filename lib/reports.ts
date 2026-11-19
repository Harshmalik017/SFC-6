import gpEn from "@/data/reports/gram-panchayat.en.json";
import gpHi from "@/data/reports/gram-panchayat.hi.json";
import kpEn from "@/data/reports/kshetra-panchayat.en.json";
import kpHi from "@/data/reports/kshetra-panchayat.hi.json";
import jpEn from "@/data/reports/jila-panchayat.en.json";
import jpHi from "@/data/reports/jila-panchayat.hi.json";
import nnEn from "@/data/reports/nagar-nikay.en.json";
import nnHi from "@/data/reports/nagar-nikay.hi.json";
import { canonicalEntityId, ENTITY_DOMAINS } from "@/lib/entity-domain";
export type RTable = { name: string; unit: string; cols: string[]; rows: { c: string[]; t: string }[] };
export type RPage = { n: number; p: string; h: string; s: string; f: string[][]; cover: string[] | null; tables: RTable[]; notes: string[] };
export type Report = { title: string; subtitle: string; lang: string; pages: RPage[] };
const c = (x: unknown) => x as Report;
export const REPORTS = [
  { id: "gram-panchayat", label: ENTITY_DOMAINS["gram-panchayat"].reportLabel, icon: "tree", pill: "छठा राज्य वित्त आयोग, उत्तर प्रदेश — विवरण पत्र–ग्राम पंचायत", en: c(gpEn), hi: c(gpHi) },
  { id: "kshetra-panchayat", label: ENTITY_DOMAINS["kshetra-panchayat"].reportLabel, icon: "blocks", pill: "छठा राज्य वित्त आयोग विवरण पत्र - क्षेत्र पंचायत", en: c(kpEn), hi: c(kpHi) },
  { id: "jila-panchayat", label: ENTITY_DOMAINS["jila-panchayat"].reportLabel, icon: "map", pill: "छठा राज्य वित्त आयोग, उत्तर प्रदेश विवरण पत्र-जिला पंचायत", en: c(jpEn), hi: c(jpHi) },
  { id: "nagar-nikay", label: ENTITY_DOMAINS["nagar-nikay"].reportLabel, icon: "city", pill: "छठा राज्य वित्त आयोग, उत्तर प्रदेश विवरण पत्र - नगरीय स्थानीय निकाय", en: c(nnEn), hi: c(nnHi) },
];
export const findReport = (id: string) => REPORTS.find((report) => report.id === canonicalEntityId(id));
