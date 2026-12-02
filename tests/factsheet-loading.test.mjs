import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadTs } from "./helpers/load-ts.mjs";

const { default: Loading } = loadTs("src/app/loading.tsx");
const { Dialog } = loadTs("src/components/ui/dialog.tsx");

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
