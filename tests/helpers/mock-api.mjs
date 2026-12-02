import http from "node:http";
import fs from "node:fs";

const catalog = JSON.parse(fs.readFileSync(new URL("../fixtures/prapatra-contract.json", import.meta.url), "utf8"));
const requests = [];
const entities = {
  "gram-panchayat": [{ entityId: "gp-test", name: "Synthetic Gram Panchayat", district: "Bareilly" }],
  "kshetra-panchayat": [{ entityId: "kp-test", name: "Synthetic Block", district: "Bareilly" }],
  "jila-panchayat": [{ entityId: "jp-test", name: "Synthetic Zila Panchayat", district: "Bareilly" }, { entityId: "jp-agra-test", name: "Synthetic Agra ZP", district: "Agra" }],
  "nagar-nikay": [{ entityId: "nn-test", name: "Synthetic Nagar Nikay", district: "Bareilly", nikayType: "NAGAR_PANCHAYAT" }],
};
const server = http.createServer((request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  response.setHeader("Content-Type", "application/json");
  if (url.pathname === "/__requests") return response.end(JSON.stringify(requests));
  if (url.pathname === "/__reset") { requests.length = 0; return response.end("{}"); }
  requests.push({ path: url.pathname, query: Object.fromEntries(url.searchParams) });
  const type = url.pathname.split("/").at(-1);
  const category = catalog.find((entry) => entry.id === type);
  if (!category || !url.pathname.startsWith("/v1/prapatra-data/")) { response.statusCode = 404; return response.end("{}"); }
  const selectedForms = url.searchParams.get("forms")?.split(",").map(Number);
  const size = Number(url.searchParams.get("pageSize") || 50);
  const filtered = entities[type].filter((entity) =>
    (!url.searchParams.has("district") || entity.district === url.searchParams.get("district")) &&
    (!url.searchParams.has("entityId") || url.searchParams.get("entityId").split(",").includes(entity.entityId)) &&
    (!url.searchParams.has("nikayType") || entity.nikayType === url.searchParams.get("nikayType")));
  const data = filtered.slice(0, size).map((entity) => ({
    entity: { ...entity, entityType: type },
    forms: category.forms.filter((form) => !selectedForms || selectedForms.includes(form.formNo)).map((form) => ({
      ...form,
      items: form.items.map((item) => ({
        ...item,
        values: item.values ? Object.fromEntries(Object.keys(item.values).map((key) => [key, (item.unit ?? form.unit) === "BOOLEAN" ? false : 0])) : item.values,
      })),
    })),
  }));
  response.end(JSON.stringify({ entityType: type, data, page: { pageSize: size, returned: data.length, nextCursor: null }, generatedAt: "2026-11-03T11:34:00+05:30" }));
});
server.listen(0, "127.0.0.1", () => console.log(`MOCK_API_READY http://127.0.0.1:${server.address().port}`));
