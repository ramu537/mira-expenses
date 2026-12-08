import { Plus, Receipt, SearchX } from "lucide-react";

export default function EmptyState({ filtered = false, onAdd, onClear }) {
  const Icon = filtered ? SearchX : Receipt;
  return (
    <div className="empty-state">
      <span className="empty-state__icon" aria-hidden="true"><Icon size={22} /></span>
      <h2>{filtered ? "No matching expenses" : "Nothing logged this month"}</h2>
      <p>
        {filtered
          ? "Try a different word or category."
          : "Type something like “₹120 auto to work” — Mira fills in the rest."}
      </p>
      {filtered && onClear && (
        <button className="button button--secondary" type="button" onClick={onClear}>Clear filters</button>
      )}
      {!filtered && onAdd && (
        <button className="button button--primary" type="button" onClick={onAdd}>
          <Plus size={17} aria-hidden="true" /> Add expense
        </button>
      )}
    </div>
  );
}
