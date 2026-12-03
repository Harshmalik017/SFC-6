import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./helpers/load-ts.mjs";

const { FACTSHEET_FORMATS } = loadTs("src/features/factsheets/formats.ts");
const { loadFactsheetFormat } = loadTs("src/features/factsheets/templates.ts");
const { demoTables } = loadTs("src/features/factsheets/demo.ts");
const { buildSections } = loadTs("src/features/factsheets/summary-model.ts");

const num = (value) => Number(String(value).replace(/,/g, ""));
const labelOf = (row) => (Array.isArray(row) ? row[0] : row);
const demoFor = async (id) => demoTables((await loadFactsheetFormat(FACTSHEET_FORMATS.find((format) => format.id === id))).tables);
const rowValues = (table, pattern) => {
  const index = table.rows.findIndex((row) => pattern.test(labelOf(row)));
  assert.ok(index >= 0, `${table.id}: ${pattern}`);
  return table.data[index];
};

test("demo population groups are subsets of the population and male + female = total", async () => {
  const [gram] = await demoFor("gram-panchayat-rural").then((tables) => tables.filter((table) => table.id === "gram-panchayat-form-1"));
  const [female, male, total] = [/^Female$/, /^Male$/, /^Total$/].map((pattern) => num(rowValues(gram, pattern)[0]));
  assert.equal(female + male, total);
  let groupTotal = 0;
  for (const group of ["SC", "ST", "OBC"]) {
    const [f, m, t] = ["Female", "Male", "total"].map((part) => num(rowValues(gram, new RegExp(`^${group} . ${part}$`, "i"))[0]));
    assert.equal(f + m, t, group);
    assert.ok(f <= female && m <= male, group);
    groupTotal += t;
  }
  assert.ok(groupTotal < total);
  for (const pattern of [/^Medical colleges$/, /^Private hospitals$/, /^Degree \/ PG college . Government$/]) assert.ok(num(rowValues(gram, pattern)[0]) <= 4, String(pattern));

  for (const id of ["block-rural", "nagar-nikay-urban", "district-urban"]) {
    for (const table of (await demoFor(id)).filter((candidate) => candidate.id.endsWith("form-1"))) {
      const columns = table.columnKeys ?? table.cols;
      const [male, female, sum] = ["male", "female", "total"].map((key) => columns.indexOf(key));
      const base = table.data[0];
      table.data.forEach((row, index) => {
        if (!/population|castes|tribes/i.test(labelOf(table.rows[index])) || row[sum] === "—") return;
        assert.equal(num(row[male]) + num(row[female]), num(row[sum]), `${table.id} ${labelOf(table.rows[index])}`);
        assert.ok(num(row[male]) <= num(base[male]) && num(row[female]) <= num(base[female]), `${table.id} ${labelOf(table.rows[index])}`);
      });
    }
  }
});

test("demo spending stays below income for every format and year", async () => {
  for (const format of FACTSHEET_FORMATS) {
    const tables = await demoFor(format.id);
    for (const income of tables.filter((table) => /(^|\/ )Income/.test(table.title))) {
      const group = income.title.includes(" / ") ? income.title.split(" / ")[0] : "";
      const expense = tables.find((table) => /(^|\/ )(Expenditure|Essential services expenditure)$/.test(table.title) && (table.title.includes(" / ") ? table.title.split(" / ")[0] : "") === group);
      if (!expense) continue;
      const incomeTotal = rowValues(income, /^(Grand total|Total$)/);
      const expenseTotal = rowValues(expense, /^Grand total/);
      expenseTotal.forEach((value, year) => {
        const ratio = num(value) / num(incomeTotal[year]);
        assert.ok(ratio > 0.4 && ratio < 1, `${format.id} ${group} year ${year}: ${Math.round(ratio * 100)}%`);
      });
    }
  }
});

test("demo used amounts never exceed received and grant balances add up", async () => {
  for (const format of FACTSHEET_FORMATS) {
    for (const table of await demoFor(format.id)) {
      const keys = table.columnKeys ?? table.cols;
      keys.forEach((key, column) => {
        if (!key.endsWith(".used")) return;
        const received = keys.indexOf(key.replace(/\.used$/, ".received"));
        table.data.forEach((row, index) => assert.ok(num(row[column]) <= num(row[received]), `${table.id} ${labelOf(table.rows[index])} ${key}`));
      });
    }
  }
  const grant = (await demoFor("gram-panchayat-rural")).find((table) => table.id === "gram-panchayat-form-10");
  grant.data[0].forEach((received, column) => {
    const spent = grant.data.slice(1, -1).reduce((sum, row) => sum + num(row[column]), 0);
    assert.equal(num(received) - spent, num(grant.data.at(-1)[column]));
    assert.ok(spent <= num(received));
  });
});

test("demo grand totals equal their parts and shares are derived from the figures", async () => {
  for (const [id, tableId] of [["gram-panchayat-rural", "gram-panchayat-form-3"], ["block-rural", "kshetra-panchayat-form-2"], ["nagar-nikay-urban", "nagar-nikay-form-5"]]) {
    const table = (await demoFor(id)).find((candidate) => candidate.id === tableId);
    table.data.at(-1).forEach((total, column) => assert.equal(num(total), table.data.slice(0, -1).reduce((sum, row) => sum + num(row[column]), 0), `${tableId} column ${column}`));
  }
  const gram = await demoFor("gram-panchayat-rural");
  const income = gram.find((table) => table.id === "gram-panchayat-form-3");
  const shares = gram.find((table) => table.id === "gram-panchayat-form-3-calculated");
  const sfc = rowValues(income, /^SFC/);
  const total = rowValues(income, /^Grand total/);
  rowValues(shares, /^SFC share/).forEach((share, column) => assert.equal(share, (num(sfc[column]) / num(total[column]) * 100).toFixed(1)));
});

test("individual urban demos fill scheme received/used years and placeholder names without changing source tables", async () => {
  const { tables } = await loadFactsheetFormat(FACTSHEET_FORMATS.find((format) => format.id === "nagar-nikay-urban"));
  const before = structuredClone(tables);
  const demo = demoTables(tables);
  assert.deepEqual(tables, before);
  assert.deepEqual(demoTables(tables), demo, "Demo generation must remain deterministic");
  const source = tables.find((table) => table.id === "nagar-nikay-form-6");
  assert.ok(source.columnKeys.every((key) => /^\d{4}-\d{2}$/.test(key)));
  const section = buildSections(demo).find((section) => section.category === "Government Schemes");
  assert.equal(section.comparisons.filter((group) => /^Demo scheme \d+$/.test(group.title)).length, 3);
  for (const group of section.comparisons) {
    assert.doesNotMatch(group.title, /^(None|Total|Grand total)$/i);
    assert.equal(group.cards.length, 5);
    for (const card of group.cards) {
      const received = num(card.income.display), used = num(card.spending.display);
      assert.ok(received > 0 && used > 0 && used <= received, `${group.title}: ${card.period}`);
      assert.equal(card.percentage, used / received * 100);
      assert.equal(card.unavailableReason, undefined);
    }
  }
  const live = buildSections(tables).find((section) => section.category === "Government Schemes");
  assert.ok(live.comparisons.some((group) => group.title === "None"));
  assert.ok(live.comparisons.every((group) => group.cards.every((card) => card.spending.display === "-" && card.percentage === undefined)));
  const district = (await loadFactsheetFormat(FACTSHEET_FORMATS.find((format) => format.id === "district-urban"))).tables;
  assert.ok(demoTables(district).filter((table) => table.cat === "Government Schemes").every((table) => table.columnKeys.every((key) => /^\d{4}-\d{2}$/.test(key))), "District urban demo dimensions remain unchanged");
});
