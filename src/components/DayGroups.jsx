import { currency, relativeDayLabel } from "../lib/spending";
import ExpenseRow from "./ExpenseRow";

/** Expenses grouped under "Today", "Yesterday" or a date, each with its daily total. */
export default function DayGroups({ groups, onEdit, onDelete }) {
  return (
    <div className="day-groups">
      {groups.map((group) => (
        <section className="day-group" key={group.date} aria-label={`${relativeDayLabel(group.date)}, ${currency.format(group.total)}`}>
          <header className="day-group__header">
            <h3>{relativeDayLabel(group.date)}</h3>
            <span>{currency.format(group.total)}</span>
          </header>
          <div className="day-group__rows">
            {group.items.map((expense) => <ExpenseRow key={expense.id} expense={expense} onEdit={onEdit} onDelete={onDelete} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
