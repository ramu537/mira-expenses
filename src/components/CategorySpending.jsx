import { ArrowLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { categories, compactCurrency, currency } from "../lib/spending";
import "./category-spending.css";

const percent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });
const amount = (value) => currency.format(value);

export default function CategorySpending({ id, title, rows, total, loading, error, action }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const back = useRef(null);
  const categoryButtons = useRef(new Map());
  const restoreFocus = useRef(null);
  const selected = rows.find((row) => row.key === selectedKey);
  const chartTotal = selected?.amount ?? total;
  const palette = selected
    ? [selected.color, ...Object.values(categories).map(({ color }) => color).filter((color) => color !== selected.color)]
    : [];
  const chartRows = selected ? selected.children.map((row, index) => ({
    ...row,
    color: palette[index % palette.length],
    share: chartTotal > 0 ? row.amount / chartTotal : 0,
  })) : rows;
  const hovered = hoveredIndex === null ? null : chartRows[hoveredIndex];
  const centerLabel = hovered?.name || (selected ? "Category total" : "Total spent");

  useEffect(() => {
    if (selectedKey && selected) back.current?.focus();
    if (!selectedKey && restoreFocus.current) {
      categoryButtons.current.get(restoreFocus.current)?.focus();
      restoreFocus.current = null;
    }
  }, [selectedKey, selected?.key]);

  function select(key) {
    restoreFocus.current = key;
    setHoveredIndex(null);
    setSelectedKey(key);
  }

  return (
    <section className="card category-spending" aria-labelledby={id}>
      <header className="card__header">
        <div>
          <h2 id={id}>{title}</h2>
          {rows.length > 0 && !selected && <p className="card__subtitle">Select a category to see its subcategories.</p>}
        </div>
        {action}
      </header>
      {error && <p className="card__subtitle" role="status">Custom categories couldn’t load. Showing standard categories.</p>}
      {loading && <p className="card__subtitle" role="status">Loading your custom categories…</p>}
      {selected && (
        <div className="category-spending__drill">
          <button className="text-link" type="button" ref={back} onClick={() => { setHoveredIndex(null); setSelectedKey(null); }}>
            <ArrowLeft size={16} aria-hidden="true" /> All categories
          </button>
          <h3>{selected.name}</h3>
        </div>
      )}
      {chartRows.length ? (
        <div className="category-spending__layout">
          {chartTotal > 0 && (
            <div className="category-spending__donut" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 222, height: 222 }}>
                <PieChart accessibilityLayer={false}>
                  <Pie
                    data={chartRows}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius="67%"
                    outerRadius="91%"
                    startAngle={90}
                    endAngle={-270}
                    paddingAngle={chartRows.length > 1 ? 2 : 0}
                    cornerRadius={3}
                    stroke="var(--surface-1)"
                    strokeWidth={2}
                    isAnimationActive={false}
                    onMouseEnter={(_, index) => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={selected ? undefined : (slice) => select(slice.payload.key)}
                  >
                    {chartRows.map((row) => (
                      <Cell key={row.key ?? "unassigned"} fill={row.color} className={selected ? undefined : "category-spending__slice"} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="category-spending__total">
                <strong>{compactCurrency.format(hovered?.amount ?? chartTotal)}</strong>
                <span>{centerLabel}</span>
              </div>
            </div>
          )}
          <ul className="category-spending__legend" aria-label={selected ? `Subcategories of ${selected.name}` : "Category totals"}>
            {chartRows.map((row) => {
              const label = (
                <>
                  <span className="category-spending__swatch" style={{ "--slice-color": row.color }} aria-hidden="true" />
                  <span className="category-spending__name">{row.name}</span>
                  <span className="category-spending__share">{percent.format(row.share)}</span>
                  <strong>{amount(row.amount)}</strong>
                </>
              );
              return (
                <li key={row.key ?? "unassigned"}>
                  {selected ? <div className="category-spending__row">{label}</div> : (
                    <button
                      type="button"
                      className="category-spending__row category-spending__button"
                      aria-label={`${row.name}, ${amount(row.amount)}, ${percent.format(row.share)}. Show subcategories`}
                      ref={(node) => {
                        if (node) categoryButtons.current.set(row.key, node);
                        else categoryButtons.current.delete(row.key);
                      }}
                      onClick={() => select(row.key)}
                    >
                      {label}
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : <p className="card__empty">No expenses to break down for this month.</p>}
    </section>
  );
}
