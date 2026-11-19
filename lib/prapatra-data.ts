import type { Counts } from "@/lib/locations";

type EntityKind = "gp" | "block" | "district" | "urban";

const num = (value: number, digits = 0) =>
  value.toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits });
const pct = (value: number) => `${num(value, 2)}%`;
const thousand = (value: number) => num(value / 1000, 2);

const YEAR_KEYS = ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25"];

function series(label: string, values: (string | number)[], unit: "raw" | "thousand" = "raw") {
  return Object.fromEntries(
    YEAR_KEYS.map((year, i) => [
      `${label}::${year}`,
      typeof values[i] === "number" ? (unit === "thousand" ? thousand(values[i]) : num(values[i], 2)) : values[i],
    ]),
  );
}

const source = (entity: string): Counts => ({
  "__data-status": "API sample",
  "__data-note": `Values from the supplied prapatra API sample for ${entity}. Blank or unavailable source fields remain unreported.`,
});

export function gpPrapatraCounts(district: string, gramPanchayat: string): Counts {
  if (district !== "bareilly" || gramPanchayat !== "aaspur") return {};
  const c: Counts = {
    ...source("Gram Panchayat Aaspur, Bareilly"),
    "Population (persons)": "3,756",
    "Total population (persons)": "3,756",
    "Female population share (%)": pct((1714 / 3756) * 100),
    "SC population share (%)": pct((341 / 3756) * 100),
    "ST population share (%)": pct(0),
    "OBC population share (%)": pct((2178 / 3756) * 100),
    "Inhabited villages (%)": pct(100),
    "Cultivable land share (%)": pct(90),
    "Year of formation (year)": "2021-22",
    "Handpumps per 1,000 population": num(40 / 3.756, 2),
    "Street-light poles per 1,000 population": num(235 / 3.756, 2),
    "Solar street-light share (%)": pct((5 / 235) * 100),
    "Government school share (%)": pct(100),
    "Paved road share (%)": pct((5 / 6) * 100),
    "Health centres – ANM / PHC / CHC (number)": "0",
    "Public & women toilets (number)": "1",
    "Shops, haats & mobile towers (number)": "16",
    "Total liabilities": "0.00",
    "Total assets (movable + immovable)": "0.00",
    "SFC amount received": thousand(1648779),
    "CFC amount received": thousand(1595273),
    "Tax revenue": "0.00",
    "Non-tax revenue": "0.00",
    "Own-source share (%)": pct(0),
    "SFC utilisation (%)": pct(100),
    "Recovery rate (%)": pct(0),
    ...series("CFC grants", [1121083, 1382577, 1538996, 1286197, 1595273], "thousand"),
    ...series("SFC transfers", [489761, 1291333, 1365931, 1592655, 1648779], "thousand"),
    ...series("SFC amount received", [489761, 1291333, 1365931, 1592655, 1648779], "thousand"),
    ...series("SFC utilisation (%)", [100, 100, 100, 100, 100]),
    ...series("CFC amount received", [1121083, 1382577, 1538996, 1286197, 1595273], "thousand"),
    ...series("CFC utilisation (%)", [100, 100, 100, 100, 100]),
    ...series("Unspent SFC balance", [0, 0, 0, 0, 0]),
    ...series("Unspent CFC balance", [0, 0, 0, 0, 0]),
    ...series("Tax revenue", [0, 0, 0, 0, 0]),
    ...series("Non-tax revenue", [0, 0, 0, 0, 0]),
    ...series("Total expenditure", [0, 0, 0, 0, 0]),
    ...series("Revenue expenditure", [0, 0, 0, 0, 0]),
    ...series("Capital expenditure", [0, 0, 0, 0, 0]),
    ...series("Asset maintenance", [0, 0, 0, 0, 0]),
    ...series("Social services", [0, 0, 0, 0, 0]),
    ...series("SFC grant utilisation", [100, 100, 100, 100, 100]),
  };
  return c;
}

export function blockPrapatraCounts(district: string, block: string): Counts {
  if (district !== "lucknow" || block !== "bakshi-ka-talab") return {};
  return {
    ...source("Kshetra Panchayat Bakshi-Ka-Talab, Lucknow (test values in source sample)"),
    "Total receipts (₹ thousand)": "8.00",
    "Scheme-fund utilisation (%)": pct(100),
    "Total population (persons)": "4",
    "Female population share (%)": pct(50),
    "SC population share (%)": pct(100),
    "ST population share (%)": pct(0),
    ...series("Funds received on SFC recommendations", [1, 1, 1, 1, 1], "thousand"),
    ...series("Funds received on CFC recommendations", [1, 1, 1, 1, 1], "thousand"),
    ...series("Other grants", [2, 2, 2, 2, 2], "thousand"),
    ...series("Own-source income", [2, 2, 2, 2, 2], "thousand"),
    ...series("Total receipts", [8, 8, 8, 8, 8], "thousand"),
    ...series("Total expenditure", [8, 8, 8, 8, 8], "thousand"),
  };
}

export function districtPrapatraCounts(district: string): Counts {
  if (district !== "agra") return {};
  return {
    ...source("Jila Panchayat Agra"),
    "Rural receipts (₹ lakh)": "2,381.39",
    "Grant dependency (%)": pct(100 - (80673303 / 238139000) * 100),
    "Audit coverage (%)": "Not reported",
    "Total population (persons)": "44,18,797",
    "Female population share (%)": pct((2053844 / 4418797) * 100),
    "SC population share (%)": pct((991325 / 4418797) * 100),
    "ST population share (%)": pct((7255 / 4418797) * 100),
    "Kshetra Panchayats in district (number)": "15",
    "Gram Panchayats in district (number)": "690",
    ...series("Funds received on SFC recommendations", [366409000, 348879000, 358938000, 293186000, 437457000], "thousand"),
    ...series("Funds received on CFC recommendations", [242443000, 187433000, 189352000, 190034000, 201323000], "thousand"),
    ...series("Total expenditure", [44038172, 30159645, 47949146, 48034461, 45549799], "thousand"),
  };
}

export function urbanPrapatraCounts(district: string, body: string): Counts {
  if (district !== "ghaziabad" || !body.includes("dasna")) return {};
  const totals = [83078127, 74292413, 83972118, 116435443, 130996504];
  const own = [1972861, 2700095, 2114146, 2125802, 21857550];
  const liabilities2021 = 32493900;
  const liabilities2025 = 41127906;
  return {
    ...source("Nagar Panchayat Dasna, Ghaziabad"),
    "Own-source share (%)": pct((own[4] / totals[4]) * 100),
    "Grant dependency (%)": pct((((48345454 + 32759812) / totals[0]) * 100)),
    "Liabilities to receipts (%)": pct((liabilities2025 / totals[4]) * 100),
    "Wards (number)": "19",
    "Total population – Census 2011 (persons)": "49,166",
    "SC population share (%)": pct((14840 / 49166) * 100),
    "ST population share (%)": pct(0),
    "Number of wards": "19",
    "Population per ward": num(49166 / 19, 2),
    "Audit completed": "Yes",
    "Total liabilities": thousand(liabilities2025) + " (₹ thousand)",
    "Government loans": thousand(0),
    "Non-government loans": thousand(0),
    ...series("Funds received on SFC recommendations", [48345454, 51432403, 69409373, 73040842, 70592020], "thousand"),
    ...series("Funds received on CFC recommendations", [32759812, 20159915, 12448599, 37218900, 26946934], "thousand"),
    ...series("State Government grants", [0, 0, 0, 4049899, 11600000], "thousand"),
    ...series("Non-tax revenue", own, "thousand"),
    ...series("Total receipts", totals, "thousand"),
    "Government loans::31 Mar 2021": thousand(0),
    "Government loans::31 Mar 2025": thousand(0),
    "Non-government loans::31 Mar 2021": thousand(0),
    "Non-government loans::31 Mar 2025": thousand(0),
    "Salary, PF & pension dues::31 Mar 2021": thousand(liabilities2021),
    "Salary, PF & pension dues::31 Mar 2025": thousand(liabilities2025),
    "Total liabilities::31 Mar 2021": thousand(liabilities2021),
    "Total liabilities::31 Mar 2025": thousand(liabilities2025),
    "Loans given by body::31 Mar 2021": "0.00",
    "Loans given by body::31 Mar 2025": "0.00",
    "Cash::31 Mar 2021": "0.00",
    "Cash::31 Mar 2025": "0.00",
    "Capital investment::31 Mar 2021": "0.00",
    "Capital investment::31 Mar 2025": "0.00",
    "Total assets::31 Mar 2021": "0.00",
    "Total assets::31 Mar 2025": "0.00",
  };
}

export function prapatraCounts(kind: EntityKind, parts: Record<string, string>): Counts {
  if (kind === "gp") return gpPrapatraCounts(parts.d, parts.g);
  if (kind === "block") return blockPrapatraCounts(parts.d, parts.b);
  if (kind === "district") return districtPrapatraCounts(parts.d);
  return urbanPrapatraCounts(parts.d, parts.n);
}
