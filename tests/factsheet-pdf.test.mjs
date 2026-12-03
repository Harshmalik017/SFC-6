import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { root, loadTs } from "./helpers/load-ts.mjs";
import { jsPDF } from "jspdf";
import { create as createFont } from "fontkit";

const { createFactsheetPdf } = loadTs("src/features/factsheets/pdf/factsheet-pdf.ts");
const { getLevel, resolve } = loadTs("src/features/factsheets/model.ts");
const { bodyTables, aggregateTables } = loadTs("src/features/factsheets/indicators.ts");
const { installIndicText } = loadTs("src/features/factsheets/pdf/pdf-indic-text.ts");
const { FACTSHEET_FORMATS } = loadTs("src/features/factsheets/formats.ts");
const { loadLevel, loadFactsheetFormat } = loadTs("src/features/factsheets/templates.ts");
const fonts = {
  regular: fs.readFileSync(path.join(root, "public/fonts/Hind-Regular.ttf")).toString("base64"),
  bold: fs.readFileSync(path.join(root, "public/fonts/Hind-Bold.ttf")).toString("base64"),
};

function capturePdf(options) {
  const drawn = [];
  const event = ["preProcessText", function (payload) {
    drawn.push({ text: payload.text.flat().join(" "), y: payload.y, page: this.internal.getCurrentPageInfo().pageNumber, font: this.getFont().fontName });
  }];
  jsPDF.API.events.push(event);
  try {
    return { doc: createFactsheetPdf(options), drawn };
  } finally {
    jsPDF.API.events.splice(jsPDF.API.events.indexOf(event), 1);
  }
}

test("full factsheet PDF retains values, calculations and portrait pagination without UI controls", () => {
  const level = getLevel("state");
  const tables = [...resolve(level, "rural").tables, {
    id: "profile", title: "Profile", cat: "Demography & Profile", src: "", unit: "Number", cols: ["2024-25"],
    rows: ["Total population (persons)", ["Female share (%)", "%", "Female population", "Total population"]],
  }];
  const { doc, drawn } = capturePdf({
    title: "Lucknow", levelLabel: level.label, levelSlug: level.slug, view: "rural", tables,
    counts: { "Total population (persons)": "0", "__data-status": "Data loaded", "__data-note": "private screen note" },
  });
  const output = doc.output();
  assert.ok(output.startsWith("%PDF-"));
  const text = drawn.map((item) => item.text).join("\n");
  assert.match(text, /Calculation details/);
  assert.match(text, /Numerator: Female population/);
  assert.match(text, /Denominator: Total population/);
  assert.doesNotMatch(output, /\/Subtype \/Text/);
  const calculationCount = tables.flatMap((table) => table.rows).filter((row) => Array.isArray(row) && row[2] && row[3]).length;
  assert.equal(drawn.filter((item) => item.text.startsWith("Numerator:")).length, calculationCount);
  assert.equal(drawn.filter((item) => item.text.startsWith("Denominator:")).length, calculationCount);
  assert.doesNotMatch(output, /Analytical demonstration|not an official government document/);
  assert.ok(drawn.some((item) => item.text === "0"));
  for (const table of tables) assert.ok(text.includes(table.title), table.title);
  assert.doesNotMatch(text, /Select Block|Filter by category|Data loaded|Awaiting|private screen note/);
  assert.ok(doc.getNumberOfPages() > 1);
  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page);
    assert.ok(Math.abs(doc.internal.pageSize.getWidth() - 210) < 0.1);
    assert.ok(Math.abs(doc.internal.pageSize.getHeight() - 297) < 0.1);
    assert.ok(drawn.some((item) => item.page === page && item.text === "Rural"));
    assert.ok(drawn.some((item) => item.page === page && item.text === `${page} / ${doc.getNumberOfPages()}`));
  }
});

test("long multi-page tables repeat titles and keep urban labels and content inside page bounds", () => {
  const title = "A long local body name that needs to wrap onto another line";
  const { doc, drawn } = capturePdf({
    title, levelLabel: "Nagar Nikay", levelSlug: "nagar-nikay", view: "rural", counts: {},
    tables: [{
      id: "long", title: "Population and ward profile", cat: "Demography & Profile", src: "",
      unit: "Number", cols: ["As on 31 Mar 2025"],
      rows: Array.from({ length: 75 }, (_, index) => `Ward ${index + 1} - a long indicator that wraps across multiple lines in the exported factsheet`),
    }],
  });

  const pages = doc.getNumberOfPages();
  assert.ok(pages > 2);
  for (let page = 1; page <= pages; page++) {
    const items = drawn.filter((item) => item.page === page);
    assert.ok(items.some((item) => item.text.includes("Population and ward profile")));
    assert.ok(items.some((item) => item.text === "Urban"));
    assert.ok(items.every((item) => item.y >= 10 && item.y <= 288.1), `Text outside page ${page}`);
  }
  assert.ok(drawn.some((item) => item.text.includes("Ward 75")));
});

test("PDF money values and units use crore while counts and percentages keep their source interpretation", () => {
  const table = {
    id: "currency", title: "Amounts", cat: "Human Resources", src: "", unit: "Mixed units", cols: ["2024-25"],
    rows: [["Rupees", "₹"], ["Thousands", "₹ thousand"], ["Lakhs", "₹ lakh"], ["People", "Number"], ["Share", "%"]],
    data: [["12500000"], ["12500"], ["125"], ["125"], ["25"]],
  };
  const { drawn } = capturePdf({ title: "Currency", levelLabel: "GP", levelSlug: "gram-panchayat", counts: {}, tables: [table] });
  assert.equal(drawn.filter((item) => item.text === "1.25").length, 3);
  assert.equal(drawn.filter((item) => item.text === "INR  Cr.").length, 3);
  assert.ok(drawn.some((item) => item.text === "125"));
  assert.ok(drawn.some((item) => item.text === "25%"));
  const mixed = {
    ...table, cols: ["Count", "Working", "Salary", "Count", "Salary"],
    columnKeys: ["2020-21.sanctioned", "2020-21.working", "2020-21.salary", "2024-25.sanctioned", "2024-25.salary"],
    rows: ["Total"], data: [["200", "150", "12500000", "200", "12500000"]],
  };
  const result = capturePdf({ title: "Mixed columns", levelLabel: "GP", levelSlug: "gram-panchayat", counts: {}, tables: [mixed] });
  assert.equal(result.drawn.filter((item) => item.text === "1.25").length, 2, "Column units must survive wide-table panel splitting");
  assert.ok(result.drawn.some((item) => item.text === "200"));
});

test("shared department limitations survive rural and urban PDF exports in plain language", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(root, "tests/fixtures/prapatra-contract.json"), "utf8"));
  for (const type of ["gram-panchayat", "nagar-nikay"]) {
    const category = catalog.find((entry) => entry.id === type);
    const body = { entity: { entityId: "test", entityType: type, name: "Test", district: "Test" }, forms: category.forms };
    const tables = type === "nagar-nikay"
      ? aggregateTables(type, [body], 1, "Nagar Nikay").tables
      : bodyTables({ ...body, forms: [] }, category.forms);
    const { drawn } = capturePdf({ title: "Test", levelLabel: category.label, levelSlug: type, tables, counts: {}, fonts });
    const strings = drawn.map((item) => item.text).join(" ").replace(/\s+/g, " ");
    assert.match(strings, type === "nagar-nikay" ? /Brackets \[n\/total\] show how many eligible local bodies/ : /Department information is unavailable for this form/);
    assert.doesNotMatch(strings, /API-listed|API-returned|schemas|submission values have been substituted/);
    assert.ok(drawn.every((item) => item.y >= 10 && item.y <= 288.1), `${type}: notes outside A4 bounds`);
  }
});

test("all 49 API forms export with bilingual context, all wide columns and visible calculation cards", () => {
    const catalog = JSON.parse(fs.readFileSync(path.join(root, "tests/fixtures/prapatra-contract.json"), "utf8"));
    for (const category of catalog) {
      const tables = bodyTables({
        entity: { entityId: category.id, entityType: category.id, name: "Test", district: "Test" }, forms: category.forms,
      });
      const { doc, drawn } = capturePdf({ title: "Test", levelLabel: category.label, levelSlug: category.id, tables, counts: {}, fonts });
      const strings = drawn.map((item) => item.text).join("\n");
      const compact = (value) => value.replace(/\s/g, "").replace(/[–—−]/g, "-");
      for (const table of tables) {
        assert.ok(compact(strings).includes(compact(table.title)), `${category.id}: ${table.title}`);
        for (const column of table.cols) assert.ok(compact(strings).includes(compact(column)), `${category.id}: column ${column}`);
      }
      assert.ok(strings.includes(category.forms[0].items[0].head), "Bilingual source context must be retained");
      assert.ok(drawn.every((item) => item.y >= 10 && item.y <= 288.1), `${category.id}: text outside A4 bounds`);
      assert.match(doc.output(), /\/FontFile2/);
    }
});

test("embedded heading fonts contain actual English and Hindi glyphs and retain percentage symbols", () => {
    const { doc, drawn } = capturePdf({
      title: "English heading", levelLabel: "Zila Panchayat", levelSlug: "jila-panchayat", counts: {}, fonts,
      tables: [{
        id: "percent", title: "Capital expenditure share", cat: "Expenditure & Utilisation", src: "",
        unit: "%", cols: ["2024-25"], rows: [["Capital share (%)", "%"]], data: [["25"]],
      }],
    });
    for (const style of ["normal", "bold"]) {
      const metadata = doc.getFont("Hind", style).metadata;
      for (const char of "SFC English 0123456789%ग्राम") {
        assert.ok(metadata.characterToGlyph(char.codePointAt(0)) > 0, `Missing ${char} in ${style} PDF font`);
      }
    }
    assert.ok(drawn.some((item) => item.text === "English heading" && item.font === "Hind"));
    assert.ok(drawn.some((item) => item.text === "Capital expenditure share" && item.font === "Hind"));
    assert.ok(drawn.some((item) => item.text === "25%"));
});

test("unavailable-data format export contains forms but never the website API error or retry banner", async () => {
    const level = await loadLevel("nagar-nikay", "urban");
    const { drawn } = capturePdf({ title: "Example", levelLabel: level.label, levelSlug: level.slug, tables: level.tables, counts: {} });
    const strings = drawn.map((item) => item.text).join("\n");
    assert.match(strings, /Form 11/);
    assert.ok(drawn.some((item) => item.text === "-"));
    assert.match(strings, /Nagar Nikay \(Form 1\)/);
    assert.match(strings.replace(/\s+/g, " "), /information is unavailable for that period/);
    assert.doesNotMatch(strings, /Not loaded|SFC Prapatra API \/|API token|No demo data|Retry department API|Format only|Awaiting/);
});

test("State finance never substitutes matching location-master body counts", () => {
    const level = getLevel("state");
    const tables = resolve(level, "urban").tables.filter((table) => table.cat !== "Demography & Profile");
    const { drawn } = capturePdf({ title: "Uttar Pradesh", levelLabel: level.label, levelSlug: level.slug, view: "urban", tables, counts: { "Nagar Nigam": "987654321" } });
    const strings = drawn.map((item) => item.text).join("\n");
    assert.doesNotMatch(strings, /987654321/);
    assert.ok(drawn.some((item) => item.text === "-"));
});

test("Hindi PDF text uses shaped glyph outlines and matching widths, with a searchable text layer", () => {
    const doc = new jsPDF();
    doc.addFileToVFS("Hind-Regular.ttf", fonts.regular);
    doc.addFont("Hind-Regular.ttf", "Hind", "normal");
    doc.setFont("Hind", "normal");
    doc.setFontSize(12);
    installIndicText(doc, fonts);
    const paths = [];
    const originalPath = doc.path.bind(doc);
    doc.path = (commands) => { paths.push(commands); return originalPath(commands); };
    const font = createFont(fs.readFileSync(path.join(root, "public/fonts/Hind-Regular.ttf")));
    for (const word of ["वर्ष", "वित्तीय", "क्षेत्र", "प्राप्तियाँ"]) {
      const start = paths.length;
      const run = font.layout(word);
      doc.text(word, 20, 30);
      assert.equal(paths.length - start, run.glyphs.filter((glyph) => glyph.path.commands.length).length, word);
      const expectedWidth = run.advanceWidth / font.unitsPerEm * doc.getFontSize() / doc.internal.scaleFactor;
      assert.ok(Math.abs(doc.getTextWidth(word) - expectedWidth) < 0.001, word);
    }
    assert.match(doc.output(), /3 Tr/);
    const wrapped = doc.splitTextToSize("वर्ष वित्तीय क्षेत्र प्राप्तियाँ", 20);
    assert.equal(wrapped.join(" "), "वर्ष वित्तीय क्षेत्र प्राप्तियाँ");
    assert.ok(wrapped.every((line) => doc.getTextWidth(line) <= 20));
});

test("seven downloadable formats retain live table definitions without sample data", async () => {
    assert.deepEqual(FACTSHEET_FORMATS.map(({ id }) => id), [
      "state-rural", "state-urban", "district-rural", "district-urban",
      "block-rural", "gram-panchayat-rural", "nagar-nikay-urban",
    ]);
    for (const format of FACTSHEET_FORMATS) {
      const { level, tables } = await loadFactsheetFormat(format);
      assert.equal(tables, resolve(level, format.view).tables);
      assert.ok(tables.length > 0, format.id);
      assert.ok(tables.every((table) => !table.data || table.data.flat().every((value) => value === "-" || value === "Not loaded")), format.id);
      assert.ok(tables.some((table) => table.rows.some((row) => Array.isArray(row) && row[1] === "%") || table.unit === "%"), format.id);
      const annual = tables.filter((table) => table.cols.some((column) => column.includes("2020-21")));
      assert.ok(annual.length > 0, format.id);
      assert.ok(annual.every((table) => table.cols.some((column) => column.includes("2024-25"))), format.id);
    }
    const urban = (await loadFactsheetFormat(FACTSHEET_FORMATS.find(({ id }) => id === "district-urban"))).tables;
    for (const group of ["Nagar Nigam", "Nagar Palika Parishad", "Nagar Panchayat", "Unclassified"]) {
      assert.ok(urban.some((table) => table.title.startsWith(`${group} / `)), group);
    }
});
