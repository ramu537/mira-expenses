import { Camera, CheckCircle2, CornerDownLeft, LoaderCircle, Mic, PencilLine, RefreshCw, Sparkles, Square, Undo2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { captureApi } from "../api/captures";
import { useExpenseDictation } from "../hooks/useExpenseDictation";
import { acceptedCaptureImages, capturePhase, captureToday, validateCaptureImages } from "../lib/captureUi";
import { buildQuickCapture, QUICK_CAPTURE_LIMIT, savedExpenseLink, savedExpenseMessage } from "../lib/quickCapture";
import { defaultDateForMonth, readableDate } from "../lib/spending";

const POLL_MS = 2500;
const POLL_LIMIT_MS = 3 * 60 * 1000;

/**
 * One-line expense capture: "₹250 swiggy lunch" + Enter. Uses the same capture
 * API and payload as the AI capture dialog, then follows the organization
 * status so the user sees the logged result with an undo.
 */
export default function QuickAddBar({ month, onManual, onLogged }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [aiAvailable, setAiAvailable] = useState(null);
  const inputRef = useRef(null), fileRef = useRef(null), writing = useRef(false), mounted = useRef(true), poll = useRef(null), providerChecked = useRef(false);
  const logged = useRef(onLogged);
  const id = useId();
  const captureDate = defaultDateForMonth(month);
  const datedElsewhere = captureDate !== captureToday();
  const dictation = useExpenseDictation((transcript) => {
    setText((current) => `${current.trimEnd()}${current.trim() ? " " : ""}${transcript}`.trimStart().slice(0, QUICK_CAPTURE_LIMIT));
    inputRef.current?.focus();
  });
  const recording = dictation.phase === "recording";
  const listening = ["requesting", "recording", "transcribing"].includes(dictation.phase);
  const voiceAction = recording ? "Stop recording and transcribe" : "Dictate expense in English";

  useEffect(() => { logged.current = onLogged; }, [onLogged]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; window.clearTimeout(poll.current); };
  }, []);

  function checkProvider() {
    if (providerChecked.current) return;
    providerChecked.current = true;
    captureApi.providerStatus().then((value) => { if (mounted.current) setAiAvailable(value?.configured !== false); }).catch(() => {});
  }

  function follow(captureId, startedAt = Date.now()) {
    window.clearTimeout(poll.current);
    poll.current = window.setTimeout(async () => {
      if (!mounted.current) return;
      if (Date.now() - startedAt > POLL_LIMIT_MS) {
        setStatus({ phase: "slow", captureId, message: "Saved. Mira is still organizing it — it will appear here shortly." });
        return;
      }
      try {
        const result = await captureApi.organization(captureId);
        if (!mounted.current) return;
        const phase = capturePhase(result);
        if (phase === "complete") {
          setStatus({ phase: "done", captureId, canUndo: Boolean(result.canUndo), href: savedExpenseLink(result), message: savedExpenseMessage(result) });
          logged.current?.();
          return;
        }
        if (phase === "failed" || phase === "review") {
          setStatus({ phase: "attention", captureId, message: "Saved, but Mira couldn’t finish organizing it." });
          return;
        }
      } catch { /* Transient status errors: the capture is already saved, keep checking. */ }
      follow(captureId, startedAt);
    }, POLL_MS);
  }

  async function submit(event) {
    event.preventDefault();
    if (writing.current || listening) return;
    let payload;
    try {
      payload = buildQuickCapture({ text, hasImages: files.length > 0, captureDate, today: captureToday() });
    } catch (error) {
      setStatus({ phase: "error", message: error.message });
      inputRef.current?.focus();
      return;
    }
    writing.current = true; setBusy(true);
    setStatus({ phase: "saving", message: "Saving…" });
    try {
      const result = files.length ? await captureApi.createWithImages(payload, files) : await captureApi.create(payload);
      if (!mounted.current) return;
      setText(""); setFiles([]);
      setStatus({ phase: "organizing", captureId: result.id, message: "Saved. Mira is reading the amount and category…" });
      follow(result.id);
    } catch (error) {
      if (!mounted.current) return;
      setStatus({
        phase: "error",
        message: (error.message || "Could not save. Your text is still here; try again.")
          + (error.uncertain ? " Press Enter again to safely recover the same entry." : ""),
      });
    } finally {
      writing.current = false;
      if (mounted.current) setBusy(false);
      inputRef.current?.focus();
    }
  }

  async function undo() {
    if (!status?.captureId || writing.current) return;
    writing.current = true; setBusy(true);
    try {
      await captureApi.undo(status.captureId);
      if (!mounted.current) return;
      setStatus({ phase: "undone", message: "Removed. Your original text is kept in captures, not logged again." });
      logged.current?.();
    } catch (error) {
      if (mounted.current) setStatus((current) => ({ ...current, error: error.message || "Could not undo. Try again." }));
    } finally {
      writing.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function retry() {
    if (!status?.captureId || writing.current) return;
    writing.current = true; setBusy(true);
    try {
      await captureApi.organize(status.captureId);
      if (!mounted.current) return;
      setStatus({ phase: "organizing", captureId: status.captureId, message: "Trying again…" });
      follow(status.captureId);
    } catch (error) {
      if (mounted.current) setStatus((current) => ({ ...current, error: error.message }));
    } finally {
      writing.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function choose(event) {
    try {
      setFiles(validateCaptureImages([...files, ...Array.from(event.target.files || [])]));
      setStatus(null);
      inputRef.current?.focus();
    } catch (error) {
      setStatus({ phase: "error", message: error.message });
    }
    event.target.value = "";
  }

  const working = status?.phase === "saving" || status?.phase === "organizing";
  const StatusIcon = status?.phase === "done" || status?.phase === "undone" ? CheckCircle2 : working ? LoaderCircle : null;

  return (
    <section className="card quick-add" aria-labelledby={`${id}-title`}>
      <h2 className="sr-only" id={`${id}-title`}>Quick add</h2>
      <form className="quick-add__form" onSubmit={submit}>
        <label className="quick-add__field" htmlFor={`${id}-input`}>
          <Sparkles className="quick-add__icon" size={18} aria-hidden="true" />
          <span className="sr-only">Describe an expense, for example 250 rupees Swiggy lunch</span>
          <input
            ref={inputRef}
            id={`${id}-input`}
            type="text"
            autoComplete="off"
            enterKeyHint="send"
            maxLength={QUICK_CAPTURE_LIMIT}
            placeholder={files.length ? "Add a note (optional)" : "Try “₹250 Swiggy lunch” or “Received ₹85,000 salary”"}
            value={text}
            readOnly={busy}
            aria-busy={busy}
            onFocus={checkProvider}
            onChange={(event) => { setText(event.target.value); if (status?.phase === "error") setStatus(null); }}
            aria-describedby={`${id}-status${dictation.message ? ` ${id}-voice` : ""}`}
          />
        </label>
        <div className="quick-add__actions">
          <input ref={fileRef} className="sr-only" tabIndex={-1} type="file" accept={acceptedCaptureImages.join(",")} multiple onChange={choose} aria-hidden="true" />
          {dictation.supported && (
            <button
              className="icon-button quick-add__mic"
              type="button"
              data-recording={recording}
              disabled={(listening && !recording) || busy}
              onClick={() => {
                if (recording) dictation.stop();
                else { setStatus(null); dictation.start(); }
              }}
              aria-label={voiceAction}
              title={voiceAction}
            >
              {recording ? <Square size={17} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
            </button>
          )}
          <button className="icon-button" type="button" disabled={busy || files.length >= 3} onClick={() => fileRef.current?.click()} aria-label="Attach a receipt photo" title="Receipt photo">
            <Camera size={18} aria-hidden="true" />
          </button>
          <button className="button button--ghost button--sm" type="button" onClick={onManual} aria-label="Manual" title="Enter an expense manually">
            <PencilLine size={16} aria-hidden="true" /> <span className="quick-add__manual-label">Manual</span>
          </button>
          <button className="button button--primary button--sm quick-add__submit" type="submit" disabled={busy || listening || (!text.trim() && !files.length)}>
            {busy ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <CornerDownLeft size={16} aria-hidden="true" />}
            <span>Log</span>
          </button>
        </div>
      </form>

      {dictation.message && (
        <div className={`quick-add__status quick-add__status--${dictation.phase}`} id={`${id}-voice`} role={dictation.phase === "error" ? "alert" : "status"}>
          {dictation.phase === "transcribing" && <LoaderCircle className="spin" size={16} aria-hidden="true" />}
          <span>{dictation.message}</span>
          {listening && <button type="button" className="text-link" onClick={dictation.cancel}>Cancel recording</button>}
        </div>
      )}

      {files.length > 0 && (
        <ul className="quick-add__files" aria-label="Attached photos">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="chip chip--static">
              <Camera size={14} aria-hidden="true" /><span>{file.name}</span>
              <button type="button" onClick={() => setFiles((current) => current.filter((_, i) => i !== index))} aria-label={`Remove ${file.name}`}><X size={14} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}

      <div className={`quick-add__status quick-add__status--${status?.phase || "hint"}`} id={`${id}-status`} role={status?.phase === "error" ? "alert" : "status"}>
        {status ? (
          <>
            {StatusIcon && <StatusIcon className={working ? "spin" : ""} size={16} aria-hidden="true" />}
            <span>{status.message}{status.error ? ` ${status.error}` : ""}</span>
            {status.href && <Link className="text-link" to={status.href}>View entry</Link>}
            {status.phase === "done" && status.canUndo && <button className="text-link" type="button" disabled={busy} onClick={undo}><Undo2 size={14} aria-hidden="true" /> Undo</button>}
            {status.phase === "attention" && <button className="text-link" type="button" disabled={busy} onClick={retry}><RefreshCw size={14} aria-hidden="true" /> Retry</button>}
            {!working && <button className="icon-button icon-button--quiet icon-button--xs" type="button" onClick={() => setStatus(null)} aria-label="Dismiss"><X size={14} aria-hidden="true" /></button>}
          </>
        ) : (
          <span>
            {aiAvailable === false
              ? "In-app AI is unavailable right now. Use Manual for instant logging."
              : <>AI fills in the amount, category and date{datedElsewhere ? <> · logs to <strong>{readableDate(captureDate)}</strong></> : null}. You can edit anything later.</>}
          </span>
        )}
      </div>
    </section>
  );
}
