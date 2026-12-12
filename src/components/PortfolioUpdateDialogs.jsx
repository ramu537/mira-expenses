import { ArrowRight, RefreshCw, TrendingDown, TrendingUp, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { formatPortfolioInr, liveAmountPreview, parseInrInput, PORTFOLIO_BUCKETS } from "../lib/portfolio";

function computeDelta(previousValue, nextValue) {
  const prev = Number(previousValue || 0);
  const next = Number(nextValue || 0);
  const diff = Math.round((next - prev) * 100) / 100;
  const pct = prev > 0 ? Math.round((diff / prev) * 1000) / 10 : null;
  return { prev, next, diff, pct };
}

function DeltaBadge({ previousValue, nextValue }) {
  const { diff, pct } = computeDelta(previousValue, nextValue);
  if (diff === 0) {
    return <span className="portfolio-tag">Unchanged</span>;
  }
  const positive = diff > 0;
  return (
    <span className={`portfolio-tag ${positive ? "portfolio-tag--gain" : "portfolio-tag--loss"}`}>
      {positive ? <TrendingUp size={12} aria-hidden="true" /> : <TrendingDown size={12} aria-hidden="true" />}
      {positive ? "+" : "−"}
      {formatPortfolioInr(Math.abs(diff), { precise: Math.abs(diff) % 1 !== 0 })}
      {pct !== null ? ` (${positive ? "+" : ""}${pct}%)` : ""}
    </span>
  );
}

/**
 * Automatic modal pop-up shown whenever AI extraction detects updates to existing holdings
 * across any of the 5 buckets (Stocks & MF, Gold & Silver, Fixed Deposits, Savings, Bonds).
 */
export function PortfolioUpdateConfirmDialog({
  open,
  extraction,
  rows,
  busy,
  onUpdateRow,
  onClose,
  onConfirm,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);

  const updateRows = (rows || []).filter((r) => r.action === "UPDATE");
  const createRows = (rows || []).filter((r) => r.action !== "UPDATE");
  const supersededRollups = extraction?.supersededRollups || [];
  const selectedCount = (rows || []).filter((r) => r.selected).length;

  return (
    <dialog
      ref={dialogRef}
      className="dialog portfolio-update-dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) onClose();
      }}
    >
      <div className="dialog-card expense-form">
        <header className="dialog-header">
          <div>
            <h2 id={titleId}>Confirm balance &amp; value updates</h2>
            <p className="field-help">
              {updateRows.length > 0
                ? `${updateRows.length} existing ${updateRows.length === 1 ? "holding is" : "holdings are"} being updated`
                : "Review extracted holdings"}
              {createRows.length > 0
                ? `${updateRows.length > 0 ? " and " : ": "}${createRows.length} new ${createRows.length === 1 ? "holding" : "holdings"} will be added`
                : ""}
              {supersededRollups.length > 0
                ? ` (replacing ${supersededRollups.length} aggregate summary placeholder${supersededRollups.length === 1 ? "" : "s"})`
                : ""}
              .
            </p>
          </div>
          <button className="icon-button" type="button" aria-label="Close update confirmation" disabled={busy} onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <div className="form-body portfolio-update-dialog__body">
          {supersededRollups.length > 0 && (
            <section className="update-section" aria-label="Aggregate summary conflict resolution">
              <h3 className="update-section__title">Conflict resolved automatically ({supersededRollups.length})</h3>
              <div className="update-diff-list">
                {supersededRollups.map((rollup) => (
                  <div className="update-diff-card" key={`rollup-${rollup.id}`}>
                    <div className="update-diff-card__head">
                      <strong>
                        {rollup.institution ? `${rollup.institution} · ` : ""}
                        {rollup.name} ({formatPortfolioInr(rollup.currentValue, { precise: true })})
                      </strong>
                      <span className="portfolio-tag portfolio-tag--update">Replaced by itemized list</span>
                    </div>
                    <p className="field-help">
                      {rollup.reason ||
                        "Removing this earlier category summary so your individual holdings are not double-counted."}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
          {updateRows.length > 0 && (
            <section className="update-section" aria-label="Existing holdings being updated">
              <h3 className="update-section__title">Updating existing holdings ({updateRows.length})</h3>
              <div className="update-diff-list">
                {updateRows.map((row) => {
                  const meta = PORTFOLIO_BUCKETS[row.bucket] || PORTFOLIO_BUCKETS.SAVINGS;
                  const parsedNext = parseInrInput(row.currentValue);
                  const effectiveNext = parsedNext !== null ? parsedNext : Number(row.previousValue || 0);
                  const modeLabel =
                    row.changeMode === "INCREMENT"
                      ? "Added to balance"
                      : row.changeMode === "DECREMENT"
                        ? "Reduced from balance"
                        : "New snapshot";

                  return (
                    <div className={`update-diff-card${row.saveAsNew ? " is-save-as-new" : ""}`} key={row.key}>
                      <div className="update-diff-card__head">
                        <label className="update-diff-card__check">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            disabled={busy}
                            onChange={(e) => onUpdateRow(row.key, "selected", e.target.checked)}
                          />
                          <span className="bucket-dot" style={{ background: meta.tokenVar }} />
                          <strong>{row.institution ? `${row.institution} · ${row.name}` : row.name}</strong>
                        </label>
                        <div className="update-diff-card__badges">
                          <span className="portfolio-tag">{meta.shortLabel}</span>
                          {!row.saveAsNew && <span className="portfolio-tag portfolio-tag--update">{modeLabel}</span>}
                        </div>
                      </div>

                      {!row.saveAsNew ? (
                        <div className="update-diff-card__values">
                          <div className="update-diff-card__prev">
                            <small>Previous</small>
                            <span>{formatPortfolioInr(row.previousValue, { precise: true })}</span>
                          </div>
                          <ArrowRight size={16} className="update-diff-card__arrow" aria-hidden="true" />
                          <div className="update-diff-card__next">
                            <small>Updated value (₹)</small>
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Updated value for ${row.name}`}
                              value={row.currentValue}
                              disabled={busy}
                              onChange={(e) => onUpdateRow(row.key, "currentValue", e.target.value)}
                            />
                          </div>
                          <div className="update-diff-card__delta">
                            <DeltaBadge previousValue={row.previousValue} nextValue={effectiveNext} />
                          </div>
                        </div>
                      ) : (
                        <div className="update-diff-card__new-mode">
                          <span>
                            Will be saved as a <strong>separate new holding</strong> ({formatPortfolioInr(effectiveNext, { precise: true })}) without changing your existing{" "}
                            {formatPortfolioInr(row.previousValue, { precise: true })} entry.
                          </span>
                        </div>
                      )}

                      <div className="update-diff-card__foot">
                        <span className="field-help">
                          {row.matchedName && row.matchedName !== row.name ? `Matched: ${row.matchedName}` : "Matched existing holding"}
                        </span>
                        <button
                          type="button"
                          className="text-link"
                          disabled={busy}
                          onClick={() => onUpdateRow(row.key, "saveAsNew", !row.saveAsNew)}
                        >
                          {row.saveAsNew ? "Update existing instead" : "Keep separate as new"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {createRows.length > 0 && (
            <section className="update-section" aria-label="New holdings being added">
              <h3 className="update-section__title">Adding new holdings ({createRows.length})</h3>
              <div className="update-diff-list">
                {createRows.map((row) => {
                  const meta = PORTFOLIO_BUCKETS[row.bucket] || PORTFOLIO_BUCKETS.SAVINGS;
                  return (
                    <div className="update-diff-card" key={row.key}>
                      <div className="update-diff-card__head">
                        <label className="update-diff-card__check">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            disabled={busy}
                            onChange={(e) => onUpdateRow(row.key, "selected", e.target.checked)}
                          />
                          <span className="bucket-dot" style={{ background: meta.tokenVar }} />
                          <strong>{row.institution ? `${row.institution} · ${row.name}` : row.name}</strong>
                        </label>
                        <div className="update-diff-card__badges">
                          <span className="portfolio-tag">{meta.shortLabel}</span>
                          <span className="portfolio-tag portfolio-tag--new">New</span>
                        </div>
                      </div>
                      <div className="update-diff-card__values update-diff-card__values--create">
                        <input
                          type="text"
                          aria-label={`Holding name for ${row.name}`}
                          value={row.name}
                          disabled={busy}
                          onChange={(e) => onUpdateRow(row.key, "name", e.target.value)}
                        />
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Value in INR for ${row.name}`}
                          value={row.currentValue}
                          disabled={busy}
                          onChange={(e) => onUpdateRow(row.key, "currentValue", e.target.value)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <footer className="dialog-actions expense-form__actions">
          <button className="button button--ghost" type="button" disabled={busy} onClick={onClose}>
            Review inline instead
          </button>
          <button
            className="button button--primary"
            type="button"
            disabled={!selectedCount || busy}
            onClick={onConfirm}
          >
            {busy ? "Updating…" : `Confirm & save (${selectedCount})`}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

/**
 * Fast 1-tap balance / value update pop-up available directly on every holding row across all 5 buckets.
 * Supports: Set exact new value | + Add amount | − Reduce amount.
 */
export function QuickValueUpdateDialog({ open, item, busy, onClose, onConfirm }) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const titleId = useId();
  const [mode, setMode] = useState("SET");
  const [amountInput, setAmountInput] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && item) {
      setMode("SET");
      setAmountInput(String(item.currentValue ?? ""));
      setError("");
      const frame = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [open, item]);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);

  if (!item) return null;

  const prev = Number(item.currentValue || 0);
  const parsed = parseInrInput(amountInput);
  const nextVal =
    parsed === null
      ? null
      : mode === "SET"
        ? parsed
        : mode === "ADD"
          ? Math.round((prev + parsed) * 100) / 100
          : Math.max(0, Math.round((prev - parsed) * 100) / 100);

  const hint = liveAmountPreview(amountInput);
  const meta = PORTFOLIO_BUCKETS[item.bucket] || PORTFOLIO_BUCKETS.SAVINGS;

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setAmountInput(nextMode === "SET" ? String(item.currentValue ?? "") : "");
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    if (parsed === null || (mode !== "SET" && parsed <= 0) || (mode === "SET" && parsed < 0)) {
      setError("Enter a valid ₹ amount (e.g. 52,000 or 1.6L).");
      return;
    }
    let nextInvested = item.investedAmount;
    if (item.bucket === "SAVINGS" || item.bucket === "FD") {
      nextInvested = nextVal;
    } else if (item.investedAmount != null && mode === "ADD") {
      nextInvested = Math.round((Number(item.investedAmount) + parsed) * 100) / 100;
    } else if (item.investedAmount != null && mode === "SUB") {
      nextInvested = Math.min(nextVal, Number(item.investedAmount));
    }

    try {
      await onConfirm(item, {
        bucket: item.bucket,
        subType: item.subType,
        name: item.name,
        institution: item.institution || "",
        symbol: item.symbol || "",
        currentValue: nextVal,
        investedAmount: nextInvested,
        quantity: item.quantity,
        annualRate: item.annualRate,
        maturityDate: item.maturityDate,
        source: "MANUAL",
        notes: item.notes || "",
      });
    } catch (err) {
      setError(err.message || "Could not update balance right now.");
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="dialog quick-value-dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) onClose();
      }}
    >
      <form className="dialog-card expense-form" onSubmit={handleSubmit} noValidate>
        <header className="dialog-header">
          <div>
            <h2 id={titleId}>Update {meta.shortLabel.toLowerCase()} value</h2>
            <p className="field-help">{item.institution ? `${item.institution} · ${item.name}` : item.name}</p>
          </div>
          <button className="icon-button" type="button" aria-label="Close" disabled={busy} onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <div className="form-body">
          <div className="segmented" role="radiogroup" aria-label="Update mode">
            {[
              { id: "SET", label: "Set new value" },
              { id: "ADD", label: "+ Add money" },
              { id: "SUB", label: "− Withdraw / reduce" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                className="segmented__option"
                aria-checked={mode === opt.id}
                disabled={busy}
                onClick={() => switchMode(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="field">
            <span>
              {mode === "SET" ? "New balance / current value (₹)" : mode === "ADD" ? "Amount added (₹)" : "Amount reduced (₹)"}
            </span>
            <input
              ref={inputRef}
              type="text"
              inputMode="decimal"
              placeholder={mode === "SET" ? "e.g. 65,000 or 1.6L" : "e.g. 15,000"}
              value={amountInput}
              disabled={busy}
              onChange={(e) => {
                setError("");
                setAmountInput(e.target.value);
              }}
            />
            {hint && <small className="amount-live-hint">{hint}</small>}
          </label>

          {nextVal !== null && (
            <div className="quick-value-preview" role="status">
              <div className="quick-value-preview__nums">
                <span>{formatPortfolioInr(prev, { precise: true })}</span>
                <ArrowRight size={15} aria-hidden="true" />
                <strong>{formatPortfolioInr(nextVal, { precise: true })}</strong>
              </div>
              <DeltaBadge previousValue={prev} nextValue={nextVal} />
            </div>
          )}

          {error && <p className="inline-notice expense-error" role="alert">{error}</p>}
        </div>

        <footer className="dialog-actions expense-form__actions">
          <button className="button button--ghost" type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="button button--primary" type="submit" disabled={busy}>
            <RefreshCw size={15} aria-hidden="true" />
            <span>{busy ? "Updating…" : "Confirm update"}</span>
          </button>
        </footer>
      </form>
    </dialog>
  );
}
