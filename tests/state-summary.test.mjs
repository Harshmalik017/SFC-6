import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./helpers/load-ts.mjs";

const { loadStateSummary } = loadTs("src/features/factsheets/state-summary.ts");
const item = (label, value) => ({ label, labelHi: label, head: "", subHead: null, values: { "2025-26": value } });
function body(id, own, total) {
  return {
    entity: { entityId: id, entityType: "nagar-nikay", name: id, district: "Test", nikayType: "NAGAR_NIGAM" },
    forms: [{ formNo: 5, title: "Income", titleHi: "Income", unit: "INR_LAKH", columns: [{ key: "2025-26", label: "2025-26" }], items: [item("Own tax/fee revenue", own), item("Total other grants", 0.004), item("Total", total)] }],
  };
}
async function withApi(run) {
  const previous = { fetch: globalThis.fetch, base: process.env.SFC_API_BASE_URL, token: process.env.SFC_API_TOKEN, ttl: process.env.SFC_API_CACHE_TTL_SECONDS };
  process.env.SFC_API_BASE_URL = "https://state-summary.invalid";
  process.env.SFC_API_TOKEN = "test-only";
  process.env.SFC_API_CACHE_TTL_SECONDS = "0";
  try { await run(); } finally {
    globalThis.fetch = previous.fetch;
    for (const [name, value] of [["SFC_API_BASE_URL", previous.base], ["SFC_API_TOKEN", previous.token], ["SFC_API_CACHE_TTL_SECONDS", previous.ttl]]) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  }
}
const response = (data, cursor = null) => Response.json({ entityType: "nagar-nikay", data, page: { pageSize: 200, returned: data.length, nextCursor: cursor }, generatedAt: "2026-11-03T11:34:00+05:30" });

test("explicit State scan aggregates raw page amounts and paired ratios without premature rounding", async () => {
  await withApi(async () => {
    const requests = [];
    globalThis.fetch = async (input) => {
      const url = new URL(input); requests.push(url);
      return url.searchParams.has("cursor") ? response([body("b", 20, 40)]) : response([body("a", 10, 100)], "next");
    };
    const result = await loadStateSummary("urban");
    assert.equal(result.bodies, 2);
    assert.equal(requests.length, 2);
    assert.equal(requests[0].searchParams.get("forms"), "5,7");
    assert.equal(requests[0].searchParams.has("district"), false);
    const ratios = result.tables.find((table) => table.id.endsWith("-calculated"));
    assert.equal(ratios.data[0].at(-1), "21.43 [2/2]");
    const income = result.tables.find((table) => table.id.endsWith("-form-5"));
    const row = income.rows.findIndex((entry) => (typeof entry === "string" ? entry : entry[0]) === "Total other grants");
    assert.equal(income.data[row].at(-1), "0.01 [2/2]");
    assert.match(result.note, /Not a certified/);
  });
});

test("duplicate submissions and failed subsequent pages never publish partial State totals", async () => {
  await withApi(async () => {
    globalThis.fetch = async (input) => new URL(input).searchParams.has("cursor") ? response([body("same", 20, 40)]) : response([body("same", 10, 100)], "next");
    await assert.rejects(() => loadStateSummary("urban"), (error) => error.code === "STATE_AGGREGATION_REQUIRED");
    globalThis.fetch = async (input) => new URL(input).searchParams.has("cursor") ? new Response("", { status: 503 }) : response([body("one", 10, 100)], "next");
    await assert.rejects(() => loadStateSummary("urban"), (error) => error.status === 502);
  });
});

test("unclassified bodies stay separate and unexpected schema changes fail explicitly", async () => {
  await withApi(async () => {
    const unclassified = body("unclassified", 1, 2); delete unclassified.entity.nikayType;
    globalThis.fetch = async () => response([body("classified", 10, 100), unclassified]);
    const result = await loadStateSummary("urban");
    assert.ok(result.tables.some((table) => table.title.startsWith("Unclassified /")));
    globalThis.fetch = async () => {
      const changed = body("changed", 2, 3);
      changed.forms[0].items.reverse();
      return response([body("normal", 1, 2), changed]);
    };
    await assert.rejects(() => loadStateSummary("urban"), (error) => error.code === "STATE_AGGREGATION_REQUIRED");
  });

});

test("Rural State scan keeps tiers separate and accumulates grouped grant keys, not display labels", async () => {
    await withApi(async () => {
      globalThis.fetch = async (input) => {
        const type = new URL(input).pathname.split("/").at(-1);
        const formNo = type === "kshetra-panchayat" ? 2 : 3;
        const grantNo = type === "kshetra-panchayat" ? 5 : 10;
        return Response.json({
          entityType: type,
          data: [{
            entity: { entityId: type, entityType: type, name: type, district: "Test" },
            forms: [
              { formNo, title: "Income", titleHi: "Income", unit: "INR_LAKH", columns: [{ key: "2025-26", label: "2025-26" }], items: [item(type === "jila-panchayat" ? "Grand total (as printed in source)" : "Grand total", 100)] },
              { formNo: grantNo, title: "Grants", titleHi: "Grants", unit: "INR_LAKH", columns: [
                { key: "2025-26.received", label: "Received", group: "2025-26" }, { key: "2025-26.used", label: "Spent", group: "2025-26" },
              ], items: [{ label: "Amount received", labelHi: "Amount received", head: "", subHead: null, values: { "2025-26.received": 51, "2025-26.used": 2 } }] },
            ],
          }],
          page: { pageSize: 200, returned: 1, nextCursor: null }, generatedAt: "2026-11-03T11:34:00+05:30",
        });
      };
      const result = await loadStateSummary("rural");
      assert.equal(result.bodies, 3);
      for (const tier of ["Zila Panchayat", "Kshetra Panchayat", "Gram Panchayat"]) assert.ok(result.tables.some((table) => table.title.startsWith(`${tier} /`)));
      const grants = result.tables.find((table) => table.id === "Gram Panchayat-gram-panchayat-form-10");
      assert.deepEqual(grants.data[0].slice(-2), ["51 [1/1]", "2 [1/1]"]);
  });
});
