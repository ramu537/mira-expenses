import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCategoryProgress,
  buildCumulativeData,
  monthProgress,
  percentChange,
  relativeDayLabel,
  spendingPace,
  totalThroughDay,
} from "../src/lib/spending.js";
import { buildQuickCapture, savedExpenseLink, savedExpenseMessage } from "../src/lib/quickCapture.js";

const expenses = [
  { id: "3", title: "Train", amount: 250, category: "TRANSPORT", spentOn: "2026-09-12" },
  { id: "2", title: "Lunch", amount: 450, category: "FOOD", spentOn: "2026-09-12" },
  { id: "1", title: "Groceries", amount: 1300, category: "FOOD", spentOn: "2026-09-03" },
];

test("saved receipt shows its transaction date and links to the specific expense", () => {
  const receipt = {
    entityRef: "42",
    targetDomain: "EXPENSE",
    details: { title: "Payment", amount: 459, category: "OTHER", entryDate: "2018-06-07" },
  };
  assert.equal(savedExpenseLink({ receipt }), "/entries/42");
  assert.match(savedExpenseMessage({ receipt }), /Logged Payment.*Jun.*2018/);
  const incomeReceipt = {
    entityRef: "43",
    targetDomain: "EXPENSE",
    details: { title: "December Salary", amount: 85000, category: "SALARY", entryType: "INCOME", entryDate: "2026-12-01" },
  };
  assert.match(savedExpenseMessage({ receipt: incomeReceipt }), /Added December Salary · \+₹85,000 · Salary/);
  assert.equal(savedExpenseLink({ receipt: { ...receipt, undoneAt: "2026-12-05T12:00:00Z" } }), null);
  assert.equal(savedExpenseLink({ receipt: { ...receipt, entityRef: "../42" } }), null);
});

test("monthProgress distinguishes past, current and future months", () => {
  assert.deepEqual(monthProgress("2026-08", "2026-09-15"), { status: "past", elapsedDays: 31, daysInMonth: 31, remainingDays: 0 });
  assert.deepEqual(monthProgress("2026-09", "2026-09-15"), { status: "current", elapsedDays: 15, daysInMonth: 30, remainingDays: 15 });
  assert.deepEqual(monthProgress("2026-10", "2026-09-15"), { status: "future", elapsedDays: 0, daysInMonth: 31, remainingDays: 31 });
});

test("cumulative trend stops at today and never plots future days as zero", () => {
  const data = buildCumulativeData(expenses, "2026-09", 3000, "2026-09-14");
  assert.equal(data.length, 30);
  assert.equal(data[2].cumulative, 1300);
  assert.equal(data[11].cumulative, 2000);
  assert.equal(data[13].cumulative, 2000);
  assert.equal(data[14].cumulative, null);
  assert.equal(data[29].cumulative, null);
  assert.equal(data[14].pace, 1500);
  assert.equal(data[29].pace, 3000);
});

test("cumulative trend covers the full month for past months and omits pace without a budget", () => {
  const data = buildCumulativeData(expenses, "2026-09", 0, "2026-11-02");
  assert.equal(data[29].cumulative, 2000);
  assert.equal(data[29].pace, null);
});

test("spending pace forecasts month end only for the current month", () => {
  const current = spendingPace(2000, "2026-09", 3000, "2026-09-10");
  assert.equal(current.dailyPace, 200);
  assert.equal(current.forecast, 6000);
  assert.equal(current.forecastOver, 3000);
  assert.equal(current.remaining, 1000);
  assert.equal(current.dailyAllowance, 1000 / 21);
  const past = spendingPace(3000, "2026-09", 0, "2026-10-01");
  assert.equal(past.forecast, null);
  assert.equal(past.dailyPace, 100);
  assert.equal(past.remaining, null);
  assert.equal(spendingPace(0, "2026-12", 0, "2026-10-01").dailyPace, 0);
});

test("totalThroughDay compares like-for-like periods", () => {
  assert.equal(totalThroughDay(expenses, 5), 1300);
  assert.equal(totalThroughDay(expenses, 12), 2000);
  assert.equal(totalThroughDay(expenses), 2000);
});

test("percentChange needs a positive baseline", () => {
  assert.equal(percentChange(1200, 1000), 20);
  assert.equal(percentChange(800, 1000), -20);
  assert.equal(percentChange(800, 0), null);
  assert.equal(percentChange(800, undefined), null);
});

test("relative day labels name today and yesterday across month boundaries", () => {
  assert.equal(relativeDayLabel("2026-10-01", "2026-10-01"), "Today");
  assert.equal(relativeDayLabel("2026-09-30", "2026-10-01"), "Yesterday");
  assert.match(relativeDayLabel("2026-09-28", "2026-10-01"), /28/);
});

test("category progress ranks spend and reports limits only where set", () => {
  const rows = buildCategoryProgress(expenses, { items: [{ category: "FOOD", amount: 2000 }, { category: "BILLS", amount: 500 }, { category: "HEALTH", amount: 0 }] });
  assert.deepEqual(rows, [
    { key: "FOOD", label: "Food", spent: 1750, share: 88, limit: 2000, used: 88 },
    { key: "TRANSPORT", label: "Transport", spent: 250, share: 13, limit: null, used: null },
    { key: "BILLS", label: "Bills", spent: 0, share: 0, limit: 500, used: 0 },
  ]);
});

test("quick capture uses the same EXPENSE payload and guards as the capture dialog", () => {
  assert.deepEqual(buildQuickCapture({ text: "  ₹250 swiggy lunch ", captureDate: "2026-09-12", today: "2026-09-12" }), {
    text: "₹250 swiggy lunch", captureDate: "2026-09-12", targetDomain: "EXPENSE",
  });
  assert.equal(buildQuickCapture({ hasImages: true, captureDate: "2026-09-12" }).text, "Log an expense with AI from image");
  assert.throws(() => buildQuickCapture({ text: " ", captureDate: "2026-09-12" }));
  assert.throws(() => buildQuickCapture({ text: "x".repeat(4001), captureDate: "2026-09-12" }));
  assert.throws(() => buildQuickCapture({ text: "lunch", captureDate: "2026-09-13", today: "2026-09-12" }));
});
