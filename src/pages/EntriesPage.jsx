import { Search, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import DayGroups from "../components/DayGroups";
import EmptyState from "../components/EmptyState";
import { useExpenseCategories } from "../components/ExpenseCategoriesProvider";
import { expenseCategory } from "../lib/expenseCategories";
import { moneyCents } from "../lib/expenseForms";
import { categories, currency, groupExpenses } from "../lib/spending";

export default function EntriesPage({ expenses, deletingId, deleteError, onAdd, onEdit, onDelete }) {
  const { tree } = useExpenseCategories();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [subcategory, setSubcategory] = useState("");
  const [minimumAmount, setMinimumAmount] = useState("");
  const [maximumAmount, setMaximumAmount] = useState("");
  const [sortOrder, setSortOrder] = useState("NEWEST");
  const [pendingDelete, setPendingDelete] = useState(null);
  const min = minimumAmount.trim() ? moneyCents(minimumAmount, true) : null;
  const max = maximumAmount.trim() ? moneyCents(maximumAmount, true) : null;
  const rangeError = minimumAmount.trim() && min === null || maximumAmount.trim() && max === null ? "Enter valid amounts with up to 2 decimal places." : min !== null && max !== null && min > max ? "Minimum cannot be more than maximum." : "";
  const counts = useMemo(() => expenses.reduce((result, expense) => {
    const key = expenseCategory(tree, expense).group.key;
    result[key] = (result[key] || 0) + 1;
    return result;
  }, {}), [expenses, tree]);
  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return expenses.filter((expense) => {
      const item = expenseCategory(tree, expense);
      const amount = Math.round(Number(expense.amount) * 100);
      return (category === "ALL" || item.group.key === category)
        && (!subcategory || item.subcategory?.id === subcategory)
        && (!search || `${expense.title} ${expense.note || ""} ${item.label}`.toLocaleLowerCase().includes(search))
        && (rangeError || (min === null || amount >= min) && (max === null || amount <= max));
    }).sort((left, right) => {
      const dateOrder = left.spentOn.localeCompare(right.spentOn);
      const timeOrder = String(left.createdAt || "").localeCompare(String(right.createdAt || ""));
      return sortOrder === "OLDEST" ? dateOrder || timeOrder : -dateOrder || -timeOrder;
    });
  }, [category, subcategory, expenses, max, min, query, rangeError, sortOrder, tree]);
  const groups = useMemo(() => groupExpenses(filtered, sortOrder), [filtered, sortOrder]);
  const total = filtered.reduce((sum, expense) => sum + Math.round(Number(expense.amount) * 100), 0) / 100;
  const filteredState = Boolean(query.trim()) || category !== "ALL" || Boolean(minimumAmount.trim()) || Boolean(maximumAmount.trim());
  const advancedCount = Number(Boolean(minimumAmount.trim())) + Number(Boolean(maximumAmount.trim())) + Number(sortOrder !== "NEWEST");
  function chooseCategory(key) { setCategory(key); setSubcategory(""); }
  function clearFilters() { setQuery(""); chooseCategory("ALL"); setMinimumAmount(""); setMaximumAmount(""); setSortOrder("NEWEST"); }
  const chips = tree.groups.filter(({ key }) => counts[key] || key === category);
  const subcategories = tree.byKey.get(category)?.children || [];

  return (
    <div className="page entries">
      <header className="page__header">
        <h1>Entries</h1>
        <p aria-live="polite">
          {filtered.length} {filtered.length === 1 ? "expense" : "expenses"} · <strong>{currency.format(total)}</strong>
          {filteredState && <button className="text-link" type="button" onClick={clearFilters}>Clear filters</button>}
        </p>
      </header>

      <section className="entries__toolbar" aria-label="Find expenses">
        <div className="entries__search-row">
          <label className="search-field">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Search expenses</span>
            <input type="search" placeholder="Search a purchase or note" value={query} onChange={(event) => setQuery(event.target.value)} />
            {query && <button className="icon-button icon-button--quiet icon-button--xs" type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={16} aria-hidden="true" /></button>}
          </label>
          <details className="filter-popover">
            <summary className="button button--secondary button--sm">
              <SlidersHorizontal size={16} aria-hidden="true" /><span className="filter-popover__label">Filters</span>
              {advancedCount > 0 && <span className="count-badge" aria-label={`${advancedCount} active`}>{advancedCount}</span>}
            </summary>
            <div className="filter-popover__panel">
              <label className="field"><span>Minimum (₹)</span><input type="text" inputMode="decimal" placeholder="Any" value={minimumAmount} onChange={(event) => setMinimumAmount(event.target.value)} aria-invalid={Boolean(rangeError)} aria-describedby={rangeError ? "expense-range-error" : undefined} /></label>
              <label className="field"><span>Maximum (₹)</span><input type="text" inputMode="decimal" placeholder="Any" value={maximumAmount} onChange={(event) => setMaximumAmount(event.target.value)} aria-invalid={Boolean(rangeError)} aria-describedby={rangeError ? "expense-range-error" : undefined} /></label>
              <label className="field"><span>Order</span><select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}><option value="NEWEST">Newest first</option><option value="OLDEST">Oldest first</option></select></label>
            </div>
          </details>
        </div>
        {chips.length > 0 && (
          <div className="chip-row" role="group" aria-label="Filter by category">
            <button className="chip" type="button" aria-pressed={category === "ALL"} onClick={() => chooseCategory("ALL")}>All <small>{expenses.length}</small></button>
            {chips.map(({ key, name, builtin }) => (
              <button className="chip" type="button" key={key} aria-pressed={category === key} onClick={() => chooseCategory(category === key ? "ALL" : key)} style={{ "--category-color": categories[builtin].color }}>
                <span className="chip__dot" aria-hidden="true" />{name} <small>{counts[key] || 0}</small>
              </button>
            ))}
          </div>
        )}
        {subcategories.length > 0 && <label className="field entries__subcategory"><span>Subcategory</span><select value={subcategory} onChange={(event) => setSubcategory(event.target.value)}><option value="">All subcategories</option>{subcategories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        {rangeError && <p id="expense-range-error" className="field-error" role="alert">{rangeError} Amount filters are not applied until corrected.</p>}
      </section>

      {groups.length
        ? <div className="card entries__list"><DayGroups groups={groups} onEdit={onEdit} onDelete={setPendingDelete} /></div>
        : <div className="card"><EmptyState filtered={filteredState && expenses.length > 0} onAdd={onAdd} onClear={clearFilters} /></div>}
      <ConfirmDialog error={deleteError && deleteError.id === pendingDelete?.id ? deleteError.message : ""} open={Boolean(pendingDelete)} expense={pendingDelete} busy={Boolean(deletingId)} onCancel={() => setPendingDelete(null)} onConfirm={async () => { if (pendingDelete && await onDelete(pendingDelete.id)) setPendingDelete(null); }} />
    </div>
  );
}
