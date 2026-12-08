import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadTs } from "./helpers/load-ts.mjs";

const { default: Loading } = loadTs("src/app/loading.tsx");
const { Dialog } = loadTs("src/components/ui/dialog.tsx");
const { fetchSelectedForms } = loadTs("src/features/factsheets/components/form-view-button.tsx");

test("route loading is visible before hydration with one accessible status", () => {
  const html = renderToStaticMarkup(createElement(Loading));
  assert.match(html, /<dialog\b[^>]*\bopen=""/);
  assert.match(html, /aria-labelledby="[^"]+"/);
  assert.equal((html.match(/role="status"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /<button/);
});

test("regular dialogs remain closed before hydration while cancellable loading retains a close action", () => {
  const preview = renderToStaticMarkup(createElement(Dialog, {
    title: "Preview", onClose() {},
  }, "Ready"));
  assert.doesNotMatch(preview, /<dialog\b[^>]*\bopen=""/);
  const loading = renderToStaticMarkup(createElement(Dialog, {
    title: "Preview", loading: true, onClose() {}, closeLabel: "Cancel preview",
  }, "Loading"));
  assert.match(loading, /<dialog\b[^>]*\bopen=""/);
  assert.match(loading, /<button\b[^>]*>Cancel preview<\/button>/);
});

test("full-form viewing loads selected body values and refuses ambiguous records", async () => {
  const previous = globalThis.fetch;
  const entity = { entityType: "gram-panchayat", entityId: "Example", district: "Agra" };
  const form = {
    formNo: 1, title: "Profile", unit: "COUNT", columns: [{ key: "value" }],
    items: [{ head: "", subHead: null, label: "Population", values: { value: 42 } }],
  };
  let district = "Agra";
  globalThis.fetch = async (input) => {
    const url = new URL(input, "http://localhost");
    assert.equal(url.searchParams.get("entityId"), "Example");
    assert.equal(url.searchParams.get("district"), "Agra");
    assert.equal(url.searchParams.has("forms"), false);
    return Response.json({
      entityType: entity.entityType, data: [{ entity: { ...entity, district, name: "Example" }, forms: [form] }],
      page: { pageSize: 200, returned: 1, nextCursor: null }, generatedAt: "2026-11-03T11:34:00+05:30",
    });
  };
  try {
    const forms = await fetchSelectedForms(entity, new AbortController().signal);
    assert.equal(forms[0].items[0].values.value, 42);
    district = "Other";
    await assert.rejects(() => fetchSelectedForms(entity, new AbortController().signal), (error) => error.code === "AMBIGUOUS_LOCATION");
  } finally {
    globalThis.fetch = previous;
  }
});
