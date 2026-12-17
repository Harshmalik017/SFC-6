import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadTs } from "./helpers/load-ts.mjs";

const { buildApiLocationIndex, resolveApiLocation, apiEntityPath, apiIdentity, districtLocationKey, explorerDestination, zilaDistrictPath } = loadTs("src/features/locations/api-locations.ts");
const { loadApiLocations, loadLocationPage } = loadTs("src/features/locations/server.ts");
const { GET: getLocations } = loadTs("src/app/api/locations/route.ts");
const { default: EntityFactsheet } = loadTs("src/app/factsheet/[entityType]/[entityId]/page.tsx");
const { default: ZilaFactsheet } = loadTs("src/app/jila-panchayat/[d]/page.tsx");
const { default: DistrictFactsheet } = loadTs("src/app/district/[d]/page.tsx");
const { GET: getDistrictDirectory } = loadTs("src/app/api/locations/directory/route.ts");
const { loadDistrictDirectory, masterDistrictName, masterDistrictNames, resolveMasterLocation } = loadTs("src/features/locations/master-locations.ts");
const { legacyFactsheetDistrict, loadFactsheet, loadMasterForms } = loadTs("src/features/factsheets/server.ts");
const page = (type, entities, nextCursor = null) => ({
  entityType: type, data: entities.map((entity) => ({ entity: { entityType: type, ...entity }, forms: [] })),
  page: { pageSize: 25, returned: entities.length, nextCursor }, generatedAt: "2026-11-03T11:34:00+05:30",
});
const gp = { entityId: "API/id ?#", name: "Aaspur", district: "Bareilly" };

test("explorer opens selected Zila, block, Gram Panchayat or individual urban record", () => {
  const zila = zilaDistrictPath("Bareilly");
  const block = apiEntityPath("kshetra-panchayat", "KP", "Bareilly");
  const village = apiEntityPath("gram-panchayat", "GP", "Bareilly");
  const urban = apiEntityPath("nagar-nikay", "NN", "Bareilly");
  assert.equal(explorerDestination("rural", zila, "", ""), zila);
  assert.equal(explorerDestination("rural", zila, block, ""), block);
  assert.equal(explorerDestination("rural", zila, "", village), zila);
  assert.equal(explorerDestination("rural", zila, block, village), village);
  assert.equal(explorerDestination("urban", zila, "", ""), "");
  assert.equal(explorerDestination("urban", zila, "", urban), urban);
  assert.equal(explorerDestination("urban", "", "", urban), "");
});

test("the workbook gives every map shape one district, including its legacy aliases", () => {
  const { districts } = JSON.parse(readFileSync(new URL("../src/assets/maps/up-map.json", import.meta.url), "utf8"));
  const workbookNames = districts.map(({ name }) => masterDistrictName(name));
  assert.equal(workbookNames.length, 75);
  assert.deepEqual(new Set(workbookNames), new Set(masterDistrictNames));
  assert.equal(new Set(masterDistrictNames.map(districtLocationKey)).size, 75);
  assert.equal(zilaDistrictPath(masterDistrictName("Bhadohi")), "/jila-panchayat/Sant%20Ravidas%20Nagar");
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
  const params = Promise.resolve({ d: "Sant%20Ravidas%20Nagar" });
  const zila = await ZilaFactsheet({ params });
  const district = await DistrictFactsheet({ params, searchParams: Promise.resolve({}) });
  assert.equal(legacyFactsheetDistrict(zila.props.path), "Sant Ravidas Nagar");
  assert.equal(legacyFactsheetDistrict(district.props.path), "Sant Ravidas Nagar");
});

test("workbook directory returns the full Sitapur hierarchy with names, scoped links and no report lookup", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => assert.fail("Directory requested a department report"));
  const response = await getDistrictDirectory(new Request("http://localhost/api/locations/directory?district=Sitapur"));
  assert.equal(response.status, 200);
  const { blocks, villages, urban } = await response.json();
  assert.deepEqual([blocks.length, villages.length, urban.length], [19, 1588, 11]);
  const block = blocks.find(({ name }) => name === "Ailiya");
  const village = villages.find(({ name }) => name === "Advenia Grant");
  assert.equal(village.block, block.slug);
  assert.ok(villages.some((entry) => entry.block !== block.slug));
  assert.equal(apiIdentity(village.slug).entityId, "88908");
  const borough = urban.find(({ name }) => name === "SIDHAULI (Nagar Panchayat)");
  assert.equal(resolveMasterLocation(borough.slug).nikayType, "NAGAR_PANCHAYAT");
  assert.throws(() => resolveMasterLocation(borough.slug.replace("district=Sitapur", "district=Agra")), { code: "DIRECTORY_NOT_FOUND" });
  assert.equal(apiIdentity(loadDistrictDirectory("Rae Bareli").blocks[0].slug).district, "Raebareli");
  assert.equal(fetch.mock.callCount(), 0);
});

test("master factsheets preserve distinct village links and use only a uniquely matched department report", async (t) => {
  const setup = { SFC_API_BASE_URL: "https://master-factsheets.invalid", SFC_API_TOKEN: "test-only", SFC_API_CACHE_TTL_SECONDS: "0" };
  for (const [key, value] of Object.entries(setup)) {
    const saved = process.env[key];
    process.env[key] = value;
    t.after(() => { if (saved === undefined) delete process.env[key]; else process.env[key] = saved; });
  }
  const { blocks, villages, urban } = loadDistrictDirectory("Sitapur");
  const village = villages.find(({ name }) => name === "Advenia Grant");
  const similar = villages.filter(({ name }) => name === "Angrasi");
  const ulb = urban.find(({ name }) => name === "SIDHAULI (Nagar Panchayat)");
  assert.equal(similar.length, 3);
  assert.equal(new Set(similar.map(({ slug }) => slug)).size, 3);
  let repeatMatch = false;
  let upstreamFailure = false;
  const fetch = t.mock.method(globalThis, "fetch", async (input) => {
    const params = new URL(input).searchParams;
    const type = params.get("EntityType");
    assert.equal(params.get("District"), "Sitapur");
    if (type === "gram-panchayat") {
      assert.equal(params.get("EntityId"), "Advenia Grant");
      return Response.json(page(type, [{ entityId: "Advenia Grant", name: "Advenia Grant", district: "Sitapur" }]));
    }
    if (type === "kshetra-panchayat") return upstreamFailure ? new Response(null, { status: 404 }) : Response.json(page(type, []));
    assert.equal(params.has("EntityId"), false);
    const entity = { entityId: "NP, SIDHAULI", name: "NP, SIDHAULI", district: "Sitapur" };
    const actual = { ...entity, nikayType: "NAGAR_PANCHAYAT" };
    return Response.json(page(type, [actual, { ...entity, nikayType: "NAGAR_NIGAM" }, ...(repeatMatch ? [actual] : [])]));
  });
  await assert.rejects(loadFactsheet(similar[0].slug, "rural"), { code: "AMBIGUOUS_LOCATION" });
  assert.equal(fetch.mock.callCount(), 0);
  const route = await EntityFactsheet({
    params: Promise.resolve({ entityType: "gram-panchayat", entityId: "88908" }),
    searchParams: Promise.resolve({ district: "Sitapur", directory: "master" }),
  });
  assert.equal(route.props.path, village.slug);
  assert.equal((await loadFactsheet(village.slug, "rural")).entity.name, "Advenia Grant");
  const block = blocks.find(({ name }) => name === "Ailiya").slug;
  await assert.rejects(loadFactsheet(block, "rural"), { code: "NO_PRAPATRA_SUBMITTED" });
  upstreamFailure = true;
  await assert.rejects(loadFactsheet(block, "rural"), { code: "NOT_FOUND" });
  assert.equal((await loadFactsheet(ulb.slug, "urban")).entity.nikayType, "NAGAR_PANCHAYAT");
  assert.equal((await loadMasterForms(ulb.slug)).data.length, 1);
  repeatMatch = true;
  await assert.rejects(loadFactsheet(ulb.slug, "urban"), { code: "AMBIGUOUS_LOCATION" });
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

test("initial directory recovers a timeout and the retry route also returns all 75 districts", async (t) => {
  t.mock.method(console, "warn", () => {});
  const config = {
    SFC_API_BASE_URL: "https://statewide-directory.invalid",
    SFC_API_TOKEN: "synthetic-token",
    SFC_API_USERNAME: undefined,
    SFC_API_PASSWORD: undefined,
    SFC_API_CACHE_TTL_SECONDS: "0",
  };
  const previous = Object.entries(config).map(([key, value]) => {
    const saved = process.env[key];
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
    return [key, saved];
  });
  t.after(() => previous.forEach(([key, value]) => {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }));
  const entities = Array.from({ length: 75 }, (_, i) => ({ entityId: `${i}`, name: `District ${i}`, district: `District ${i}` }));
  let requests = 0;
  let partial = false;
  const firstBudget = new AbortController();
  const timeout = AbortSignal.timeout;
  t.mock.method(AbortSignal, "timeout", (duration) => requests === 0 ? firstBudget.signal : timeout(duration));
  t.mock.method(globalThis, "fetch", async (input, { signal }) => {
    requests++;
    const size = Number(new URL(input).searchParams.get("PageSize"));
    if (requests === 1) {
      return new Response(new ReadableStream({
        start(stream) {
          firstBudget.abort();
          stream.error(signal.reason);
        },
      }));
    }
    const response = page("jila-panchayat", entities.slice(0, size), partial || size < entities.length ? "continuation" : null);
    response.page.pageSize = size;
    return Response.json(response);
  });
  const initial = await loadApiLocations({ type: "jila-panchayat" });
  assert.equal(initial.districts.length, 75);
  assert.equal(requests, 2);
  const retry = await getLocations(new Request("http://localhost/api/locations?type=jila-panchayat"));
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).data.length, 75);
  assert.equal(requests, 3);
  partial = true;
  const incomplete = await getLocations(new Request("http://localhost/api/locations?type=jila-panchayat"));
  assert.equal(incomplete.status, 502);
  assert.equal((await incomplete.json()).error.code, "INCOMPLETE_DIRECTORY");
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
