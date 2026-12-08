import { useEffect, useState } from "react";
import { expenseApi } from "../api/expenses";
import { monthBounds, shiftMonth } from "../lib/spending";

export function useReportHistory(month, revision) {
  const [state, setState] = useState({ expenses: null, failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { start } = monthBounds(shiftMonth(month, -5));
    const { end } = monthBounds(shiftMonth(month, -1));
    expenseApi.list(start, end, { signal: controller.signal })
      .then((expenses) => {
        if (!Array.isArray(expenses)) throw new Error("Invalid expense history");
        if (!controller.signal.aborted) setState({ expenses, failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ expenses: null, failed: true });
      });
    return () => controller.abort();
  }, [month, revision, attempt]);

  function retry() {
    setState({ expenses: null, failed: false });
    setAttempt((value) => value + 1);
  }

  return { ...state, retry };
}
