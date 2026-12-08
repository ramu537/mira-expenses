import assert from "node:assert/strict";
import test from "node:test";
import { currentSpendingNote, largestRecordedExpense, previousSpendingComparison } from "../src/lib/spendingGlance.js";

const summary = { count: 2, total: 1250.25 };
const fresh = {
  transactionCount: 2,
  totalSpent: 1250.25,
  assistantEvidenceKeys: ["spentThisMonth", "transactionCount"],
  assistantInterpretation: "You have two recorded expenses. Review your largest entry to see what drove the total.",
};

test("the glance accepts grounded, current spending observations", () => {
  assert.equal(currentSpendingNote(fresh, summary), fresh.assistantInterpretation);
  assert.equal(currentSpendingNote({ ...fresh, assistantInterpretation: "Rent was recorded on day one." }, summary), "Rent was recorded on day one.");
});

test("empty, stale, unsupported, and forecast interpretations never replace actual spending", () => {
  assert.equal(currentSpendingNote(fresh, { count: 0, total: 0 }), null);
  for (const analysis of [
    { ...fresh, transactionCount: 1 },
    { ...fresh, totalSpent: 1250.26 },
    { ...fresh, assistantEvidenceKeys: [] },
    { ...fresh, assistantEvidenceKeys: ["spentThisMonth", "safeDailyPace"] },
    { ...fresh, factsStale: true },
    { ...fresh, interpretationStale: true },
    { ...fresh, assistantInterpretation: "You might spend 20,000 by the month-end." },
    { ...fresh, assistantInterpretation: "Set aside 500 a day." },
  ]) {
    assert.equal(currentSpendingNote(analysis, summary), null);
  }
});

test("largest recorded expense is found without reordering the expense list", () => {
  const expenses = [{ id: 1, amount: "250.25" }, { id: 2, amount: "1000" }];
  assert.equal(largestRecordedExpense(expenses), expenses[1]);
  assert.equal(largestRecordedExpense([]), null);
  assert.deepEqual(expenses.map(({ id }) => id), [1, 2]);
});

test("monthly comparison is shown only for a positive, current baseline", () => {
  const compared = { ...fresh, comparablePreviousPeriodSpent: 620.5, previousMonthSpent: 1900 };
  assert.equal(previousSpendingComparison(compared, summary), 620.5);
  assert.equal(previousSpendingComparison({ ...compared, factsStale: true }, summary), null);
  assert.equal(previousSpendingComparison({ ...compared, comparablePreviousPeriodSpent: 0 }, summary), null);
  assert.equal(previousSpendingComparison({ ...compared, transactionCount: 3 }, summary), null);
});

test("recorded category and concentration evidence can drive the monthly AI summary", () => {
  const note = "Groceries accounts for most recorded spending, largely from Instamart.";
  assert.equal(currentSpendingNote({ ...fresh, assistantEvidenceKeys: ["topCategories", "topSubcategories"], assistantInterpretation: note }, summary), note);
});
