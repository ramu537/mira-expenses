import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { currency, isIncomeEntry, readableDate } from "../lib/spending";
import { expenseCategory } from "../lib/expenseCategories";
import CategoryIcon from "./CategoryIcon";
import { useExpenseCategories } from "./ExpenseCategoriesProvider";

const sourceLabels = { MCP: "Assistant", AI_CAPTURE: "AI" };

export default function ExpenseRow({ expense, onEdit, onDelete, compact = false, showDate = false }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const { tree } = useExpenseCategories();
  const category = expenseCategory(tree, expense);
  const source = sourceLabels[expense.source];
  const isIncome = isIncomeEntry(expense);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function close(event) {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menuOpen]);

  return (
    <article className={`${compact ? "expense-row expense-row--compact" : "expense-row"}${isIncome ? " expense-row--income" : ""}`}>
      <button className="expense-row__main" type="button" onClick={() => onEdit(expense)} aria-label={`Edit ${expense.title}, ${isIncome ? "+" : ""}${currency.format(expense.amount)}`}>
        <CategoryIcon category={expense.category} />
        <span className="expense-row__text">
          <strong>{expense.title}</strong>
          <small>
            <span>{category.label}</span>
            {showDate && <span>{readableDate(expense.spentOn)}</span>}
            {expense.note && <span className="expense-row__note">{expense.note}</span>}
          </small>
        </span>
        {isIncome && <span className="badge badge--income">Money in</span>}
        {source && <span className="badge" title={expense.source === "MCP" ? "Logged by assistant" : "Logged with AI capture"}>{source}</span>}
        <strong className={`expense-row__amount${isIncome ? " expense-row__amount--income" : ""}`}>
          {isIncome ? `+${currency.format(expense.amount)}` : currency.format(expense.amount)}
        </strong>
      </button>
      {!compact && (
        <div className="row-menu" ref={menuRef} onKeyDown={(event) => { if (event.key === "Escape" && menuOpen) { event.preventDefault(); setMenuOpen(false); triggerRef.current?.focus(); } }}>
          <button
            className="icon-button icon-button--quiet"
            ref={triggerRef}
            type="button"
            aria-label={`Actions for ${expense.title}`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((current) => !current)}
          >
            <MoreHorizontal size={18} aria-hidden="true" />
          </button>
          {menuOpen && (
            <div className="menu row-menu__popover">
              <button className="menu__item" type="button" onClick={() => { triggerRef.current?.focus(); setMenuOpen(false); onEdit(expense); }}>
                <Pencil size={16} aria-hidden="true" /> Edit
              </button>
              <button className="menu__item menu__item--danger" type="button" onClick={() => { triggerRef.current?.focus(); setMenuOpen(false); onDelete(expense); }}>
                <Trash2 size={16} aria-hidden="true" /> Delete
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
