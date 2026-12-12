import { ArrowRight } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useExpenseCategories } from "../components/ExpenseCategoriesProvider";
import ConfirmDialog from "../components/ConfirmDialog";
import DayGroups from "../components/DayGroups";
import EmptyState from "../components/EmptyState";
import { CardSkeleton } from "../components/PageState";
import QuickAddBar from "../components/QuickAddBar";
import SpendingGlance from "../components/SpendingGlance";
import SpendingHero from "../components/SpendingHero";
import { usePreviousMonthExpenses } from "../hooks/usePreviousMonthExpenses";
import { buildCategoryBreakdown } from "../lib/reports";
import { buildCashflow, buildCumulativeData, buildSummary, effectiveBudgetTotal, groupExpenses, monthLabel, monthProgress, onlyExpenses } from "../lib/spending";

// Charts pull in recharts; load them after the first paint.
const CategorySpending = lazy(() => import("../components/CategorySpending"));
const SpendingTrend = lazy(() => import("../components/SpendingTrend"));
const RECENT_LIMIT = 8;

export default function DashboardPage({ month, userId, expenses, budgets, onAdd, onEdit, onLogged, onDelete, deletingId, deleteError, analysis, analysisLoading, onPollAnalysis, onOpenInsights }) {
  const summary = useMemo(() => buildSummary(expenses), [expenses]);
  const cashflow = useMemo(() => buildCashflow(expenses), [expenses]);
  const outflowItems = useMemo(() => onlyExpenses(expenses), [expenses]);
  const budgetTotal = effectiveBudgetTotal(budgets);
  const trendData = useMemo(() => buildCumulativeData(outflowItems, month, budgetTotal), [outflowItems, month, budgetTotal]);
  const { tree, loading, error } = useExpenseCategories();
  const categoryRows = useMemo(() => buildCategoryBreakdown(outflowItems, tree, summary.total), [outflowItems, tree, summary.total]);
  const recentGroups = useMemo(() => groupExpenses(expenses.slice(0, RECENT_LIMIT)), [expenses]);
  const previous = usePreviousMonthExpenses(month, userId);
  const [pendingDelete, setPendingDelete] = useState(null);
  const showTrend = monthProgress(month).status !== "future" && outflowItems.length > 0;

  useEffect(() => {
    if (analysis?.refreshStatus !== "PENDING" || analysisLoading || !expenses.length) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void onPollAnalysis();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [analysis?.refreshStatus, analysisLoading, expenses.length, onPollAnalysis]);

  return (
    <div className="page overview">
      <h1 className="sr-only">Overview for {monthLabel(month)}</h1>
      <QuickAddBar month={month} onManual={onAdd} onLogged={onLogged} />
      <SpendingHero month={month} summary={summary} cashflow={cashflow} budgetTotal={budgetTotal} previous={previous} />
      <SpendingGlance expenses={outflowItems} summary={summary} categories={categoryRows} analysis={analysis} onOpenInsights={onOpenInsights} />

      <div className="overview__grid">
        <Suspense fallback={<CardSkeleton height="16rem" />}>
          <CategorySpending
            id="overview-categories"
            title="Where it went"
            rows={categoryRows}
            total={summary.total}
            loading={loading}
            error={error}
            action={<Link className="text-link" to="/reports">Reports <ArrowRight size={15} aria-hidden="true" /></Link>}
          />
        </Suspense>
        <section className="card recent-card" aria-labelledby="recent-title">
          <header className="card__header">
            <h2 id="recent-title">Recent</h2>
            {expenses.length > 0 && <Link className="text-link" to="/entries">All {expenses.length} <ArrowRight size={15} aria-hidden="true" /></Link>}
          </header>
          {expenses.length
            ? <DayGroups groups={recentGroups} onEdit={onEdit} onDelete={setPendingDelete} />
            : <EmptyState onAdd={onAdd} />}
        </section>
      </div>

      {showTrend && (
        <Suspense fallback={<CardSkeleton height="20rem" />}>
          <SpendingTrend data={trendData} hasBudget={budgetTotal > 0} />
        </Suspense>
      )}

      <ConfirmDialog error={deleteError && deleteError.id === pendingDelete?.id ? deleteError.message : ""} open={Boolean(pendingDelete)} expense={pendingDelete} busy={Boolean(deletingId)} onCancel={() => setPendingDelete(null)} onConfirm={async () => { if (pendingDelete && await onDelete(pendingDelete.id)) setPendingDelete(null); }} />
    </div>
  );
}
