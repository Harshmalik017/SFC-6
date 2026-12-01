const fs = require("node:fs");
const path = require("node:path");
const sourcePath = process.argv[2];
const outputPath = path.join(process.cwd(), "data", "prapatra-catalog.json");
const sourceBlocks = JSON.parse(fs.readFileSync(sourcePath, "utf8"));

function extractObject(text, start) {
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) {
      return { text: text.slice(start, index + 1), end: index + 1 };
    }
  }
  return null;
}

const specs = [
  { index: 27, id: "gram-panchayat", label: "Gram Panchayat", count: 12 },
  { index: 31, id: "kshetra-panchayat", label: "Kshetra Panchayat", count: 6 },
  { index: 37, id: "jila-panchayat", label: "Zila Panchayat", count: 12 },
  { index: 42, id: "nagar-nikay", label: "Nagar Nikay", count: 19 },
];

const catalog = specs.map((spec) => {
  const block = sourceBlocks.find((item) => item.index === spec.index);
  if (!block) throw new Error(`Missing API block ${spec.index}`);
  const starts = [...block.text.matchAll(/\{\s*"formNo"\s*:/g)].map((match) => match.index);
  const forms = starts.map((start, index) => {
    const segment = block.text.slice(start, starts[index + 1] ?? block.text.length);
    let parsed = extractObject(segment, 0);
    if (!parsed) parsed = { text: segment.trim().replace(/,\s*$/, "") + "}" };
    const form = JSON.parse(parsed.text);
    return {
      formNo: form.formNo,
      title: form.title,
      titleHi: form.titleHi,
      unit: form.unit,
      columns: form.columns,
      items: form.items,
      note: form.note ?? null,
      ...(form.total ? { total: form.total } : {}),
      ...(form.check ? { check: form.check } : {}),
      indicatorCount: form.items.length,
      indicators: form.items.map((item) => ({
        heading: item.head,
        subheading: item.subHead,
        label: item.label || item.labelHi,
        labelHi: item.labelHi,
        unit: item.unit || form.unit,
      })),
    };
  });
  if (forms.length !== spec.count) {
    throw new Error(`${spec.label}: expected ${spec.count} forms, found ${forms.length}`);
  }
  return { id: spec.id, label: spec.label, forms };
});

fs.writeFileSync(outputPath, JSON.stringify(catalog, null, 2) + "\n");
console.log(`Wrote ${catalog.flatMap((category) => category.forms).length} forms to ${outputPath}`);
