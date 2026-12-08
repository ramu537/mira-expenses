import { useId, useMemo } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compactCurrency, currency } from "../lib/spending";

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const spent = payload.find((item) => item.dataKey === "cumulative")?.value;
  const pace = payload.find((item) => item.dataKey === "pace")?.value;
  return (
    <div className="chart-tooltip">
      <span>Day {label}</span>
      {spent != null && <strong>{currency.format(spent)} spent</strong>}
      {pace != null && <small>Budget pace {currency.format(pace)}</small>}
    </div>
  );
}

/** Cumulative spend for the month with a dashed straight-line budget pace. */
export default function SpendingTrend({ data, hasBudget }) {
  const gradientId = useId().replace(/:/g, "");
  const lastActual = useMemo(() => [...data].reverse().find((item) => item.cumulative != null), [data]);
  const insight = useMemo(() => {
    if (!lastActual) return "Your spending curve appears once the month begins.";
    if (hasBudget && lastActual.pace != null) {
      const gap = lastActual.cumulative - lastActual.pace;
      if (Math.abs(gap) < 1) return `Exactly on budget pace by day ${lastActual.day}.`;
      return gap > 0
        ? `${currency.format(Math.round(gap))} ahead of budget pace by day ${lastActual.day}.`
        : `${currency.format(Math.round(-gap))} under budget pace by day ${lastActual.day}.`;
    }
    return `${currency.format(lastActual.cumulative)} spent by day ${lastActual.day}.`;
  }, [hasBudget, lastActual]);
  const over = hasBudget && lastActual?.pace != null && lastActual.cumulative > lastActual.pace;

  return (
    <section className="card trend-card" aria-labelledby="trend-title">
      <header className="card__header">
        <div>
          <h2 id="trend-title">Spending pace</h2>
          <p className={`card__subtitle${over ? " is-warning" : ""}`}>{insight}</p>
        </div>
        <ul className="chart-legend" aria-hidden="true">
          <li><span className="chart-legend__swatch chart-legend__swatch--spend" />Spent so far</li>
          {hasBudget && <li><span className="chart-legend__swatch chart-legend__swatch--pace" />Budget pace</li>}
        </ul>
      </header>

      <div className="trend-chart" role="img" aria-label={`Cumulative spending chart. ${insight}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={hasBudget ? data : data.filter((item) => item.cumulative != null)} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-strong)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--accent-strong)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 6" vertical={false} />
            <XAxis dataKey="day" axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
            <YAxis axisLine={false} tickLine={false} width={56} tickFormatter={(value) => compactCurrency.format(value)} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
            <Tooltip content={<TrendTooltip />} cursor={{ stroke: "var(--border-strong)", strokeDasharray: "3 3" }} />
            {hasBudget && <Line type="linear" dataKey="pace" stroke="var(--warning)" strokeWidth={1.5} strokeDasharray="5 5" dot={false} activeDot={false} isAnimationActive={false} />}
            <Area type="monotone" dataKey="cumulative" stroke="var(--accent-strong)" strokeWidth={2.5} fill={`url(#${gradientId})`} connectNulls={false} dot={false}
              activeDot={{ r: 4.5, fill: "var(--accent-strong)", stroke: "var(--surface-1)", strokeWidth: 2 }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <details className="chart-data">
        <summary>Show as table</summary>
        <div className="chart-data__scroll">
          <table>
            <thead><tr><th scope="col">Day</th><th scope="col">Spent that day</th><th scope="col">Total so far</th>{hasBudget && <th scope="col">Budget pace</th>}</tr></thead>
            <tbody>
              {data.filter((item) => item.cumulative != null).map((item) => (
                <tr key={item.date}><td>{item.day}</td><td>{currency.format(item.amount)}</td><td>{currency.format(item.cumulative)}</td>{hasBudget && <td>{currency.format(item.pace)}</td>}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
