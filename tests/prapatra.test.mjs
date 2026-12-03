import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { root, loadTs } from "./helpers/load-ts.mjs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { parsePrapatraResponse } = loadTs("src/lib/api/prapatra-types.ts");
const { ENTITY_DOMAINS } = loadTs("src/lib/domain/entity-domain.ts");
const { displayValue, displaySummaryValue, formForDownload, headerColumns, headerGroups, pivotYearRows, sectionRows, tableBlocks } = loadTs("src/lib/domain/prapatra-view.ts");
const { PrapatraFormTable } = loadTs("src/features/reports/components/prapatra-form-table.tsx");
const { analysePrapatraEntity } = loadTs("src/features/reports/quality.ts");

const response = {
  entityType: "gram-panchayat",
  data: [
    {
      entity: {
        entityId: "gp-bareilly-aaspur",
        district: "Bareilly",
        name: "Aaspur",
      },
      forms: [
        {
          formNo: 1,
          titleHi: "सामान्य सूचना",
          title: "General information",
          unit: "MIXED",
          columns: [
            { key: "2020-21.received", labelHi: "प्राप्त", group: "2020-21" },
            { key: "2020-21.used", labelHi: "व्यय", group: "2020-21" },
          ],
          items: [
            {
              head: "Heading",
              subHead: null,
              labelHi: "उपलब्ध",
              label: "Available",
              values: { "2020-21.received": 0, "2020-21.used": null },
            },
            {
              head: "Heading",
              subHead: null,
              labelHi: "लागू नहीं",
              label: "Not applicable",
              values: {},
            },
          ],
        },
      ],
    },
  ],
  page: { pageSize: 25, returned: 1, nextCursor: null },
  generatedAt: "2026-11-03T11:34:00+05:30",
};

test("canonical entity metadata matches department form counts", () => {
  assert.equal(ENTITY_DOMAINS["gram-panchayat"].formCount, 12);
  assert.equal(ENTITY_DOMAINS["kshetra-panchayat"].formCount, 6);
  assert.equal(ENTITY_DOMAINS["jila-panchayat"].formCount, 12);
  assert.equal(ENTITY_DOMAINS["nagar-nikay"].formCount, 19);
});

test("record checks explain missing and repeated fields while preserving zero and not-applicable counts", () => {
  const record = parsePrapatraResponse(response).data[0];
  const quality = analysePrapatraEntity(record, [1]);
  assert.equal(quality.reportedValues, 1);
  assert.equal(quality.missingValues, 1);
  assert.equal(quality.notApplicableValues, 2);
  assert.deepEqual(quality.checks.find((check) => check.id === "missing-values"), {
    id: "missing-values", status: "warning", message: "1 value is missing.",
  });
  const repeated = structuredClone(record);
  repeated.forms[0].columns.push({ ...repeated.forms[0].columns[0] });
  repeated.forms[0].items[0].values.extra = 7;
  const checks = analysePrapatraEntity(repeated, [1]).checks;
  assert.equal(checks.find((check) => check.id === "duplicate-columns").message, "Some form fields are repeated.");
  assert.match(checks.find((check) => check.id === "unexpected-value-keys").message, /1 value does not match the form's fields.*Contact the portal administrator/);
  assert.doesNotMatch(checks.map((check) => check.message).join(" "), /null|column keys|value keys|response/);
});

test("sanitized contract fixture covers all 49 forms and supplied row shapes", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(root, "tests/fixtures/prapatra-contract.json"), "utf8"));
  const forms = catalog.flatMap((category) => category.forms);
  assert.equal(catalog.length, 4);
  assert.deepEqual(
    catalog.map((category) => [category.id, category.forms.length]),
    [
      ["gram-panchayat", 12],
      ["kshetra-panchayat", 6],
      ["jila-panchayat", 12],
      ["nagar-nikay", 19],
    ],
  );
  assert.equal(forms.length, 49);
  assert.equal(forms.reduce((total, form) => total + form.items.length, 0), 907);
  assert.ok(forms.every((form) => form.title && form.titleHi && Array.isArray(form.items)));
  assert.ok(forms.every((form) => Array.isArray(form.columns) && Array.isArray(form.items)));
  assert.ok(forms.every((form) => {
    const renderedKeys = new Set(headerColumns(form, "both").map((column) => column.key));
    return form.items.every((item) => Object.keys(item.values ?? {}).every((key) => renderedKeys.has(key)));
  }));
  for (const category of catalog) {
    const parsed = parsePrapatraResponse({
      entityType: category.id,
      data: [{
        entity: {
          entityId: `sample-${category.id}`,
          district: "Sample",
          name: category.label,
        },
        forms: category.forms,
      }],
      page: { pageSize: 1, returned: 1, nextCursor: null },
      generatedAt: "2026-11-03T11:34:00+05:30",
    });
    assert.equal(parsed.data[0].forms.length, category.forms.length);
  }
});

test("response parser infers omitted entity type and preserves null values", () => {
  const parsed = parsePrapatraResponse(response);
  assert.equal(parsed.data[0].entity.entityType, "gram-panchayat");
  assert.equal(parsed.data[0].forms[0].items[0].values["2020-21.used"], null);
});

test("display keeps zero, missing, and not-applicable states separate", () => {
  const form = parsePrapatraResponse(response).data[0].forms[0];
  assert.deepEqual(displayValue(form.items[0], "2020-21.received"), {
    state: "value",
    display: "0",
    raw: 0,
  });
  assert.equal(displayValue(form.items[0], "2020-21.used").state, "missing");
  assert.equal(displayValue(form.items[1], "2020-21.received").state, "not-applicable");
});

test("grouped headers keep API year columns together", () => {
  const groups = headerGroups([
    { key: "2020-21.received", label: "Received", group: "2020-21", grouped: true },
    { key: "2020-21.used", label: "Used", group: "2020-21", grouped: true },
    { key: "total", label: "Total", grouped: false },
  ]);
  assert.deepEqual(groups, [
    { key: "2020-21", label: "2020-21", colspan: 2, grouped: true },
    { key: "total", label: undefined, colspan: 1, grouped: false },
  ]);
});

test("reported forms and JSON exports convert declared money units to crore while preserving other values", () => {
  const form = {
    formNo: 1, title: "Money", titleHi: "Money", unit: "INR", columns: [{ key: "value", label: "Value" }],
    items: [
      { head: "", subHead: null, labelHi: "Rupees", values: { value: 12500000 } },
      { head: "", subHead: null, labelHi: "Thousands", unit: "INR_THOUSAND", values: { value: 12500 } },
      { head: "", subHead: null, labelHi: "Lakhs", unit: "INR_LAKH", values: { value: "125" } },
      { head: "", subHead: null, labelHi: "Count", unit: "COUNT", values: { value: 12500000 } },
      { head: "", subHead: null, labelHi: "Share", unit: "PERCENT", values: { value: 25 } },
      { head: "", subHead: null, labelHi: "Missing", values: { value: null, zero: 0, answer: false } },
    ],
    total: { labelHi: "Total", values: { value: 12500000 } },
    check: { amount: { labelHi: "Check", values: { value: 12500000 } } },
  };
  const original = structuredClone(form);
  const html = renderToStaticMarkup(createElement(PrapatraFormTable, { form, entityId: "test" }));
  assert.match(html, /₹ Cr\./);
  assert.equal((html.match(/>1\.25<\/[td]+>/g) ?? []).length, 5);
  assert.match(html, />1,25,00,000<\/td>/);
  assert.match(html, />25<\/td>/);
  assert.doesNotMatch(html, /₹ lakh|₹ thousand/);
  assert.equal(displaySummaryValue(1, "₹"), "0");
  const exported = formForDownload(form);
  assert.equal(exported.unit, "INR_CRORE");
  assert.deepEqual(exported.items.slice(0, 3).map((item) => item.values.value), [1.25, 1.25, "1.25"]);
  assert.equal(exported.items[3].unit, "COUNT");
  assert.equal(exported.items[3].values.value, 12500000);
  assert.equal(exported.items[4].values.value, 25);
  assert.deepEqual(exported.items[5].values, { value: null, zero: 0, answer: false });
  assert.equal(exported.total.values.value, 1.25);
  assert.equal(exported.check.amount.values.value, 1.25);
  assert.deepEqual(form, original);
});

test("mixed salary and asset forms convert only monetary columns, and rate revision years stay unchanged", () => {
  const form = (keys, values, unit = "MIXED") => ({
    formNo: 7, unit, title: "Mixed fields", titleHi: "Mixed fields",
    columns: keys.map((key) => ({ key, label: key })),
    items: [{ head: "", subHead: null, labelHi: "Total", values }],
  });
  const salary = form(["2024-25.sanctioned", "2024-25.working", "2024-25.salary"], { "2024-25.sanctioned": 200, "2024-25.working": 150, "2024-25.salary": 12500000 });
  const assets = form(["count", "value", "maintenance"], { count: 100, value: 12500000, maintenance: 12500000 });
  const rates = form(["lastRevisionFy", "currentRate"], { lastRevisionFy: 2025, currentRate: 12500000 }, "INR");
  for (const source of [salary, assets, rates]) {
    const original = structuredClone(source);
    const html = renderToStaticMarkup(createElement(PrapatraFormTable, { form: source, entityId: "test" }));
    assert.match(html, /₹ Cr\./);
    assert.match(html, />1\.25<\/td>/);
    assert.doesNotMatch(html, />1,25,00,000<\/td>/);
    assert.deepEqual(source, original);
  }
  const staffExport = formForDownload(salary).items[0];
  assert.deepEqual(staffExport.values, { "2024-25.sanctioned": 200, "2024-25.working": 150, "2024-25.salary": 1.25 });
  assert.equal(staffExport.valueUnits["2024-25.salary"], "₹ Cr.");
  assert.deepEqual(formForDownload(assets).items[0].values, { count: 100, value: 1.25, maintenance: 1.25 });
  assert.deepEqual(formForDownload(rates).items[0].values, { lastRevisionFy: 2025, currentRate: 1.25 });
});

test("scheme form views and JSON downloads consistently use lakh and two-decimal amounts", () => {
  const form = {
    formNo: 4, title: "Schemes", titleHi: "Schemes", unit: "INR",
    columns: [{ key: "2024-25.received" }, { key: "2024-25.used" }],
    items: [{ head: "", subHead: null, labelHi: "MGNREGA", values: { "2024-25.received": 1234567, "2024-25.used": 765432 } }],
  };
  const html = renderToStaticMarkup(createElement(PrapatraFormTable, { form, entityId: "test", entityType: "kshetra-panchayat" }));
  assert.match(html, /₹ lakh/);
  assert.match(html, />12\.35<\/td>/);
  assert.match(html, />7\.65<\/td>/);
  const exported = formForDownload(form, "Government Schemes");
  assert.equal(exported.unit, "INR_LAKH");
  assert.deepEqual(exported.items[0].values, { "2024-25.received": 12.35, "2024-25.used": 7.65 });
});

test("form rows are grouped under head and sub-head sections without losing any row", () => {
  const item = (head, subHead, labelHi) => ({ head, subHead, labelHi, label: labelHi });
  const rows = sectionRows([
    item("A", "A1", "x"), item("A", "A1", "y"), item("A", "A2", "z"),
    item("B", null, "B"),
    item("C", null, "p"), item("C", null, "q"),
  ]);
  assert.deepEqual(rows.map((row) => row.kind === "item" ? row.item.labelHi : `${row.kind}:${row.text}`), [
    "head:A", "subHead:A1", "x", "y", "subHead:A2", "z", "B", "head:C", "p", "q",
  ]);

  const schemas = JSON.parse(fs.readFileSync(path.join(root, "src/features/factsheets/form-schemas.json"), "utf8"));
  const shapes = {};
  for (const { id, forms } of schemas) for (const form of forms) {
    const blocks = tableBlocks(form, "both");
    shapes[`${id}:${form.formNo}`] = blocks.length;
    assert.equal(blocks.flatMap((block) => block.rows).filter((row) => row.kind === "item").length, pivotYearRows(form.items).length);
    for (const block of blocks) for (const row of block.rows) {
      if (row.kind !== "item" || !row.item.values) continue;
      const keys = Object.keys(row.item.values).sort();
      assert.deepEqual(block.columns.map((column) => column.key).sort(), keys, `form ${form.formNo}`);
    }
  }
  assert.deepEqual(Object.entries(shapes).filter(([, count]) => count > 1), [
    ["gram-panchayat:1", 2], ["kshetra-panchayat:1", 3], ["jila-panchayat:1", 3], ["nagar-nikay:1", 4],
  ]);
  assert.deepEqual(tableBlocks(schemas[1].forms[0], "en").map((block) => block.columns.map((column) => column.label)), [
    ["Female", "Male", "Total"], ["Information"], ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25"],
  ]);
  const serialRows = sectionRows([
    { head: "H", subHead: "(i)", labelHi: "a", label: "a" },
    { head: "H", subHead: "(ii)(क)", labelHi: "b", label: "b" },
    { head: "H", subHead: "(i) test", labelHi: "(i) test", label: "(i) test" },
  ]);
  assert.deepEqual(serialRows.map((row) => row.kind === "item" ? `item:${row.serial ?? ""}` : row.kind), ["head", "item:(i)", "item:(ii)(क)", "item:"]);
});

test("response parser rejects an unsupported entity type", () => {
  assert.throws(
    () => parsePrapatraResponse({ ...response, entityType: "urban-local-body" }),
    /supported entity type/,
  );
});

const { bodyTables, aggregateTables, calculatedTables, compactTables } = loadTs("src/features/factsheets/indicators.ts");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "tests/fixtures/prapatra-contract.json"), "utf8"));
const item = (label, values, unit) => ({ head: "", subHead: null, labelHi: label, label, values, unit });
const form = (formNo, items, unit = "INR", columns = [{ key: "2024-25" }]) => ({ formNo, title: `Form ${formNo}`, titleHi: "", unit, columns, items });
const body = (entityType, name, forms, entityId = name) => ({ entity: { entityId, entityType, name, district: "Bareilly" }, forms });

test("factsheets include every API form, input and summary without using catalogue sample values", () => {
  for (const category of catalog) {
    const data = body(category.id, "Example", category.forms);
    const tables = bodyTables(data);
    for (const source of category.forms) {
      const table = tables.find((table) => table.id === `${category.id}-form-${source.formNo}`);
      assert.equal(table.rows.length, source.items.length + (source.total ? 1 : 0) + Object.keys(source.check ?? {}).length);
      assert.equal(table.data.length, table.rows.length);
      const columns = headerColumns(source, "en");
      for (let index = 0; index < source.items.length; index++) {
        assert.deepEqual(table.data[index], columns.map((column) => displayValue(source.items[index], column.key).display));
      }
    }
  }
});

test("missing forms remain explicitly unreported and summary-only columns are retained", () => {
  const source = form(3, [item("Grand total", { "2024-25": 0 })]);
  source.check = { balance: { labelHi: "Balance", label: "Balance", values: { extra: 7 } } };
  const tables = bodyTables(body("gram-panchayat", "Example", [source]), catalog.find((category) => category.id === "gram-panchayat").forms);
  const table = tables.find((table) => table.id.endsWith("-form-3"));
  assert.ok(table.cols.includes("extra"));
  assert.equal(table.data[0][0], "0");
  assert.equal(table.data[1][1], "7");
  assert.ok(tables.find((table) => table.id.endsWith("-form-2")).data.flat().every((value) => value === "Not reported"));
});

test("factsheets include more key indicators and all five comparison years without sample values", () => {
  for (const category of catalog) {
    const tables = compactTables(category.id, bodyTables(body(category.id, "Example", category.forms)));
    const indicators = tables.filter((table) => !table.id.endsWith("-audit")).reduce((count, table) => count + table.rows.length, 0);
    assert.ok(indicators > 20 && indicators <= 120);
    assert.ok(tables.every((table) => table.data.length === table.rows.length));
    const receiptsForm = category.id === "kshetra-panchayat" ? 2 : category.id === "nagar-nikay" ? 5 : 3;
    const receipts = tables.find((table) => table.id.endsWith(`-form-${receiptsForm}`));
    assert.deepEqual(receipts.columnKeys, ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25"]);
  }
});

test("short factsheets keep missing selected fields explicit and preserve zero values", () => {
  const source = form(3, [item("Grand total", { "2024-25": 0 })]);
  const tables = compactTables("gram-panchayat", bodyTables(body("gram-panchayat", "Example", [source])));
  const receipts = tables.find((table) => table.id.endsWith("-form-3"));
  assert.equal(receipts.data[0][4], "0");
  assert.deepEqual(receipts.data[0].slice(0, 4), ["-", "-", "-", "-"]);
  assert.equal(receipts.rows.length, 3);
  assert.ok(receipts.data.slice(1).flat().every((value) => value === "Not reported"));
  assert.match(receipts.note, /could not be matched to the department's form labels/);
});

test("five-year grouped comparisons preserve both components and mark unavailable periods without estimates", () => {
  const source = form(4, [item("MGNREGA", {
    "2020-21.received": 0, "2020-21.used": 0, "2024-25.received": 12, "2024-25.used": 9,
  })], "INR", [
    { key: "2020-21.received" }, { key: "2020-21.used" },
    { key: "2024-25.received" }, { key: "2024-25.used" },
  ]);
  const table = compactTables("kshetra-panchayat", bodyTables(body("kshetra-panchayat", "Example", [source])))
    .find((table) => table.id.endsWith("-form-4"));
  assert.deepEqual(table.columnKeys, ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25"].flatMap((year) => [`${year}.received`, `${year}.used`]));
  assert.deepEqual(table.data[0], ["0", "0", "-", "-", "-", "-", "-", "-", "12", "9"]);
  assert.match(table.note, /no values are estimated/);
});

test("urban expenditure compares years from source row context instead of duplicating yearly totals", () => {
  const source = form(7, [
    { ...item("Grand total (1 to 8)", { total: 15 }), head: "Year 2020-21" },
    { ...item("Grand total (1 to 8)", { total: 0 }), head: "Year 2024-25" },
  ], "INR", [{ key: "total" }]);
  const table = compactTables("nagar-nikay", bodyTables(body("nagar-nikay", "Example", [source])))
    .find((table) => table.id.endsWith("-form-7"));
  assert.deepEqual(table.columnKeys, ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25"]);
  assert.deepEqual(table.data, [["15", "-", "-", "-", "0"]]);
  source.items.push({ ...source.items[0] });
  assert.throws(() => compactTables("nagar-nikay", bodyTables(body("nagar-nikay", "Example", [source]))), /Multiple urban expenditure totals/);
});

test("calculated ratios normalize currency and never turn missing or zero denominators into zero", () => {
  const forms = [
    form(2, [item("Own source - subtotal", { "2024-25": 10 }), item("Grand total", { "2024-25": 100 })], "INR_LAKH"),
    form(3, [item("Grand total", { "2024-25": 5000 })], "INR_THOUSAND"),
  ];
  assert.deepEqual(calculatedTables("kshetra-panchayat", forms)[0].data, [["10"], ["50"]]);
  forms[0].items[1].values["2024-25"] = 0;
  assert.deepEqual(calculatedTables("kshetra-panchayat", forms)[0].data, [["Unavailable"], ["Unavailable"]]);
  forms[0].items[1].values["2024-25"] = null;
  assert.equal(calculatedTables("kshetra-panchayat", forms)[0].data[0][0], "Unavailable");
  forms[0].items.push(item("Own source - subtotal", { "2024-25": 999 }));
  assert.equal(calculatedTables("kshetra-panchayat", forms)[0].rows.length, 1);
});

test("grant and expenditure shares use the matching totals and compatible currency units", () => {
  const forms = [
    form(3, [
      item("Own revenue total (Tax + Non-tax)", { "2024-25": 100 }),
      item("SFC devolution", { "2024-25": 200 }),
      item("Central FC grant", { "2024-25": 300 }),
      item("Grand total (as printed in source)", { "2024-25": 1000 }),
    ], "INR_THOUSAND"),
    form(4, [
      item("Capital expenditure total", { "2024-25": 2 }),
      item("Revenue expenditure total", { "2024-25": 8 }),
      item("Grand total (1 to 5)", { "2024-25": 10 }),
    ], "INR_LAKH"),
  ];
  const table = calculatedTables("jila-panchayat", forms)[0];
  const values = new Map(table.rows.map((row, index) => [row[0], table.data[index][0]]));
  assert.equal(values.get("SFC share of receipts (%)"), "20");
  assert.equal(values.get("Central FC share of receipts (%)"), "30");
  assert.equal(values.get("Capital share of expenditure (%)"), "20");
  assert.equal(values.get("Revenue share of expenditure (%)"), "80");
  assert.equal(values.get("Expenditure / receipts (%)"), "100");
  const { formatFactValue } = loadTs("src/features/factsheets/model.ts");
  assert.equal(formatFactValue("0", "%"), "0%");
  assert.equal(formatFactValue("20 [2/4]", "%"), "20% [2/4]");
  assert.equal(formatFactValue("20%", "%"), "20%");
  assert.equal(formatFactValue("Unavailable [0/4]", "%"), "Unavailable [0/4]");
  assert.equal(formatFactValue("-", "%"), "-");
  assert.equal(formatFactValue("20", "Number"), "20");
});

test("district sums normalize money, retain zero and coverage, and exclude percentages and rates", () => {
  const columns = [{ key: "2024-25" }, { key: "ownPct" }];
  const a = body("kshetra-panchayat", "A", [form(2, [item("Grand total", { "2024-25": 100, ownPct: 20 })], "INR_THOUSAND", columns)]);
  const b = body("kshetra-panchayat", "B", [form(2, [item("Grand total", { "2024-25": 2, ownPct: 30 })], "INR_LAKH", columns)]);
  const totals = aggregateTables("kshetra-panchayat", [a, b], 3, "KP").tables;
  const receipts = totals.find((table) => table.id.endsWith("-form-2"));
  assert.deepEqual(receipts.data, [["3 [2/3]", "Body-level only"]]);
  a.forms[0].items[0].values["2024-25"] = 0;
  b.forms[0].items[0].values["2024-25"] = null;
  assert.equal(aggregateTables("kshetra-panchayat", [a, b], 3, "KP").tables.find((table) => table.id.endsWith("-form-2")).data[0][0], "0 [1/3]");
  const rate = body("gram-panchayat", "A", [form(2, [item("Tax rate", { "2024-25": 5 })])]);
  assert.equal(aggregateTables("gram-panchayat", [rate], 1, "GP").tables.find((table) => table.id.endsWith("-form-2")).data[0][0], "Body-level only");
});

test("schema mismatches and duplicate revisions cannot silently contaminate totals", () => {
  const a = body("kshetra-panchayat", "A", [form(2, [item("Grand total", { "2024-25": 10 })])]);
  const b = body("kshetra-panchayat", "B", [form(2, [item("Different source", { "2024-25": 100 })])]);
  const result = aggregateTables("kshetra-panchayat", [a, b], 2, "KP");
  assert.ok(result.warnings.some((warning) => warning.includes("different form layouts") && warning.includes("excluded from these totals")));
  assert.match(result.tables.find((table) => table.id.endsWith("-form-2")).data[0][0], /\[1\/2\]/);
  assert.throws(() => bodyTables({ ...a, forms: [a.forms[0], a.forms[0]] }), /Duplicate Form/);
});

test("district percentages use paired component sums, not an average of body percentages", () => {
  const record = (name, own, total) => body("kshetra-panchayat", name, [
    form(2, [item("Own source - subtotal", { "2024-25": own }), item("Grand total", { "2024-25": total })]),
  ]);
  const a = record("A", 5, 10);
  const b = record("B", 15, 90);
  const c = record("C", null, 1000);
  const table = aggregateTables("kshetra-panchayat", [a, b, c], 4, "KP").tables.find((table) => table.id === "KP-calculated");
  assert.equal(table.data[0][0], "20 [2/4]");
});

test("API loader traverses all pages with zeros and no form filter, and surfaces upstream errors", async () => {
  const { fetchAllPrapatraData } = loadTs("src/lib/api/prapatra-client.ts");
  const originalFetch = globalThis.fetch;
  const old = { base: process.env.SFC_API_BASE_URL, token: process.env.SFC_API_TOKEN, ttl: process.env.SFC_API_CACHE_TTL_SECONDS };
  process.env.SFC_API_BASE_URL = "https://department.invalid";
  process.env.SFC_API_TOKEN = "test-only";
  process.env.SFC_API_CACHE_TTL_SECONDS = "0";
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(new URL(url));
    const result = structuredClone(response);
    result.data[0].entity.entityId = `id-${requests.length}`;
    result.page.nextCursor = requests.length === 1 ? "next" : null;
    return new Response(JSON.stringify(result), { status: 200 });
  };
  try {
    const result = await fetchAllPrapatraData("gram-panchayat", { district: "Bareilly", includeZero: true });
    assert.equal(result.data.length, 2);
    assert.equal(requests[1].searchParams.get("cursor"), "next");
    assert.equal(requests[0].searchParams.get("includeZero"), "true");
    assert.equal(requests[0].searchParams.has("forms"), false);
    globalThis.fetch = async () => new Response("", { status: 500 });
    await assert.rejects(() => fetchAllPrapatraData("gram-panchayat", { district: "Bareilly" }), (error) =>
      error.status === 502 && error.code === "API_ERROR" && /temporarily unavailable/.test(error.message));
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of [["SFC_API_BASE_URL", old.base], ["SFC_API_TOKEN", old.token], ["SFC_API_CACHE_TTL_SECONDS", old.ttl]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
