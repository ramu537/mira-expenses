import { expenseCategory } from "./expenseCategories.js";
import {
  buildDailyData, buildSummary, categories, monthProgress, onlyExpenses, percentChange, shiftMonth, totalThroughDay, todayString,
} from "./spending.js";

export function buildReportHistory(month, expenses, history, today = todayString()) {
  const months = Array.from({ length: 6 }, (_, index) => shiftMonth(month, index - 5));
  const currentMonth = today.slice(0, 7);
  const { status, elapsedDays } = monthProgress(month, today);
  const previousMonth = shiftMonth(month, -1);
  const grouped = new Map();
  for (const expense of history) {
    const key = expense.spentOn.slice(0, 7);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(expense);
  }
  const trend = months.map((key) => ({
    month: key,
    amount: key > currentMonth ? null : buildSummary(key === month ? expenses : grouped.get(key) || []).total,
    partial: key === currentMonth,
  }));
  const previous = grouped.get(previousMonth) || [];
  const comparisonDay = status === "current" ? elapsedDays : undefined;
  return {
    trend,
    previousMonth,
    comparisonDay,
    change: status === "future" ? null : percentChange(totalThroughDay(expenses, comparisonDay), totalThroughDay(previous, comparisonDay)),
  };
}

export function buildCategoryBreakdown(expenses, tree, total) {
  const groups = new Map();
  for (const expense of onlyExpenses(expenses)) {
    const { group, subcategory } = expenseCategory(tree, expense);
    const cents = Math.round(Number(expense.amount) * 100);
    const row = groups.get(group.key) || {
      key: group.key, name: group.name, cents: 0, children: new Map(),
    };
    row.cents += cents;
    const childKey = subcategory?.id || null;
    const child = row.children.get(childKey) || { key: childKey, name: subcategory?.name || "No subcategory", cents: 0 };
    child.cents += cents;
    row.children.set(childKey, child);
    groups.set(group.key, row);
  }
  const palette = Object.keys(categories);
  const spareColors = palette.filter((key) => !groups.has(key));
  const customColors = [...spareColors, ...palette.filter((key) => groups.has(key))];
  let customIndex = 0;
  return Array.from(groups.values(), ({ children, cents, ...group }) => ({
    ...group,
    color: (categories[group.key] || categories[customColors[customIndex++ % customColors.length]]).color,
    amount: cents / 100,
    share: total > 0 ? cents / 100 / total : 0,
    children: Array.from(children.values(), ({ cents: childCents, ...child }) => ({ ...child, amount: childCents / 100 }))
      .sort((left, right) => right.amount - left.amount),
  })).sort((left, right) => right.amount - left.amount);
}

export function buildMonthlyReport(month, expenses, tree, today = todayString()) {
  const outflows = onlyExpenses(expenses);
  const summary = buildSummary(outflows);
  const breakdown = buildCategoryBreakdown(outflows, tree, summary.total);
  const { elapsedDays } = monthProgress(month, today);
  const recordedDay = outflows.reduce((day, item) => Math.max(day, Number(item.spentOn.slice(-2))), 0);
  const daily = buildDailyData(outflows, month).slice(0, Math.max(elapsedDays, recordedDay));
  const largest = outflows.slice().sort((left, right) => Number(right.amount) - Number(left.amount)).slice(0, 5);
  return { summary, breakdown, daily, largest };
}
