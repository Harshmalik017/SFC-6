import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./helpers/load-ts.mjs";

const { parsePrapatraQuery } = loadTs("src/lib/api/query.ts");
const { loadFactsheet, AmbiguousDistrictFactsheetError } = loadTs("src/features/factsheets/server.ts");
const { fetchPrapatraPage } = loadTs("src/lib/api/prapatra-client.ts");
const { fetchAllPrapatraData } = loadTs("src/lib/api/prapatra-client.ts");
const { filtersFromQuery, queryFor } = loadTs("src/features/reports/filters.ts");
const { parsePrapatraResponse } = loadTs("src/lib/api/prapatra-types.ts");
const { buildFactsheetData } = loadTs("src/features/factsheets/data.ts");
const { apiConfig } = loadTs("src/lib/api/config.ts");
const { accessToken, authKey } = loadTs("src/lib/api/auth.ts");
const { reportApiFailure, PrapatraApiError } = loadTs("src/lib/api/errors.ts");

test("handled department failures warn without triggering a console error and retain the visitor notice", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const error = t.mock.method(console, "error", () => {});
  const failure = reportApiFailure(new PrapatraApiError(503, "API_NOT_CONFIGURED", "Contact the portal administrator.", 30), "State explorer");
  assert.deepEqual(failure, { status: 503, code: "API_NOT_CONFIGURED", message: "Contact the portal administrator.", retryAfterSeconds: 30 });
  assert.equal(error.mock.callCount(), 0);
  assert.deepEqual(warn.mock.calls[0].arguments, ["Department request unavailable", { scope: "State explorer", status: 503, code: "API_NOT_CONFIGURED" }]);
  const unexpected = reportApiFailure(new Error("private diagnostic detail"), "State explorer");
  assert.equal(unexpected.code, "INVALID_RESPONSE");
  assert.equal(error.mock.callCount(), 1);
  assert.doesNotMatch(JSON.stringify(error.mock.calls[0].arguments), /private diagnostic detail/);
});

test("configuration failures give administrator guidance without exposing configuration diagnostics", () => {
  const keys = ["SFC_API_BASE_URL", "SFC_API_TOKEN", "SFC_API_TIMEOUT_MS"];
  const previous = keys.map((key) => process.env[key]);
  try {
    delete process.env.SFC_API_TOKEN;
    assert.throws(() => apiConfig(), (error) => error.status === 503 && error.code === "API_NOT_CONFIGURED" &&
      error.message === "Department API access is not configured. Contact the portal administrator.");
    process.env.SFC_API_TOKEN = "test-only";
    process.env.SFC_API_BASE_URL = "not-a-url";
    const invalid = (error) => error.status === 503 && error.code === "API_CONFIGURATION_INVALID" &&
      /Contact the portal administrator/.test(error.message) && !/SFC_|HTTPS|integer/.test(error.message);
    assert.throws(() => apiConfig(), invalid);
    process.env.SFC_API_BASE_URL = "http://example.invalid";
    assert.throws(() => apiConfig(), invalid);
    process.env.SFC_API_BASE_URL = "https://example.invalid";
    process.env.SFC_API_TIMEOUT_MS = "-1";
    assert.throws(() => apiConfig(), invalid);
  } finally {
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key]; else process.env[key] = previous[index];
    });
  }
});

test("invalid report fields use visible labels and malformed links give a recovery action", () => {
  for (const [query, message] of [
    ["fy=2024-27", /financial year such as 2024-25/],
    ["forms=0", /form numbers between 1 and 12/],
    ["lang=unknown", /Hindi, English or both/],
    ["updatedSince=yesterday", /Updated Since/],
    ["pageSize=201", /Open Reports and select your filters again/],
    ["unknown=value", /Open Reports and select your filters again/],
  ]) {
    assert.throws(() => parsePrapatraQuery("gram-panchayat", new URLSearchParams(query)),
      (error) => error.status === 400 && error.code === "BAD_REQUEST" && message.test(error.message));
  }
});

test("service failures keep authorization and availability statuses with actionable public messages", async () => {
  const previous = { fetch: globalThis.fetch, base: process.env.SFC_API_BASE_URL, token: process.env.SFC_API_TOKEN };
  process.env.SFC_API_BASE_URL = "https://public-errors.invalid";
  process.env.SFC_API_TOKEN = "test-only";
  try {
    for (const [status, code, message] of [
      [401, "UNAUTHENTICATED", /expired.*Contact the portal administrator/],
      [403, "FORBIDDEN", /restricted.*Contact the portal administrator/],
      [404, "NOT_FOUND", /No department records/],
      [500, "API_ERROR", /temporarily unavailable.*try again/],
    ]) {
      globalThis.fetch = async () => new Response(null, { status });
      await assert.rejects(() => fetchPrapatraPage("gram-panchayat", { entityId: String(status) }),
        (error) => error.status === (status === 500 ? 502 : status) && error.code === code &&
          message.test(error.message) && !/API|status \d/.test(error.message));
    }
  } finally {
    globalThis.fetch = previous.fetch;
    for (const [key, value] of [["SFC_API_BASE_URL", previous.base], ["SFC_API_TOKEN", previous.token]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("query validation rejects silent boolean coercion, invalid forms, years, and foreign filters", () => {
  for (const query of ["includeZero=banana", "forms=0", "forms=13", "fy=2024-27", "pageSize=201", "nikayType=NAGAR_NIGAM", "updatedSince=yesterday"]) {
    assert.throws(() => parsePrapatraQuery("gram-panchayat", new URLSearchParams(query)), (error) => error.status === 400, query);
  }
  assert.deepEqual(parsePrapatraQuery("gram-panchayat", new URLSearchParams("forms=1,3&includeZero=false")).forms, [1, 3]);
});

test("canonical factsheets use exactly the requested body without statewide discovery and reject off-target records", async () => {
  const previous = { fetch: globalThis.fetch, base: process.env.SFC_API_BASE_URL, token: process.env.SFC_API_TOKEN, ttl: process.env.SFC_API_CACHE_TTL_SECONDS };
  process.env.SFC_API_BASE_URL = "https://factsheet.invalid";
  process.env.SFC_API_TOKEN = "test-only";
  process.env.SFC_API_CACHE_TTL_SECONDS = "0";
  const requests = [];
  let id = "exact-id";
  globalThis.fetch = async (input) => {
    requests.push(new URL(input));
    return Response.json({
      entityType: "gram-panchayat",
      data: [{ entity: { entityId: id, entityType: "gram-panchayat", district: "Bareilly", name: "API village" }, forms: [] }],
      page: { pageSize: 200, returned: 1, nextCursor: null }, generatedAt: "2026-11-03T11:34:00+05:30",
    });
  };
  try {
    const result = await loadFactsheet("/factsheet/gram-panchayat/exact-id", "rural");
    assert.equal(result.entity.name, "API village");
    assert.equal(requests.length, 1);
    assert.equal(requests[0].pathname, "/api/PrapatraData/GetPrapatraData");
    assert.equal(requests[0].searchParams.get("EntityType"), "gram-panchayat");
    assert.equal(requests[0].searchParams.get("EntityId"), "exact-id");
    assert.equal(requests[0].searchParams.get("forms"), "1,3,4,5,10,11");
    id = "wrong-id";
    await assert.rejects(() => loadFactsheet("/factsheet/gram-panchayat/exact-id", "rural"), (error) => error.code === "INVALID_RESPONSE");
    globalThis.fetch = async () => new Response("{", { status: 200 });
    await assert.rejects(() => fetchPrapatraPage("gram-panchayat", { entityId: "exact-id" }), (error) => error.status === 502);
  } finally {
    globalThis.fetch = previous.fetch;
    for (const [key, value] of [["SFC_API_BASE_URL", previous.base], ["SFC_API_TOKEN", previous.token], ["SFC_API_CACHE_TTL_SECONDS", previous.ttl]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("multiple district own-account records require an explicit choice and exact-ID loading", async (t) => {
  const config = {
    SFC_API_BASE_URL: "https://district-selection.invalid",
    SFC_API_TOKEN: "synthetic-token",
    SFC_API_CACHE_TTL_SECONDS: "0",
    SFC_API_USERNAME: undefined,
    SFC_API_PASSWORD: undefined,
  };
  const previous = Object.fromEntries(Object.keys(config).map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  for (const [key, value] of Object.entries(config)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  const records = ["one", "two"].map((id) => ({
    entity: { entityId: id, entityType: "jila-panchayat", name: `Body ${id}`, district: "Example" }, forms: [],
  }));
  t.mock.method(globalThis, "fetch", async (input) => {
    const id = new URL(input).searchParams.get("EntityId");
    const data = id ? records.filter((record) => record.entity.entityId === id) : records;
    return Response.json({
      entityType: "jila-panchayat", data, page: { pageSize: 200, returned: data.length, nextCursor: null },
      generatedAt: "2026-11-03T11:34:00+05:30",
    });
  });
  let choices;
  await assert.rejects(() => loadFactsheet("/district/Example", "rural"), (error) => {
    assert.ok(error instanceof AmbiguousDistrictFactsheetError);
    assert.equal(error.code, "AMBIGUOUS_DISTRICT");
    choices = error.choices;
    return true;
  });
  assert.deepEqual(choices.map((choice) => choice.name), ["Body one", "Body two"]);
  const selected = await loadFactsheet(choices[0].path, "rural");
  assert.equal(selected.entity.entityId, "one");
  await assert.rejects(loadFactsheet("/jila-panchayat/Example", "rural"), { code: "AMBIGUOUS_DISTRICT" });
  records[1].entity.name = "Example";
  assert.equal((await loadFactsheet("/jila-panchayat/Example", "rural")).entity.entityId, "two");
  records[1].entity.entityId = "one";
  await assert.rejects(() => loadFactsheet("/district/Example", "rural"), (error) => error.code === "DUPLICATE_ID");
});

test("upstream form supersets are limited to the requested forms without changing their values or page", async (t) => {
  const config = {
    SFC_API_BASE_URL: "https://form-superset.invalid",
    SFC_API_TOKEN: "synthetic-token",
    SFC_API_CACHE_TTL_SECONDS: "60",
    SFC_API_USERNAME: undefined,
    SFC_API_PASSWORD: undefined,
  };
  const previous = Object.fromEntries(Object.keys(config).map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  for (const [key, value] of Object.entries(config)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  const forms = [1, 2, 3].map((formNo) => ({
    formNo, title: `Synthetic form ${formNo}`, unit: "COUNT",
    columns: [{ key: "value", label: "Value" }],
    items: [{ head: "", subHead: null, label: "Synthetic measure", values: { value: formNo === 1 ? 0 : null } }],
  }));
  const page = { pageSize: 1, returned: 1, nextCursor: "synthetic-next" };
  const payload = {
    entityType: "gram-panchayat", generatedAt: "2026-11-03T11:34:00+05:30",
    data: [{ entity: { entityId: "selected-body", name: "Synthetic body", district: "Bareilly" }, forms }],
    page,
  };
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(payload));
  const selected = await fetchPrapatraPage("gram-panchayat", { forms: [1, 3], pageSize: 1 });
  assert.deepEqual(selected.data[0].forms.map((form) => form.formNo), [1, 3]);
  assert.deepEqual(selected.data[0].forms.map((form) => form.items[0].values), [{ value: 0 }, { value: null }]);
  assert.deepEqual(selected.page, page);
  const cached = await fetchPrapatraPage("gram-panchayat", { forms: [1, 3], pageSize: 1 });
  assert.deepEqual(cached, selected);
  assert.equal(fetch.mock.callCount(), 1);
  const unfiltered = await fetchPrapatraPage("gram-panchayat", { pageSize: 1 });
  assert.deepEqual(unfiltered.data[0].forms.map((form) => form.formNo), [1, 2, 3]);
});

test("shared report links restore filters, cursor and timezone without losing false booleans", () => {
  const { filters, cursor } = filtersFromQuery("entityType=nagar-nikay&district=Bareilly&forms=5&lang=en&includeZero=false&cursor=next&updatedSince=2026-11-03T10%3A00%3A00Z");
  assert.equal(filters.language, "en");
  assert.equal(filters.includeZero, false);
  assert.equal(filters.updatedSince, "2026-11-03T15:30");
  assert.equal(new URLSearchParams(queryFor(filters, cursor)).get("updatedSince"), "2026-11-03T15:30:00+05:30");
  assert.equal(cursor, "next");
});

test("single-language API responses need one actual label, not a fabricated translation", () => {
  const response = {
    entityType: "gram-panchayat", generatedAt: "2026-11-03T11:34:00+05:30",
    page: { pageSize: 1, returned: 1, nextCursor: null },
    data: [{ entity: { entityId: "test", name: "Synthetic body", district: "Bareilly" }, forms: [{
      formNo: 1, title: "Profile", unit: "COUNT", columns: [{ key: "value", label: "Value" }],
      items: [{ head: "", subHead: null, label: "Population", values: { value: 0 } }],
    }] }],
  };
  assert.equal(parsePrapatraResponse(response).data[0].forms[0].items[0].labelHi, "");
  delete response.data[0].forms[0].items[0].label;
  assert.throws(() => parsePrapatraResponse(response), /at least one label/);
});

test("documented null labels, headings and units are parsed without inventing area units", () => {
  const response = {
    entityType: "nagar-nikay", generatedAt: "2026-11-03T11:34:00+05:30",
    page: { pageSize: 1, returned: 1, nextCursor: null },
    data: [{ entity: { entityId: "test", name: "Synthetic body", district: "Bareilly", nikayType: "नगरनिगम" }, forms: [{
      formNo: 1, title: "Profile", unit: "MIXED",
      columns: [{ key: "value", labelHi: null, label: "Value", group: null }],
      items: [
        { head: null, subHead: null, labelHi: null, label: "Area", unit: "AREA", values: { value: 0 } },
        { head: "", subHead: null, labelHi: "Text", label: null, unit: "TEXT", values: { value: "text" } },
        { head: "", subHead: null, label: "Other", unit: null, values: { value: null } },
      ],
    }] }],
  };
  const parsed = parsePrapatraResponse(response);
  assert.equal(parsed.data[0].entity.nikayType, "NAGAR_NIGAM");
  assert.deepEqual(parsed.data[0].forms[0].items.map((item) => item.unit), ["AREA", "TEXT", undefined]);
  assert.equal(parsed.data[0].forms[0].items[0].head, "");
  assert.equal(parsed.data[0].forms[0].items[0].values.value, 0);
  assert.equal(parsed.data[0].forms[0].items[2].values.value, null);
  response.page.returned = 3;
  assert.throws(() => parsePrapatraResponse(response), /valid page metadata/);
});

test("Hindi Nagar Nikay classifications are normalized without accepting unknown classifications", () => {
  const body = {
    entityType: "nagar-nikay", generatedAt: "2026-11-03T11:34:00+05:30",
    page: { pageSize: 1, returned: 1, nextCursor: null },
    data: [{ entity: { entityId: "test", name: "Synthetic body", district: "Example" }, forms: [] }],
  };
  for (const [source, expected] of [
    ["नगर निगम", "NAGAR_NIGAM"],
    ["नगर पालिका परिषद", "NAGAR_PALIKA_PARISHAD"],
    ["नगर पंचायत", "NAGAR_PANCHAYAT"],
    ["NAGAR_PANCHAYAT", "NAGAR_PANCHAYAT"],
  ]) {
    body.data[0].entity.nikayType = source;
    assert.equal(parsePrapatraResponse(body).data[0].entity.nikayType, expected);
  }
  body.data[0].entity.nikayType = "unknown";
  assert.throws(() => parsePrapatraResponse(body), /supported Nagar Nikay type/);
});

test("district urban totals reject conflicting records with the same body ID", () => {
  const entity = { entityId: "same", entityType: "nagar-nikay", name: "Synthetic body", district: "Example" };
  const response = {
    entityType: "nagar-nikay", generatedAt: "2026-11-03T11:34:00+05:30",
    page: { pageSize: 2, returned: 2, nextCursor: null },
    data: [
      { entity: { ...entity, nikayType: "NAGAR_NIGAM" }, forms: [] },
      { entity: { ...entity, nikayType: "NAGAR_PANCHAYAT" }, forms: [] },
    ],
  };
  assert.throws(() => buildFactsheetData({ path: "/district/Example", district: "Example", types: ["nagar-nikay"], view: "urban" }, [response]),
    (error) => error.code === "DUPLICATE_ID" && /cannot be calculated safely/.test(error.message));
});

for (const wrapped of [false, true]) {
test(`${wrapped ? "wrapped" : "top-level"} login is shared and renewed once after an expired token`, async () => {
  const keys = ["SFC_API_BASE_URL", "SFC_API_TOKEN", "SFC_API_USERNAME", "SFC_API_PASSWORD", "SFC_API_CACHE_TTL_SECONDS"];
  const previous = keys.map((key) => process.env[key]);
  const oldFetch = globalThis.fetch;
  process.env.SFC_API_BASE_URL = `https://auth-${wrapped ? "wrapped" : "top-level"}-test.invalid`;
  delete process.env.SFC_API_TOKEN;
  process.env.SFC_API_USERNAME = "synthetic-user";
  process.env.SFC_API_PASSWORD = "synthetic-password";
  process.env.SFC_API_CACHE_TTL_SECONDS = "0";
  let loginCount = 0;
  const headers = [];
  globalThis.fetch = async (input, options) => {
    const url = new URL(input);
    if (url.pathname.endsWith("/login")) {
      loginCount++;
      assert.equal(options.method, "POST");
      assert.deepEqual(JSON.parse(options.body), { username: "synthetic-user", password: "synthetic-password" });
      const data = { token: `synthetic-token-${loginCount}`, requiresTwoFactor: false };
      return Response.json(wrapped ? { success: true, message: "Synthetic login", data } : data);
    }
    assert.equal(url.pathname, "/api/PrapatraData/GetPrapatraData");
    headers.push(options.headers.Authorization);
    if (options.headers.Authorization === "Bearer synthetic-token-1" && url.searchParams.get("EntityId") === "expired") {
      return new Response(null, { status: 401 });
    }
    const id = url.searchParams.get("EntityId");
    return Response.json({
      entityType: "gram-panchayat", generatedAt: "2026-11-03T11:34:00+05:30",
      data: [{ entity: { entityId: id, name: "Synthetic body", district: "Bareilly" }, forms: [] }],
      page: { pageSize: 1, returned: 1, nextCursor: null },
    });
  };
  try {
    await Promise.all([
      fetchPrapatraPage("gram-panchayat", { entityId: "first" }),
      fetchPrapatraPage("gram-panchayat", { entityId: "second" }),
    ]);
    assert.equal(loginCount, 1);
    await fetchPrapatraPage("gram-panchayat", { entityId: "expired" });
    assert.equal(loginCount, 2);
    assert.deepEqual(headers.slice(-2), ["Bearer synthetic-token-1", "Bearer synthetic-token-2"]);
  } finally {
    globalThis.fetch = oldFetch;
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key]; else process.env[key] = previous[index];
    });
  }
});
}

test("invalid or unsuccessful login responses are rejected without caching their tokens", async (t) => {
  const invalid = [
    null,
    {},
    { success: true, data: null },
    { success: true, data: { token: " " } },
    { success: true, data: { token: 123 } },
    { success: false, data: { token: "must-not-use" } },
    { success: false, token: "must-not-use" },
    { success: true, data: { token: "must-not-use", requiresTwoFactor: true } },
  ];
  let payload;
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(payload));
  for (const [index, response] of invalid.entries()) {
    const config = {
      baseUrl: `https://invalid-auth-${index}.invalid`,
      auth: { kind: "credentials", username: "synthetic-user", password: "synthetic-password" },
      timeoutMs: 1000,
      cacheTtlMs: 0,
    };
    const key = authKey(config);
    payload = response;
    await assert.rejects(() => accessToken(config, key, AbortSignal.timeout(1000)),
      (error) => error.status === 502 && error.code === "INVALID_AUTH_RESPONSE" && !error.message.includes("must-not-use"));
    payload = { success: true, data: { token: "valid-synthetic-token" } };
    assert.equal(await accessToken(config, key, AbortSignal.timeout(1000)), "valid-synthetic-token");
  }
  assert.equal(fetch.mock.callCount(), invalid.length * 2);
});

test("page cache coalesces identical requests, is credential-scoped and evicts old entries", async () => {
  const previous = { fetch: globalThis.fetch, base: process.env.SFC_API_BASE_URL, token: process.env.SFC_API_TOKEN, ttl: process.env.SFC_API_CACHE_TTL_SECONDS };
  process.env.SFC_API_BASE_URL = "https://cache.invalid";
  process.env.SFC_API_TOKEN = "test-cache-a";
  process.env.SFC_API_CACHE_TTL_SECONDS = "60";
  let requests = 0;
  globalThis.fetch = async (input) => {
    requests++;
    const id = new URL(input).searchParams.get("EntityId");
    return Response.json({
      entityType: "gram-panchayat", generatedAt: "2026-11-03T11:34:00+05:30",
      data: [{ entity: { entityId: id, name: "Synthetic body", district: "Bareilly" }, forms: [] }],
      page: { pageSize: 1, returned: 1, nextCursor: null },
    });

  };
  try {
    await Promise.all([fetchPrapatraPage("gram-panchayat", { entityId: "shared" }), fetchPrapatraPage("gram-panchayat", { entityId: "shared" })]);
    assert.equal(requests, 1);
    for (let index = 0; index < 129; index++) await fetchPrapatraPage("gram-panchayat", { entityId: `id-${index}` });
    const before = requests;
    await fetchPrapatraPage("gram-panchayat", { entityId: "id-128" });
    assert.equal(requests, before);
    await fetchPrapatraPage("gram-panchayat", { entityId: "shared" });
    assert.equal(requests, before + 1);
    process.env.SFC_API_TOKEN = "test-cache-b";
    await fetchPrapatraPage("gram-panchayat", { entityId: "shared" });
    assert.equal(requests, before + 2);
  } finally {
    globalThis.fetch = previous.fetch;
    for (const [key, value] of [["SFC_API_BASE_URL", previous.base], ["SFC_API_TOKEN", previous.token], ["SFC_API_CACHE_TTL_SECONDS", previous.ttl]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("aggregate budget exhaustion is a timeout, not a user cancellation or partial success", async () => {
  const previous = { fetch: globalThis.fetch, timeout: AbortSignal.timeout, base: process.env.SFC_API_BASE_URL, token: process.env.SFC_API_TOKEN, ttl: process.env.SFC_API_CACHE_TTL_SECONDS };
  const budget = new AbortController();
  process.env.SFC_API_BASE_URL = "https://budget.invalid";
  process.env.SFC_API_TOKEN = "test-budget";
  process.env.SFC_API_CACHE_TTL_SECONDS = "0";
  AbortSignal.timeout = (duration) => duration === 60_000 ? budget.signal : previous.timeout(duration);
  globalThis.fetch = async () => { budget.abort(); throw new DOMException("Aborted", "AbortError"); };
  try {
    await assert.rejects(() => fetchAllPrapatraData("gram-panchayat", { district: "Bareilly" }), (error) => error.status === 504 && error.code === "API_TIMEOUT");
  } finally {
    globalThis.fetch = previous.fetch;
    AbortSignal.timeout = previous.timeout;
    for (const [key, value] of [["SFC_API_BASE_URL", previous.base], ["SFC_API_TOKEN", previous.token], ["SFC_API_CACHE_TTL_SECONDS", previous.ttl]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
