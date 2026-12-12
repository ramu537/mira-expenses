export const categories = {
  FOOD: { label: "Food", icon: "Utensils", color: "var(--category-food)" },
  TRANSPORT: { label: "Transport", icon: "CarFront", color: "var(--category-transport)" },
  SHOPPING: { label: "Shopping", icon: "ShoppingBag", color: "var(--category-shopping)" },
  BILLS: { label: "Bills", icon: "ReceiptText", color: "var(--category-bills)" },
  HEALTH: { label: "Health", icon: "HeartPulse", color: "var(--category-health)" },
  ENTERTAINMENT: { label: "Entertainment", icon: "Sparkles", color: "var(--category-entertainment)" },
  EDUCATION: { label: "Education", icon: "BookOpen", color: "var(--category-education)" },
  OTHER: { label: "Other", icon: "Shapes", color: "var(--category-other)" },
};

export const incomeCategories = {
  SALARY: { label: "Salary", icon: "BriefcaseBusiness", color: "var(--success)", incomeOnly: true },
  TRANSFER_IN: { label: "Received / Transfer in", icon: "ArrowDownLeft", color: "var(--success)", incomeOnly: true },
  FREELANCE: { label: "Freelance / Business", icon: "Laptop", color: "var(--success)", incomeOnly: true },
  REFUND: { label: "Refund / Cashback", icon: "RotateCcw", color: "var(--success)", incomeOnly: true },
  GIFT: { label: "Gift / Bonus", icon: "Gift", color: "var(--success)", incomeOnly: true },
};

export const allCategories = {
  ...categories,
  ...incomeCategories,
};

export function isIncomeEntry(item) {
  if (!item) return false;
  if (item.entryType === "INCOME") return true;
  if (item.entryType === "EXPENSE") return Boolean(incomeCategories[item.category]);
  return Boolean(incomeCategories[item.category]);
}

export function onlyExpenses(items = []) {
  return (items || []).filter((item) => !isIncomeEntry(item));
}

export function onlyIncome(items = []) {
  return (items || []).filter((item) => isIncomeEntry(item));
}

export function buildCashflow(items = []) {
  let spentCents = 0;
  let spentCount = 0;
  let incomeCents = 0;
  let incomeCount = 0;
  for (const item of items || []) {
    const cents = Math.round(Number(item.amount || 0) * 100);
    if (isIncomeEntry(item)) {
      incomeCents += cents;
      incomeCount += 1;
    } else {
      spentCents += cents;
      spentCount += 1;
    }
  }
  return {
    spentTotal: spentCents / 100,
    spentCount,
    incomeTotal: incomeCents / 100,
    incomeCount,
    net: (incomeCents - spentCents) / 100,
  };
}

export const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const compactCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function todayString(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = type => parts.find(item => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function currentMonth() {
  return todayString().slice(0, 7);
}

export function monthBounds(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const end = new Date(year, monthNumber, 0).getDate();
  return { start: `${month}-01`, end: `${month}-${String(end).padStart(2, "0")}` };
}

export function shiftMonth(month, delta) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(year, monthNumber - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month, short = false) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    month: short ? "short" : "long",
    year: "numeric",
  }).format(new Date(year, monthNumber - 1, 1));
}

export function defaultDateForMonth(month) {
  // A future budget month can be browsed, but actual expenses default to a real transaction day.
  return month >= currentMonth() ? todayString() : `${month}-01`;
}

export function readableDate(date, includeYear = false) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(new Date(`${date}T00:00:00`));
}

export function buildSummary(expenses) {
  const outflows = onlyExpenses(expenses);
  // Sum stored two-decimal amounts in paise so 0.10 + 0.20 is exactly 0.30.
  const total = outflows.reduce((sum, item) => sum + Math.round(Number(item.amount) * 100), 0) / 100;
  const categoryCents = outflows.reduce((result, item) => {
    result[item.category] = (result[item.category] || 0) + Math.round(Number(item.amount) * 100);
    return result;
  }, {});
  const byCategory = Object.fromEntries(Object.entries(categoryCents).map(([key, cents]) => [key, cents / 100]));
  const topCategory = Object.entries(byCategory).sort((left, right) => right[1] - left[1])[0]?.[0] || null;
  return {
    total,
    count: outflows.length,
    average: outflows.length ? total / outflows.length : 0,
    byCategory,
    topCategory,
  };
}

export function buildDailyData(expenses, month) {
  const dailyTotals = onlyExpenses(expenses).reduce((result, item) => {
    result[item.spentOn] = (result[item.spentOn] || 0) + Math.round(Number(item.amount) * 100);
    return result;
  }, {});
  const dayCount = Number(monthBounds(month).end.slice(-2));
  return Array.from({ length: dayCount }, (_, index) => {
    const day = index + 1;
    const date = `${month}-${String(day).padStart(2, "0")}`;
    return { day, date, amount: (dailyTotals[date] || 0) / 100 };
  });
}

export function daysInMonth(month) {
  return Number(monthBounds(month).end.slice(-2));
}

/**
 * Where the selected month sits relative to today (India time).
 * elapsedDays is the number of days that can contain real spending.
 */
export function monthProgress(month, today = todayString()) {
  const total = daysInMonth(month);
  const current = today.slice(0, 7);
  if (month < current) return { status: "past", elapsedDays: total, daysInMonth: total, remainingDays: 0 };
  if (month > current) return { status: "future", elapsedDays: 0, daysInMonth: total, remainingDays: total };
  const day = Number(today.slice(8, 10));
  return { status: "current", elapsedDays: day, daysInMonth: total, remainingDays: total - day };
}

/**
 * Cumulative spend per day for the trend chart. Days after today have a null
 * cumulative value so the line stops at today instead of crashing to zero.
 * When a budget exists every day carries the straight-line budget pace.
 */
export function buildCumulativeData(expenses, month, budgetTotal = 0, today = todayString()) {
  const { elapsedDays } = monthProgress(month, today);
  const total = daysInMonth(month);
  let running = 0;
  return buildDailyData(expenses, month).map((item) => {
    running += Math.round(item.amount * 100);
    return {
      ...item,
      cumulative: item.day <= elapsedDays ? running / 100 : null,
      pace: budgetTotal > 0 ? Math.round((budgetTotal * item.day / total) * 100) / 100 : null,
    };
  });
}

/** Daily pace, month-end forecast (current month only) and budget outlook. */
export function spendingPace(total, month, budgetTotal = 0, today = todayString()) {
  const progress = monthProgress(month, today);
  const dailyPace = progress.elapsedDays ? total / progress.elapsedDays : 0;
  const forecast = progress.status === "current" ? Math.round(dailyPace * progress.daysInMonth * 100) / 100 : null;
  const remaining = budgetTotal > 0 ? budgetTotal - total : null;
  const dailyAllowance = budgetTotal > 0 && progress.status === "current" && remaining > 0
    ? remaining / (progress.remainingDays + 1)
    : null;
  return {
    ...progress,
    dailyPace,
    forecast,
    remaining,
    dailyAllowance,
    forecastOver: budgetTotal > 0 && forecast !== null ? Math.max(0, forecast - budgetTotal) : 0,
  };
}

/** Total of expenses dated on or before a day of their month (for like-for-like comparisons). */
export function totalThroughDay(expenses, day = 31) {
  return onlyExpenses(expenses)
    .filter((item) => Number(String(item.spentOn).slice(8, 10)) <= day)
    .reduce((sum, item) => sum + Math.round(Number(item.amount) * 100), 0) / 100;
}

/** Signed whole-number percentage change, or null when there is no baseline. */
export function percentChange(current, previous) {
  if (!Number.isFinite(previous) || previous <= 0 || !Number.isFinite(current)) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** "Today", "Yesterday" or a readable date for day group headers. */
export function relativeDayLabel(date, today = todayString()) {
  if (date === today) return "Today";
  const previous = new Date(`${today}T12:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  if (date === previous.toISOString().slice(0, 10)) return "Yesterday";
  return readableDate(date, date.slice(0, 4) !== today.slice(0, 4));
}

/**
 * Category rows for the overview: spend, share of the month and, when a
 * category limit exists, progress against that limit.
 */
export function buildCategoryProgress(expenses, budgets) {
  const { total, byCategory } = buildSummary(expenses);
  const limits = budgetAmountMap(budgets);
  return Object.keys(categories)
    .filter((key) => byCategory[key] > 0 || limits[key] > 0)
    .map((key) => {
      const spent = byCategory[key] || 0;
      const limit = limits[key] > 0 ? limits[key] : null;
      return {
        key,
        label: categories[key].label,
        spent,
        share: total > 0 ? Math.round((spent / total) * 100) : 0,
        limit,
        used: limit ? Math.round((spent / limit) * 100) : null,
      };
    })
    .sort((left, right) => right.spent - left.spent || (right.limit || 0) - (left.limit || 0));
}

export function buildCategoryData(expenses) {
  const { byCategory } = buildSummary(expenses);
  return Object.entries(byCategory)
    .filter(([key]) => categories[key])
    .map(([key, value]) => ({ key, name: categories[key].label, value }))
    .sort((left, right) => right.value - left.value);
}

export function budgetAmountMap(budgets) {
  const items = Array.isArray(budgets) ? budgets : budgets?.items || [];
  return Object.fromEntries(items.map((item) => [item.category, Number(item.amount)]));
}

export function effectiveBudgetTotal(budgets) {
  if (!Array.isArray(budgets)) return Number(budgets?.effectiveTotal || 0);
  return Object.values(budgetAmountMap(budgets)).reduce((sum, amount) => sum + Math.round(amount * 100), 0) / 100;
}

export function groupExpenses(expenses, order = "NEWEST") {
  const groups = new Map();
  expenses.forEach((expense) => {
    if (!groups.has(expense.spentOn)) groups.set(expense.spentOn, []);
    groups.get(expense.spentOn).push(expense);
  });

  return Array.from(groups, ([date, items]) => ({
    date,
    items,
    total: items.reduce((sum, item) => sum + Math.round(Number(item.amount) * 100), 0) / 100,
  })).sort((left, right) => order === "OLDEST"
    ? left.date.localeCompare(right.date)
    : right.date.localeCompare(left.date));
}
