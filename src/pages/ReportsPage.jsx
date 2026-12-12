import { ArrowRight, BarChart3, ReceiptText, Wallet } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import CategoryIcon from "../components/CategoryIcon";
import CategorySpending from "../components/CategorySpending";
import { useExpenseCategories } from "../components/ExpenseCategoriesProvider";
import { useReportHistory } from "../hooks/useReportHistory";
import { expenseCategory } from "../lib/expenseCategories";
import { buildMonthlyReport, buildReportHistory } from "../lib/reports";
import {
  buildCashflow, buildCategoryProgress, compactCurrency, currency, effectiveBudgetTotal, monthLabel, monthProgress, readableDate,
} from "../lib/spending";
import "./reports.css";

const axes = { axisLine: false, tickLine: false, tick: { fill: "var(--text-secondary)", fontSize: 12 } };
const formatMoney = (value) => currency.format(value);
const formatAxisMoney = (value) => compactCurrency.format(value);
const formatChartAmount = (value) => [formatMoney(value), "Spent"];
const shortMonth = (value) => monthLabel(value, true).split(" ")[0];
const dayLabel = (value) => `Day ${value}`;

function ReportChart({ data, dateKey, column, fullLabel, tickLabel, highlight }) {
  return (
    <>
      <div className="report-chart">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height: 220 }}>
          <BarChart data={data} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 5" vertical={false} />
            <XAxis {...axes} dataKey={dateKey} tickFormatter={tickLabel} interval="preserveStartEnd" minTickGap={10} />
            <YAxis {...axes} width={52} tickFormatter={formatAxisMoney} allowDecimals={false} />
            <Tooltip formatter={formatChartAmount} labelFormatter={(value) => fullLabel(value)} cursor={{ fill: "var(--surface-2)" }} />
            <Bar dataKey="amount" fill="var(--accent-strong)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>
              {highlight !== undefined && data.map((item) => (
                <Cell key={item[dateKey]} fillOpacity={item[dateKey] === highlight ? 1 : 0.45} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="chart-data report-table">
        <summary>Show data table</summary>
        <div className="chart-data__scroll">
          <table>
            <thead><tr><th scope="col">{column}</th><th scope="col">Spent</th></tr></thead>
            <tbody>
              {data.map((item) => (
                <tr key={item[dateKey]}>
                  <th scope="row">{fullLabel(item[dateKey])}{item.partial ? " to date" : ""}</th>
                  <td>{item.amount === null ? "Upcoming" : formatMoney(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function ReportCard({ id, title, subtitle, action, className = "", children }) {
  return (
    <section className={`card report-card ${className}`} aria-labelledby={id}>
      <header className="card__header">
        <div>
          <h2 id={id}>{title}</h2>
          {subtitle && <p className="card__subtitle">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function BudgetMeter({ label, spent, limit }) {
  const used = Math.round(spent / limit * 100);
  const difference = Math.round((limit - spent) * 100) / 100;
  const tone = difference < 0 ? "danger" : used >= 85 ? "warning" : "good";
  const status = difference < 0 ? `${formatMoney(-difference)} over` : `${formatMoney(difference)} left`;
  return (
    <div className="report-meter">
      <div className="report-meter__label">
        <strong>{label}</strong>
        <span>{formatMoney(spent)} / {formatMoney(limit)}</span>
      </div>
      <div className={`meter meter--${tone}`} style={{ "--meter-value": `${Math.min(100, used)}%` }} aria-hidden="true"><span /></div>
      <span className={`report-meter__status${difference < 0 ? " is-warning" : ""}`}>{used}% used · {status}</span>
    </div>
  );
}

function BudgetReport({ expenses, budgets, totalSpend }) {
  const limit = effectiveBudgetTotal(budgets);
  const categoryLimits = buildCategoryProgress(expenses, budgets).filter((row) => row.limit !== null);
  return (
    <ReportCard
      id="report-budget"
      title="Budget usage"
      action={<Link to="/budget" className="text-link">Manage budget <ArrowRight size={15} aria-hidden="true" /></Link>}
    >
      {limit > 0 || categoryLimits.length ? (
        <div className="report-budget-list">
          {limit > 0 && <BudgetMeter label="Monthly budget" spent={totalSpend} limit={limit} />}
          {categoryLimits.map((row) => <BudgetMeter label={row.label} spent={row.spent} limit={row.limit} key={row.key} />)}
        </div>
      ) : <p className="card__empty">Set a monthly budget or category limits to see how much you have left.</p>}
    </ReportCard>
  );
}

function LargestExpenses({ expenses, tree }) {
  return (
    <ReportCard
      id="report-largest"
      title="Largest expenses"
      action={<Link to="/entries" className="text-link">All entries <ArrowRight size={15} aria-hidden="true" /></Link>}
    >
      {expenses.length ? (
        <ul className="report-expense-list">
          {expenses.map((expense) => {
            const { group, label } = expenseCategory(tree, expense);
            return (
              <li key={expense.id}>
                <Link to={`/entries/${expense.id}`}>
                  <CategoryIcon category={group.builtin} size="small" />
                  <span className="report-expense-label"><strong>{expense.title}</strong><small>{label} · {readableDate(expense.spentOn)}</small></span>
                  <strong>{formatMoney(expense.amount)}</strong>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="card__empty">No expenses recorded for this month.</p>}
    </ReportCard>
  );
}

export default function ReportsPage({ month, expenses, budgets, revision }) {
  const { tree, loading: categoriesLoading, error: categoriesError } = useExpenseCategories();
  const history = useReportHistory(month, revision);
  const { summary, breakdown, daily, largest } = useMemo(() => buildMonthlyReport(month, expenses, tree), [month, expenses, tree]);
  const cashflow = useMemo(() => buildCashflow(expenses), [expenses]);
  const comparison = useMemo(
    () => history.expenses && buildReportHistory(month, expenses, history.expenses),
    [month, expenses, history.expenses],
  );
  const { status } = monthProgress(month);
  const activeDays = daily.filter(({ amount }) => amount > 0).length;
  const comparisonText = comparison?.change != null && (
    comparison.change === 0
      ? "Same spending"
      : `${Math.abs(comparison.change)}% ${comparison.change > 0 ? "more" : "less"} spent`
  );

  return (
    <div className="page reports">
      <header className="page__header">
        <h1>Reports</h1>
        <p>{monthLabel(month)}{status === "current" ? " to date" : ""}</p>
      </header>
      <dl className="report-stats">
        <div className="card report-stat report-stat--total">
          <dt><Wallet size={17} aria-hidden="true" /> Total spending</dt>
          <dd>{formatMoney(summary.total)}</dd>
          {comparisonText && (
            <dd className="report-stat__comparison">
              {comparisonText} vs {monthLabel(comparison.previousMonth, true)}
              {comparison.comparisonDay && ` through day ${comparison.comparisonDay}`}
            </dd>
          )}
        </div>
        <div className="card report-stat">
          <dt><ReceiptText size={17} aria-hidden="true" /> Expenses</dt>
          <dd>{summary.count.toLocaleString("en-IN")}</dd>
        </div>
        <div className="card report-stat">
          <dt>Average expense</dt>
          <dd>{summary.count > 0 ? formatMoney(summary.average) : "—"}</dd>
        </div>
        <div className="card report-stat">
          <dt>Days with expenses</dt>
          <dd>{activeDays}</dd>
        </div>
        {cashflow.incomeCount > 0 && (
          <div className="card report-stat">
            <dt>Money in ({cashflow.incomeCount})</dt>
            <dd className="text-income">+{formatMoney(cashflow.incomeTotal)}</dd>
            <dd className="report-stat__comparison">
              Net {cashflow.net >= 0 ? `+${formatMoney(cashflow.net)}` : `−${formatMoney(Math.abs(cashflow.net))}`}
            </dd>
          </div>
        )}
      </dl>

      <div className="reports-grid">
        <ReportCard id="report-history" title="Six-month trend" subtitle="The current month shows spending to date.">
          {history.failed ? (
            <div className="report-status" role="status">
              <p className="card__empty">Couldn’t load spending history.</p>
              <button className="text-link" type="button" onClick={history.retry}>Try again</button>
            </div>
          ) : comparison ? (
            comparison.trend.some(({ amount }) => amount > 0)
              ? <ReportChart data={comparison.trend} dateKey="month" column="Month" fullLabel={monthLabel} tickLabel={shortMonth} highlight={month} />
              : <p className="card__empty">No expenses recorded in these six months.</p>
          ) : <p className="card__empty" role="status">Loading spending history…</p>}
        </ReportCard>

        <ReportCard id="report-daily" title="Daily spending" subtitle={monthLabel(month)}>
          {summary.count ? (
            <ReportChart data={daily} dateKey="day" column="Day" fullLabel={dayLabel} />
          ) : (
            <div className="report-empty">
              <BarChart3 size={24} aria-hidden="true" />
              <p className="card__empty">Daily spending appears as you log expenses.</p>
            </div>
          )}
        </ReportCard>

        <CategorySpending id="report-categories" title="Spending by category" rows={breakdown} total={summary.total} loading={categoriesLoading} error={categoriesError} />
        <div className="reports-stack">
          <BudgetReport expenses={expenses} budgets={budgets} totalSpend={summary.total} />
          <LargestExpenses expenses={largest} tree={tree} />
        </div>
      </div>
    </div>
  );
}
