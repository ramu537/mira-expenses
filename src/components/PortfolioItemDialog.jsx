import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { BUCKET_ORDER, buildManualItemPayload, liveAmountPreview, PORTFOLIO_BUCKETS } from "../lib/portfolio";

function initialDraft(item, defaultBucket = "EQUITY") {
  if (item) {
    return {
      bucket: item.bucket || "EQUITY",
      subType: item.subType || "MUTUAL_FUND",
      name: item.name || "",
      institution: item.institution || "",
      symbol: item.symbol || "",
      currentValue: item.currentValue != null ? String(item.currentValue) : "",
      investedAmount: item.investedAmount != null ? String(item.investedAmount) : "",
      quantity: item.quantity != null ? String(item.quantity) : "",
      annualRate: item.annualRate != null ? String(item.annualRate) : "",
      maturityDate: item.maturityDate || "",
      notes: item.notes || "",
    };
  }
  return {
    bucket: defaultBucket,
    subType: defaultBucket === "EQUITY" ? "MUTUAL_FUND" : defaultBucket === "METALS" ? "GOLD" : "",
    name: "",
    institution: "",
    symbol: "",
    currentValue: "",
    investedAmount: "",
    quantity: "",
    annualRate: "",
    maturityDate: "",
    notes: "",
  };
}

export default function PortfolioItemDialog({ open, item, defaultBucket = "EQUITY", busy, onClose, onSave }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [draft, setDraft] = useState(() => initialDraft(item, defaultBucket));
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setDraft(initialDraft(item, defaultBucket));
      setError("");
    }
  }, [open, item, defaultBucket]);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);

  function setField(key, value) {
    setError("");
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function switchBucket(nextBucket) {
    setError("");
    setDraft((prev) => ({
      ...prev,
      bucket: nextBucket,
      subType:
        nextBucket === "EQUITY"
          ? prev.subType === "STOCK"
            ? "STOCK"
            : "MUTUAL_FUND"
          : nextBucket === "METALS"
            ? prev.subType === "SILVER"
              ? "SILVER"
              : "GOLD"
            : "",
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    let payload;
    try {
      payload = buildManualItemPayload(draft);
    } catch (validationErr) {
      setError(validationErr.message);
      return;
    }
    try {
      await onSave(payload, item?.id || null);
    } catch (saveErr) {
      setError(saveErr.message || "Could not save right now. Please try again.");
    }
  }

  const bucket = draft.bucket;
  const currentPreview = liveAmountPreview(draft.currentValue);
  const investedPreview = liveAmountPreview(draft.investedAmount);

  return (
    <dialog
      ref={dialogRef}
      className="dialog portfolio-dialog"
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
            <h2 id={titleId}>{item ? "Edit holding" : "Add investment"}</h2>
            <p className="field-help">{PORTFOLIO_BUCKETS[bucket]?.role}</p>
          </div>
          <button className="icon-button" type="button" aria-label="Close dialog" disabled={busy} onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <div className="form-body">
          <div className="portfolio-dialog__tabs" role="tablist" aria-label="Investment category">
          {BUCKET_ORDER.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={bucket === key}
              disabled={busy}
              onClick={() => switchBucket(key)}
            >
              {PORTFOLIO_BUCKETS[key].shortLabel}
            </button>
          ))}
        </div>

          {bucket === "EQUITY" && (
            <div className="segmented" role="radiogroup" aria-label="Equity type" style={{ marginBottom: "0.75rem" }}>
              <button
                type="button"
                role="radio"
                className="segmented__option"
                aria-checked={draft.subType !== "STOCK"}
                onClick={() => setField("subType", "MUTUAL_FUND")}
              >
                Mutual Fund / SIP
              </button>
              <button
                type="button"
                role="radio"
                className="segmented__option"
                aria-checked={draft.subType === "STOCK"}
                onClick={() => setField("subType", "STOCK")}
              >
                Direct Stock / ETF
              </button>
            </div>
          )}

          {bucket === "METALS" && (
            <div className="segmented" role="radiogroup" aria-label="Metal type" style={{ marginBottom: "0.75rem" }}>
              <button
                type="button"
                role="radio"
                className="segmented__option"
                aria-checked={draft.subType !== "SILVER"}
                onClick={() => setField("subType", "GOLD")}
              >
                Gold
              </button>
              <button
                type="button"
                role="radio"
                className="segmented__option"
                aria-checked={draft.subType === "SILVER"}
                onClick={() => setField("subType", "SILVER")}
              >
                Silver
              </button>
            </div>
          )}

        {bucket === "SAVINGS" && (
          <>
            <label className="field">
              <span>Bank or app</span>
              <input
                type="text"
                placeholder="e.g. HDFC Bank, SBI, Paytm"
                value={draft.institution}
                disabled={busy}
                onChange={(e) => setField("institution", e.target.value)}
                autoFocus
              />
            </label>
            <div className="portfolio-dialog__grid">
              <label className="field">
                <span>Current balance (₹)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 1,45,000 or 1.45L"
                  value={draft.currentValue}
                  disabled={busy}
                  onChange={(e) => setField("currentValue", e.target.value)}
                />
                {currentPreview && <small className="amount-live-hint">{currentPreview}</small>}
              </label>
              <label className="field">
                <span>Account label (optional)</span>
                <input
                  type="text"
                  placeholder="Savings Account ••4821"
                  value={draft.name}
                  disabled={busy}
                  onChange={(e) => setField("name", e.target.value)}
                />
              </label>
            </div>
          </>
        )}

        {bucket === "FD" && (
          <>
            <div className="portfolio-dialog__grid">
              <label className="field">
                <span>Bank or institution</span>
                <input
                  type="text"
                  placeholder="e.g. SBI, HDFC Bank, Bajaj"
                  value={draft.institution}
                  disabled={busy}
                  onChange={(e) => setField("institution", e.target.value)}
                  autoFocus
                />
              </label>
              <label className="field">
                <span>FD label (optional)</span>
                <input
                  type="text"
                  placeholder="Fixed Deposit"
                  value={draft.name}
                  disabled={busy}
                  onChange={(e) => setField("name", e.target.value)}
                />
              </label>
            </div>
            <div className="portfolio-dialog__grid">
              <label className="field">
                <span>Deposit / current value (₹)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 3,00,000 or 3L"
                  value={draft.currentValue}
                  disabled={busy}
                  onChange={(e) => setField("currentValue", e.target.value)}
                />
                {currentPreview && <small className="amount-live-hint">{currentPreview}</small>}
              </label>
              <label className="field">
                <span>Interest rate % p.a. (optional)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 7.10"
                  value={draft.annualRate}
                  disabled={busy}
                  onChange={(e) => setField("annualRate", e.target.value)}
                />
              </label>
            </div>
            <label className="field">
              <span>Maturity date (optional)</span>
              <input
                type="date"
                value={draft.maturityDate}
                disabled={busy}
                onChange={(e) => setField("maturityDate", e.target.value)}
              />
            </label>
          </>
        )}

        {bucket === "EQUITY" && (
          <>
            <label className="field">
              <span>{draft.subType === "STOCK" ? "Company or ETF name" : "Mutual fund name"}</span>
              <input
                type="text"
                placeholder={draft.subType === "STOCK" ? "e.g. Reliance Industries, Nifty Bees" : "e.g. UTI Nifty 50 Index Fund"}
                value={draft.name}
                disabled={busy}
                onChange={(e) => setField("name", e.target.value)}
                autoFocus
              />
            </label>
            <div className="portfolio-dialog__grid">
              <label className="field">
                <span>Current value (₹)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 2,40,000 or 2.4L"
                  value={draft.currentValue}
                  disabled={busy}
                  onChange={(e) => setField("currentValue", e.target.value)}
                />
                {currentPreview && <small className="amount-live-hint">{currentPreview}</small>}
              </label>
              <label className="field">
                <span>Invested amount (optional)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 1,95,000"
                  value={draft.investedAmount}
                  disabled={busy}
                  onChange={(e) => setField("investedAmount", e.target.value)}
                />
                {investedPreview && <small className="amount-live-hint">{investedPreview}</small>}
              </label>
            </div>
            <div className="portfolio-dialog__grid">
              <label className="field">
                <span>Broker / app (optional)</span>
                <input
                  type="text"
                  placeholder={draft.subType === "STOCK" ? "Zerodha Kite, Groww" : "Zerodha Coin, Groww"}
                  value={draft.institution}
                  disabled={busy}
                  onChange={(e) => setField("institution", e.target.value)}
                />
              </label>
              {draft.subType === "STOCK" && (
                <label className="field">
                  <span>Ticker (optional)</span>
                  <input
                    type="text"
                    placeholder="e.g. RELIANCE"
                    value={draft.symbol}
                    disabled={busy}
                    onChange={(e) => setField("symbol", e.target.value)}
                  />
                </label>
              )}
            </div>
          </>
        )}

          {bucket === "METALS" && (
            <>
              <label className="field">
                <span>{draft.subType === "SILVER" ? "Silver holding name" : "Gold holding name"}</span>
                <input
                  type="text"
                  placeholder={
                    draft.subType === "SILVER"
                      ? "e.g. Nippon Silver ETF, Physical Silver Bar, Digital Silver"
                      : "e.g. Paytm Digital Gold, 24K Gold Coin, Gold BeES, SGB 2031"
                  }
                  value={draft.name}
                  disabled={busy}
                  onChange={(e) => setField("name", e.target.value)}
                  autoFocus
                />
              </label>
              <div className="portfolio-dialog__grid">
                <label className="field">
                  <span>Current value (₹)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 1,60,000 or 1.6L"
                    value={draft.currentValue}
                    disabled={busy}
                    onChange={(e) => setField("currentValue", e.target.value)}
                  />
                  {currentPreview && <small className="amount-live-hint">{currentPreview}</small>}
                </label>
                <label className="field">
                  <span>Invested amount (optional)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 1,25,000"
                    value={draft.investedAmount}
                    disabled={busy}
                    onChange={(e) => setField("investedAmount", e.target.value)}
                  />
                  {investedPreview && <small className="amount-live-hint">{investedPreview}</small>}
                </label>
              </div>
              <div className="portfolio-dialog__grid">
                <label className="field">
                  <span>App / broker / form (optional)</span>
                  <input
                    type="text"
                    placeholder="e.g. Paytm, Jar, Zerodha Kite, Physical"
                    value={draft.institution}
                    disabled={busy}
                    onChange={(e) => setField("institution", e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Weight in grams or units (optional)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 20g or 150"
                    value={draft.quantity}
                    disabled={busy}
                    onChange={(e) => setField("quantity", e.target.value)}
                  />
                </label>
              </div>
            </>
          )}

        {bucket === "BONDS" && (
          <>
            <label className="field">
              <span>Bond or debt security name</span>
              <input
                type="text"
                placeholder="e.g. RBI Floating Rate Bond, SGB 2024"
                value={draft.name}
                disabled={busy}
                onChange={(e) => setField("name", e.target.value)}
                autoFocus
              />
            </label>
            <div className="portfolio-dialog__grid">
              <label className="field">
                <span>Current value (₹)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 1,00,000 or 1L"
                  value={draft.currentValue}
                  disabled={busy}
                  onChange={(e) => setField("currentValue", e.target.value)}
                />
                {currentPreview && <small className="amount-live-hint">{currentPreview}</small>}
              </label>
              <label className="field">
                <span>Platform / issuer (optional)</span>
                <input
                  type="text"
                  placeholder="e.g. RBI Retail Direct, Wint"
                  value={draft.institution}
                  disabled={busy}
                  onChange={(e) => setField("institution", e.target.value)}
                />
              </label>
            </div>
            <div className="portfolio-dialog__grid">
              <label className="field">
                <span>Coupon / yield % (optional)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 8.05"
                  value={draft.annualRate}
                  disabled={busy}
                  onChange={(e) => setField("annualRate", e.target.value)}
                />
              </label>
              <label className="field">
                <span>Maturity date (optional)</span>
                <input
                  type="date"
                  value={draft.maturityDate}
                  disabled={busy}
                  onChange={(e) => setField("maturityDate", e.target.value)}
                />
              </label>
            </div>
          </>
        )}

        {error && (
          <p className="inline-notice expense-error" role="alert">
            {error}
          </p>
        )}
        </div>

        <footer className="dialog-actions expense-form__actions">
          <button className="button button--ghost" type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="button button--primary" type="submit" disabled={busy}>
            {busy ? "Saving…" : item ? "Save changes" : "Add to portfolio"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
