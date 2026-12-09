import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { jsPDF } from "jspdf";
import { loadTs, root } from "./helpers/load-ts.mjs";

const { buildPresentation, observation, chartGeometry } = loadTs("src/features/factsheets/presentation.ts");
const { compactTables, calculatedTables, formTable } = loadTs("src/features/factsheets/indicators.ts");
const { buildSections, parseAnswer } = loadTs("src/features/factsheets/summary-model.ts");
const { FactsheetSummary } = loadTs("src/features/factsheets/components/factsheet-summary.tsx");
const { CatFilter } = loadTs("src/features/factsheets/components/cat-filter.tsx");
const { createSummaryPdf } = loadTs("src/features/factsheets/pdf/summary-pdf.ts");
const { FACTSHEET_FORMATS } = loadTs("src/features/factsheets/formats.ts");
const { factsheetWorkbook } = loadTs("src/features/factsheets/xls.ts");
const { loadFactsheetFormat } = loadTs("src/features/factsheets/templates.ts");
const { factsheetSections } = loadTs("src/features/factsheets/components/sections.tsx");
const { FactTable } = loadTs("src/features/factsheets/components/fact-table.tsx");
const { formatFactValue } = loadTs("src/features/factsheets/model.ts");
const { categoryHeading } = loadTs("src/features/factsheets/headings.ts");
const { demoTables } = loadTs("src/features/factsheets/demo.ts");
const { FactsheetLanguageProvider, FactsheetLanguageSwitch } = loadTs("src/features/factsheets/components/factsheet-language.tsx");
const { PrapatraFormTable } = loadTs("src/features/reports/components/prapatra-form-table.tsx");
const schemas = JSON.parse(fs.readFileSync(path.join(root, "src/features/factsheets/form-schemas.json"), "utf8"));
const fonts = {
  regular: fs.readFileSync(path.join(root, "public/fonts/Hind-Regular.ttf")).toString("base64"),
  bold: fs.readFileSync(path.join(root, "public/fonts/Hind-Bold.ttf")).toString("base64"),
};
const base = { id: "gram-panchayat-form-3", title: "Income", cat: "Revenue & Receipts", src: "Form 3", unit: "₹ lakh", cols: ["2024-25", "2025-26", "2026-27"], columnKeys: ["2024-25", "2025-26", "2026-27"], rows: ["Grand total"], data: [["0", "Not reported", "1,23,456.78 [2/3]"]] };

test("annual and Yes/No tables hide bottom source references without dropping data or provenance", () => {
  const source = "Kshetra Panchayat (Form 1)";
  const tables = [
    { ...base, id: "staff", title: "Staff counts", cat: "Human Resources", src: source, unit: "Number", rows: ["Employees", "Vacancies"], data: [["12", "13", "14"], ["1", "2", "3"]] },
    { ...base, id: "audit", title: "Audit status", cat: "Audit & Governance", src: source, unit: "Yes / No", rows: [["Audit completed", "Yes / No"]], data: [["Yes", "No", "-"]] },
  ];
  const sections = buildSections(tables);
  assert.equal(sections.find((section) => section.category === "Human Resources").yearTables[0].source, source);
  assert.equal(sections.find((section) => section.category === "Audit & Governance").answerTables[0].source, source);
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables, theme: { heading: "" } }));
  assert.doesNotMatch(html, /Kshetra Panchayat \(Form 1\)/);
  for (const label of ["Staff counts", "Employees", "Vacancies", "Audit status", "Audit completed", "2024-25", "Yes", "No"]) {
    assert.ok(html.includes(label), label);
  }
  assert.match(html, />14</);
});

test("grants and government schemes retain every source row and its values across entity types", () => {
  for (const { id: type, forms } of schemas) {
    for (const form of forms) {
      const source = formTable(type, form);
      if (!["Grants (SFC / CFC)", "Government Schemes"].includes(source.cat)) continue;
      source.data = source.rows.map((_, row) => source.cols.map((__, column) => String(row * 100 + column)));
      const [table] = compactTables(type, [source]);
      assert.deepEqual(table.rows.map((row) => row[0]), source.rows.map((row) => row[0].replace(/^\d+\.\s*/, "")), `${type} Form ${form.formNo}`);
      assert.deepEqual(table.contexts, source.contexts);
      for (let row = 0; row < source.rows.length; row++) {
        for (let column = 0; column < source.cols.length; column++) {
          if (!/^\d{4}-\d{2}(?:\.|$)/.test(source.columnKeys[column])) continue;
          assert.equal(table.data[row][table.columnKeys.indexOf(source.columnKeys[column])], source.data[row][column], `${type} Form ${form.formNo}, row ${row}, column ${column}`);
        }
      }
    }
  }
});

test("documented scheme income and expenditure keys preserve years and labels", () => {
  for (const [type, incomeKey, expenseKey] of [
    ["gram-panchayat", "year_2024_25_income", "year_2024_25_expense"],
    ["jila-panchayat", "2024-25.income", "2024-25.expense"],
  ]) {
    const form = {
      formNo: 5, title: "Schemes", unit: "RUPEE",
      columns: [{ key: incomeKey, label: "Income" }, { key: expenseKey, label: "Expenditure" }],
      items: [{ head: "", subHead: null, label: "MGNREGA", labelHi: "MGNREGA", values: { [incomeKey]: 100, [expenseKey]: 75 } }],
    };
    const [table] = compactTables(type, [formTable(type, form)]);
    const comparison = buildSections([table]).find((section) => section.category === "Government Schemes").comparisons[0];
    assert.equal(comparison.income.title, "Income");
    assert.equal(comparison.spending.title, "Spending");
    const year = comparison.cards.find((card) => card.period === "2024-25");
    assert.equal(year.income.display, "100");
    assert.equal(year.spending.display, "75");
    assert.equal(year.percentage, 75);
  }
});

test("documented source labels and population columns map without adding false missing indicators", () => {
  const form = {
    formNo: 1, title: "Profile", unit: "COUNT",
    columns: [{ key: "female" }, { key: "male" }, { key: "total" }, { key: "value" }],
    items: [
      ["Total population", { female: 4, male: 6, total: 10 }],
      ["Scheduled Castes", { female: 1, male: 2, total: 3 }],
      ["Scheduled Tribes", { female: 0, male: 1, total: 1 }],
      ["Kshetra Panchayats in district", { value: 5 }],
      ["Gram Panchayats in district", { value: 20 }],
      ["Total area", { value: 100 }],
      ["Public toilets", { value: 4 }],
    ].map(([label, values]) => ({ head: "", subHead: null, label, labelHi: label, values })),
  };
  const [table] = compactTables("jila-panchayat", [formTable("jila-panchayat", form)]);
  assert.deepEqual(table.columnKeys, ["female", "male", "total", "value"]);
  assert.ok(table.rows.some((row) => row[0] === "Scheduled Castes"));
  assert.ok(!table.rows.some((row) => row[0] === "SC population"));
  assert.doesNotMatch(table.note ?? "", /could not be matched/);
  assert.deepEqual(table.data[0], ["4", "6", "10", "—"]);
});

test("Gram Panchayat profile headings tolerate documented missing spaces without changing source text", () => {
  const heading = "वर्ष 2011 कीजनगणनाकेअनुसारपंचायतकीजनसंख्या";
  const form = {
    formNo: 1, title: "Profile", unit: "COUNT", columns: [{ key: "value" }],
    items: [{ head: heading, subHead: null, label: "Female", labelHi: "स्त्री", values: { value: 12 } }],
  };
  const [table] = compactTables("gram-panchayat", [formTable("gram-panchayat", form)]);
  assert.equal(table.rows[0][0], "Female");
  assert.equal(table.data[0][0], "12");
  assert.equal(table.contexts[0], heading);
});

test("Block profile omits elected members, Gram Panchayat counts and wards without changing source forms", () => {
  const form = schemas.find((entry) => entry.id === "kshetra-panchayat").forms.find((entry) => entry.formNo === 1);
  const source = formTable("kshetra-panchayat", form);
  const removed = ["Elected members", "Gram Panchayats in block", "Territorial constituencies/wards (as on 31 March 2025)"];
  for (const name of removed) assert.ok(source.rows.some((row) => row[0].endsWith(name)));
  const tables = compactTables("kshetra-panchayat", [source]);
  const profile = tables.find((table) => table.cat === "Demography & Profile");
  assert.deepEqual(profile.rows.map((row) => row[0]), ["Total population", "Scheduled Castes", "Scheduled Tribes"]);
});

test("every factsheet format merges income and spending into one category and year-card group per reporting scope", async () => {
  for (const format of FACTSHEET_FORMATS) {
    const { level, tables } = await loadFactsheetFormat(format);
    const sections = buildSections(tables);
    const combined = sections.find((section) => section.category === "Income & Spending");
    assert.ok(combined?.comparisons.length, format.id);
    assert.ok(sections.every((section) => !["Revenue & Receipts", "Expenditure & Utilisation"].includes(section.category)), format.id);
    assert.equal(factsheetSections(tables, level.theme).filter((section) => section.cat === "Income & Spending").length, 1);
    for (const comparison of combined.comparisons) {
      assert.ok(comparison.income && comparison.spending, `${format.id}: ${comparison.title}`);
      assert.deepEqual(comparison.cards.map((card) => card.period), comparison.income.years);
    }
  }
});

test("finance cards align years, normalize currency, retain overspending and explain unavailable percentages", () => {
  const years = ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25", "2025-26", "2026-27"];
  const income = { ...base, unit: "₹ lakh", cols: years, columnKeys: years, data: [["2", "0", "2", "2", "2 [1/2]", "2 [2/2]", "2 [2/2]"]] };
  const spending = { ...income, id: "gram-panchayat-form-4", cat: "Expenditure & Utilisation", title: "Expenditure", unit: "₹", cols: [...years].reverse(), columnKeys: [...years].reverse(), data: [["100000 [3/3]", "100000 [2/2]", "100000 [1/2]", "0", "Not reported", "1", "250000"]] };
  const section = buildSections([income, spending])[0];
  assert.equal(section.category, "Income & Spending");
  const cards = section.comparisons[0].cards;
  assert.deepEqual(cards.map((card) => card.percentage), [125, undefined, undefined, 0, undefined, 50, undefined]);
  assert.match(cards[1].unavailableReason, /positive income/i);
  assert.match(cards[2].unavailableReason, /reported/i);
  assert.match(cards[4].unavailableReason, /coverage/i);
  assert.match(cards[6].unavailableReason, /coverage/i);
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [income, spending], theme: { heading: "text-amber-900" } }));
  assert.match(html, /Income and spending/);
  assert.match(html, /125\.0%/);
  assert.match(html, /Spending as % of income/);
  assert.doesNotMatch(html, /NaN|Infinity/);
  assert.doesNotMatch(html, /Spending ÷ income|indicators included in|Income:|Spending:|Form 3/);
  assert.equal(buildSections([income])[0].category, "Revenue & Receipts");
  const solo = { ...income, rows: ["Grand total", "Income component"], data: [income.data[0], income.data[0]] };
  const soloHtml = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [solo], theme: { heading: "" } }));
  assert.doesNotMatch(soloHtml, /Indicators included|Income component|Form 3/);
});

test("shared missing-amount explanations are hidden without hiding unavailable values or other reasons", () => {
  const income = { ...base, data: [["-", "-", "-"]] };
  const spending = { ...income, id: "gram-panchayat-form-4", cat: "Expenditure & Utilisation", title: "Expenditure" };
  const render = (tables) => renderToStaticMarkup(createElement(FactsheetSummary, { tables, theme: { heading: "" } }));
  const missing = render([income, spending]);
  assert.doesNotMatch(missing, /Both income and spending must be reported for this year/);
  assert.match(missing, /Unavailable/);
  const zero = render([{ ...income, data: [["0", "0", "0"]] }, { ...spending, data: [["1", "1", "1"]] }]);
  assert.match(zero, /A positive income is required to calculate this percentage/);
});

test("merged finance keeps body types separate and retains unmatched groups and periods", () => {
  const income = (group) => ({ ...base, id: `${group}-nagar-nikay-form-5`, title: `${group} / Income`, cols: ["2024-25"], columnKeys: ["2024-25"], data: [["100"]] });
  const spending = { ...base, id: "Nagar Nigam-nagar-nikay-form-7", cat: "Expenditure & Utilisation", title: "Nagar Nigam / Expenditure", cols: ["2025-26"], columnKeys: ["2025-26"], data: [["50"]] };
  const [section] = buildSections([income("Nagar Nigam"), income("Nagar Panchayat"), spending]);
  assert.equal(section.comparisons.length, 2);
  assert.deepEqual(section.comparisons[0].cards.map((card) => card.period), ["2024-25", "2025-26"]);
  assert.ok(section.comparisons.every((group) => group.cards.every((card) => card.percentage === undefined)));
  assert.equal(section.comparisons[1].spending, undefined);
  const incompatible = { ...spending, id: "Nagar Nigam-nagar-nikay-form-7", unit: "Number", cols: ["2024-25"], columnKeys: ["2024-25"] };
  assert.match(buildSections([income("Nagar Nigam"), incompatible])[0].comparisons[0].cards[0].unavailableReason, /units/i);
});

test("finance source and head lists are retained once inside a closed heading disclosure", () => {
  const income = { ...base, rows: ["Grand total", "SFC funds", "Own-source revenue", "SFC funds"], data: [["100", "100", "100"], ["20", "20", "20"], ["80", "80", "80"], ["20", "20", "20"]] };
  const spending = { ...base, id: "gram-panchayat-form-4", cat: "Expenditure & Utilisation", rows: ["Grand total", "Roads", "Sanitation"], data: [["60", "60", "60"], ["40", "40", "40"], ["20", "20", "20"]] };
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [income, spending], theme: { heading: "" } }));
  assert.match(html, /<ul aria-label="Income sources"/);
  assert.match(html, /<ul aria-label="Spending heads"/);
  for (const label of ["SFC funds", "Own-source revenue", "Roads", "Sanitation"]) {
    assert.equal(html.split(`>${label}</li>`).length - 1, 1, label);
  }
  const disclosure = html.match(/<details\b[^>]*>[\s\S]*?<\/details>/)?.[0];
  assert.ok(disclosure);
  assert.doesNotMatch(disclosure, /<details[^>]*\bopen[=>\s]/);
  assert.match(disclosure, /Sources and heads for Annual income and spending/);
  for (const label of ["SFC funds", "Own-source revenue", "Roads", "Sanitation"]) {
    assert.ok(disclosure.includes(`>${label}</li>`));
    assert.ok(!html.replace(disclosure, "").includes(`>${label}</li>`));
  }
  assert.match(html, /60\.0%/);
  assert.doesNotMatch(html, /Spending ÷ income|indicators included in|Income:|Spending:|Form 3/);
});

test("the main toolbar has one full-form action and categories support all, multiple, single and empty selection", () => {
  const profile = { ...base, id: "gram-panchayat-form-1", title: "Profile", cat: "Demography & Profile", unit: "Number", rows: ["Wards"], cols: ["Information"], columnKeys: ["value"], data: [["0"]] };
  const tables = [profile, base];
  const theme = { heading: "" };
  const sections = factsheetSections(tables, theme);
  const html = renderToStaticMarkup(createElement(CatFilter, { tables, theme, sections, actions: createElement("button", null, "Generate PDF") }));
  assert.equal((html.match(/>View Form<\/button>/g) ?? []).length, 1);
  assert.ok(html.indexOf(">View Form</button>") < html.indexOf(">Generate PDF</button>"));
  assert.match(html, /lucide-eye/);
  assert.equal([...html.matchAll(/<input\b[^>]*>/g)].filter(([input]) => input.includes('type="checkbox"') && input.includes('checked=""')).length, sections.length + 1);
  const render = (categories) => renderToStaticMarkup(createElement(FactsheetSummary, { tables, theme, categories }));
  assert.equal((render(undefined).match(/<section\b/g) ?? []).length, 2);
  assert.equal((render(sections.map((section) => section.cat)).match(/<section\b/g) ?? []).length, 2);
  assert.match(render(["Demography & Profile"]), /Wards/);
  assert.doesNotMatch(render(["Revenue & Receipts"]), /Wards/);
  assert.doesNotMatch(render([]), /<section\b/);
  assert.doesNotMatch(render(undefined), />View Form<\/button>/);
});

test("grant and scheme cards retain years and explicit missing values", () => {
  const tables = [
    { ...base, id: "grants", cat: "Grants (SFC / CFC)", title: "State Finance Commission grants", rows: ["Amount received", "Drain repair"], data: [["-", "Not reported", "-"], ["-", "-", "-"]] },
    { ...base, id: "schemes", cat: "Government Schemes", title: "Key schemes", rows: ["MGNREGA", "Mid-Day Meal Scheme"], data: [["-", "-", "-"], ["-", "-", "-"]] },
  ];
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables, theme: { heading: "text-amber-900" } }));
  for (const label of [...tables[1].rows, ...base.cols, "Received", "Used as % of received"]) assert.ok(html.includes(label), label);
  assert.equal((html.match(/<table\b/g) ?? []).length, 0);
  assert.doesNotMatch(html, /Both received and used amounts must be reported/);
  assert.doesNotMatch(html, />0<\/td>/);
});

test("each government scheme has separate aligned received/used yearly cards and Others stay combined", () => {
  const table = {
    ...base, id: "kshetra-panchayat-form-4", cat: "Government Schemes", title: "Key schemes", unit: "₹",
    cols: ["2024-25 used", "2024-25 received", "2025-26 received", "2025-26 used", "2026-27 received", "2026-27 used"],
    columnKeys: ["2024-25.used", "2024-25.received", "2025-26.received", "2025-26.used", "2026-27.received", "2026-27.used"],
    rows: ["MGNREGA", "PM Awas Yojana", "Other scheme - item 1", "Other scheme - item 2"],
    contexts: ["MGNREGA", "PM Awas", "Others / (i)", "Others / (ii)"],
    data: [["60", "100", "0", "1", "100", "125"], ["20", "100", "100", "0", "100", "Not reported"], ["10", "20", "20", "10", "20", "10"], ["20", "40", "40", "20", "40", "20"]],
  };
  const [section] = buildSections([table]);
  assert.equal(section.yearTables.length, 0);
  assert.deepEqual(section.comparisons.map((group) => group.title), ["MGNREGA", "PM Awas Yojana", "Other schemes total"]);
  assert.ok(section.comparisons.every((group) => group.kind === "schemes"));
  assert.deepEqual(section.comparisons[0].cards.map((card) => card.percentage), [60, undefined, 125]);
  assert.deepEqual(section.comparisons[1].cards.map((card) => card.percentage), [20, 0, undefined]);
  assert.deepEqual(section.comparisons[2].cards.map((card) => card.percentage), [50, 50, 50]);
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.match(html, /Used as % of received/);
  assert.match(html, /125\.0%/);
  assert.doesNotMatch(html, /<table\b|Other scheme - item|Income sources|Spending heads|Received:|Used:/);
});

test("urban received-only scheme cards preserve duplicate source rows without inventing used amounts", () => {
  const table = {
    ...base, id: "Nagar Nigam-nagar-nikay-form-6", title: "Nagar Nigam / Scheme funds", cat: "Government Schemes",
    rows: ["Drainage scheme", "Drainage scheme", "Grand total"], data: [["100", "0", "100"], ["20", "30", "40"], ["120", "30", "140"]],
  };
  const [section] = buildSections([table]);
  assert.equal(section.comparisons.length, 3);
  assert.equal(new Set(section.comparisons.map((group) => group.id)).size, 3);
  assert.equal(section.comparisons[0].title, "Nagar Nigam / Drainage scheme");
  assert.equal(section.comparisons[0].cards[0].income.display, "100");
  for (const comparison of section.comparisons) for (const card of comparison.cards) {
    assert.equal(card.spending.display, "-");
    assert.equal(card.percentage, undefined);
  }
});

test("year timelines retain each scheme, chronological periods, amounts, coverage and missing states", () => {
  const table = {
    ...base, id: "kshetra-panchayat-form-4", cat: "Government Schemes", title: "Schemes", unit: "₹",
    cols: ["2025-26 used", "2024-25 received", "2024-25 used", "2025-26 received", "2026-27 received", "2026-27 used"],
    columnKeys: ["2025-26.used", "2024-25.received", "2024-25.used", "2025-26.received", "2026-27.received", "2026-27.used"],
    rows: ["MGNREGA", "Housing"],
    data: [["0", "100000 [2/2]", "125000 [2/2]", "200000", "Not reported", "-"], Array(6).fill("Not reported")],
  };
  const before = structuredClone(table);
  const comparisons = buildSections([table])[0].comparisons;
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.match(html, /aria-label="Annual comparisons"/);
  assert.equal((html.match(/<header[^>]*style="background:color-mix\(in srgb, #c2410c 18%, #fffaf0\);border-color:color-mix\(in srgb, #c2410c 30%, #fffaf0\)"/g) ?? []).length, comparisons.length);
  const lists = [...html.matchAll(/<ol aria-label="([^"]+) by year"[^>]*>([\s\S]*?)<\/ol>/g)];
  assert.deepEqual(lists.map((match) => match[1]), ["MGNREGA", "Housing"]);
  for (const [index, comparison] of comparisons.entries()) {
    const points = [...lists[index][2].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((match) => match[1]);
    assert.equal(points.length, comparison.cards.length);
    for (const [year, card] of comparison.cards.entries()) {
      assert.ok(points[year].includes(`>${card.period}</h4>`));
      for (const kind of ["income", "spending"]) {
        assert.ok(points[year].includes(formatFactValue(card[kind].display, comparison[kind].unit, "Government Schemes")));
      }
    }
  }
  assert.match(lists[0][2], /125\.0%/);
  assert.match(lists[0][2], />0\.0%/);
  assert.match(lists[0][2], /\[2\/2\]/);
  assert.match(lists[1][2], /Not reported|Unavailable/);
  assert.equal((html.match(/Both received and used amounts must be reported for this year\./g) ?? []).length, 1);
  assert.deepEqual(table, before);

  const single = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [base], theme: { heading: "" } }));
  assert.match(single, /<header[^>]*style="background:color-mix\(in srgb, #c2410c 18%, #fffaf0\);border-color:color-mix\(in srgb, #c2410c 30%, #fffaf0\)"/);
  assert.match(single, /<ol aria-label="Income by year"/);
  for (const period of base.cols) assert.ok(single.includes(`>${period}</h4>`));
  assert.match(single, />0<\/p>/);
  assert.match(single, /Not reported/);
  assert.match(single, /\[2\/3\]/);
  const empty = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [{ ...base, data: [["-", "-", "-"]] }], theme: { heading: "" } }));
  for (const period of base.cols) assert.ok(empty.includes(`>${period}</h4>`));
  assert.match(empty, /No reported numeric values. Missing periods are not zero./);
});

test("Gram Panchayat scheme total cards are hidden without removing source totals or individual schemes", () => {
  const form = schemas.find((entry) => entry.id === "gram-panchayat").forms.find((entry) => entry.formNo === 5);
  const source = formTable("gram-panchayat", form);
  source.data = source.rows.map(() => source.cols.map(() => "100000"));
  const [table] = compactTables("gram-panchayat", [source]);
  const total = "Grand total (1 to 12)";
  const before = structuredClone(table);
  for (const pdf of [false, true]) {
    const { metrics, sourceMetrics } = buildPresentation([table], {}, pdf);
    assert.ok(sourceMetrics.some((metric) => metric.label === total));
    assert.ok(metrics.every((metric) => metric.label !== total));
    assert.ok(metrics.some((metric) => metric.label === "MGNREGA"));
  }
  const comparisons = buildSections([table])[0].comparisons;
  assert.ok(comparisons.every((group) => group.title !== total));
  assert.ok(comparisons.some((group) => group.title === "MGNREGA"));
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.doesNotMatch(html, /Grand total \(1 to 12\)/);
  assert.match(html, /MGNREGA/);
  assert.match(factsheetWorkbook([table]), /Grand total \(1 to 12\)/);
  assert.deepEqual(table, before);
  const block = { ...table, id: "kshetra-panchayat-form-4" };
  assert.ok(buildPresentation([block]).metrics.some((metric) => metric.label === total));
});

test("individual urban factsheets hide scheme totals and staff but retain financial and population totals and source rows", async () => {
  const { tables, level } = await loadFactsheetFormat(FACTSHEET_FORMATS.find((format) => format.id === "nagar-nikay-urban"));
  const demo = demoTables(tables);
  const sections = buildSections(demo);
  assert.ok(sections.every((section) => section.category !== "Human Resources"));
  assert.ok(factsheetSections(demo, level.theme).every((section) => section.cat !== "Human Resources"));
  const [finance] = sections.find((section) => section.category === "Income & Spending").comparisons;
  assert.equal(finance.cards.length, 5);
  assert.ok(finance.cards.every((card) => card.percentage > 0));
  assert.ok(sections.find((section) => section.category === "Demography & Profile").groups.flatMap((group) => group.cards).some((card) => card.label === "Population 2011" && card.total));
  for (const pdf of [false, true]) {
    const presentation = buildPresentation(demo, {}, pdf);
    assert.ok(presentation.metrics.every((metric) => metric.category !== "Human Resources"));
    assert.ok(presentation.metrics.filter((metric) => metric.category === "Government Schemes").every((metric) => !/^(?:grand total|total)\b/i.test(metric.label)));
    assert.ok(presentation.sourceMetrics.some((metric) => metric.category === "Government Schemes" && metric.label === "Grand total"));
  }
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: demo, theme: level.theme }));
  assert.doesNotMatch(html, /Staff and administration|Staffing|Grand total|>Total \(\d+\)</);
  assert.doesNotMatch(html, /Unavailable|>None<|Both received and used amounts must be reported/);
  assert.match(html, /Demo scheme 1|Population 2011|Annual income and spending/);
  const xml = factsheetWorkbook(tables);
  assert.match(xml, /Grand total|Total \(1\)|Staffing/);
  assert.ok(tables.some((table) => table.id === "nagar-nikay-form-11"));
  const district = await loadFactsheetFormat(FACTSHEET_FORMATS.find((format) => format.id === "district-urban"));
  assert.ok(buildSections(district.tables).some((section) => section.category === "Human Resources"), "District urban staffing is unchanged");
});

test("grant cards use reported received/used totals instead of adding totals to their components", () => {
  const table = {
    ...base, id: "kshetra-panchayat-form-5", cat: "Grants (SFC / CFC)", title: "State Finance Commission grants", unit: "₹",
    cols: ["2024-25 received", "2024-25 used", "2025-26 received", "2025-26 used"],
    columnKeys: ["2024-25.received", "2024-25.used", "2025-26.received", "2025-26.used"],
    rows: ["PHC operation", "Other works - item 1", "Other works - item 2", "Grand total"],
    contexts: ["Works", "Other works / (i)", "Other works / (ii)", "Total"],
    data: [["50", "30", "0", "0"], ["20", "10", "0", "0"], ["30", "20", "0", "0"], ["100", "60", "0", "1"]],
  };
  const central = { ...table, id: "kshetra-panchayat-form-6", title: "Central Finance Commission grants", unit: "₹ thousand" };
  const [section] = buildSections([table, central]);
  assert.equal(section.yearTables.length, 0);
  assert.equal(section.comparisons.length, 2);
  for (const comparison of section.comparisons) {
    assert.equal(comparison.kind, "grants");
    assert.equal(comparison.cards[0].income.display, "100");
    assert.equal(comparison.cards[0].spending.display, "60");
    assert.deepEqual(comparison.cards.map((card) => card.percentage), [60, undefined]);
    assert.match(comparison.cards[1].unavailableReason, /positive received/i);
  }
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table, central], theme: { heading: "" } }));
  assert.match(html, /Used as % of received/);
  assert.match(html, /60\.0%/);
  assert.match(html, /<ul aria-label="Received sources"/);
  assert.match(html, /<ul aria-label="Used heads"/);
  assert.equal((html.match(/>Others total<\/li>/g) ?? []).length, 4);
  assert.doesNotMatch(html, /indicators reported/);
  assert.doesNotMatch(html, /Other works - item|<table\b/);
  assert.doesNotMatch(html, /Used ÷ received|Received:|Used:/);
});

test("standalone financial percentages are absent from factsheets and coverage, while card percentages remain", () => {
  const percentages = { ...base, id: "ratios", cat: "Key Percentages", title: "Key financial percentages", unit: "%", rows: ["Own-source share"], data: [["42", "42", "42"]] };
  const income = { ...base, data: [["100", "100", "100"]] };
  const spending = { ...income, id: "gram-panchayat-form-4", cat: "Expenditure & Utilisation", data: [["60", "60", "60"]] };
  const tables = [percentages, income, spending];
  const presentation = buildPresentation(tables);
  assert.ok(presentation.metrics.every((metric) => metric.category !== "Key Percentages"));
  assert.ok(presentation.panels.every((panel) => panel.category !== "Key Percentages"));
  assert.ok(buildPresentation(tables, {}, true).panels.every((panel) => panel.category !== "Key Percentages"));
  assert.ok(factsheetSections(tables, { heading: "" }).every((section) => section.cat !== "Key Percentages"));
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables, theme: { heading: "" } }));
  assert.doesNotMatch(html, /Key financial percentages|Own-source share/);
  assert.match(html, /60\.0%/);
  const { FactsheetFormatsBrowser } = loadTs("src/features/factsheets/components/factsheet-formats-browser.tsx");
  assert.doesNotMatch(renderToStaticMarkup(createElement(FactsheetFormatsBrowser)), /Key financial percentages/);
});

test("row-based grants prefer expenditure totals and otherwise sum complete spending leaves, never balances", () => {
  const grant = {
    ...base, id: "gram-panchayat-form-10", cat: "Grants (SFC / CFC)", title: "State Finance Commission grants",
    rows: ["Amount received", "CC road", "Drain repair", "Handpump repair", "Roads subtotal", "Balance"], contexts: ["प्राप्त धनराशि", "व्यय / Roads", "व्यय / Drains", "व्यय / Handpumps", "व्यय", "अवशेष"],
    data: [["100", "100", "100"], ["20", "20", "0"], ["10", "Not reported", "0"], ["30", "30", "0"], ["999", "999", "999"], ["40", "40", "100"]],
  };
  const [comparison] = buildSections([grant])[0].comparisons;
  assert.deepEqual(comparison.cards.map((card) => card.percentage), [60, undefined, 0]);
  assert.equal(comparison.cards[0].spending.display, "60");
  const checked = { ...grant, id: "gram-panchayat-form-11", rows: [...grant.rows, "योग (2)"], contexts: [...grant.contexts, "API check: totalExpenditure"], data: [...grant.data, ["75", "80", "0"]] };
  assert.deepEqual(buildSections([checked])[0].comparisons[0].cards.map((card) => card.percentage), [75, 80, 0]);
  const others = { ...grant, rows: ["Amount received", "Other (i)", "Other (ii)"], contexts: ["प्राप्त धनराशि", "व्यय / Other / (i)", "व्यय / Other / (ii)"], data: [["100", "100", "100"], ["20", "20", "0"], ["30", "30", "0"]] };
  assert.deepEqual(buildSections([others])[0].comparisons[0].cards.map((card) => card.percentage), [50, 50, 0]);
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [others], theme: { heading: "" } }));
  assert.match(html, /<ul aria-label="Received sources"/);
  assert.match(html, /<ul aria-label="Used heads"/);
  assert.match(html, />Others total<\/li>/);
  assert.doesNotMatch(html, />Other \([iv]+\)<\/li>|Balance|subtotal/);
});

test("factsheet displays and workbooks retain monetary source values and units", () => {
  for (const [value, unit] of [["1,25,00,000", "₹"], ["12,500", "₹ thousand"], ["125", "₹ lakh"], ["1.25", "₹ Cr."]]) {
    assert.equal(formatFactValue(`${value} [2/3]`, unit), `${value} [2/3]`);
  }
  assert.equal(formatFactValue("1", "₹"), "1");
  assert.equal(formatFactValue("-12500000", "₹"), "-12500000");
  assert.equal(formatFactValue("0", "₹"), "0");
  assert.equal(formatFactValue("Not reported [1/2]", "₹"), "Not reported [1/2]");
  assert.equal(formatFactValue("Unavailable", "₹ lakh"), "Unavailable");
  assert.equal(formatFactValue("125", "Number"), "125");
  assert.equal(formatFactValue("125", "%"), "125%");
  const table = { ...base, unit: "₹", rows: ["Grand total", ["People", "Number"], ["Share", "%"]], data: [["12500000", "-", "-"], ["125", "-", "-"], ["25", "-", "-"]] };
  const original = structuredClone(table);
  const summaryHtml = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.match(summaryHtml, /₹/);
  assert.match(summaryHtml, />12500000</);
  assert.doesNotMatch(summaryHtml, /₹ Cr\.|₹ thousand|₹ lakh/);
  const formHtml = renderToStaticMarkup(createElement(FactTable, { t: table, theme: { heading: "" } }));
  assert.match(formHtml, /₹/);
  assert.match(formHtml, />12500000</);
  assert.doesNotMatch(formHtml, /₹ Cr\.|₹ lakh|₹ thousand|indicators reported/);
  const xml = factsheetWorkbook([table]);
  assert.match(xml, /<Data ss:Type="Number">12500000<\/Data>/);
  assert.match(xml, /<Data ss:Type="Number">125<\/Data>/);
  assert.match(xml, /<Data ss:Type="Number">25<\/Data>/);
  assert.deepEqual(table, original);
});

test("monetary timelines keep source units while calculating percentages across units", () => {
  for (const [value, unit] of [["1,25,00,000", "₹"], ["12,500", "₹ thousand"], ["125", "₹ lakh"], ["1.25", "₹ Cr."]]) {
    const income = { ...base, unit, data: [[`${value} [2/2]`, "0", "Not reported [1/2]"]] };
    const spending = { ...base, id: "gram-panchayat-form-4", cat: "Expenditure & Utilisation", title: "Expenditure", unit: "₹", data: [["6250000 [2/2]", "0", "-"]] };
    const before = structuredClone([income, spending]);
    const single = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [income], theme: { heading: "" } }));
    const comparison = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [income, spending], theme: { heading: "" } }));
    for (const html of [single, comparison]) {
      assert.ok(html.includes(unit));
      assert.ok(html.includes(`${value} [2/2]`));
      assert.match(html, />0</);
      assert.match(html, /Not reported \[1\/2\]/);
      assert.doesNotMatch(html, /NaN|Infinity/);
      assert.match(html, /lucide-calendar-days/);
    }
    assert.match(comparison, />6250000 \[2\/2\]</);
    assert.match(comparison, />50\.0%</);
    for (const tone of ["bg-emerald-100/80", "bg-orange-100/80", "bg-violet-100/80"]) assert.ok(comparison.includes(tone));
    assert.equal(buildSections([income, spending])[0].comparisons[0].cards[0].percentage, 50);
    assert.deepEqual([income, spending], before);
  }
  assert.equal(formatFactValue("-1250000", "₹"), "-1250000");
  assert.equal(formatFactValue("1234567.89", "₹"), "1234567.89");
  assert.equal(formatFactValue("Not reported [1/2]", "₹"), "Not reported [1/2]");
  assert.equal(formatFactValue("123", "Number"), "123");
  assert.equal(formatFactValue("12.5", "%"), "12.5%");
  const count = { ...base, unit: "Number", data: [["123", "0", "-"]] };
  const countHtml = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [count], theme: { heading: "" } }));
  assert.match(countHtml, />123<\/p>/);
  assert.match(countHtml, /Number/);
  assert.doesNotMatch(countHtml, /₹ lakh/);
});

test("mixed-unit yearly fields retain their reported values without guessed column units", () => {
  const table = {
    ...base, id: "gram-panchayat-form-7", cat: "Human Resources", title: "Staffing", unit: "Mixed units",
    cols: ["Sanctioned", "Working", "Salary"], columnKeys: ["2024-25.sanctioned", "2024-25.working", "2024-25.salary"],
    data: [["200", "150", "12500000"]],
  };
  const metrics = buildPresentation([table]).metrics;
  assert.deepEqual(metrics.map((metric) => metric.unit), ["Mixed units", "Mixed units", "Mixed units"]);
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.match(html, />12500000<\/td>/);
  assert.match(html, />200<\/td>/);
  assert.match(html, />150<\/td>/);
  const fullHtml = renderToStaticMarkup(createElement(FactTable, { t: table, theme: { heading: "" } }));
  assert.match(fullHtml, />12500000<\/td>/);
  const xml = factsheetWorkbook([table]);
  assert.match(xml, /Mixed units/);
  assert.match(xml, /<Data ss:Type="Number">12500000<\/Data>/);
  assert.match(xml, /<Data ss:Type="Number">200<\/Data>/);
  assert.match(xml, /<Data ss:Type="Number">150<\/Data>/);
});

test("Government schemes retain source amounts in cards and workbooks without changing ratios", () => {
  const table = {
    ...base, id: "kshetra-panchayat-form-4", cat: "Government Schemes", title: "Schemes", unit: "₹",
    cols: ["Received", "Used"], columnKeys: ["2024-25.received", "2024-25.used"],
    rows: ["MGNREGA"], data: [["1234567", "765432"]],
  };
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.match(html, /₹/);
  assert.match(html, />1234567</);
  assert.match(html, />765432</);
  assert.doesNotMatch(html, /₹ Cr\.|₹ lakh/);
  const card = buildSections([table])[0].comparisons[0].cards[0];
  assert.equal(card.percentage, 765432 / 1234567 * 100);
  const xml = factsheetWorkbook([table]);
  assert.match(xml, /₹/);
  assert.match(xml, /<Data ss:Type="Number">1234567<\/Data>/);
  assert.match(xml, /<Data ss:Type="Number">765432<\/Data>/);
  assert.equal(table.data[0][0], "1234567");
});

test("source form headings remain bilingual and deduplicated after curation and across reporting scopes", async () => {
  const format = FACTSHEET_FORMATS.find((format) => format.id === "block-rural");
  const { tables } = await loadFactsheetFormat(format);
  const finance = tables.filter((table) => ["Revenue & Receipts", "Expenditure & Utilisation"].includes(table.cat));
  const heading = categoryHeading("Income & Spending", [...finance, ...finance]);
  for (const table of finance) {
    assert.ok(heading.includes(table.formHeading.en));
    assert.ok(heading.includes(table.formHeading.hi));
    assert.equal(heading.split(table.formHeading.hi).length - 1, 1);
  }
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: finance, theme: { heading: "" } }));
  for (const table of finance) assert.ok(html.includes(table.formHeading.hi));
  assert.doesNotMatch(html, /Income and spending|आय एवं व्यय/);
});

test("all factsheet category headings and filters use original form titles instead of generic labels", async () => {
  for (const format of FACTSHEET_FORMATS) {
    const { tables, level } = await loadFactsheetFormat(format);
    const html = renderToStaticMarkup(createElement(CatFilter, { tables, sections: factsheetSections(tables, level.theme), theme: level.theme }));
    const headings = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((match) => match[1]).join("");
    const categories = buildSections(tables).flatMap((section) => section.categories);
    const grantHeadings = new Set(tables.filter((table) => table.cat === "Grants (SFC / CFC)").map((table) => table.formHeading?.hi).filter(Boolean));
    const combinedGrants = grantHeadings.size > 1;
    for (const heading of new Set(tables.filter((table) => categories.includes(table.cat) && !(combinedGrants && table.cat === "Grants (SFC / CFC)")).map((table) => table.formHeading?.hi).filter(Boolean))) {
      assert.ok(headings.includes(heading), `${format.id}: ${heading}`);
    }
    if (combinedGrants) assert.match(headings, /State and Central Finance Commission grants/);
    assert.doesNotMatch(html, /Population and basic details|जनसंख्या एवं सामान्य सूचना|Income and spending/);
    assert.match(headings, /rounded-full/);
  }
});

test("language selection uses source form titles and card labels without changing values in any format", async () => {
  for (const format of FACTSHEET_FORMATS) {
    const { tables: blank, level } = await loadFactsheetFormat(format);
    const tables = demoTables(blank);
    const render = (language) => renderToStaticMarkup(createElement(FactsheetLanguageProvider, { language, tables },
      createElement(CatFilter, { tables, theme: level.theme, sections: factsheetSections(tables, level.theme) })));
    const english = render("en"), hindi = render("hi");
    const profile = tables.find((table) => table.cat === "Demography & Profile");
    assert.ok(english.includes(profile.formHeading.en), format.id);
    assert.ok(!english.includes(profile.formHeading.hi), format.id);
    assert.ok(hindi.includes(profile.formHeading.hi), format.id);
    assert.ok(!hindi.includes(profile.formHeading.en), format.id);
    assert.match(english, /Annual/);
    assert.doesNotMatch(english, /Yearly|yearly/);
    assert.match(hindi, /पुरुष|कुल जनसंख्या/);
    assert.doesNotMatch(hindi, />Male<|>Female<|>Income<|>Spending</);
    const values = (html) => [...html.matchAll(/<(?:dd|p)\b[^>]*>([\d,.]+)<\/(?:dd|p)>/g)].map((match) => match[1]);
    assert.ok(values(english).length > 0, format.id);
    assert.deepEqual(values(hindi), values(english), format.id);
    const xmlEn = factsheetWorkbook(tables, {}, "", "en"), xmlHi = factsheetWorkbook(tables, {}, "", "hi");
    const numbers = (xml) => [...xml.matchAll(/ss:Type="Number">([^<]+)</g)].map((match) => match[1]);
    assert.deepEqual(numbers(xmlHi), numbers(xmlEn), format.id);
    assert.ok(xmlHi.includes(profile.formHeading.hi), format.id);
    assert.ok(!xmlEn.includes(profile.formHeading.hi), format.id);
    assert.match(xmlHi, />सूचक</);
    assert.match(xmlEn, />Indicator</);
  }
});

test("known source sections translate to English while Hindi retains original source wording", async () => {
  const form = schemas.find((entry) => entry.id === "gram-panchayat").forms[0];
  const render = (language) => renderToStaticMarkup(createElement(PrapatraFormTable, { form, language, entityId: "gram-panchayat", mode: "schema", showDownloads: false }));
  assert.match(render("en"), /Education infrastructure \(number\)/);
  assert.ok(render("hi").includes("शिक्षणअवस्थापना (संख्या)"));
  const control = renderToStaticMarkup(createElement(FactsheetLanguageSwitch, { language: "hi", onChange() {} }));
  assert.match(control, /<input(?=[^>]*type="radio")(?=[^>]*value="hi")(?=[^>]*checked)[^>]*>/);
});

test("PDF exports select one form language and keep all formats readable with Hindi fonts", async () => {
  const drawn = [];
  const event = ["preProcessText", function (payload) { drawn.push(payload.text.flat().join(" ")); }];
  jsPDF.API.events.push(event);
  try {
    for (const format of FACTSHEET_FORMATS) {
      const { tables: blank, level } = await loadFactsheetFormat(format);
      const tables = demoTables(blank);
      const profile = tables.find((table) => table.cat === "Demography & Profile");
      const compact = (value) => value.replace(/\s+/g, "");
      for (const language of ["en", "hi"]) {
        drawn.length = 0;
        const doc = createSummaryPdf({ title: format.documentTitle, levelLabel: level.label, levelSlug: level.slug, view: format.view, tables, counts: {}, fonts, language });
        const text = compact(drawn.join(" "));
        assert.ok(text.includes(compact(profile.formHeading[language])), `${format.id} ${language}`);
        assert.ok(!text.includes(compact(profile.formHeading[language === "en" ? "hi" : "en"])), `${format.id} ${language}`);
        assert.ok(doc.getNumberOfPages() > 0, `${format.id} ${language}`);
      }
    }
  } finally {
    jsPDF.API.events.splice(jsPDF.API.events.indexOf(event), 1);
  }
});

test("Reports formats and every summary PDF use rounded icon-led cards", async () => {
  const { FactsheetFormatsBrowser } = loadTs("src/features/factsheets/components/factsheet-formats-browser.tsx");
  const html = renderToStaticMarkup(createElement(FactsheetFormatsBrowser));
  assert.equal((html.match(/rounded-\[24px\]/g) ?? []).length, 4);
  assert.equal((html.match(/<h2\b/g) ?? []).length, 4);
  for (const tint of ["from-rose-200/25", "from-lime-200/30", "from-sky-200/25", "from-violet-200/25"]) {
    assert.ok(html.includes(tint), `format cards should include ${tint}`);
  }

  const roundedRects = [];
  const originalRoundedRect = new jsPDF().roundedRect;
  jsPDF.API.roundedRect = function (...args) {
    roundedRects.push(args);
    return originalRoundedRect.apply(this, args);
  };
  try {
    for (const format of FACTSHEET_FORMATS) {
      const { level, tables } = await loadFactsheetFormat(format);
      const firstCall = roundedRects.length;
      createSummaryPdf({
        title: format.documentTitle,
        levelLabel: level.label,
        levelSlug: level.slug,
        view: format.view,
        tables: demoTables(tables),
        counts: {},
        fonts,
      });
      const calls = roundedRects.slice(firstCall);
      assert.ok(calls.some((args) => args[2] > 50 && args[4] === 4 && args[5] === 4), `${format.id}: rounded cards`);
      assert.ok(calls.some((args) => args[2] === 7 && args[3] === 7 && args[4] === 2.5 && args[5] === 2.5), `${format.id}: icon badges`);
    }
  } finally {
    delete jsPDF.API.roundedRect;
  }
});

test("Other items become one total per source group without mixing units, sections or incomplete cohorts", () => {
  const table = {
    ...base, id: "other-items", cat: "Government Schemes",
    rows: ["Other scheme - item 1", "Other scheme - item 2", "MGNREGA"],
    contexts: ["Schemes / (i)", "Schemes / (ii)", "Schemes"],
    data: [["10", "0", "10 [1/2]"], ["20", "Not reported", "20 [1/2]"], ["50", "50", "50"]],
  };
  const metrics = buildPresentation([table]).metrics;
  assert.deepEqual(metrics.map((metric) => metric.label), ["Other schemes total", "MGNREGA"]);
  assert.deepEqual(metrics[0].observations.map((item) => item.value), [30, undefined, undefined]);
  assert.match(metrics[0].observations[1].display, /incomplete/i);
  assert.match(metrics[0].observations[2].display, /coverage/i);
  assert.equal(table.rows.length, 3, "Source forms and full-data exports remain unchanged");
  const explicit = { ...table, rows: [...table.rows, "Total other scheme"], contexts: [...table.contexts, "Total"], data: [...table.data, ["25", "0", "30 [1/2]"]] };
  assert.deepEqual(buildPresentation([explicit]).metrics.map((metric) => metric.label), ["MGNREGA", "Other schemes total"]);
  assert.equal(buildPresentation([explicit]).metrics.at(-1).observations[0].value, 25);
  const complete = { ...table, data: [["0 [2/2]", "0", "0"], ["20 [2/2]", "0", "0"], ["50", "50", "50"]] };
  assert.equal(buildPresentation([complete]).metrics[0].observations[0].display, "20 [2/2]");
  const separate = { ...table, rows: [["Other (i)", "₹"], ["Other (ii)", "₹ thousand"], ["Other (iii)", "₹"]], contexts: ["A / (i)", "A / (ii)", "B / (iii)"] };
  assert.equal(buildPresentation([separate]).metrics.length, 3);
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.match(html, /Other schemes total/);
  assert.doesNotMatch(html, /Other scheme - item/);
});

test("Block SFC work items become separate totals in previews and PDF data, retaining source export rows", () => {
  const form = schemas.find((entry) => entry.id === "kshetra-panchayat").forms.find((entry) => entry.formNo === 5);
  const source = formTable("kshetra-panchayat", form);
  source.data = source.rows.map((_, row) => source.cols.map((__, column) => String((row + 1) * 100 + column)));
  const [table] = compactTables("kshetra-panchayat", [source]);
  const families = ["PDS marketing godown supervision", "Multi-Gram Panchayat works"];
  for (const pdf of [false, true]) {
    const { metrics, sourceMetrics, panels } = buildPresentation([table], {}, pdf);
    for (const family of families) {
      const sourceRows = table.rows.flatMap((row, index) => row[0].startsWith(`${family} - item`) ? [index] : []);
      assert.equal(sourceRows.length, 2);
      for (const dimension of ["received", "used"]) {
        const total = metrics.find((metric) => metric.label === `${family} total` && metric.dimension === dimension);
        assert.ok(total);
        assert.ok(panels.some((panel) => panel.metrics.includes(total)));
        for (const item of total.observations) {
          const column = table.columnKeys.indexOf(`${item.period}.${dimension}`);
          assert.equal(item.value, sourceRows.reduce((sum, row) => sum + Number(table.data[row][column]), 0));
        }
      }
      assert.equal(sourceMetrics.filter((metric) => metric.label.startsWith(`${family} - item`)).length, 4);
    }
    assert.ok(metrics.every((metric) => !families.some((family) => metric.label.startsWith(`${family} - item`))));
  }
  const [comparison] = buildSections([table])[0].comparisons;
  for (const family of families) {
    assert.ok(comparison.income.includes.includes(`${family} total`));
    assert.ok(comparison.spending.includes.includes(`${family} total`));
  }
  const grandTotal = table.rows.findIndex((row) => row[0] === "Grand total");
  assert.equal(comparison.cards[0].income.display, table.data[grandTotal][0]);
  assert.equal(comparison.cards[0].spending.display, table.data[grandTotal][1]);
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  const xml = factsheetWorkbook([table]);
  for (const family of families) {
    assert.equal(html.split(`>${family} total</li>`).length - 1, 2);
    assert.ok(xml.includes(`${family} - item 1`));
    assert.ok(xml.includes(`${family} - item 2`));
  }
  assert.doesNotMatch(html, /(?:PDS marketing godown supervision|Multi-Gram Panchayat works) - item/);
});

test("named work totals preserve explicit totals, missing components and separate reporting groups", () => {
  const family = "PDS marketing godown supervision";
  const table = {
    ...base, cat: "Grants (SFC / CFC)", rows: [`${family} - item 1`, `${family} - item 2`],
    contexts: ["Works / (i)", "Works / (ii)"],
    data: [["0", "10", "10 [1/2]"], ["0", "Not reported", "20 [1/2]"]],
  };
  const [metric] = buildPresentation([table]).metrics;
  assert.equal(metric.label, `${family} total`);
  assert.deepEqual(metric.observations.map((item) => item.value), [0, undefined, undefined]);
  assert.match(metric.observations[1].display, /incomplete components/);
  assert.match(metric.observations[2].display, /coverage/);
  const explicit = { ...table, rows: [...table.rows, `${family} total`], contexts: [...table.contexts, "Works"], data: [...table.data, ["5", "6", "7"]] };
  assert.deepEqual(buildPresentation([explicit]).metrics[0].observations.map((item) => item.value), [5, 6, 7]);
  const separate = { ...table, rows: [[table.rows[0], "₹"], [table.rows[1], "₹ thousand"], [table.rows[1], "₹"]], contexts: ["A / (i)", "A / (ii)", "B / (ii)"], data: [...table.data, ["100", "100", "100"]] };
  assert.equal(buildPresentation([separate]).metrics.length, 3);
});

test("annual presentation retains extra years, zero, gaps and separate reporting coverage", () => {
  const [table] = compactTables("gram-panchayat", [base]);
  assert.deepEqual(table.columnKeys.slice(-3), ["2024-25", "2025-26", "2026-27"]);
  const summary = buildPresentation([table]);
  const metric = summary.metrics[0];
  assert.equal(metric.observations.find((item) => item.period === "2024-25").value, 0);
  assert.equal(metric.observations.find((item) => item.period === "2025-26").value, undefined);
  assert.equal(metric.observations.at(-1).value, 123456.78);
  assert.equal(metric.observations.at(-1).coverage, "2/3");
  assert.equal(summary.represented, 3); // Missing selected source rows remain explicit indicators.
  assert.equal(observation("—", "snapshot").state, "not-applicable");
  assert.equal(observation("Unavailable [0/3]", "snapshot").state, "unavailable");
});

test("grouped staffing dimensions and date snapshots never mix units or invent annual values", () => {
  const summary = buildPresentation([{
    ...base, id: "staff", unit: "Number", rows: ["Total"], cols: ["2024-25 working", "2024-25 salary"],
    columnKeys: ["2024-25.working", "2024-25.salary"], data: [["5", "100"]],
  }, { ...base, id: "profile", cols: ["31 March 2025"], columnKeys: ["2025-03-31"], data: [["25"]] }]);
  assert.equal(summary.metrics.length, 3);
  assert.equal(summary.metrics[0].dimension, "working");
  assert.equal(summary.metrics[1].dimension, "salary");
  assert.equal(summary.metrics[2].annual, false);
  assert.deepEqual(summary.panels.at(-1).years, []);
});

test("urban expenditure accepts extra source-context years and ratios align by key", () => {
  const [table] = compactTables("nagar-nikay", [{ ...base, id: "nagar-nikay-form-7", cols: ["Total"], columnKeys: ["total"], rows: ["Grand total (1 to 8)", "Grand total (1 to 8)"], contexts: ["2024-25", "2025-26"], data: [["10"], ["20"]] }]);
  assert.equal(table.data[0].at(-1), "20");
  const item = (label, values) => ({ label, labelHi: label, head: "", subHead: null, values });
  const tables = calculatedTables("kshetra-panchayat", [
    { formNo: 2, unit: "INR", columns: [{ key: "2024-25", label: "2024-25" }], items: [item("Grand total", { "2024-25": 100 })] },
    { formNo: 3, unit: "INR", columns: [{ key: "2025-26", label: "2025-26" }], items: [item("Grand total", { "2025-26": 80 })] },
  ]);
  assert.ok(tables[0].columnKeys.includes("2025-26"));
  assert.ok(tables[0].data[0].every((value) => value === "Unavailable"));
});

test("District Urban summary compares all returned body types instead of repeating full tables", () => {
  const types = ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Unclassified"];
  const summary = buildPresentation(types.map((type) => ({ ...base, id: `${type}-income`, title: `${type} / Income` })), {}, true);
  assert.equal(summary.panels.length, 1);
  assert.equal(summary.panels[0].metrics.length, 4);
  assert.ok(summary.panels[0].metrics[3].label.startsWith("Unclassified:"));
});

test("full factsheet exposes every indicator and mixes bars, trends, tables and valid composition charts", () => {
  const income = { ...base, title: "Income and funds received", rows: ["Grand total", "SFC devolution", "Grant under Central FC", "Other tax", "Additional source"], data: [["100", "100", "100"], ["20", "20", "20"], ["30", "30", "30"], ["10", "10", "10"], ["5", "5", "5"]] };
  const spending = { ...base, id: "spending", cat: "Expenditure & Utilisation", title: "Spending", rows: ["Total"], data: [["50", "70", "80"]] };
  const snapshot = { ...base, id: "profile", cols: ["Census 2011"], columnKeys: ["value"], rows: ["Population"], data: [["50"]] };
  const presentation = buildPresentation([income, spending, snapshot]);
  assert.equal(presentation.represented, presentation.total);
  assert.deepEqual(new Set(presentation.panels.map((panel) => panel.kind)), new Set(["line", "bar", "donut", "table"]));
  const pie = presentation.panels.find((panel) => panel.kind === "donut");
  assert.equal(pie.metrics.reduce((sum, metric) => sum + metric.observations[0].value, 0), 100);
  assert.equal(pie.metrics.at(-1).observations[0].value, 50);
  const incomplete = { ...income, data: income.data.map((row) => row.map((value) => `${value} [2/3]`)) };
  assert.ok(buildPresentation([incomplete]).panels.every((panel) => panel.kind !== "donut"), "Partial reporting cohorts must not invent a valid composition");
  const doc = createSummaryPdf({ title: "Mixed charts", levelLabel: "GP", levelSlug: "gram-panchayat", tables: [income, spending, snapshot], counts: {}, fonts });
  assert.ok(doc.getNumberOfPages() <= 4);
});

test("XLS workbook lists every indicator row with typed numbers, coverage comments and escaped text", () => {
  const table = { ...base, title: "Income & funds", rows: ["Grand total", "SFC <funds>"], data: [["0", "Not reported", "1,23,456.78 [2/3]"], ["5", "-", "Not loaded"]] };
  const xml = factsheetWorkbook([table, { ...table }], {}, "Lucknow");
  assert.equal(xml.match(/<Worksheet /g).length, 2);
  assert.match(xml, /ss:Name="Income &amp; funds"/);
  assert.match(xml, /ss:Name="Income &amp; funds 2"/);
  assert.match(xml, /<Data ss:Type="Number">123456.78<\/Data><Comment><Data>Reported by 2\/3 bodies/);
  assert.match(xml, /₹/);
  assert.match(xml, /SFC &lt;funds&gt;/);
  assert.equal(xml.match(/<Row>/g).length, 8);
});

test("numbers become cards, yearly numbers become tables with change, Yes / No answers become year tables", () => {
  const form1 = {
    id: "gram-panchayat-form-1", title: "Basic details", cat: "Demography & Profile", src: "Form 1", unit: "Mixed units", cols: ["Information"], columnKeys: ["value"],
    rows: [["Female", "Number"], ["Male", "Number"], ["Total", "Number"], ["Audit completed – 2020-21", "Yes / No"], ["Audit completed – 2021-22", "Yes / No"], ["Audit completed – 2022-23", "Yes / No"]],
    contexts: [...Array(3).fill("वर्ष 2011 की जनगणना के अनुसार पंचायत की जनसंख्या / कुल जनसंख्या"), ...Array(3).fill("Audit")], data: [["40"], ["60"], ["100"], ["Yes"], ["No"], ["-"]],
  };
  const tables = [...compactTables("gram-panchayat", [form1]), { ...base, rows: ["Grand total"], cols: ["2023-24", "2024-25"], columnKeys: ["2023-24", "2024-25"], data: [["100", "125"]] }];
  assert.equal(tables.find((table) => table.id.endsWith("-audit")).cat, "Demography & Profile");
  const sections = buildSections(tables);
  const profile = sections.find((section) => section.category === "Demography & Profile");
  const cards = profile.groups.flatMap((group) => group.cards);
  assert.deepEqual(cards.map((card) => [card.label, card.display, card.total, card.population]), [["Total population", "100", true, { male: "60", female: "40", maleShare: 60, femaleShare: 40 }]]);
  assert.equal(profile.yearTables.length, 0);
  assert.equal(profile.answerTables.length, 1);
  assert.ok(sections.every((section) => section.category !== "Audit & Governance"));

  const income = sections.find((section) => section.category === "Revenue & Receipts");
  assert.equal(income.groups.length, 0);
  assert.deepEqual(income.yearTables[0].rows[0].cells.map((cell) => cell.change?.text), [undefined, "25.0%"]);
  assert.equal(income.yearTables[0].totalOnly, true);
  assert.equal(income.yearTables[0].rows.length, 1);
  assert.equal(income.yearTables[0].rows[0].cells[1].change.up, true);

  const audit = profile.answerTables[0];
  assert.deepEqual(audit.rows[0].cells.filter((cell) => ["2020-21", "2021-22", "2022-23"].includes(cell.period)).map((cell) => cell.answer), ["yes", "no", "missing"]);
});

test("population, SC and ST share one three-card group wherever sex breakdowns are supplied", async () => {
  for (const id of ["block-rural", "gram-panchayat-rural", "nagar-nikay-urban", "district-urban"]) {
    const { tables, level } = await loadFactsheetFormat(FACTSHEET_FORMATS.find((format) => format.id === id));
    const demo = demoTables(tables);
    const population = buildSections(demo).find((section) => section.category === "Demography & Profile");
    const groups = population.groups.filter((group) => group.cards.some((card) => card.population));
    assert.equal(groups.length, id === "district-urban" ? 3 : 1, id);
    for (const group of groups) {
      const cards = group.cards.slice(0, 3);
      assert.equal(cards.length, 3);
      assert.match(cards[0].label, /population/i);
      assert.match(cards[1].label, /Scheduled Castes?|SC population/i);
      assert.match(cards[2].label, /Scheduled Tribes?|ST population/i);
      for (const card of cards) {
        assert.ok(card.population, `${id}: ${card.label}`);
        const value = (display) => Number(display.replace(/,/g, ""));
        assert.equal(value(card.display), value(card.population.male) + value(card.population.female), `${id}: ${card.label}`);
        assert.equal(card.population.maleShare, value(card.population.male) / value(card.display) * 100);
        assert.equal(card.population.femaleShare, value(card.population.female) / value(card.display) * 100);
      }
    }
    const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: demo, theme: level.theme }));
    assert.doesNotMatch(html, /<h4[^>]*>[^<]*population: (Male|Female)/i);
    for (const label of ["Total", "Male", "Female"]) {
      assert.match(html, new RegExp(`<dt[^>]*><svg[^>]*aria-hidden="true"[^>]*>[\\s\\S]*?<\\/svg>${label}<\\/dt>`));
    }
  }
  const rural = await loadFactsheetFormat(FACTSHEET_FORMATS.find((format) => format.id === "district-rural"));
  const cards = buildSections(demoTables(rural.tables)).find((section) => section.category === "Demography & Profile").groups.flatMap((group) => group.cards);
  assert.ok(cards.some((card) => card.population), "The documented district profile supplies sex columns");
});

test("combined population cards preserve missing totals, zero, source periods and reporting coverage", () => {
  const table = {
    ...base, id: "nagar-nikay-form-1", cat: "Demography & Profile", title: "Population", unit: "Number",
    cols: ["Male", "Female", "Total", "Information"], columnKeys: ["male", "female", "total", "value"],
    rows: ["Population 2011", "Scheduled Caste population", "Scheduled Tribe population"],
    contexts: ["Population 2011", "Population 2011", "Population 2011"],
    data: [["0 [1/2]", "Not reported", "12 [1/2]", "—"], ["3", "4", "Not reported", "—"], ["0", "0", "0", "—"]],
  };
  const [group] = buildSections([table])[0].groups;
  assert.equal(group.cards.length, 3);
  assert.deepEqual(group.cards[0].population, { male: "0 [1/2]", female: "Not reported" });
  assert.equal(group.cards[0].display, "12 [1/2]");
  assert.match(group.cards[0].period, /2011/);
  assert.equal(group.cards[1].display, "Not reported", "A missing total must not be calculated from the sex counts");
  assert.equal(group.cards[2].display, "0");
  assert.deepEqual(group.cards[2].population, { male: "0", female: "0" });
  const extra = { ...table, data: [["0", "1", "1", "99"], ...table.data.slice(1)] };
  assert.ok(buildSections([extra])[0].groups[0].cards.some((card) => card.display === "99"), "Additional supplied snapshot values must not disappear");
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.match(html, /12 \[1\/2\]|Not reported/);
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test("population shares use positive reported totals and matching complete coverage without inventing ratios", () => {
  const table = {
    ...base, id: "nagar-nikay-form-1", cat: "Demography & Profile", title: "Population", unit: "Number",
    cols: ["Male", "Female", "Total"], columnKeys: ["male", "female", "total"],
    rows: ["Population 2011", "SC population", "ST population", "Slums population", "Missing population", "Zero population", "Invalid population", "Empty cohort population"],
    data: [["0", "10", "10"], ["2 [2/2]", "8 [2/2]", "10 [2/2]"], ["2 [1/2]", "8 [1/2]", "10 [1/2]"], ["2 [1/1]", "8 [2/2]", "10 [2/2]"], ["2", "8", "Not reported"], ["0", "0", "0"], ["-1", "11", "10"], ["2 [0/0]", "8 [0/0]", "10 [0/0]"]],
  };
  const cards = buildSections([table])[0].groups[0].cards;
  assert.deepEqual(cards.map((card) => [card.population.maleShare, card.population.femaleShare]), [
    [0, 100], [20, 80], [undefined, undefined], [undefined, 80], [undefined, undefined], [undefined, undefined], [undefined, undefined], [undefined, undefined],
  ]);
  const periods = { ...table, rows: [table.rows[0]], cols: ["Male (2011)", "Female (2021)", "Total (2011)"], data: [["2", "8", "10"]] };
  const [periodCard] = buildSections([periods])[0].groups[0].cards;
  assert.equal(periodCard.population.maleShare, 20);
  assert.equal(periodCard.population.femaleShare, undefined);
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.match(html, />0% of total<\/span><\/dd>/);
  assert.match(html, />20% of total<\/span><\/dd>/);
  assert.match(html, /Share unavailable/);
  assert.doesNotMatch(html, /NaN|Infinity/);
  const fractional = { ...table, rows: [table.rows[0]], data: [["1", "2", "3"]] };
  const fractionalHtml = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [fractional], theme: { heading: "" } }));
  assert.match(fractionalHtml, />33% of total<\/span><\/dd>/);
  assert.match(fractionalHtml, />67% of total<\/span><\/dd>/);
  assert.doesNotMatch(fractionalHtml, /\d+\.\d+% of total/);
  assert.ok(Math.abs(buildSections([fractional])[0].groups[0].cards[0].population.maleShare - 100 / 3) < 1e-10);
});

test("XLS preview tables keep a single title and status without repeating source headings", () => {
  const table = { ...base, title: "Income and funds received", src: "Source form heading", sourceLabel: "Source form badge", note: "Coverage warning" };
  const render = (t, preview) => renderToStaticMarkup(createElement(FactTable, { t, preview, theme: { heading: "", card: "from-sky-100 to-white" } }));
  for (const t of [table, { ...table, sourceLabel: undefined }]) {
    const html = render(t, true);
    assert.equal((html.match(/<h3\b[^>]*>Income and funds received<\/h3>/g) ?? []).length, 1);
    assert.doesNotMatch(html, /Source form heading|Source form badge/);
    for (const label of ["Department indicators", "Grand total", "2024-25", "Not reported", "Coverage warning", "₹"]) assert.ok(html.includes(label), label);
  }
  assert.match(render(table, false), /Source form badge/);
  assert.match(render({ ...table, sourceLabel: undefined }, false), /Source form heading/);
});

test("numeric snapshot subgroups share a compact grid without losing headings or individual counts", async () => {
  const escape = (text) => renderToStaticMarkup(createElement("span", null, text)).slice(6, -7);
  const countCards = (html) => [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)].map((match) => match[1]).filter((markup) => !/<table\b/.test(markup));
  for (const id of ["gram-panchayat-rural", "nagar-nikay-urban", "district-rural"]) {
    const { tables, level } = await loadFactsheetFormat(FACTSHEET_FORMATS.find((format) => format.id === id));
    const demo = demoTables(tables);
    const before = structuredClone(demo);
    const profile = buildSections(demo).find((section) => section.category === "Demography & Profile");
    const expected = profile.groups.filter((group) => !group.population);
    const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: demo, theme: level.theme }));
    const grid = html.split('aria-label="Counts by source section"')[1].split("</section>")[0];
    const articles = countCards(grid);
    assert.equal(articles.length, expected.length, id);
    if (id === "gram-panchayat-rural") {
      const small = grid.split('aria-label="Compact count sections"')[1].split('aria-label="Detailed count sections"')[0];
      const large = grid.split('aria-label="Detailed count sections"')[1];
      assert.equal(countCards(small).length + countCards(large).length, expected.length);
      for (const group of expected) assert.ok((group.cards.length > 2 ? large : small).includes(`>${escape(group.title)}</h3>`));
    }
    for (const group of expected) {
      const article = articles.find((markup) => markup.includes(`>${escape(group.title)}</h3>`));
      assert.ok(article, `${id}: ${group.title}`);
      for (const card of group.cards) {
        assert.ok(article.includes(`>${escape(card.label)}</span></dt>`), card.label);
        assert.ok(article.includes(`>${escape(formatFactValue(card.display, card.unit))}</dd>`), card.display);
        if (card.unit !== "Number") assert.ok(article.includes(card.unit), card.unit);
        if (card.period) assert.ok(article.includes(escape(card.period)), card.period);
      }
    }
    assert.deepEqual(demo, before);
  }
});

test("compact snapshot cards retain units, zero, coverage and source periods", () => {
  const table = {
    ...base, id: "nagar-nikay-form-1", cat: "Demography & Profile", title: "Basic details", unit: "Number",
    cols: ["As on 31 March 2025"], columnKeys: ["value"],
    rows: [["Wards", "Number"], ["Area", "sq km"]], contexts: ["Ward count", "Area"],
    data: [["0 [2/3]"], ["12.5"]],
  };
  const html = renderToStaticMarkup(createElement(FactsheetSummary, { tables: [table], theme: { heading: "" } }));
  assert.match(html, /aria-label="Counts by source section"/);
  assert.match(html, />0 \[2\/3\]<\/dd>/);
  assert.match(html, />12\.5<\/dd>/);
  assert.match(html, /sq km/);
  assert.match(html, /As on 31 March 2025/);
});

test("audit rows keep their yearly Yes / No answers for year-column forms", () => {
  const years = ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25"];
  const audit = compactTables("nagar-nikay", [{
    id: "nagar-nikay-form-1", title: "Form 1", cat: "Demography & Profile", src: "", unit: "Mixed units", cols: ["Total", ...years], columnKeys: ["total", ...years],
    rows: [["Years audited", "Yes / No"]], data: [["-", "Yes", "Yes", "No", "-", "-"]],
  }]).find((table) => table.id.endsWith("-audit"));
  assert.deepEqual(audit.data[0], ["Yes", "Yes", "No", "-", "-"]);
  assert.equal(audit.cols.length, 5);
  assert.deepEqual(audit.rows[0], ["Accounts audited", "Yes / No"]);
});

test("all factsheet formats include audit tables under population and basic details", async () => {
  for (const format of FACTSHEET_FORMATS) {
    const { tables } = await loadFactsheetFormat(format);
    const audits = tables.filter((table) => table.id.endsWith("-audit"));
    if (format.id === "gram-panchayat-rural") {
      assert.equal(audits.length, 0, "The documented Gram Panchayat example does not include audit rows");
      continue;
    }
    assert.ok(audits.length > 0, format.id);
    assert.ok(audits.every((table) => table.cat === "Demography & Profile"), format.id);
    const sections = buildSections(tables);
    const profile = sections.find((section) => section.category === "Demography & Profile");
    assert.ok(profile.answerTables.length > 0, format.id);
    assert.ok(sections.every((section) => section.category !== "Audit & Governance"), format.id);
    const pdfPresentation = buildPresentation(tables, {}, true);
    for (const audit of audits) {
      const metrics = pdfPresentation.metrics.filter((metric) => metric.id.startsWith(`${audit.id}:`));
      assert.ok(metrics.length > 0, `${format.id}: ${audit.id}`);
      assert.ok(metrics.every((metric) => metric.category === "Demography & Profile"), format.id);
    }
  }
});

test("factsheets drop liabilities, assets and dues forms and staffing keeps only salary", () => {
  const keys = ["openingArrears", "totalDemand"];
  const dropped = [["gram-panchayat", 8], ["gram-panchayat", 9], ["gram-panchayat", 12], ["jila-panchayat", 8], ["jila-panchayat", 9], ["nagar-nikay", 13], ["nagar-nikay", 16]];
  for (const [type, formNo] of dropped) {
    assert.deepEqual(compactTables(type, [{ id: `${type}-form-${formNo}`, title: `Form ${formNo}`, cat: "Dues", src: "", unit: "₹", cols: keys, columnKeys: keys, rows: [["Total", "₹"]], data: [["1", "2"]] }]), []);
  }

  const staffing = compactTables("jila-panchayat", [{
    id: "jila-panchayat-form-7", title: "Form 7", cat: "Human Resources", src: "", unit: "Mixed units", cols: ["a", "b", "c"], columnKeys: ["2024-25.sanctioned", "2024-25.working", "2024-25.salary"],
    rows: ["Grand total"], data: [["1", "2", "3"]],
  }]);
  assert.deepEqual(staffing[0].columnKeys.filter((key) => key.startsWith("2024-25")), ["2024-25.salary"]);
});

test("percentages never mix Forms 3 and 4", () => {
  const item = (label, values) => ({ label, labelHi: label, head: "", subHead: null, values });
  const forms = [
    { formNo: 3, unit: "INR", columns: [{ key: "2024-25" }], items: [item("Grand total", { "2024-25": 100 }), item("SFC devolution", { "2024-25": 20 })] },
    { formNo: 4, unit: "INR", columns: [{ key: "2024-25" }], items: [item("Grand total", { "2024-25": 50 }), item("Total (Capital expenditure)", { "2024-25": 10 })] },
  ];
  const ratios = compactTables("gram-panchayat", calculatedTables("gram-panchayat", forms)).filter((table) => table.id.endsWith("-calculated"));
  assert.deepEqual(ratios.map((table) => [table.id, table.cat]), [["gram-panchayat-form-3-calculated", "Key Percentages"], ["gram-panchayat-form-4-calculated", "Key Percentages"]]);
  assert.ok(ratios.flatMap((table) => table.rows).every((row) => row[0] !== "Expenditure / receipts (%)"));
});

test("district Yes tallies are shown as Yes and No counts", () => {
  assert.deepEqual(parseAnswer("Yes 3/5 reported [5/10]"), { answer: "yes", yes: 3, total: 5 });
  assert.deepEqual(parseAnswer("No"), { answer: "no" });
  assert.equal(parseAnswer("12"), undefined);
});

test("chart scale includes negative values and percentages greater than 100", () => {
  const panel = buildPresentation([{ ...base, data: [["-5", "0", "150"]] }]).panels[0];
  const geometry = chartGeometry(panel);
  assert.ok(geometry.low < -5);
  assert.ok(geometry.high > 150);
  assert.ok(geometry.y(150) < geometry.y(0));
});

test("all seven summary PDFs keep A4 portrait and paginate all source indicators with real fonts", async () => {
  let expanded = false;
  for (const format of FACTSHEET_FORMATS) {
    const { level, tables } = await loadFactsheetFormat(format);
    for (const populated of [false, true]) {
      const inputs = populated ? tables.map((table) => ({ ...table, data: table.rows.map((_, row) => table.cols.map((__, column) => column === 2 ? "Not reported" : `${(row + 1) * 1234 + column} [2/3]`)) })) : tables;
      const doc = createSummaryPdf({ title: "Example / ग्राम पंचायत", levelLabel: level.label, levelSlug: level.slug, view: format.view, tables: inputs, counts: {}, fonts });
      expanded ||= doc.getNumberOfPages() > 4;
      assert.ok(doc.getNumberOfPages() >= 1);
      assert.ok(Math.abs(doc.internal.pageSize.getWidth() - 210) < 0.1);
      assert.match(doc.output(), /\/FontFile2/);
    }
  }
  assert.ok(expanded, "Long bilingual factsheets must expand rather than omit indicators or clip content");
});

test("PDFs retain financial breakdown figures but keep source references out of printed content", () => {
  const table = { ...base, src: "INTERNAL_REFERENCE_TOKEN", rows: ["Grand total", "SFC funds", "Property tax"], data: [["100", "110", "120"], ["80", "90", "100"], ["20", "20", "20"]] };
  const drawn = [];
  const event = ["preProcessText", function (payload) { drawn.push(payload.text.flat().join(" ")); }];
  jsPDF.API.events.push(event);
  try {
    const doc = createSummaryPdf({ title: "Financial details", levelLabel: "GP", levelSlug: "gram-panchayat", tables: [table], fonts });
    const text = drawn.join(" ");
    for (const label of table.rows) assert.ok(text.includes(label), label);
    assert.doesNotMatch(text, /INTERNAL_REFERENCE_TOKEN|Source keys and full calculations|Source reference periods/);
    assert.match(doc.output(), /INTERNAL_REFERENCE_TOKEN/);
  } finally {
    jsPDF.API.events.splice(jsPDF.API.events.indexOf(event), 1);
  }
});

test("summary PDF card values align inside their rows without overlapping comparison ratios or repeating table titles", () => {
  const aligned = [];
  const shapes = [];
  const drawn = [];
  const originalRoundedRect = new jsPDF().roundedRect;
  const event = ["preProcessText", (payload) => {
    const text = payload.text.flat().join(" ");
    drawn.push(text);
    if (text.includes("120")) aligned.push({ text, x: payload.x, options: payload.options });
  }];
  jsPDF.API.roundedRect = function (...args) {
    shapes.push(args);
    return originalRoundedRect.apply(this, args);
  };
  jsPDF.API.events.push(event);
  try {
    const income = { ...base, rows: ["Grand total"], data: [["120", "90", "0"]] };
    const spending = { ...base, id: "gram-panchayat-form-4", title: "Spending", cat: "Expenditure & Utilisation", rows: ["Grand total"], data: [["100", "95", "0"]] };
    const staffing = { ...base, id: "staff", title: "Staffing", cat: "Human Resources", unit: "Number", rows: ["Employees"], data: [["120", "90", "0"]] };
    createSummaryPdf({ title: "Alignment test", levelLabel: "GP", levelSlug: "gram-panchayat", tables: [income, spending, staffing], counts: {} });

    assert.ok(aligned.some((call) => call.options?.align === "right" && call.x > 80), `numeric values should be anchored at the row's right edge: ${JSON.stringify(aligned.slice(0, 20))}`);
    const ratioBands = shapes.filter(([, , shapeWidth, shapeHeight]) => shapeWidth > 80 && shapeWidth < 90 && shapeHeight === 8);
    assert.ok(ratioBands.length > 0, "finance comparisons should keep their percentage band");
    for (const [ratioX, ratioY] of ratioBands) {
      const panels = shapes.filter(([x, y, shapeWidth, shapeHeight]) =>
        (Math.abs(y + shapeHeight + 2 - ratioY) < 0.01)
        && (Math.abs(x - ratioX) < 0.01 || (x > ratioX + 40 && x < ratioX + 50))
        && shapeWidth > 35 && shapeWidth < 50 && shapeHeight >= 17);
      assert.equal(panels.length, 2, "both amount panels should end before the percentage band");
    }

    const audit = {
      ...base,
      id: "audit",
      title: "Audit status",
      cat: "Audit & Governance",
      unit: "Yes / No",
      rows: [["Accounts audited", "Yes / No"]],
      data: [["Yes", "No", "Yes"]],
    };
    createSummaryPdf({ title: "Audit test", levelLabel: "GP", levelSlug: "gram-panchayat", tables: [audit], counts: {} });
    const rendered = drawn.join(" ");
    assert.equal(rendered.match(/Audit status/g)?.length, 1, "the table title should appear once, not again in each card");
  } finally {
    jsPDF.API.events.splice(jsPDF.API.events.indexOf(event), 1);
    delete jsPDF.API.roundedRect;
  }
});

test("PDFs include every scheme, source headings and source-unit amounts inside readable page bounds", () => {
  const form = schemas.find((type) => type.id === "kshetra-panchayat").forms.find((form) => form.formNo === 4);
  const table = {
    ...base, id: "kshetra-panchayat-form-4", cat: "Government Schemes", title: "Schemes", unit: "₹",
    formHeading: { en: form.title, hi: form.titleHi },
    rows: Array.from({ length: 25 }, (_, index) => `Scheme ${index + 1}`),
    data: Array.from({ length: 25 }, () => ["1234567", "765432", "0"]),
  };
  const drawn = [];
  const event = ["preProcessText", function (payload) {
    drawn.push({ text: payload.text.flat().join(" "), y: payload.y });
  }];
  jsPDF.API.events.push(event);
  try {
    const doc = createSummaryPdf({ title: "Schemes", levelLabel: "Block", levelSlug: "block", tables: [table], counts: {}, fonts });
    assert.ok(doc.getNumberOfPages() > 1);
    const text = drawn.map((item) => item.text).join(" ");
    const compact = (value) => value.replace(/\s+/g, "");
    for (const title of [form.title, form.titleHi]) assert.ok(compact(text).includes(compact(title)), title);
    for (const name of table.rows) assert.ok(text.includes(name), name);
    assert.match(text, /0 INR/);
    assert.doesNotMatch(text, /INR\s+Cr\.|INR\s+lakh/);
    assert.ok(drawn.every((item) => item.y >= 10 && item.y <= 291), "PDF text must remain inside A4 margins");
    const presentation = buildPresentation([table], {}, true);
    assert.equal(presentation.represented, presentation.total);
  } finally {
    jsPDF.API.events.splice(jsPDF.API.events.indexOf(event), 1);
  }
});

test("urban demo PDFs label illustrative figures on every page and omit hidden scheme totals and staff", async () => {
  const { tables, level } = await loadFactsheetFormat(FACTSHEET_FORMATS.find((format) => format.id === "nagar-nikay-urban"));
  const drawn = [];
  const event = ["preProcessText", function (payload) {
    drawn.push(payload.text.flat().join(" "));
  }];
  jsPDF.API.events.push(event);
  try {
    const doc = createSummaryPdf({ title: "Urban demo", levelLabel: level.label, levelSlug: level.slug, tables: demoTables(tables), counts: {}, fonts });
    const text = drawn.join(" ");
    assert.equal(drawn.filter((line) => line.startsWith("Demo data: illustrative only, not reported figures")).length, doc.getNumberOfPages());
    assert.doesNotMatch(text, /Reported submissions only|Staffing|Grand total -|Total \([1-4]\)/);
    assert.match(text, /Demo scheme 1/);
  } finally {
    jsPDF.API.events.splice(jsPDF.API.events.indexOf(event), 1);
  }
});
