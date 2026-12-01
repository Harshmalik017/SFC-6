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
