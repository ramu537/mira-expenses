import { ArrowRight, MessageCircle, RefreshCw, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { buildCategoryBreakdown } from "../lib/reports";
import { buildSummary, currency, effectiveBudgetTotal, monthLabel, monthProgress, readableDate, shiftMonth } from "../lib/spending";
import { currentSpendingNote, largestRecordedExpense, previousSpendingComparison } from "../lib/spendingGlance";
import { useExpenseCategories } from "./ExpenseCategoriesProvider";
import "./monthly-spending.css";

export default function ExpenseIntelligenceDialog({
  open, month, ready, ledgerError, expenses, budgets, analysis, loading, error, onRefresh, onPoll, onAsk, onClose,
}) {
  const dialogRef = useRef(null);
  const returnFocus = useRef(null);
  const { tree } = useExpenseCategories();
  const summary = useMemo(() => buildSummary(expenses), [expenses]);
  const categories = useMemo(() => buildCategoryBreakdown(expenses, tree, summary.total), [expenses, summary.total, tree]);
  const largest = useMemo(() => largestRecordedExpense(expenses), [expenses]);
  const budget = effectiveBudgetTotal(budgets);
  const difference = Math.round((budget - summary.total) * 100) / 100;
  const { status } = monthProgress(month);
  const comparison = status === "future" ? null : previousSpendingComparison(analysis, summary);
  const note = currentSpendingNote(analysis, summary);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement;
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
      returnFocus.current?.focus?.({ preventScroll: true });
    }
  }, [open]);

  useEffect(() => {
    if (open && ready && summary.count) void onPoll();
  }, [open, month, ready, summary.count, onPoll]);

  useEffect(() => {
    if (!open || loading || !summary.count || analysis?.refreshStatus !== "PENDING") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void onPoll();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [open, loading, summary.count, analysis?.refreshStatus, onPoll]);

  return (
    <dialog ref={dialogRef} className="dialog monthly-spending" aria-labelledby="monthly-spending-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="dialog-card">
        <header className="monthly-spending__header">
          <div>
            <h2 id="monthly-spending-title">Monthly spending</h2>
            <p>{monthLabel(month)}{status === "current" ? " to date" : ""}</p>
          </div>
          <div className="monthly-spending__controls">
            {ready && summary.count > 0 && <button className="icon-button" type="button" onClick={onRefresh} disabled={loading}
              aria-label="Refresh AI summary" title="Refresh AI summary"><RefreshCw className={loading ? "spin" : ""} size={18} /></button>}
            <button className="icon-button" type="button" onClick={onClose} aria-label="Close monthly spending"><X size={20} /></button>
          </div>
        </header>

        <div className="monthly-spending__body">
          {!ready ? (
            <p role={ledgerError ? "alert" : "status"}>{ledgerError || "Loading your expenses…"}</p>
          ) : (
            <>
              {ledgerError && <p className="monthly-spending__status" role="status">Showing your last loaded expenses.</p>}
              <section className="monthly-spending__total" aria-label="Total recorded spending">
                <strong>{currency.format(summary.total)}</strong>
                <span>{summary.count ? summary.count + (summary.count === 1 ? " expense" : " expenses") : status === "future" ? "This month hasn’t started yet" : "No expenses recorded"}</span>
                {comparison && <p>{currency.format(comparison)} {status === "current" ? "at the same point in" : "in"} {monthLabel(shiftMonth(month, -1), true)}</p>}
                {budget > 0 && <p>{currency.format(Math.abs(difference))} {difference < 0 ? "over" : status === "past" ? "under" : "left of"} your {currency.format(budget)} budget</p>}
              </section>

              {categories.length > 0 && (
                <section className="monthly-spending__breakdown" aria-labelledby="monthly-spending-breakdown">
                  <h3 id="monthly-spending-breakdown">Where it went</h3>
                  <ul>
                    {categories.slice(0, 3).map((category) => (
                      <li key={category.key}>
                        <div><span>{category.name}</span><strong>{currency.format(category.amount)}</strong></div>
                        <div className="monthly-spending__bar" aria-hidden="true">
                          <span style={{ width: (category.share * 100) + "%", backgroundColor: category.color }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {largest && summary.count > 1 && (
                <div className="monthly-spending__largest">
                  <div><span>Largest expense</span><Link to={"/entries/" + largest.id} onClick={onClose}>{largest.title}</Link></div>
                  <div><strong>{currency.format(largest.amount)}</strong><small>{readableDate(largest.spentOn)}</small></div>
                </div>
              )}
              {largest && summary.count === 1 && <Link className="text-link monthly-spending__only" to={"/entries/" + largest.id} onClick={onClose}>View {largest.title} <ArrowRight size={15} /></Link>}

              {note && <p className="monthly-spending__note"><Sparkles size={17} aria-label="Mira AI summary" /><span>{note}</span></p>}
              {!note && summary.count > 0 && (analysis?.refreshStatus === "PENDING" || loading)
                && <p className="monthly-spending__status" role="status">Updating Mira’s summary…</p>}
              {error && summary.count > 0 && <p className="monthly-spending__status" role="status">Mira’s summary is temporarily unavailable.</p>}
            </>
          )}
        </div>

        <footer className="monthly-spending__footer">
          <Link className="text-link" to="/reports" onClick={onClose}>View reports <ArrowRight size={15} aria-hidden="true" /></Link>
          <button className="button button--secondary" type="button" onClick={onAsk}><MessageCircle size={17} aria-hidden="true" /> Ask about a purchase</button>
        </footer>
      </div>
    </dialog>
  );
}
