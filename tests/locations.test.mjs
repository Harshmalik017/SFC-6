import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./helpers/load-ts.mjs";

const { buildApiLocationIndex, resolveApiLocation, apiEntityPath, apiIdentity } = loadTs("src/features/locations/api-locations.ts");
const { loadApiLocations } = loadTs("src/features/locations/server.ts");
const { default: EntityFactsheet } = loadTs("src/app/factsheet/[entityType]/[entityId]/page.tsx");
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

test("duplicate IDs are rejected and same-name bodies remain separately addressable", () => {
  assert.throws(() => buildApiLocationIndex([page("gram-panchayat", [gp, gp])]), /Duplicate API location/);
  const index = buildApiLocationIndex([page("gram-panchayat", [gp, { ...gp, entityId: "another" }])]);
  assert.equal(index.locations.length, 2);
  assert.equal(resolveApiLocation(index, "/gp/bareilly/a/aaspur").kind, "unavailable");
});

test("district-qualified links distinguish duplicate body names without guessing", () => {
  const second = { ...gp, district: "Agra" };
  const index = buildApiLocationIndex([page("gram-panchayat", [gp, second])]);
  assert.equal(resolveApiLocation(index, apiEntityPath("gram-panchayat", gp.entityId)).kind, "unavailable");
  const qualified = apiEntityPath("gram-panchayat", gp.entityId, "Agra");
  assert.deepEqual(apiIdentity(qualified), { entityType: "gram-panchayat", entityId: gp.entityId, district: "Agra" });
  assert.equal(resolveApiLocation(index, qualified).location.entity.district, "Agra");
  assert.notEqual(index.locations[0].path, index.locations[1].path);
});

test("encoded factsheet route parameters resolve once without corrupting body names", async () => {
  const page = await EntityFactsheet({
    params: Promise.resolve({ entityType: "gram-panchayat", entityId: encodeURIComponent(gp.entityId) }),
    searchParams: Promise.resolve({ district: gp.district }),
  });
  assert.deepEqual(apiIdentity(page.props.path), { entityType: "gram-panchayat", entityId: gp.entityId, district: gp.district });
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
    assert.equal(requests[0].searchParams.get("District"), "Bareilly");
    assert.equal(index.pages["gram-panchayat"].nextCursor, "next");
    await assert.rejects(() => loadApiLocations({ type: "gram-panchayat" }), /Select a district/);
  } finally {
    globalThis.fetch = previous.fetch;
    for (const [key, value] of [["SFC_API_BASE_URL", previous.base], ["SFC_API_TOKEN", previous.token], ["SFC_API_CACHE_TTL_SECONDS", previous.ttl]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
