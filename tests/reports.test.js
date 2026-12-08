import assert from "node:assert/strict";
import test from "node:test";
import { categoryTree } from "../src/lib/expenseCategories.js";
import { buildMonthlyReport, buildReportHistory } from "../src/lib/reports.js";

test("reports keep custom categories and unassigned subcategories in the totals", () => {
  const tree = categoryTree([
    { id: "travel", name: "Travel" },
    { id: "rail", name: "Rail", parentId: "travel" },
  ]);
  const expenses = [
    { id: 1, category: "OTHER", classificationId: "rail", amount: "0.10", spentOn: "2026-12-05" },
    { id: 2, category: "OTHER", classificationId: "travel", amount: "0.20", spentOn: "2026-12-05" },
    { id: 3, category: "FOOD", amount: "0.30", spentOn: "2026-12-03" },
  ];
  const report = buildMonthlyReport("2026-12", expenses, tree, "2026-12-05");
  const travel = report.breakdown.find((row) => row.key === "travel");
  assert.equal(report.summary.total, 0.6);
  assert.equal(travel.amount, 0.3);
  assert.equal(travel.share, 0.5);
  assert.deepEqual(travel.children.map(({ name, amount }) => [name, amount]), [
    ["No subcategory", 0.2], ["Rail", 0.1],
  ]);
  assert.deepEqual(report.daily.map(({ amount }) => amount), [0, 0, 0.3, 0, 0.3]);
  assert.deepEqual(report.largest.map(({ id }) => id), [3, 2, 1]);
});

test("the trend crosses years and compares the current month through the same day", () => {
  const january = [{ category: "FOOD", amount: 120, spentOn: "2027-01-05" }];
  const history = [
    { category: "FOOD", amount: 100, spentOn: "2026-12-02" },
    { category: "FOOD", amount: 200, spentOn: "2026-12-06" },
  ];
  const report = buildReportHistory("2027-01", january, history, "2027-01-05");
  assert.equal(report.change, 20);
  assert.equal(report.comparisonDay, 5);
  assert.equal(report.trend[0].month, "2026-08");
  assert.deepEqual(report.trend.slice(-2), [
    { month: "2026-12", amount: 300, partial: false },
    { month: "2027-01", amount: 120, partial: true },
  ]);
  const future = buildReportHistory("2027-02", [], [...history, ...january], "2027-01-05");
  assert.equal(future.trend.at(-1).amount, null);
  assert.equal(future.change, null);
  const empty = buildReportHistory("2027-01", january, [], "2027-01-05");
  assert.equal(empty.change, null);
});
