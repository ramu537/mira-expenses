import {
  Camera,
  Check,
  Coins,
  Landmark,
  LoaderCircle,
  MessageCircle,
  Mic,
  MoreHorizontal,
  PencilLine,
  PiggyBank,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  TrendingUp,
  Undo2,
  Wallet,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { portfolioApi } from "../api/portfolio";
import PortfolioItemDialog from "../components/PortfolioItemDialog";
import { PortfolioUpdateConfirmDialog, QuickValueUpdateDialog } from "../components/PortfolioUpdateDialogs";
import { CardSkeleton, ErrorState } from "../components/PageState";
import { useExpenseDictation } from "../hooks/useExpenseDictation";
import { acceptedCaptureImages } from "../lib/captureUi";
import {
  BUCKET_ORDER,
  computeZero1Audit,
  formatCompactIndian,
  formatPortfolioInr,
  MAX_PORTFOLIO_SCREENSHOTS,
  parseInrInput,
  PORTFOLIO_BUCKETS,
  validatePortfolioImages,
} from "../lib/portfolio";
import "./investments.css";

const BUCKET_ICONS = {
  EQUITY: TrendingUp,
  METALS: Coins,
  FD: Landmark,
  SAVINGS: Wallet,
  BONDS: ShieldCheck,
};

function HoldingMenu({ item, onQuickUpdate, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  return (
    <div className="row-menu" ref={rootRef}>
      <button
        className="icon-button icon-button--xs"
        type="button"
        aria-label={`Actions for ${item.name}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div className="row-menu__popover" role="menu">
          <button
            className="menu__item"
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onQuickUpdate(item);
            }}
          >
            <RefreshCw size={15} /> Update value
          </button>
          <button
            className="menu__item"
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onEdit(item);
            }}
          >
            <PencilLine size={15} /> Edit details
          </button>
          <button
            className="menu__item menu__item--danger"
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDelete(item);
            }}
          >
            <Trash2 size={15} /> Remove
          </button>
        </div>
      )}
    </div>
  );
}

export default function InvestmentsPage({ manualTrigger = 0, onAskMira, onToast }) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Capture studio state
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [captureError, setCaptureError] = useState("");
  const [extraction, setExtraction] = useState(null);
  const [reviewRows, setReviewRows] = useState([]);
  const [batchSaving, setBatchSaving] = useState(false);

  // Manual add/edit dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogBucket, setDialogBucket] = useState("EQUITY");
  const [editingItem, setEditingItem] = useState(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [updateConfirmOpen, setUpdateConfirmOpen] = useState(false);
  const [quickUpdateItem, setQuickUpdateItem] = useState(null);
  const [quickUpdateBusy, setQuickUpdateBusy] = useState(false);

  // Filters & Zero1 calculator controls
  const [equityFilter, setEquityFilter] = useState("ALL");
  const [metalsFilter, setMetalsFilter] = useState("ALL");
  const [horizonYears, setHorizonYears] = useState(10);
  const [taxSlab, setTaxSlab] = useState(0.3);

  const fileInputRef = useRef(null);
  const textInputRef = useRef(null);
  const lastTriggerRef = useRef(manualTrigger);

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const next = await portfolioApi.overview();
      setOverview(next);
    } catch (err) {
      setLoadError(err.message || "Could not load your investments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortfolio();
  }, [loadPortfolio]);

  useEffect(() => {
    if (manualTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = manualTrigger;
      openCreate("EQUITY");
    }
  }, [manualTrigger]);

  // Clipboard paste (Ctrl+V / Cmd+V) for screenshots anywhere on Investments tab
  useEffect(() => {
    function handlePaste(event) {
      if (document.querySelector("dialog[open]")) return;
      const clipboardItems = Array.from(event.clipboardData?.items || []);
      const pastedImages = clipboardItems
        .filter((it) => it.type.startsWith("image/"))
        .map((it) => it.getAsFile())
        .filter(Boolean);
      if (!pastedImages.length) return;
      event.preventDefault();
      attachFiles(pastedImages);
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  });

  const dictation = useExpenseDictation((transcript) => {
    setText((cur) => `${cur.trimEnd()}${cur.trim() ? " " : ""}${transcript}`.trimStart().slice(0, 1000));
    textInputRef.current?.focus();
  });
  const recording = dictation.phase === "recording";
  const listening = ["requesting", "recording", "transcribing"].includes(dictation.phase);

  function attachFiles(incomingList) {
    setCaptureError("");
    const merged = [...files, ...Array.from(incomingList || [])];
    try {
      const valid = validatePortfolioImages(merged);
      setFiles(valid);
    } catch (err) {
      setCaptureError(
        err.message || `Please choose up to ${MAX_PORTFOLIO_SCREENSHOTS} JPG, PNG, or WebP images under 8 MB each.`
      );
    }
  }

  function removeFile(index) {
    setFiles((cur) => cur.filter((_, i) => i !== index));
  }

  async function runExtraction(event) {
    event?.preventDefault();
    if (extracting || batchSaving || listening) return;
    if (!files.length && !text.trim()) {
      fileInputRef.current?.click();
      return;
    }
    setExtracting(true);
    setCaptureError("");
    try {
      const res = await portfolioApi.extract(text, files);
      setExtraction(res);
      const mappedRows = (res.candidates || []).map((c, index) => ({
        key: `${index}-${c.name}`,
        selected: true,
        action: c.action,
        matchedItemId: c.matchedItemId,
        matchedName: c.matchedName || "",
        previousValue: c.previousValue,
        changeMode: c.changeMode || (c.action === "UPDATE" ? "SNAPSHOT" : "CREATE"),
        deltaAmount: c.deltaAmount,
        saveAsNew: false,
        bucket: c.bucket,
        subType: c.subType,
        name: c.name || "",
        institution: c.institution || "",
        symbol: c.symbol || "",
        currentValue: String(c.currentValue ?? ""),
        investedAmount: c.investedAmount != null ? String(c.investedAmount) : "",
        quantity: c.quantity,
        annualRate: c.annualRate,
        maturityDate: c.maturityDate,
        notes: c.notes || "",
        source: files.length ? "SCREENSHOT" : "TEXT_AI",
      }));
      setReviewRows(mappedRows);
      if (mappedRows.length) {
        setText("");
        setFiles([]);
        if (mappedRows.some((r) => r.action === "UPDATE") || (res.supersededRollups && res.supersededRollups.length > 0)) {
          setUpdateConfirmOpen(true);
        }
      } else if (res.warnings?.length) {
        setCaptureError(res.warnings[0]);
      }
    } catch (err) {
      setCaptureError(err.message || "Could not read that screenshot. Try again or add manually.");
    } finally {
      setExtracting(false);
    }
  }

  function updateReviewRow(key, field, value) {
    setReviewRows((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }

  async function confirmBatchSave() {
    const chosen = reviewRows.filter((r) => r.selected);
    if (!chosen.length || batchSaving) return;

    const batchPayload = [];
    for (const row of chosen) {
      const parsedValue = parseInrInput(row.currentValue);
      if (parsedValue === null || parsedValue < 0 || (row.action !== "UPDATE" && parsedValue <= 0)) {
        setCaptureError(`Enter a valid ₹ value for "${row.name || "holding"}".`);
        return;
      }
      const parsedInvested = String(row.investedAmount || "").trim() ? parseInrInput(row.investedAmount) : null;
      batchPayload.push({
        updateItemId: row.action === "UPDATE" && !row.saveAsNew ? row.matchedItemId : null,
        item: {
          bucket: row.bucket,
          subType: row.subType,
          name: row.name.trim() || PORTFOLIO_BUCKETS[row.bucket].label,
          institution: row.institution.trim(),
          symbol: row.symbol || "",
          currentValue: parsedValue,
          investedAmount: parsedInvested,
          quantity: row.quantity,
          annualRate: row.annualRate,
          maturityDate: row.maturityDate,
          source: row.source,
          notes: row.notes || "",
        },
      });
    }

    setBatchSaving(true);
    setCaptureError("");
    try {
      const deleteRollupIds = (extraction?.supersededRollups || []).map((r) => r.id).filter(Boolean);
      const saved = await portfolioApi.saveBatch(batchPayload, deleteRollupIds);
      setOverview(saved.overview);
      setUpdateConfirmOpen(false);
      setExtraction(null);
      setReviewRows([]);
      const parts = [];
      if (saved.createdCount) parts.push(`${saved.createdCount} added`);
      if (saved.updatedCount) parts.push(`${saved.updatedCount} updated`);
      if (saved.replacedRollupCount) parts.push(`${saved.replacedRollupCount} summary replaced`);
      onToast?.({
        tone: "success",
        message: `Portfolio saved (${parts.join(" · ")}).`,
        actionLabel: "Undo",
        action: async () => {
          const restored = await portfolioApi.undoBatch(saved.undoBatchId);
          setOverview(restored);
          onToast?.({ tone: "success", message: "Portfolio update undone." });
        },
      });
    } catch (err) {
      setCaptureError(err.message || "Could not save extracted holdings.");
    } finally {
      setBatchSaving(false);
    }
  }

  function openCreate(bucket = "EQUITY") {
    setEditingItem(null);
    setDialogBucket(bucket);
    setDialogOpen(true);
  }

  function openEdit(item) {
    setEditingItem(item);
    setDialogBucket(item.bucket);
    setDialogOpen(true);
  }

  async function handleSaveManual(payload, existingId) {
    setDialogBusy(true);
    try {
      if (existingId) {
        await portfolioApi.update(existingId, payload);
      } else {
        await portfolioApi.create(payload);
      }
      await loadPortfolio();
      setDialogOpen(false);
      setEditingItem(null);
      onToast?.({
        tone: "success",
        message: existingId ? `${payload.name} updated.` : `${payload.name} · ${formatPortfolioInr(payload.currentValue)} added.`,
      });
    } finally {
      setDialogBusy(false);
    }
  }

  async function handleQuickValueUpdate(item, updatedPayload) {
    setQuickUpdateBusy(true);
    try {
      const saved = await portfolioApi.saveBatch([{ updateItemId: item.id, item: updatedPayload }]);
      setOverview(saved.overview);
      setQuickUpdateItem(null);
      onToast?.({
        tone: "success",
        message: `${item.institution ? `${item.institution} · ` : ""}${item.name} updated to ${formatPortfolioInr(updatedPayload.currentValue, { precise: updatedPayload.currentValue % 1 !== 0 })}.`,
        actionLabel: "Undo",
        action: async () => {
          const restored = await portfolioApi.undoBatch(saved.undoBatchId);
          setOverview(restored);
          onToast?.({ tone: "success", message: `${item.name} restored to ${formatPortfolioInr(item.currentValue, { precise: true })}.` });
        },
      });
    } finally {
      setQuickUpdateBusy(false);
    }
  }

  async function handleDeleteItem(item) {
    try {
      await portfolioApi.remove(item.id);
      await loadPortfolio();
      onToast?.({
        tone: "success",
        message: `${item.name} removed.`,
        actionLabel: "Undo",
        action: async () => {
          await portfolioApi.create({
            bucket: item.bucket,
            subType: item.subType,
            name: item.name,
            institution: item.institution,
            symbol: item.symbol,
            currentValue: item.currentValue,
            investedAmount: item.investedAmount,
            quantity: item.quantity,
            annualRate: item.annualRate,
            maturityDate: item.maturityDate,
            source: item.source || "MANUAL",
            notes: item.notes || "",
          });
          await loadPortfolio();
          onToast?.({ tone: "success", message: `${item.name} restored.` });
        },
      });
    } catch (err) {
      onToast?.({ tone: "error", message: err.message || "Could not remove holding." });
    }
  }

  const bucketMap = useMemo(() => {
    const map = {};
    for (const b of overview?.buckets || []) map[b.bucket] = b;
    return map;
  }, [overview]);

  const audit = useMemo(
    () => computeZero1Audit(overview, { taxSlab, years: horizonYears }),
    [overview, taxSlab, horizonYears]
  );

  if (loading && !overview) {
    return (
      <div className="page portfolio-page" aria-busy="true">
        <CardSkeleton height="7.5rem" />
        <CardSkeleton height="12rem" />
        <CardSkeleton height="15rem" />
      </div>
    );
  }

  if (loadError && !overview) {
    return <ErrorState message={loadError} onRetry={loadPortfolio} />;
  }

  const hasHoldings = (overview?.itemCount || 0) > 0;
  const selectedCount = reviewRows.filter((r) => r.selected).length;
  const totalGain = Number(overview?.totalGain || 0);
  const totalGainPct = Number(overview?.totalGainPercent || 0);

  return (
    <div className="page portfolio-page">
      <h1 className="sr-only">Investments & Net Worth</h1>

      {/* 1. Screenshot / Paste / Voice / Text Capture Studio */}
      <section
        className={`card portfolio-capture${dragging ? " is-dragging" : ""}`}
        aria-label="Capture investments from screenshot or text"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer?.files?.length) attachFiles(e.dataTransfer.files);
        }}
      >
        <form className="portfolio-capture__bar" onSubmit={runExtraction}>
          <div className="portfolio-capture__field">
            <Sparkles size={18} aria-hidden="true" />
            <input
              ref={textInputRef}
              type="text"
              placeholder="Paste screenshot (Ctrl+V), drop Kite/Coin/Paytm/Gold image, or type “24K gold 1.6L”"
              value={text}
              disabled={extracting || batchSaving}
              onChange={(e) => {
                setCaptureError("");
                setText(e.target.value);
              }}
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={acceptedCaptureImages.join(",")}
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files?.length) attachFiles(e.target.files);
              e.target.value = "";
            }}
          />

          <div className="portfolio-capture__actions">
            <button
              className="icon-button"
              type="button"
              title={recording ? "Stop recording" : "Dictate holding"}
              aria-label={recording ? "Stop recording" : "Dictate holding"}
              disabled={extracting || batchSaving}
              onClick={() => (recording ? dictation.stop() : dictation.start())}
            >
              {recording ? <Square size={16} /> : <Mic size={17} />}
            </button>
            <button
              className="button button--secondary button--sm"
              type="button"
              disabled={extracting || batchSaving}
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera size={16} aria-hidden="true" />
              <span>Screenshot</span>
            </button>
            <button
              className="button button--secondary button--sm"
              type="button"
              disabled={extracting || batchSaving}
              onClick={() => openCreate("EQUITY")}
            >
              <PencilLine size={15} aria-hidden="true" />
              <span>Manual</span>
            </button>
            {(files.length > 0 || text.trim().length > 0) && (
              <button className="button button--primary button--sm" type="submit" disabled={extracting || batchSaving}>
                {extracting ? <LoaderCircle size={16} className="spin" /> : <Sparkles size={15} />}
                <span>{extracting ? "Reading…" : "Extract"}</span>
              </button>
            )}
          </div>
        </form>

        {files.length > 0 && (
          <div className="portfolio-capture__chips" aria-label="Selected screenshots">
            {files.map((file, idx) => (
              <span className="portfolio-file-pill" key={`${file.name}-${idx}`}>
                <Camera size={13} aria-hidden="true" />
                <span>{file.name}</span>
                <button type="button" aria-label={`Remove ${file.name}`} onClick={() => removeFile(idx)}>
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="portfolio-capture__hint">
          <span>
            {extracting
              ? "Running domain-specialist AI extraction on your holdings…"
              : dictation.error || "Upload or paste screenshots from Zerodha Kite, Coin, Groww, Paytm, Digital Gold, or your bank — AI extracts & updates balances automatically."}
          </span>
        </div>

        {captureError && (
          <p className="field-error" role="alert" style={{ marginTop: "0.55rem" }}>
            {captureError}
          </p>
        )}

        {extraction && reviewRows.length > 0 && (
          <div className="portfolio-review" role="region" aria-label="Review extracted investments">
            <div className="portfolio-review__head">
              <div className="portfolio-review__title">
                <Check size={16} aria-hidden="true" />
                <span>
                  Found {reviewRows.length} {reviewRows.length === 1 ? "holding" : "holdings"}
                </span>
                {extraction.detectedPlatform && <span className="portfolio-tag">{extraction.detectedPlatform}</span>}
                {(extraction.specialistsRun || []).map((sp) => (
                  <span className="portfolio-tag" key={sp}>
                    {sp.replace("_", " ")}
                  </span>
                ))}
              </div>
              <button
                className="text-link"
                type="button"
                disabled={batchSaving}
                onClick={() => {
                  setExtraction(null);
                  setReviewRows([]);
                }}
              >
                Discard
              </button>
            </div>

            <div className="portfolio-review__list">
              {reviewRows.map((row) => (
                <div className="portfolio-review__row" key={row.key}>
                  <input
                    type="checkbox"
                    checked={row.selected}
                    aria-label={`Include ${row.name}`}
                    onChange={(e) => updateReviewRow(row.key, "selected", e.target.checked)}
                  />
                  <input
                    type="text"
                    aria-label="Holding name"
                    value={row.name}
                    onChange={(e) => updateReviewRow(row.key, "name", e.target.value)}
                  />
                  <input
                    type="text"
                    aria-label="Bank or platform"
                    placeholder="Bank / Broker"
                    value={row.institution}
                    onChange={(e) => updateReviewRow(row.key, "institution", e.target.value)}
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Current value in INR"
                    value={row.currentValue}
                    onChange={(e) => updateReviewRow(row.key, "currentValue", e.target.value)}
                  />
                  <div className="portfolio-review__meta">
                    <span className={`portfolio-tag ${row.action === "UPDATE" ? "portfolio-tag--update" : "portfolio-tag--new"}`}>
                      {row.action === "UPDATE"
                        ? `Update balance (${formatPortfolioInr(row.previousValue)} → ${formatPortfolioInr(parseInrInput(row.currentValue) || 0)})`
                        : "New holding"}
                    </span>
                    <span>{PORTFOLIO_BUCKETS[row.bucket]?.label}</span>
                    {row.bucket === "METALS" && <span>{row.subType === "SILVER" ? "Silver" : "Gold"}</span>}
                    {row.bucket === "METALS" && row.quantity != null && (
                      <span>
                        {row.quantity}
                        {row.symbol ? " units" : "g"}
                      </span>
                    )}
                    {row.symbol && <span>Ticker: {row.symbol}</span>}
                    {row.annualRate != null && <span>{row.annualRate}% p.a.</span>}
                  </div>
                </div>
              ))}
            </div>

            <div className="portfolio-review__footer">
              <small className="field-help">You can tweak any name or ₹ amount inline before saving.</small>
              <button
                className="button button--primary button--sm"
                type="button"
                disabled={!selectedCount || batchSaving}
                onClick={confirmBatchSave}
              >
                {batchSaving ? "Saving…" : `Save ${selectedCount} to portfolio`}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. Cumulative Net Worth Hero OR Calm First-Time Onboarding */}
      {hasHoldings ? (
        <>
          <section className="card portfolio-hero" aria-labelledby="net-worth-heading">
            <div className="portfolio-hero__top">
              <div>
                <span className="hero__label" id="net-worth-heading">
                  Where your money sits
                </span>
                <div className="portfolio-hero__amount">{formatPortfolioInr(overview.totalValue, { precise: Number(overview.totalValue) % 1 !== 0 })}</div>
                <div className="portfolio-hero__sub">
                  <span>
                    {overview.itemCount} {overview.itemCount === 1 ? "holding" : "holdings"} across{" "}
                    {(overview.buckets || []).filter((b) => b.itemCount > 0).length} buckets
                  </span>
                  {totalGain !== 0 && (
                    <span className={`portfolio-tag ${totalGain >= 0 ? "portfolio-tag--gain" : "portfolio-tag--loss"}`}>
                      {totalGain >= 0 ? "+" : "−"}
                      {formatPortfolioInr(Math.abs(totalGain))} ({totalGain >= 0 ? "+" : ""}
                      {totalGainPct}%) vs invested
                    </span>
                  )}
                </div>
              </div>
              <button
                className="button button--secondary button--sm"
                type="button"
                onClick={() =>
                  onAskMira?.("Review my portfolio allocation and highlight any concentration or inflation risks.")
                }
              >
                <MessageCircle size={15} aria-hidden="true" />
                <span>Ask Mira about portfolio</span>
              </button>
            </div>

            <div>
              <div className="allocation-bar" role="img" aria-label="Portfolio allocation across five buckets">
                {BUCKET_ORDER.map((key) => {
                  const b = bucketMap[key];
                  const pct = Number(b?.shareOfTotalPercent || 0);
                  if (pct <= 0) return null;
                  return (
                    <span
                      key={key}
                      className="allocation-bar__seg"
                      style={{ flexBasis: `${pct}%`, background: PORTFOLIO_BUCKETS[key].tokenVar }}
                      title={`${PORTFOLIO_BUCKETS[key].label}: ${pct}%`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="allocation-legend">
              {BUCKET_ORDER.map((key) => {
                const b = bucketMap[key];
                const meta = PORTFOLIO_BUCKETS[key];
                const pct = Number(b?.shareOfTotalPercent || 0);
                return (
                  <button
                    key={key}
                    type="button"
                    className="allocation-pill"
                    onClick={() => {
                      const el = document.getElementById(`bucket-${key}`);
                      if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
                      else openCreate(key);
                    }}
                  >
                    <span className="allocation-pill__head">
                      <span className="allocation-pill__label">
                        <span className="bucket-dot" style={{ background: meta.tokenVar }} />
                        {meta.shortLabel}
                      </span>
                      <span>{pct}%</span>
                    </span>
                    <strong>{formatCompactIndian(b?.totalValue || 0)}</strong>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Zero1 Real Purchasing-Power & Inflation Audit */}
          <section className="card audit-card" aria-labelledby="audit-heading">
            <header className="card__header">
              <div>
                <h2 id="audit-heading">Inflation & purchasing-power check</h2>
                <p className="card__subtitle">
                  Compares your recorded buckets against 6% annual inflation after tax.
                </p>
              </div>
              <div className="audit-card__controls">
                <div className="audit-pill-group" role="group" aria-label="Projection horizon">
                  {[5, 10, 20].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      aria-pressed={horizonYears === yr}
                      onClick={() => setHorizonYears(yr)}
                    >
                      {yr}Y
                    </button>
                  ))}
                </div>
                <div className="audit-pill-group" role="group" aria-label="Income tax slab">
                  {[
                    { label: "0% tax", value: 0 },
                    { label: "20% tax", value: 0.2 },
                    { label: "30% tax", value: 0.3 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      aria-pressed={taxSlab === opt.value}
                      onClick={() => setTaxSlab(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </header>

            <dl className="audit-metrics">
              <div className="audit-metric">
                <dt>Beating 6% inflation</dt>
                <dd>{audit.beatingInflationPercent}%</dd>
                <small>
                  {formatCompactIndian(audit.beatingInflationValue)} outpacing ·{" "}
                  {formatCompactIndian(audit.trailingInflationValue)} trailing
                </small>
              </div>
              <div className="audit-metric">
                <dt>Projected value in {horizonYears} yrs</dt>
                <dd>{formatCompactIndian(audit.projectedNominal)}</dd>
                <small>~{audit.blendedPostTaxCagr}% blended post-tax CAGR (illustrative)</small>
              </div>
              <div className="audit-metric">
                <dt>Real buying power (today’s ₹)</dt>
                <dd>{formatCompactIndian(audit.projectedRealTodayInr)}</dd>
                <small className={audit.realGainTodayInr < 0 ? "is-warning" : ""}>
                  {audit.realGainTodayInr >= 0 ? "+" : "−"}
                  {formatCompactIndian(Math.abs(audit.realGainTodayInr))} real purchasing power vs today
                </small>
              </div>
            </dl>

            {audit.insights.length > 0 && (
              <ul className="audit-insights">
                {audit.insights.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </section>

          {/* 4. Four Bucket Breakdown Cards with Intra-Bucket % Bars */}
          <div className="portfolio-buckets">
            {BUCKET_ORDER.map((key) => {
              const bucket = bucketMap[key];
              const meta = PORTFOLIO_BUCKETS[key];
              const Icon = BUCKET_ICONS[key] || PiggyBank;
              const items = bucket?.items || [];

              if (!items.length) {
                return (
                  <section className="card bucket-empty-tile" id={`bucket-${key}`} key={key}>
                    <div className="bucket-card__title-wrap">
                      <span className={`bucket-icon bucket-icon--${key}`}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <div>
                        <strong>{meta.label}</strong>
                        <p>{meta.emptyHint}</p>
                      </div>
                    </div>
                    <button className="button button--secondary button--sm" type="button" onClick={() => openCreate(key)}>
                      <Plus size={15} /> Add
                    </button>
                  </section>
                );
              }

              const visibleItems =
                key === "EQUITY" && equityFilter !== "ALL"
                  ? items.filter((i) => i.subType === equityFilter)
                  : key === "METALS" && metalsFilter !== "ALL"
                    ? items.filter((i) => i.subType === metalsFilter)
                    : items;

              return (
                <section
                  className={`card${key === "EQUITY" ? " bucket-card--wide" : ""}`}
                  id={`bucket-${key}`}
                  key={key}
                  aria-labelledby={`heading-${key}`}
                >
                  <header className="card__header">
                    <div className="bucket-card__title-wrap">
                      <span className={`bucket-icon bucket-icon--${key}`}>
                        <Icon size={19} aria-hidden="true" />
                      </span>
                      <div>
                        <h2 id={`heading-${key}`}>{meta.label}</h2>
                        <p className="card__subtitle">
                          {items.length} {items.length === 1 ? "item" : "items"} · {bucket.shareOfTotalPercent}% of total wealth
                        </p>
                      </div>
                    </div>
                    <div className="bucket-card__totals">
                      <strong>{formatPortfolioInr(bucket.totalValue, { precise: Number(bucket.totalValue) % 1 !== 0 })}</strong>
                      {Number(bucket.gainAmount || 0) !== 0 && (
                        <small>
                          {Number(bucket.gainAmount) >= 0 ? "+" : "−"}
                          {formatPortfolioInr(Math.abs(Number(bucket.gainAmount)))} ({bucket.gainPercent}%)
                        </small>
                      )}
                    </div>
                  </header>

                  <div className="bucket-card__filters">
                    {key === "EQUITY" ? (
                      <div className="chip-row" role="group" aria-label="Filter stocks and mutual funds">
                        {[
                          { id: "ALL", label: `All ${items.length}` },
                          {
                            id: "MUTUAL_FUND",
                            label: `Mutual Funds ${items.filter((i) => i.subType === "MUTUAL_FUND").length}`,
                          },
                          { id: "STOCK", label: `Stocks ${items.filter((i) => i.subType === "STOCK").length}` },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            className="chip"
                            aria-pressed={equityFilter === tab.id}
                            onClick={() => setEquityFilter(tab.id)}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    ) : key === "METALS" ? (
                      <div className="chip-row" role="group" aria-label="Filter gold and silver">
                        {[
                          { id: "ALL", label: `All ${items.length}` },
                          { id: "GOLD", label: `Gold ${items.filter((i) => i.subType === "GOLD").length}` },
                          { id: "SILVER", label: `Silver ${items.filter((i) => i.subType === "SILVER").length}` },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            className="chip"
                            aria-pressed={metalsFilter === tab.id}
                            onClick={() => setMetalsFilter(tab.id)}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="field-help">{meta.role}</span>
                    )}
                    <button className="text-link" type="button" onClick={() => openCreate(key)}>
                      <Plus size={14} /> Add {meta.shortLabel}
                    </button>
                  </div>

                  <ul className="holding-list">
                    {visibleItems.map((item) => {
                      const gain = item.gainAmount != null ? Number(item.gainAmount) : 0;
                      const share = Number(item.bucketSharePercent || 0);
                      return (
                        <li className="holding-row" key={item.id}>
                          <div className="holding-row__top">
                            <div className="holding-row__info">
                              <div className="holding-row__name">
                                <span>{item.name}</span>
                                {item.symbol && <span className="portfolio-tag">{item.symbol}</span>}
                                {key === "EQUITY" && (
                                  <span className="portfolio-tag">
                                    {item.subType === "STOCK" ? "Stock" : "Mutual Fund"}
                                  </span>
                                )}
                                {key === "METALS" && (
                                  <span className="portfolio-tag">
                                    {item.subType === "SILVER" ? "Silver" : "Gold"}
                                  </span>
                                )}
                              </div>
                              <div className="holding-row__sub">
                                {item.institution && <span>{item.institution}</span>}
                                {key === "METALS" && item.quantity != null && (
                                  <span>
                                    {Number(item.quantity)}
                                    {item.symbol ? " units" : "g"}
                                  </span>
                                )}
                                {item.annualRate != null && <span>{Number(item.annualRate)}% p.a.</span>}
                                {item.maturityDate && <span>Matures {item.maturityDate}</span>}
                                {item.investedAmount != null && (key === "EQUITY" || key === "METALS") && (
                                  <span>Invested {formatPortfolioInr(item.investedAmount)}</span>
                                )}
                                {gain !== 0 && (key === "EQUITY" || key === "METALS") && (
                                  <span className={gain >= 0 ? "portfolio-tag portfolio-tag--gain" : "portfolio-tag portfolio-tag--loss"}>
                                    {gain >= 0 ? "+" : "−"}
                                    {formatPortfolioInr(Math.abs(gain))} ({gain >= 0 ? "+" : ""}
                                    {item.gainPercent}%)
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="holding-row__right">
                              <div className="holding-row__numbers">
                                <strong>{formatPortfolioInr(item.currentValue, { precise: Number(item.currentValue) % 1 !== 0 })}</strong>
                                <small>
                                  {share}% of {meta.shortLabel} · {item.totalSharePercent}% overall
                                </small>
                              </div>
                              <button
                                className="icon-button icon-button--xs holding-quick-update"
                                type="button"
                                title={`Update ${item.name} value`}
                                aria-label={`Update ${item.name} value`}
                                onClick={() => setQuickUpdateItem(item)}
                              >
                                <RefreshCw size={14} />
                              </button>
                              <HoldingMenu
                                item={item}
                                onQuickUpdate={setQuickUpdateItem}
                                onEdit={openEdit}
                                onDelete={handleDeleteItem}
                              />
                            </div>
                          </div>

                          <div
                            className="holding-share-track"
                            role="progressbar"
                            aria-label={`${item.name} share of ${meta.label}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(share)}
                          >
                            <div
                              className="holding-share-fill"
                              style={{ width: `${Math.min(100, Math.max(2, share))}%`, background: meta.tokenVar }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <section className="card portfolio-onboarding" aria-labelledby="onboarding-title">
          <div>
            <h2 id="onboarding-title">Audit where every rupee sits — in seconds</h2>
            <p className="card__subtitle">
              No tedious spreadsheets. Upload screenshots from your apps and Mira builds your complete allocation &
              inflation check automatically.
            </p>
          </div>

          <div className="portfolio-onboarding__steps">
            <div className="portfolio-onboarding__step">
              <strong>1. Screenshot any app</strong>
              <p>Paytm or bank balance, Zerodha Kite stocks, Coin/Groww mutual funds, Gold & Silver, FDs, or bonds.</p>
            </div>
            <div className="portfolio-onboarding__step">
              <strong>2. Paste (Ctrl+V) or drop above</strong>
              <p>Specialized AI extractors read every row, calculate % weights, and update existing balances cleanly.</p>
            </div>
            <div className="portfolio-onboarding__step">
              <strong>3. Check real purchasing power</strong>
              <p>See how much of your wealth beats 6% inflation after tax and ask Mira anything about your mix.</p>
            </div>
          </div>

          <div className="chip-row">
            {BUCKET_ORDER.map((key) => (
              <button key={key} type="button" className="button button--secondary button--sm" onClick={() => openCreate(key)}>
                <Plus size={15} /> Add {PORTFOLIO_BUCKETS[key].shortLabel}
              </button>
            ))}
          </div>
        </section>
      )}

      <PortfolioItemDialog
        open={dialogOpen}
        item={editingItem}
        defaultBucket={dialogBucket}
        busy={dialogBusy}
        onClose={() => {
          if (!dialogBusy) {
            setDialogOpen(false);
            setEditingItem(null);
          }
        }}
        onSave={handleSaveManual}
      />

      <PortfolioUpdateConfirmDialog
        open={updateConfirmOpen && reviewRows.length > 0}
        extraction={extraction}
        rows={reviewRows}
        busy={batchSaving}
        onUpdateRow={updateReviewRow}
        onClose={() => {
          if (!batchSaving) setUpdateConfirmOpen(false);
        }}
        onConfirm={confirmBatchSave}
      />

      <QuickValueUpdateDialog
        open={Boolean(quickUpdateItem)}
        item={quickUpdateItem}
        busy={quickUpdateBusy}
        onClose={() => {
          if (!quickUpdateBusy) setQuickUpdateItem(null);
        }}
        onConfirm={handleQuickValueUpdate}
      />
    </div>
  );
}

