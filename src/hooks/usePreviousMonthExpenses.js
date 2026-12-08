import { useEffect, useState } from "react";
import { expenseApi } from "../api/expenses";
import { monthBounds, shiftMonth } from "../lib/spending";

/**
 * Loads the previous month's expenses for comparisons. Failures are silent by
 * design: the comparison is optional context and must never block the page.
 */
export function usePreviousMonthExpenses(month, userId) {
  const [state, setState] = useState({ key: "", expenses: null, failed: false });
  const key = `${userId || ""}:${month}`;
  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    const { start, end } = monthBounds(shiftMonth(month, -1));
    expenseApi.list(start, end)
      .then((items) => { if (active) setState({ key, expenses: Array.isArray(items) ? items : [], failed: false }); })
      .catch(() => { if (active) setState({ key, expenses: null, failed: true }); });
    return () => { active = false; };
  }, [key, month, userId]);
  return state.key === key ? state : { key, expenses: null, failed: false };
}
