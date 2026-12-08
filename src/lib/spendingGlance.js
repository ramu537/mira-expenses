const observedEvidence = new Set(["spentToday", "spentThisMonth", "transactionCount", "monthlyBudget", "remaining", "spendingDays", "largestExpense", "topCategories", "topSubcategories"]);
const projectionLanguage = /\b(?:forecast\w*|project(?:ion|ed|s)?|extrapolat\w*|month[- ]end|safe to spend|safe daily|(?:per|a|each) day|daily (?:pace|allowance|budget|average))\b|\/day\b/i;

export function usesSpendingProjection(text) {
  return projectionLanguage.test(text);
}

function matchesLedger(analysis, summary) {
  return analysis && !analysis.factsStale && analysis.transactionCount === summary.count
    && Math.round(Number(analysis.totalSpent) * 100) === Math.round(summary.total * 100);
}

export function previousSpendingComparison(analysis, summary) {
  if (!matchesLedger(analysis, summary)) return null;
  const amount = Number(analysis.comparablePreviousPeriodSpent);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function currentSpendingNote(analysis, summary) {
  if (!summary.count || !matchesLedger(analysis, summary) || analysis.interpretationStale) return null;
  const note = analysis.assistantInterpretation?.trim();
  const evidence = analysis.assistantEvidenceKeys;
  if (!note || !evidence?.length || !evidence.every((key) => observedEvidence.has(key)) || usesSpendingProjection(note)) return null;
  return note;
}

export function largestRecordedExpense(expenses) {
  return expenses.reduce((largest, item) => !largest || Number(item.amount) > Number(largest.amount) ? item : largest, null);
}
