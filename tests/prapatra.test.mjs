import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const cache = new Map();

function loadTs(relativePath) {
  const filename = path.resolve(root, relativePath);
  if (cache.has(filename)) return cache.get(filename).exports;
  const source = fs.readFileSync(filename, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const module = { exports: {} };
  cache.set(filename, module);
  const localRequire = (specifier) => {
    if (specifier === "server-only") return {};
    if (specifier.endsWith(".json")) return require(path.resolve(path.dirname(filename), specifier));
    if (specifier.startsWith(".")) return loadTs(path.relative(root, path.resolve(path.dirname(filename), `${specifier}.ts`)));
    if (specifier.startsWith("@/")) return loadTs(`${specifier.slice(2)}.ts`);
    return require(specifier);
  };
  new Function("require", "module", "exports", "__filename", "__dirname", output)(
    localRequire,
    module,
    module.exports,
    filename,
    path.dirname(filename),
  );
  return module.exports;
}

const { parsePrapatraResponse } = loadTs("lib/prapatra-types.ts");
const { ENTITY_DOMAINS } = loadTs("lib/entity-domain.ts");
const { displayValue, headerColumns, headerGroups } = loadTs("lib/prapatra-view.ts");
const { reconcileEntity } = loadTs("lib/entity-crosswalk.ts");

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

test("formats catalog includes all 49 forms and every supplied input row", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(root, "data/prapatra-catalog.json"), "utf8"));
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
  assert.equal(forms.reduce((total, form) => total + form.indicatorCount, 0), 907);
  assert.ok(forms.every((form) => form.title && form.titleHi && form.indicators.length === form.indicatorCount));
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

test("crosswalk reports ambiguous entities instead of guessing", () => {
  const entity = parsePrapatraResponse(response).data[0].entity;
  const candidates = [
    { code: 1, name: "Aaspur", district: "Bareilly", block: "A", entityType: "gram-panchayat", route: "/gp/one" },
    { code: 2, name: "Aaspur", district: "Bareilly", block: "B", entityType: "gram-panchayat", route: "/gp/two" },
  ];
  const result = reconcileEntity(entity, candidates);
  assert.equal(result.status, "ambiguous");
  assert.equal(result.candidates.length, 2);
});

test("response parser rejects an unsupported entity type", () => {
  assert.throws(
    () => parsePrapatraResponse({ ...response, entityType: "urban-local-body" }),
    /supported entity type/,
  );
});

const { bodyTables, formTemplates, aggregateTables, calculatedTables, compactTables, factsheetTemplates } = loadTs("lib/prapatra-factsheet.ts");
const { factsheetScope, buildFactsheetData } = loadTs("lib/factsheet-data.ts");
const { buildApiLocationIndex, resolveApiLocation, apiEntityPath, apiIdentity, apiLocationCounts, localLocationDirectory, localLocationForPath } = loadTs("lib/api-locations.ts");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "data/prapatra-catalog.json"), "utf8"));
const item = (label, values, unit) => ({ head: "", subHead: null, labelHi: label, label, values, unit });
const form = (formNo, items, unit = "INR", columns = [{ key: "2024-25" }]) => ({ formNo, title: `Form ${formNo}`, titleHi: "", unit, columns, items });
const body = (entityType, name, forms, entityId = name) => ({ entity: { entityId, entityType, name, district: "Bareilly" }, forms });

test("factsheets include every API form, input and summary without using catalogue sample values", () => {
  for (const category of catalog) {
    const data = body(category.id, "Example", category.forms);
    const tables = bodyTables(data);
    const templates = formTemplates(category.id);
    assert.equal(templates.length, category.forms.length);
    for (const source of category.forms) {
      const table = tables.find((table) => table.id === `${category.id}-form-${source.formNo}`);
      assert.equal(table.rows.length, source.items.length + (source.total ? 1 : 0) + Object.keys(source.check ?? {}).length);
      assert.equal(table.data.length, table.rows.length);
      const columns = headerColumns(source, "en");
      for (let index = 0; index < source.items.length; index++) {
        assert.deepEqual(table.data[index], columns.map((column) => displayValue(source.items[index], column.key).display));
      }
    }
    assert.ok(templates.every((table) => table.data.every((row) => row.every((value) => value === "Not loaded"))));
  }
});

test("missing forms remain explicitly unreported and summary-only columns are retained", () => {
  const source = form(3, [item("Grand total", { "2024-25": 0 })]);
  source.check = { balance: { labelHi: "Balance", label: "Balance", values: { extra: 7 } } };
  const tables = bodyTables(body("gram-panchayat", "Example", [source]));
  const table = tables.find((table) => table.id.endsWith("-form-3"));
  assert.ok(table.cols.includes("extra"));
  assert.equal(table.data[0][0], "0");
  assert.equal(table.data[1][1], "7");
  assert.ok(tables.find((table) => table.id.endsWith("-form-2")).data.flat().every((value) => value === "Not reported"));
});

test("factsheets include more key indicators and all five comparison years without sample values", () => {
  for (const category of catalog) {
    const tables = compactTables(category.id, bodyTables(body(category.id, "Example", category.forms)));
    const indicators = tables.reduce((count, table) => count + table.rows.length, 0);
    assert.ok(indicators > 20 && indicators <= 50);
    assert.ok(tables.every((table) => table.data.length === table.rows.length));
    const receiptsForm = category.id === "kshetra-panchayat" ? 2 : category.id === "nagar-nikay" ? 5 : 3;
    const receipts = tables.find((table) => table.id.endsWith(`-form-${receiptsForm}`));
    assert.deepEqual(receipts.columnKeys, ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25"]);
    assert.ok(factsheetTemplates(category.id).every((table) => table.data.flat().every((value) => value === "-")));
    assert.ok(factsheetTemplates(category.id).some((table) => table.unit === "%" && table.rows.length > 0));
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
  assert.match(receipts.note, /expected source labels/);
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
  const { formatFactValue } = loadTs("lib/factsheet.ts");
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
  assert.ok(result.warnings.some((warning) => warning.includes("incompatible schemas")));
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

const locations = [
  { code: 1, name: "Bareilly", district: "Bareilly", entityType: "jila-panchayat", route: "/district/bareilly" },
  { code: 2, name: "Aaspur", district: "Bareilly", block: "A", entityType: "gram-panchayat", route: "/gp/bareilly/a/aaspur" },
  { code: 3, name: "A", district: "Bareilly", entityType: "kshetra-panchayat", route: "/block/bareilly/a" },
];
const page = (type, data) => ({ ...response, entityType: type, data, page: { pageSize: 200, returned: data.length, nextCursor: null } });

test("rural district uses ZP forms while block, village and urban use their own form types", () => {
  const zp = body("jila-panchayat", "Bareilly", [form(3, [item("Grand total (as printed in source)", { "2024-25": 29 })])]);
  const record = body("gram-panchayat", "Aaspur", [form(3, [item("Grand total", { "2024-25": 17 })])]);
  const kp = body("kshetra-panchayat", "A", []);
  const index = buildApiLocationIndex([page("jila-panchayat", [zp]), page("gram-panchayat", [record]), page("kshetra-panchayat", [kp])], locations);
  const district = factsheetScope("/district/bareilly", "rural", index);
  assert.deepEqual(district.types, ["jila-panchayat"]);
  assert.equal(district.district, "Bareilly");
  assert.deepEqual(factsheetScope("/block/bareilly/a", "rural", index).types, ["kshetra-panchayat"]);
  const own = factsheetScope("/jila-panchayat/bareilly", "rural", index);
  assert.equal(own.target.entityType, "jila-panchayat");
  assert.deepEqual(factsheetScope("/district/bareilly", "urban", index).types, ["nagar-nikay"]);
  const districtResult = buildFactsheetData(district, [page("jila-panchayat", [zp])]);
  assert.ok(districtResult.tables.every((table) => table.id.startsWith("jila-panchayat-")));
  assert.equal(districtResult.tables.find((table) => table.id.endsWith("-form-3")).data[0][4], "29");
  const scope = factsheetScope("/gp/bareilly/a/aaspur", "rural", index);
  const result = buildFactsheetData(scope, [page("gram-panchayat", [record])]);
  assert.equal(result.tables.find((table) => table.id.endsWith("-form-3")).data[0][4], "17");
  assert.throws(() => buildFactsheetData(scope, [page("gram-panchayat", [record, record])]), /Duplicate API body/);
  const ambiguous = [...locations, { ...locations[1], code: 4, route: "/gp/bareilly/b/aaspur" }];
  const ambiguousIndex = buildApiLocationIndex([page("gram-panchayat", [record])], ambiguous);
  assert.throws(() => factsheetScope("/gp/bareilly/a/aaspur", "rural", ambiguousIndex), /no unique API identity/);
  assert.equal(resolveApiLocation(ambiguousIndex, apiEntityPath("gram-panchayat", record.entity.entityId)).kind, "entity");
});

test("API identities work without local locations, and requested IDs cannot be substituted", () => {
  const record = body("gram-panchayat", "Department-only village", [form(3, [item("Grand total", { "2024-25": 17 })])], "API/id ?#");
  const index = buildApiLocationIndex([page("gram-panchayat", [record])], locations);
  const path = apiEntityPath("gram-panchayat", record.entity.entityId);
  assert.deepEqual(apiIdentity(path), { entityType: "gram-panchayat", entityId: record.entity.entityId });
  assert.equal(resolveApiLocation(index, path).location.entity.name, record.entity.name);
  assert.equal(index.locations[0].legacyPath, undefined);
  assert.equal(apiLocationCounts(index)["Gram Panchayats"], "1");
  assert.equal(apiLocationCounts({ ...index, unavailableTypes: ["nagar-nikay"] })["Nagar Nigam"], "-");
  const scope = factsheetScope(path, "rural");
  assert.equal(buildFactsheetData(scope, [page("gram-panchayat", [record])]).tables.find((table) => table.id.endsWith("-form-3")).data[0][4], "17");
  const wrong = { ...record, entity: { ...record.entity, entityId: "another-id" } };
  assert.throws(() => buildFactsheetData(scope, [page("gram-panchayat", [wrong])]), /different from the requested/);
});

test("local hierarchy fills verified API gaps without replacing API identity or classification", () => {
  const gp = body("gram-panchayat", "Aaspur", [], "department-gp");
  const kp = body("kshetra-panchayat", "A", [], "department-kp");
  const town = body("nagar-nikay", "Town", [], "department-town");
  const localTown = { code: 4, name: "Town", district: "Bareilly", entityType: "nagar-nikay", nikayType: "NAGAR_PANCHAYAT", route: "/nagar-nikay/bareilly/nagar-panchayat/town" };
  const index = buildApiLocationIndex([page("gram-panchayat", [gp]), page("kshetra-panchayat", [kp]), page("nagar-nikay", [town])], [...locations, localTown]);
  const village = index.locations.find(({ entity }) => entity.entityId === "department-gp");
  assert.equal(village.parentEntityId, "department-kp");
  assert.equal(village.entity.entityId, "department-gp");
  assert.deepEqual(village.localFields, ["parent block relationship"]);
  const enrichedTown = index.locations.find(({ entity }) => entity.entityId === "department-town");
  assert.equal(enrichedTown.entity.nikayType, "NAGAR_PANCHAYAT");
  assert.ok(enrichedTown.localFields.includes("Nagar Nikay classification"));
  const authoritative = { ...town, entity: { ...town.entity, nikayType: "NAGAR_NIGAM" } };
  const conflicting = buildApiLocationIndex([page("nagar-nikay", [authoritative])], [localTown]);
  assert.equal(conflicting.locations[0].entity.nikayType, "NAGAR_NIGAM");
  assert.equal(conflicting.locations[0].legacyPath, undefined);
});

test("ambiguous local links and duplicate API IDs cannot create inferred parent relationships", () => {
  const a = body("gram-panchayat", "Aaspur", [], "gp-one");
  const b = body("gram-panchayat", "Aaspur", [], "gp-two");
  const index = buildApiLocationIndex([page("gram-panchayat", [a, b])], locations);
  assert.equal(index.locations.length, 2);
  assert.ok(index.locations.every((location) => !location.legacyPath && !location.parentEntityId && !location.localFields.length));
  assert.equal(resolveApiLocation(index, "/gp/bareilly/a/aaspur").kind, "unavailable");
  assert.throws(() => buildApiLocationIndex([page("gram-panchayat", [a, a])], locations), /Duplicate API location/);
});

test("local-only navigation fills gaps without fabricating API IDs or statewide GP payloads", () => {
  const gp = body("gram-panchayat", "Aaspur", [], "department-gp");
  const index = buildApiLocationIndex([page("gram-panchayat", [gp])], locations);
  const rootLocal = localLocationDirectory(locations);
  assert.ok(rootLocal.locations.every((candidate) => candidate.entityType !== "gram-panchayat"));
  const districtLocal = localLocationDirectory(locations, "Bareilly", index.locations);
  assert.ok(districtLocal.locations.some((candidate) => candidate.entityType === "kshetra-panchayat"));
  assert.ok(districtLocal.locations.every((candidate) => candidate.route !== "/gp/bareilly/a/aaspur"));
  const offline = localLocationDirectory(locations, "Bareilly");
  const localGp = localLocationForPath(offline.locations, "/gp/bareilly/a/aaspur");
  assert.equal(localGp.name, "Aaspur");
  assert.equal(localGp.entityId, undefined);
  assert.throws(() => factsheetScope(localGp.route, "rural"), /API locations must be loaded/);
});

test("Hindi names do not collapse into an empty crosswalk identity", () => {
  const candidate = { ...locations[1], name: "अलग" };
  const result = reconcileEntity({ entityId: "x", name: "अन्य", district: "Bareilly", entityType: "gram-panchayat" }, [candidate]);
  assert.equal(result.status, "unresolved");
});

test("API loader traverses all pages with zeros and no form filter, and surfaces upstream errors", async () => {
  const { fetchAllPrapatraData } = loadTs("lib/prapatra-client.ts");
  const originalFetch = globalThis.fetch;
  const old = { token: process.env.SFC_API_TOKEN, ttl: process.env.SFC_API_CACHE_TTL_SECONDS };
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
    await assert.rejects(() => fetchAllPrapatraData("gram-panchayat"), /request failed/);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of [["SFC_API_TOKEN", old.token], ["SFC_API_CACHE_TTL_SECONDS", old.ttl]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
