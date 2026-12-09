import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./helpers/load-ts.mjs";

const { buildApiLocationIndex, resolveApiLocation, apiEntityPath, apiIdentity, explorerDestination, uniqueZilaForDistrict } = loadTs("src/features/locations/api-locations.ts");
const { loadApiLocations, loadLocationPage } = loadTs("src/features/locations/server.ts");
const { default: EntityFactsheet } = loadTs("src/app/factsheet/[entityType]/[entityId]/page.tsx");
const page = (type, entities, nextCursor = null) => ({
  entityType: type, data: entities.map((entity) => ({ entity: { entityType: type, ...entity }, forms: [] })),
  page: { pageSize: 25, returned: entities.length, nextCursor }, generatedAt: "2026-11-03T11:34:00+05:30",
});
const gp = { entityId: "API/id ?#", name: "Aaspur", district: "Bareilly" };

test("explorer opens selected Zila, block, Gram Panchayat or individual urban record", () => {
  const zila = apiEntityPath("jila-panchayat", "ZP", "Bareilly");
  const block = apiEntityPath("kshetra-panchayat", "KP", "Bareilly");
  const village = apiEntityPath("gram-panchayat", "GP", "Bareilly");
  const urban = apiEntityPath("nagar-nikay", "NN", "Bareilly");
  assert.equal(explorerDestination("rural", zila, "", ""), zila);
  assert.equal(explorerDestination("rural", zila, block, ""), block);
  assert.equal(explorerDestination("rural", zila, "", village), village);
  assert.equal(explorerDestination("urban", zila, "", ""), "");
  assert.equal(explorerDestination("urban", zila, "", urban), urban);
  assert.equal(explorerDestination("urban", "", "", urban), "");
});

test("map selects only a unique Zila Panchayat from a complete directory", () => {
  const zila = { entityId: "one", name: "First", district: "Example" };
  const complete = buildApiLocationIndex([page("jila-panchayat", [zila])]);
  assert.equal(uniqueZilaForDistrict(complete, "Example").entity.entityId, "one");
  const ambiguous = buildApiLocationIndex([page("jila-panchayat", [zila, { ...zila, entityId: "two" }])]);
  assert.equal(uniqueZilaForDistrict(ambiguous, "Example"), undefined);
  const partial = buildApiLocationIndex([page("jila-panchayat", [zila], "next")]);
  assert.equal(uniqueZilaForDistrict(partial, "Example"), undefined);
  assert.equal(uniqueZilaForDistrict(complete, "Other"), undefined);
});

test("map resolves an exact Zila name within a district without guessing on conflicts", () => {
  const agra = { entityId: "Agra", name: "Agra", district: "Agra" };
  const aligarh = { entityId: "Aligarh", name: "Aligarh", district: "Agra" };
  const index = buildApiLocationIndex([page("jila-panchayat", [agra, aligarh])]);
  assert.equal(uniqueZilaForDistrict(index, "agra").entity.entityId, "Agra");
  assert.equal(uniqueZilaForDistrict(index, "Aligarh"), undefined);
  const duplicateNames = buildApiLocationIndex([page("jila-panchayat", [agra, { ...agra, entityId: "another" }])]);
  assert.equal(uniqueZilaForDistrict(duplicateNames, "Agra"), undefined);
  const partial = buildApiLocationIndex([page("jila-panchayat", [agra, aligarh], "next")]);
  assert.equal(uniqueZilaForDistrict(partial, "Agra"), undefined);
});

test("API identities round-trip without local codes and missing parents stay missing", () => {
  const index = buildApiLocationIndex([page("gram-panchayat", [gp])]);
  const path = apiEntityPath("gram-panchayat", gp.entityId);
  assert.deepEqual(apiIdentity(path), { entityType: "gram-panchayat", entityId: gp.entityId });
  assert.equal(resolveApiLocation(index, path).location.entity.name, gp.name);
  assert.equal(index.locations[0].parentEntityId, undefined);
  assert.equal(resolveApiLocation(index, "/gp/bareilly/guessed/aaspur").kind, "unavailable");
});

test("duplicate IDs are rejected and same-name bodies remain separately addressable", () => {
  assert.throws(() => buildApiLocationIndex([page("gram-panchayat", [gp, gp])]), (error) => error.code === "DUPLICATE_ID");
  const index = buildApiLocationIndex([page("gram-panchayat", [gp, { ...gp, entityId: "another" }])]);
  assert.equal(index.locations.length, 2);
  assert.equal(resolveApiLocation(index, "/gp/bareilly/a/aaspur").kind, "unavailable");
});

test("conflicting urban classifications sharing an ID do not become distinct locations", () => {
  const duplicate = { entityId: "same", name: "Synthetic body", district: "Example" };
  assert.throws(() => buildApiLocationIndex([page("nagar-nikay", [
    { ...duplicate, nikayType: "NAGAR_NIGAM" },
    { ...duplicate, nikayType: "NAGAR_PANCHAYAT" },
  ])]), (error) => error.code === "DUPLICATE_ID" && /cannot be identified safely/.test(error.message));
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

test("location API pages reject duplicate IDs before returning them", async (t) => {
  const keys = ["SFC_API_BASE_URL", "SFC_API_TOKEN", "SFC_API_USERNAME", "SFC_API_PASSWORD", "SFC_API_CACHE_TTL_SECONDS"];
  const previous = keys.map((key) => process.env[key]);
  t.after(() => keys.forEach((key, index) => {
    if (previous[index] === undefined) delete process.env[key]; else process.env[key] = previous[index];
  }));
  process.env.SFC_API_BASE_URL = "https://duplicate-locations.invalid";
  process.env.SFC_API_TOKEN = "synthetic-token";
  process.env.SFC_API_CACHE_TTL_SECONDS = "0";
  delete process.env.SFC_API_USERNAME;
  delete process.env.SFC_API_PASSWORD;
  t.mock.method(globalThis, "fetch", async () => Response.json(page("nagar-nikay", [
    { entityId: "same", name: "Synthetic body", district: "Example", nikayType: "नगर निगम" },
    { entityId: "same", name: "Synthetic body", district: "Example", nikayType: "नगर पंचायत" },
  ])));
  await assert.rejects(() => loadLocationPage({ type: "nagar-nikay", district: "Example" }),
    (error) => error.code === "DUPLICATE_ID");
});
