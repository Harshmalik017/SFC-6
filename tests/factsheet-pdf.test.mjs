import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { jsPDF } from "jspdf";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const cache = new Map();
function loadTs(relativePath) {
  const filename = path.resolve(root, relativePath);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} };
  cache.set(filename, module);
  const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  new Function("require", "module", "exports", output)(
    (specifier) => specifier.startsWith(".")
      ? loadTs(path.relative(root, path.resolve(path.dirname(filename), `${specifier}.ts`)))
      : require(specifier),
    module, module.exports,
  );
  return module.exports;
}

const { createFactsheetPdf } = loadTs("lib/factsheet-pdf.ts");
const { getLevel, resolve } = loadTs("lib/factsheet.ts");

function capturePdf(options) {
  const drawn = [];
  const event = ["preProcessText", function (payload) {
    drawn.push({ text: payload.text.flat().join(" "), y: payload.y, page: this.internal.getCurrentPageInfo().pageNumber });
  }];
  jsPDF.API.events.push(event);
  try {
    return { doc: createFactsheetPdf(options), drawn };
  } finally {
    jsPDF.API.events.splice(jsPDF.API.events.indexOf(event), 1);
  }
}

test("full factsheet PDF retains values, calculations and portrait pagination without UI controls", () => {
  const level = getLevel("district");
  const tables = resolve(level, "rural").tables;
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
    assert.ok(items.some((item) => item.text === "Population and ward profile"));
    assert.ok(items.some((item) => item.text === "Urban"));
    assert.ok(items.every((item) => item.y >= 10 && item.y <= 288.1), `Text outside page ${page}`);
  }
  assert.ok(drawn.some((item) => item.text.includes("Ward 75")));
});
