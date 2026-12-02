import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadTs, root } from "./helpers/load-ts.mjs";

const { buildPresentation, observation, chartGeometry } = loadTs("src/features/factsheets/presentation.ts");
const { compactTables, calculatedTables } = loadTs("src/features/factsheets/indicators.ts");
const { buildSections, parseAnswer } = loadTs("src/features/factsheets/summary-model.ts");
const { createSummaryPdf } = loadTs("src/features/factsheets/pdf/summary-pdf.ts");
const { FACTSHEET_FORMATS } = loadTs("src/features/factsheets/formats.ts");
const { factsheetWorkbook } = loadTs("src/features/factsheets/xls.ts");
const { loadFactsheetFormat } = loadTs("src/features/factsheets/templates.ts");
const fonts = {
  regular: fs.readFileSync(path.join(root, "public/fonts/Hind-Regular.ttf")).toString("base64"),
  bold: fs.readFileSync(path.join(root, "public/fonts/Hind-Bold.ttf")).toString("base64"),
};
const base = { id: "gram-panchayat-form-3", title: "Income", cat: "Revenue & Receipts", src: "Form 3", unit: "₹ lakh", cols: ["2024-25", "2025-26", "2026-27"], columnKeys: ["2024-25", "2025-26", "2026-27"], rows: ["Grand total"], data: [["0", "Not reported", "1,23,456.78 [2/3]"]] };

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
  assert.equal(tables.find((table) => table.id.endsWith("-audit")).cat, "Audit & Governance");
  const sections = buildSections(tables);
  const profile = sections.find((section) => section.category === "Demography & Profile");
  const cards = profile.groups.flatMap((group) => group.cards);
  assert.deepEqual(cards.map((card) => [card.label, card.display, card.total, card.ring?.pct]), [["Total population", "100", true, undefined], ["Female", "40", false, 40], ["Male", "60", false, 60]]);
  assert.equal(profile.yearTables.length + profile.answerTables.length, 0);

  const income = sections.find((section) => section.category === "Revenue & Receipts");
  assert.equal(income.groups.length, 0);
  assert.deepEqual(income.yearTables[0].rows[0].cells.map((cell) => cell.change?.text), [undefined, "25.0%"]);
  assert.equal(income.yearTables[0].totalOnly, true);
  assert.equal(income.yearTables[0].rows.length, 1);
  assert.equal(income.yearTables[0].rows[0].cells[1].change.up, true);

  const audit = sections.find((section) => section.category === "Audit & Governance").answerTables[0];
  assert.deepEqual(audit.rows[0].cells.filter((cell) => ["2020-21", "2021-22", "2022-23"].includes(cell.period)).map((cell) => cell.answer), ["yes", "no", "missing"]);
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

test("all seven summary PDFs keep A4 portrait and a hard four-page cap with real fonts", async () => {
  for (const format of FACTSHEET_FORMATS) {
    const { level, tables } = await loadFactsheetFormat(format);
    for (const populated of [false, true]) {
      const inputs = populated ? tables.map((table) => ({ ...table, data: table.rows.map((_, row) => table.cols.map((__, column) => column === 2 ? "Not reported" : `${(row + 1) * 1234 + column} [2/3]`)) })) : tables;
      const doc = createSummaryPdf({ title: "Example / ग्राम पंचायत", levelLabel: level.label, levelSlug: level.slug, view: format.view, tables: inputs, counts: {}, fonts });
      assert.ok(doc.getNumberOfPages() <= 4, `${format.id} ${populated}`);
      assert.ok(doc.getNumberOfPages() >= 1);
      assert.ok(Math.abs(doc.internal.pageSize.getWidth() - 210) < 0.1);
      assert.match(doc.output(), /\/FontFile2/);
    }
  }
});
