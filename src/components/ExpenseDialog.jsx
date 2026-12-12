import { ChevronDown, History, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { currency, defaultDateForMonth, isIncomeEntry } from "../lib/spending";
import { expenseCategory } from "../lib/expenseCategories";
import { moneyCents, validateExpense } from "../lib/expenseForms";
import { captureToday } from "../lib/captureUi";
import ExpenseSource from "./ExpenseSource";
import { useExpenseCategories } from "./ExpenseCategoriesProvider";

function emptyForm(month, date, entryType = "EXPENSE") {
  return {
    entryType,
    title: "",
    amount: "",
    category: entryType === "INCOME" ? "SALARY" : "FOOD",
    classificationId: null,
    spentOn: date || defaultDateForMonth(month),
    note: "",
  };
}
function normalized(value) { return value.trim().toLocaleLowerCase().replace(/\s+/g, " "); }
function suggestedCategory(title, expenses) {
  const search = normalized(title);
  if (search.length < 2) return null;
  return expenses.find((item) => normalized(item.title) === search) || null;
}
function recentTemplates(expenses) {
  const seen = new Set();
  return expenses.filter((expense) => {
    const key = normalized(expense.title);
    if (!key || seen.has(key)) return false;
    seen.add(key); return true;
  }).slice(0, 4);
}

export default function ExpenseDialog({ open, expense, month, busy, recentExpenses = [], onClose, onSave }) {
  const { tree } = useExpenseCategories();
  const dialogRef = useRef(null);
  const amountRef = useRef(null);
  const fieldRefs = useRef({});
  const writing = useRef(false);
  const restoreFocus = useRef(null);
  const [form, setForm] = useState(() => emptyForm(month));
  const [attempted, setAttempted] = useState(false);
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const templates = useMemo(() => recentTemplates(recentExpenses), [recentExpenses]);
  const disabled = busy || submitting;
  const isIncome = form.entryType === "INCOME";
  const errors = validateExpense(form);
  const { group, subcategory } = expenseCategory(tree, form);
  const availableGroups = tree.groups.filter((item) => {
    if (item.archived && item.key !== group.key) return false;
    if (isIncome) return Boolean(item.incomeOnly) || item.key === "OTHER" || Boolean(item.id);
    return !item.incomeOnly;
  });
  const availableChildren = group.children.filter((item) => !item.archived || item.id === subcategory?.id);

  useEffect(() => {
    if (!open) return;
    const detectedType = expense && isIncomeEntry(expense) ? "INCOME" : "EXPENSE";
    setForm(
      expense
        ? {
            entryType: detectedType,
            title: expense.title,
            amount: String(expense.amount),
            category: expense.category,
            classificationId: expense.classificationId || null,
            spentOn: expense.spentOn,
            note: expense.note || "",
          }
        : emptyForm(month)
    );
    setAttempted(false); setCategoryTouched(Boolean(expense)); setSuggestion(null); setError(""); setNotice(""); setUncertain(false);
    const frame = window.requestAnimationFrame(() => amountRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [expense, month, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) { restoreFocus.current = document.activeElement; dialog.showModal(); }
    if (!open && dialog.open) { dialog.close(); restoreFocus.current?.focus?.(); }
  }, [open]);

  function update(field, value) {
    setError(""); setNotice("");
    const inferred = field === "title" && !categoryTouched ? suggestedCategory(value, recentExpenses) : null;
    if (field === "title") setSuggestion(inferred);
    setForm((current) => ({ ...current, [field]: value, ...(inferred ? fromTemplate(inferred) : {}) }));
  }

  function fromTemplate(template) {
    const match = expenseCategory(tree, template);
    const classificationId = match.group.archived ? null
      : match.subcategory?.archived ? match.group.id || null
        : tree.byId.has(template.classificationId) ? template.classificationId : null;
    return { category: template.category, classificationId };
  }

  function switchEntryType(nextType) {
    setError("");
    setNotice("");
    setSuggestion(null);
    setForm((current) => {
      if (current.entryType === nextType) return current;
      const defaultCat = nextType === "INCOME" ? "SALARY" : "FOOD";
      const currentGroup = tree.byKey.get(current.classificationId || current.category);
      const keepCat =
        nextType === "INCOME"
          ? Boolean(currentGroup?.incomeOnly) || current.category === "OTHER"
          : !currentGroup?.incomeOnly;
      return {
        ...current,
        entryType: nextType,
        category: keepCat ? current.category : defaultCat,
        classificationId: keepCat ? current.classificationId : null,
      };
    });
  }

  function chooseCategory(key) {
    const selected = tree.byKey.get(key);
    if (!selected) return;
    setCategoryTouched(true); setSuggestion(null); setError(""); setNotice("");
    setForm((current) => ({ ...current, category: selected.builtin, classificationId: selected.id || null }));
  }

  function chooseSubcategory(id) {
    setCategoryTouched(true); setSuggestion(null); setError(""); setNotice("");
    setForm((current) => ({ ...current, classificationId: id || group.id || null }));
  }

  function repeat(template) {
    setForm((current) => ({ ...current, title: template.title, amount: String(template.amount), ...fromTemplate(template), note: template.note || "" }));
    setCategoryTouched(true); setSuggestion(null); setError(""); setNotice("");
    window.requestAnimationFrame(() => amountRef.current?.select());
  }

  async function submit(event) {
    event.preventDefault();
    if (writing.current || disabled) return;
    setAttempted(true); setError(""); setNotice("");
    const firstInvalid = Object.keys(errors).find((key) => errors[key]);
    if (firstInvalid) {
      if (firstInvalid === "note") dialogRef.current.querySelector(".expense-details").open = true;
      (firstInvalid === "amount" ? amountRef.current : fieldRefs.current[firstInvalid])?.focus(); return;
    }
    const keepOpen = !expense && event.nativeEvent.submitter?.value === "another";
    writing.current = true; setSubmitting(true);
    try {
      const saved = await onSave({
        title: form.title.trim(), amount: moneyCents(form.amount) / 100, category: form.category,
        spentOn: form.spentOn, note: form.note.trim(), classification: { id: form.classificationId },
        entryType: form.entryType || "EXPENSE",
      }, { keepOpen });
      setUncertain(false);
      if (keepOpen) {
        setForm(emptyForm(month, form.spentOn, form.entryType)); setAttempted(false); setCategoryTouched(false); setSuggestion(null);
        setNotice(`${saved.title} saved${saved.possibleDuplicate ? " · possible duplicate" : ""}. Ready for the next entry.`);
        window.requestAnimationFrame(() => amountRef.current?.focus());
      }
    } catch (err) {
      setUncertain(Boolean(err.uncertain));
      setError((err.message || "Could not save. Your entry is still here; try again.") + (err.uncertain && err.requestId ? ` Receipt reference: ${err.requestId}` : ""));
    } finally { writing.current = false; setSubmitting(false); }
  }

  function fieldError(key) {
    return attempted && errors[key] ? <small className="field-error" id={`expense-error-${key}`}>{errors[key]}</small> : null;
  }
  function accessibility(key) {
    return { "aria-invalid": attempted && Boolean(errors[key]), "aria-describedby": attempted && errors[key] ? `expense-error-${key}` : undefined };
  }

  return (
    <dialog ref={dialogRef} className="dialog expense-dialog" aria-labelledby="expense-form-title" onCancel={(event) => { event.preventDefault(); if (!disabled) onClose(); }} onClick={(event) => { if (event.target === dialogRef.current && !disabled) onClose(); }}>
      <form className="dialog-card expense-form" onSubmit={submit} noValidate onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); event.currentTarget.requestSubmit(); } }}>
        <header className="dialog-header">
          <div>
            <h2 id="expense-form-title">
              {expense ? (isIncome ? "Edit money in" : "Edit expense") : (isIncome ? "Add money in" : "Add an expense")}
            </h2>
            <p>{isIncome ? "Log salary, transfers received, refunds, or gifts." : "A few details. You're done."}</p>
          </div>
          <button className="icon-button" type="button" disabled={disabled} onClick={onClose} aria-label="Close transaction form"><X size={20} /></button>
        </header>
        <div className="form-body">
          <div className="segmented" role="radiogroup" aria-label="Transaction type">
            <button
              type="button"
              role="radio"
              className="segmented__option"
              aria-checked={!isIncome}
              disabled={disabled || uncertain}
              onClick={() => switchEntryType("EXPENSE")}
            >
              Expense
            </button>
            <button
              type="button"
              role="radio"
              className="segmented__option"
              aria-checked={isIncome}
              disabled={disabled || uncertain}
              onClick={() => switchEntryType("INCOME")}
            >
              Money in
            </button>
          </div>
          {error && <p className="inline-notice expense-error" role="alert">{error}</p>}
          {notice && <p className="inline-notice" role="status">{notice}</p>}
          {uncertain && <p role="status">Details are held unchanged until this save is checked. Press Save again to recover or retry the same request.</p>}
          <fieldset className="expense-fields" disabled={disabled || uncertain}>
            <legend className="sr-only">Transaction details</legend>
            <label className="field expense-amount"><span>Amount</span><span className="input-affix"><span aria-hidden="true">₹</span><input ref={amountRef} type="text" inputMode="decimal" autoComplete="off" placeholder="0.00" value={form.amount} onChange={(event) => update("amount", event.target.value)} {...accessibility("amount")} /></span>{fieldError("amount")}</label>
            <label className="field"><span>{isIncome ? "Where did it come from?" : "What was it for?"}</span><input ref={(node) => { fieldRefs.current.title = node; }} required maxLength={100} placeholder={isIncome ? "Monthly salary, Rahul sent via UPI, Amazon refund…" : "Lunch, groceries, electricity bill…"} value={form.title} onChange={(event) => update("title", event.target.value)} {...accessibility("title")} />{fieldError("title")}</label>
            <div className="expense-form-pair">
              <label className="field"><span>Category</span><select ref={(node) => { fieldRefs.current.category = node; }} value={group.key} onChange={(event) => chooseCategory(event.target.value)} {...accessibility("category")}>{availableGroups.map((item) => <option key={item.key} value={item.key}>{item.key === "OTHER" && isIncome ? "Other income" : item.name}{item.archived ? " (archived)" : ""}</option>)}</select>{fieldError("category")}</label>
              <label className="field"><span>Date</span><input ref={(node) => { fieldRefs.current.spentOn = node; }} required type="date" max={captureToday()} value={form.spentOn} onChange={(event) => update("spentOn", event.target.value)} {...accessibility("spentOn")} />{fieldError("spentOn")}</label>
            </div>
            {availableChildren.length > 0 && <label className="field"><span>Subcategory <small>Optional</small></span><select value={subcategory?.id || ""} onChange={(event) => chooseSubcategory(event.target.value)} disabled={group.archived}><option value="">None</option>{availableChildren.map((item) => <option key={item.id} value={item.id}>{item.name}{item.archived ? " (archived)" : ""}</option>)}</select></label>}
            {suggestion && !isIncome && <small className="expense-category-hint"><Sparkles size={13} /> Category from your previous entry. Change it anytime.</small>}
            <details className="expense-details" key={`${expense?.id || "new"}:${open}`}><summary><span>Add a note <small>Optional</small></span><ChevronDown size={16} /></summary><div className="expense-details__body"><label className="field"><span className="sr-only">Note</span><textarea ref={(node) => { fieldRefs.current.note = node; }} rows={2} maxLength={300} placeholder="Anything worth remembering?" value={form.note} onChange={(event) => update("note", event.target.value)} {...accessibility("note")} />{fieldError("note")}</label></div></details>
          </fieldset>
          {expense && <ExpenseSource key={expense.id} expense={expense} />}
          {!expense && !isIncome && templates.length > 0 && <details className="expense-repeats"><summary><History size={15} /> Repeat a recent expense</summary><div>{templates.map((template) => <button key={template.id} type="button" disabled={disabled || uncertain} onClick={() => repeat(template)}><span>{template.title}</span><small>{currency.format(template.amount)}</small></button>)}</div></details>}
        </div>
        <footer className="dialog-actions expense-form__actions"><button className="button button--ghost" type="button" onClick={onClose} disabled={disabled}>Cancel</button><button className="button button--primary" type="submit" value="save" disabled={disabled}>{disabled ? "Saving…" : expense ? "Save changes" : isIncome ? "Save money in" : "Save expense"}</button>{!expense && <button className="button button--secondary" type="submit" value="another" disabled={disabled}>Save & add another</button>}</footer>
      </form>
    </dialog>
  );
}
