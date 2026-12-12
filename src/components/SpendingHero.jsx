import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";
import { Link } from "react-router-dom";
import { currency, monthLabel, percentChange, shiftMonth, monthProgress, totalThroughDay } from "../lib/spending";

function BudgetRing({ used, tone, budgetTotal }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const visible = Math.min(Math.max(used, 0), 100);
  return (
    <div className={`budget-ring budget-ring--${tone}`} role="progressbar" aria-label="Monthly budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={visible} aria-valuetext={`${used}% of ${currency.format(budgetTotal)} used`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="budget-ring__track" cx="50" cy="50" r={radius} />
        <circle className="budget-ring__value" cx="50" cy="50" r={radius} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - visible / 100)} />
      </svg>
      <span className="budget-ring__label"><strong>{used}%</strong><small>of {currency.format(budgetTotal)}</small></span>
    </div>
  );
}

function Comparison({ month, total, previous, pace }) {
  if (previous.failed || pace.status === "future") return null;
  if (!previous.expenses) return <span className="skeleton skeleton--chip" aria-hidden="true" />;
  const lastMonth = monthLabel(shiftMonth(month, -1), true).split(" ")[0];
  const baseline = pace.status === "current" ? totalThroughDay(previous.expenses, pace.elapsedDays) : totalThroughDay(previous.expenses);
  const change = percentChange(total, baseline);
  if (change === null) return <span className="trend-chip trend-chip--neutral">No spending to compare in {lastMonth}</span>;
  const period = pace.status === "current" ? `this point in ${lastMonth}` : lastMonth;
  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;
  const tone = change > 0 ? "up" : change < 0 ? "down" : "neutral";
  return (
    <span className={`trend-chip trend-chip--${tone}`} title={`${currency.format(baseline)} by ${period}`}>
      <Icon size={14} aria-hidden="true" />
      {change === 0 ? `Same as ${period}` : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than ${period}`}
    </span>
  );
}

export default function SpendingHero({ month, summary, cashflow, budgetTotal, previous }) {
  const pace = monthProgress(month);
  const remaining = Math.round((budgetTotal - summary.total) * 100) / 100;
  const used = budgetTotal > 0 ? Math.round((summary.total / budgetTotal) * 100) : 0;
  const tone = used > 100 ? "danger" : used >= 85 ? "warning" : "good";
  const label = pace.status === "current" ? "Spent this month" : `Spent in ${monthLabel(month)}`;

  return (
    <section className="card hero" aria-labelledby="hero-label">
      <div className="hero__main">
        <h2 className="hero__label" id="hero-label">{label}</h2>
        <p className="hero__amount">{currency.format(summary.total)}</p>
        <p className="hero__meta">
          <span>{summary.count ? `${summary.count} ${summary.count === 1 ? "expense" : "expenses"}` : pace.status === "future" ? "This month hasn’t started yet" : "No expenses logged yet"}</span>
          <Comparison month={month} total={summary.total} previous={previous} pace={pace} />
        </p>
        {cashflow && cashflow.incomeCount > 0 && (
          <div className="hero__cashflow" aria-label="Monthly money in and net cashflow">
            <span className="trend-chip trend-chip--down">
              +{currency.format(cashflow.incomeTotal)} money in ({cashflow.incomeCount})
            </span>
            <span className="trend-chip">
              Net {cashflow.net >= 0 ? `+${currency.format(cashflow.net)}` : `−${currency.format(Math.abs(cashflow.net))}`}
            </span>
          </div>
        )}
      </div>

      <div className="hero__budget">
        {budgetTotal > 0 ? (
          <>
            <BudgetRing used={used} tone={tone} budgetTotal={budgetTotal} />
            <p className={`hero__budget-text hero__budget-text--${tone}`}>
              {remaining >= 0 ? <><strong>{currency.format(remaining)}</strong> left</> : <><strong>{currency.format(Math.abs(remaining))}</strong> over budget</>}
            </p>
          </>
        ) : (
          <Link className="hero__set-budget" to="/budget">
            <span className="budget-ring budget-ring--empty" aria-hidden="true"><svg viewBox="0 0 100 100"><circle className="budget-ring__track" cx="50" cy="50" r="42" /></svg></span>
            <span><strong>Set a monthly budget</strong><small>One number is enough <ArrowRight size={14} aria-hidden="true" /></small></span>
          </Link>
        )}
      </div>

    </section>
  );
}
