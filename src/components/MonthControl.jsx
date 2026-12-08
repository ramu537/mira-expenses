import { ChevronLeft, ChevronRight } from "lucide-react";
import { currentMonth, monthLabel, shiftMonth } from "../lib/spending";

export default function MonthControl({ month, onChange }) {
  const thisMonth = currentMonth();
  return (
    <div className="month-control" role="group" aria-label="Selected month">
      <button className="month-control__step" type="button" onClick={() => onChange(shiftMonth(month, -1))} aria-label="Previous month">
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <label className="month-control__label">
        <span className="month-control__long">{monthLabel(month)}</span>
        <span className="month-control__short" aria-hidden="true">{monthLabel(month, true)}</span>
        <input
          type="month"
          value={month}
          onClick={(event) => { try { event.currentTarget.showPicker?.(); } catch { /* Picker unsupported: typing still works. */ } }}
          onChange={(event) => event.target.value && onChange(event.target.value)}
          aria-label={`Choose month, currently ${monthLabel(month)}`}
        />
      </label>
      <button className="month-control__step" type="button" onClick={() => onChange(shiftMonth(month, 1))} aria-label="Next month">
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      {month !== thisMonth && (
        <button className="month-control__today" type="button" onClick={() => onChange(thisMonth)}>
          This month
        </button>
      )}
    </div>
  );
}
