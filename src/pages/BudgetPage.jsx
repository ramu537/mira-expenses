import { ArrowDownToLine, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import CategoryIcon from "../components/CategoryIcon";
import { buildSummary, categories, currency, monthLabel } from "../lib/spending";
import { budgetItems, budgetSignature, budgetPlanSignature, budgetValues, monthlyBudgetValue, moneyCents, moneyError } from "../lib/expenseForms";

function meterTone(used) {
  if (used > 100) return "danger";
  if (used >= 85) return "warning";
  return "good";
}

export default function BudgetPage({ month, expenses, budgets, draft, saving, onDraftChange, onSave, onCopyPrevious }) {
  const stored = useMemo(() => budgetValues(budgets), [budgets]);
  const storedAmount = monthlyBudgetValue(budgets);
  const storedSignature = budgetPlanSignature(storedAmount, stored);
  const monthlyAmount = draft?.monthlyAmount ?? storedAmount;
  const values = draft?.values || stored;
  const spending = useMemo(() => buildSummary(expenses), [expenses]);
  const categoriesChanged = budgetSignature(values) !== budgetSignature(stored);
  const changed = budgetPlanSignature(monthlyAmount, values) !== storedSignature;
  const remoteChanged = changed && draft && draft.baseSignature !== storedSignature;
  const [attempted, setAttempted] = useState(false);
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  const mounted = useRef(false);
  const inputRefs = useRef({});
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const disabled = saving || Boolean(working);
  const errors = Object.fromEntries(Object.keys(categories).map((key) => [key, moneyError(values[key], true)]));
  const invalid = Object.keys(categories).find((key) => errors[key]);
  const monthlyError = String(monthlyAmount).trim() ? moneyError(monthlyAmount) : "";
  const total = (moneyCents(monthlyAmount, true) ?? 0) / 100;
  const savedTotal = (moneyCents(storedAmount, true) ?? 0) / 100;
  const plan = monthlyError ? savedTotal : total;
  const used = plan > 0 ? Math.round((spending.total / plan) * 100) : 0;
  const limitsTotal = Object.values(values).reduce((sum, value) => sum + (moneyCents(value, true) || 0), 0) / 100;
  const limitCount = Object.values(values).filter((value) => (moneyCents(value, true) || 0) > 0).length;

  function update(key, value) {
    setError(""); setNotice("");
    const next = { ...values, [key]: value };
    onDraftChange(budgetPlanSignature(monthlyAmount, next) === storedSignature ? null : { monthlyAmount, values: next, baseSignature: draft?.baseSignature || storedSignature });
  }

  function updateMonthly(value) {
    setError(""); setNotice("");
    onDraftChange(budgetPlanSignature(value, values) === storedSignature ? null : { monthlyAmount: value, values, baseSignature: draft?.baseSignature || storedSignature });
  }

  async function copyPrevious() {
    if (lock.current || disabled) return;
    lock.current = true; setWorking("copy"); setError(""); setNotice("");
    try {
      const previous = await onCopyPrevious();
      if (!mounted.current) return;
      const copied = budgetValues(previous || []);
      const copiedAmount = monthlyBudgetValue(previous);
      if (!copiedAmount && !Object.values(copied).some((value) => Number(value) > 0)) {
        setNotice("No budget was set last month. Your current amounts have been kept."); return;
      }
      onDraftChange(budgetPlanSignature(copiedAmount, copied) === storedSignature ? null : { monthlyAmount: copiedAmount, values: copied, baseSignature: storedSignature });
      setAttempted(false); setNotice("Last month copied. Review these amounts, then save.");
    } catch (err) {
      if (mounted.current) setError(err.message || "Could not copy last month's budget. Try again.");
    } finally {
      lock.current = false;
      if (mounted.current) setWorking("");
    }
  }

  async function save(event) {
    event.preventDefault();
    if (lock.current || disabled || !changed) return;
    setAttempted(true); setError(""); setNotice("");
    if (monthlyError) { inputRefs.current.monthly?.focus(); return; }
    if (invalid) { inputRefs.current[invalid]?.focus(); return; }
    lock.current = true; setWorking("save");
    try {
      await onSave({ monthlyAmount: total > 0 ? total : null,
        ...(categoriesChanged ? { items: budgetItems(values) } : {}) });
      if (mounted.current) setNotice("Your budget has been saved.");
    } catch (err) {
      if (mounted.current) setError(err.message || "Could not save. Your amounts are still here; try again.");
    } finally {
      lock.current = false;
      if (mounted.current) setWorking("");
    }
  }

  const saveLabel = working === "save" || saving ? "Saving…" : "Save budget";

  return (
    <form className="page budget" onSubmit={save} noValidate onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); event.currentTarget.requestSubmit(); } }}>
      <header className="page__header">
        <h1>Budget</h1>
        <p>One monthly number is enough. Category limits are optional guardrails.</p>
      </header>

      <div className="budget__layout">
        <div className="budget__main">
          <section className="card budget-monthly" aria-labelledby="monthly-budget-title">
            <header className="card__header">
              <h2 id="monthly-budget-title"><label htmlFor="monthly-budget">Monthly spending limit</label></h2>
              <span className="card__subtitle">{monthLabel(month)}</span>
            </header>
            <div className="budget-monthly__entry">
              <span className="input-affix input-affix--lg"><span aria-hidden="true">₹</span><input id="monthly-budget" ref={node => { inputRefs.current.monthly = node; }} type="text" inputMode="decimal" autoComplete="off" placeholder="30,000" value={monthlyAmount} disabled={disabled} onChange={event => updateMonthly(event.target.value)} aria-labelledby="monthly-budget-title" aria-invalid={attempted && Boolean(monthlyError)} aria-describedby={attempted && monthlyError ? "monthly-budget-help monthly-budget-error" : "monthly-budget-help"} /></span>
              <button className="button button--primary" type="submit" disabled={!changed || disabled}>{saveLabel}</button>
            </div>
            <p className="field-help" id="monthly-budget-help">An overall limit for what you spend — not your bank balance.</p>
            {attempted && monthlyError && <p className="field-error" id="monthly-budget-error" role="alert">{monthlyError}</p>}
            {remoteChanged && <p className="inline-notice" role="status">The saved budget changed while you were editing. Your draft is kept. Save to replace it, or discard to use the latest saved amounts.</p>}
            {error && <p className="inline-notice inline-notice--error" role="alert">{error}</p>}
            {notice && <p className="inline-notice" role="status">{notice}</p>}
            <div className="budget-monthly__actions">
              <button className="button button--ghost button--sm" type="button" disabled={disabled} onClick={copyPrevious}><ArrowDownToLine size={16} aria-hidden="true" /> {working === "copy" ? "Copying…" : "Use last month"}</button>
              {monthlyAmount && <button className="button button--ghost button--sm" type="button" disabled={disabled} onClick={() => { updateMonthly(""); inputRefs.current.monthly?.focus(); }}>Clear limit</button>}
              {draft && <button className="button button--ghost button--sm" type="button" disabled={disabled} onClick={() => { onDraftChange(null); setError(""); setNotice(""); setAttempted(false); }}><RotateCcw size={16} aria-hidden="true" /> Discard changes</button>}
            </div>
          </section>

          <section className="card budget-limits" aria-labelledby="category-limits-title">
            <header className="card__header">
              <div>
                <h2 id="category-limits-title">Category limits <span className="badge badge--muted">Optional</span></h2>
                <p className="card__subtitle">Set a limit only where it helps. They don’t need to add up to your monthly budget.</p>
              </div>
            </header>
            <ul className="limit-list">
              {Object.entries(categories).map(([key, item]) => {
                const spent = spending.byCategory[key] || 0;
                const cents = moneyCents(values[key], true);
                const limit = (cents || 0) / 100;
                const limitUsed = limit > 0 ? Math.round((spent / limit) * 100) : null;
                const tone = limitUsed === null ? "share" : meterTone(limitUsed);
                return (
                  <li className="limit-row" key={key}>
                    <label className="limit-row__name" htmlFor={`budget-${key}`}><CategoryIcon category={key} size="small" /><span>{item.label}</span></label>
                    <div className="limit-row__input">
                      <span className="input-affix input-affix--sm"><span aria-hidden="true">₹</span><input ref={(node) => { inputRefs.current[key] = node; }} id={`budget-${key}`} type="text" inputMode="decimal" autoComplete="off" placeholder="No limit" value={values[key] ?? ""} disabled={disabled} onChange={(event) => update(key, event.target.value)} aria-invalid={attempted && Boolean(errors[key])} aria-describedby={`budget-status-${key}${attempted && errors[key] ? ` budget-error-${key}` : ""}`} /></span>
                      {attempted && errors[key] && <small id={`budget-error-${key}`} className="field-error">{errors[key]}</small>}
                    </div>
                    <div className="limit-row__progress">
                      <div className={`meter meter--${tone}`} style={{ "--meter-value": `${limitUsed === null ? 0 : Math.min(limitUsed, 100)}%` }} aria-hidden="true"><span /></div>
                      <small id={`budget-status-${key}`} className={`limit-row__status limit-row__status--${tone}`}>
                        {limitUsed === null
                          ? `${currency.format(spent)} spent`
                          : spent > limit
                            ? `${currency.format(spent)} spent · ${currency.format(spent - limit)} over`
                            : `${currency.format(spent)} spent · ${currency.format(limit - spent)} left`}
                      </small>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <aside className="budget__aside" aria-label="Live budget summary">
          <section className="card budget-summary">
            <h2 className="budget-summary__title">This month at a glance</h2>
            {plan > 0 ? (
              <>
                <p className="budget-summary__big">{currency.format(Math.abs(plan - spending.total))}<small>{plan >= spending.total ? " left" : " over"}</small></p>
                <div className={`meter meter--lg meter--${meterTone(used)}`} style={{ "--meter-value": `${Math.min(used, 100)}%` }} role="progressbar" aria-label="Budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(used, 100)} aria-valuetext={`${used}% used`}><span /></div>
                <p className="budget-summary__caption">{currency.format(spending.total)} of {currency.format(plan)} · {used}% used</p>
              </>
            ) : (
              <p className="budget-summary__empty">Enter a monthly limit to see how much is left.</p>
            )}
            <dl className="stat-list">
              <div><dt>Spent so far</dt><dd>{currency.format(spending.total)} <small>· {spending.count} {spending.count === 1 ? "expense" : "expenses"}</small></dd></div>
              <div><dt>Category limits</dt><dd>{limitCount ? `${limitCount} set · ${currency.format(limitsTotal)}` : "None set"}</dd></div>
              <div><dt>Saved limit</dt><dd>{savedTotal ? currency.format(savedTotal) : "Not set"}</dd></div>
            </dl>
            {changed && (
              <div className="budget-summary__save" role="status">
                <span>{monthlyAmount || categoriesChanged ? "You have unsaved changes." : "Save to remove your monthly limit."}</span>
                <button className="button button--primary" type="submit" disabled={disabled}>{saveLabel}</button>
              </div>
            )}
          </section>
        </aside>
      </div>
    </form>
  );
}
