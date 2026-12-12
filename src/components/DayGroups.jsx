import { buildCashflow, currency, relativeDayLabel } from "../lib/spending";
import ExpenseRow from "./ExpenseRow";

function formatDayTotal(group) {
  const flow = buildCashflow(group.items);
  if (flow.incomeCount === 0) return currency.format(group.total);
  if (flow.spentCount === 0) return `+${currency.format(flow.incomeTotal)}`;
  return `+${currency.format(flow.incomeTotal)} in · ${currency.format(flow.spentTotal)} spent`;
}

/** Entries grouped under "Today", "Yesterday" or a date, each with its daily summary. */
export default function DayGroups({ groups, onEdit, onDelete }) {
  return (
    <div className="day-groups">
      {groups.map((group) => {
        const dayText = formatDayTotal(group);
        return (
          <section className="day-group" key={group.date} aria-label={`${relativeDayLabel(group.date)}, ${dayText}`}>
            <header className="day-group__header">
              <h3>{relativeDayLabel(group.date)}</h3>
              <span>{dayText}</span>
            </header>
            <div className="day-group__rows">
              {group.items.map((expense) => <ExpenseRow key={expense.id} expense={expense} onEdit={onEdit} onDelete={onDelete} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}
