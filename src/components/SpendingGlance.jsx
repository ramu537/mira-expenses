import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { currentSpendingNote, largestRecordedExpense } from "../lib/spendingGlance";
import { currency } from "../lib/spending";

export default function SpendingGlance({ expenses, summary, categories, analysis, onOpenInsights }) {
  const largest = largestRecordedExpense(expenses);
  const top = categories[0];
  const note = currentSpendingNote(analysis, summary);
  const share = largest && summary.total > 0 ? Math.round(Number(largest.amount) / summary.total * 100) : 0;

  return (
    <section className="card spending-glance" aria-labelledby="spending-glance-title">
      <header className="card__header">
        <h2 id="spending-glance-title"><Sparkles size={17} aria-hidden="true" /> Spending at a glance</h2>
        {largest && <button className="text-link" type="button" onClick={onOpenInsights}>Spending insights <ArrowRight size={15} aria-hidden="true" /></button>}
      </header>
      {largest ? (
        <>
          <dl className="spending-glance__facts">
            <div>
              <dt>{expenses.length === 1 ? "Only expense recorded" : "Largest expense"}</dt>
              <dd><Link className="text-link" to={"/entries/" + largest.id}>{largest.title}</Link><strong>{currency.format(largest.amount)}</strong></dd>
              {expenses.length > 1 && share >= 40 && <dd className="spending-glance__context">{share}% of recorded spending</dd>}
            </div>
            {top && expenses.length > 1 && (
              <div>
                <dt>Top category</dt>
                <dd><span>{top.name}</span><strong>{currency.format(top.amount)}</strong></dd>
                <dd className="spending-glance__context">{Math.round(top.share * 100)}% of recorded spending</dd>
              </div>
            )}
          </dl>
          {note && <div className="spending-glance__note"><strong>Mira’s AI note</strong><p>{note}</p></div>}
        </>
      ) : <p className="card__empty">Your spending highlights appear once you log an expense.</p>}
    </section>
  );
}
