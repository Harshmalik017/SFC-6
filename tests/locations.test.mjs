import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./helpers/load-ts.mjs";

const { buildApiLocationIndex, resolveApiLocation, apiEntityPath, apiIdentity, apiLocationCounts } = loadTs("src/features/locations/api-locations.ts");
const { loadApiLocations } = loadTs("src/features/locations/server.ts");
const page = (type, entities, nextCursor = null) => ({
  entityType: type, data: entities.map((entity) => ({ entity: { entityType: type, ...entity }, forms: [] })),
  page: { pageSize: 25, returned: entities.length, nextCursor }, generatedAt: "2026-11-03T11:34:00+05:30",
});
const gp = { entityId: "API/id ?#", name: "Aaspur", district: "Bareilly" };

test("API identities round-trip without local codes and missing parents stay missing", () => {
  const index = buildApiLocationIndex([page("gram-panchayat", [gp])]);
  const path = apiEntityPath("gram-panchayat", gp.entityId);
  assert.deepEqual(apiIdentity(path), { entityType: "gram-panchayat", entityId: gp.entityId });
  assert.equal(resolveApiLocation(index, path).location.entity.name, gp.name);
  assert.equal(index.locations[0].parentEntityId, undefined);
  assert.equal(resolveApiLocation(index, "/gp/bareilly/guessed/aaspur").kind, "unavailable");
});

test("unloaded or cursor-limited location counts never become zero or complete totals", () => {
  const index = buildApiLocationIndex([page("gram-panchayat", [gp], "next")]);
  assert.equal(apiLocationCounts(index)["Gram Panchayats"], "-");
  assert.equal(apiLocationCounts(index)["Nagar Nigam"], "-");
  assert.equal(apiLocationCounts(buildApiLocationIndex([page("gram-panchayat", [gp])]))["Gram Panchayats"], "1");
});

test("duplicate IDs are rejected and same-name bodies remain separately addressable", () => {
  assert.throws(() => buildApiLocationIndex([page("gram-panchayat", [gp, gp])]), /Duplicate API location/);
  const index = buildApiLocationIndex([page("gram-panchayat", [gp, { ...gp, entityId: "another" }])]);
  assert.equal(index.locations.length, 2);
  assert.equal(resolveApiLocation(index, "/gp/bareilly/a/aaspur").kind, "unavailable");
});

test("a directory request loads one cursor page of one selected API type only", async () => {
  const previous = { fetch: globalThis.fetch, base: process.env.SFC_API_BASE_URL, token: process.env.SFC_API_TOKEN, ttl: process.env.SFC_API_CACHE_TTL_SECONDS };
  process.env.SFC_API_BASE_URL = "https://directory.invalid";
  process.env.SFC_API_TOKEN = "test-only";
  process.env.SFC_API_CACHE_TTL_SECONDS = "0";
  const requests = [];
  globalThis.fetch = async (input) => {
    requests.push(new URL(input));
    return Response.json(page("gram-panchayat", [gp], "next"));
  };
  try {
    const index = await loadApiLocations({ type: "gram-panchayat", district: "Bareilly" });
    assert.equal(requests.length, 1);
    assert.equal(requests[0].searchParams.get("forms"), "1");
    assert.equal(requests[0].searchParams.get("district"), "Bareilly");
    assert.equal(index.pages["gram-panchayat"].nextCursor, "next");
    await assert.rejects(() => loadApiLocations({ type: "gram-panchayat" }), /Select a district/);
  } finally {
    globalThis.fetch = previous.fetch;
    for (const [key, value] of [["SFC_API_BASE_URL", previous.base], ["SFC_API_TOKEN", previous.token], ["SFC_API_CACHE_TTL_SECONDS", previous.ttl]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
