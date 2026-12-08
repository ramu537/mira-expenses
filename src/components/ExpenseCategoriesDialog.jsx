import { Archive, ChevronDown, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ConfirmDialog from "./ConfirmDialog";
import { useExpenseCategories } from "./ExpenseCategoriesProvider";

export default function ExpenseCategoriesDialog({ open, onClose, onDeleted }) {
  const { tree, loading, error, refresh, save, remove } = useExpenseCategories();
  const dialog = useRef(null);
  const returnFocus = useRef(null);
  const editor = useRef(null);
  const lock = useRef(false);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [message, setMessage] = useState({ text: "" });

  useEffect(() => {
    if (open && !dialog.current.open) {
      returnFocus.current = document.activeElement;
      dialog.current.showModal();
    } else if (!open && dialog.current.open) {
      dialog.current.close();
      returnFocus.current?.focus();
      setDraft(null);
      setPendingDelete(null);
      setMessage({ text: "" });
    }
  }, [open]);

  useEffect(() => { if (draft) editor.current?.focus(); }, [draft?.id]);

  function edit(entry, group) {
    if (lock.current) return;
    setMessage({ text: "" });
    setDraft({
      id: entry?.id || crypto.randomUUID(),
      name: entry?.name || "",
      isNew: !entry,
      group: group?.name,
      parentId: group?.id || null,
      builtinParent: group && !group.id ? group.builtin : null,
    });
  }

  async function write(action, success) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage({ text: "" });
    try {
      await action();
      setMessage({ text: success });
      setDraft(null);
    } catch (err) {
      setMessage({ error: true, text: err.message });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setMessage({ error: true, text: "Enter a name." });
      editor.current?.focus();
      return;
    }
    const fields = draft.isNew ? { name, parentId: draft.parentId, builtinParent: draft.builtinParent } : { name };
    const added = draft.group ? "Subcategory added." : "Category added.";
    void write(() => save(draft.id, fields, draft.isNew), draft.isNew ? added : "Name updated.");
  }

  async function confirmDelete() {
    if (lock.current || !pendingDelete) return;
    lock.current = true;
    setBusy(true);
    setDeleteError("");
    try {
      await remove(pendingDelete.id);
      const kind = pendingDelete.parentId || pendingDelete.builtinParent ? "Subcategory" : "Category";
      setPendingDelete(null);
      setDraft(null);
      setMessage({ text: kind + " deleted. Your expenses were kept." });
      void onDeleted?.();
    } catch (reason) {
      setDeleteError(reason.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function actions(entry) {
    return (
      <span className="personal-categories__actions">
        <button className="icon-button icon-button--quiet" type="button" disabled={busy} aria-label={`Rename ${entry.name}`} title="Rename" onClick={() => edit(entry)}><Pencil size={16} /></button>
        <button className="button button--ghost button--sm" type="button" disabled={busy} aria-label={`${entry.archived ? "Restore" : "Archive"} ${entry.name}`}
          onClick={() => write(() => save(entry.id, { archived: !entry.archived }), entry.archived ? "Category restored." : "Category archived. Existing expenses keep it.")}>
          {entry.archived ? <RotateCcw size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}
          <span>{entry.archived ? "Restore" : "Archive"}</span>
        </button>
        <button className="icon-button icon-button--quiet personal-categories__delete" type="button" disabled={busy}
          aria-label={"Delete " + entry.name} title="Delete" onClick={() => { setDeleteError(""); setPendingDelete(entry); }}>
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </span>
    );
  }

  function childRow(entry) {
    return (
      <li className="personal-categories__item" key={entry.id}>
        <span>{entry.name}</span>
        {actions(entry)}
      </li>
    );
  }

  function groupRow(group) {
    const active = group.children.filter((entry) => !entry.archived);
    const archived = group.children.filter((entry) => entry.archived);
    return (
      <div className={`personal-categories__root${group.id ? " personal-categories__root--custom" : ""}`} key={group.key}>
        <details className="personal-categories__group">
          <summary>
            <ChevronDown size={17} aria-hidden="true" />
            <span>{group.name}{!group.id && <small> · Standard</small>}</span>
          </summary>
          {active.length > 0 && <ul>{active.map(childRow)}</ul>}
          {!group.archived && <button className="text-link" type="button" disabled={busy} onClick={() => edit(null, group)}><Plus size={15} /> Add subcategory<span className="sr-only"> to {group.name}</span></button>}
          {archived.length > 0 && (
            <details className="personal-categories__archived-children">
              <summary>Archived subcategories ({archived.length})</summary>
              <ul>{archived.map(childRow)}</ul>
            </details>
          )}
        </details>
        {group.id && actions(group)}
      </div>
    );
  }

  const parent = pendingDelete && tree.byKey.get(pendingDelete.parentId || pendingDelete.builtinParent);
  const deleteKind = parent ? "subcategory" : "category";
  const destination = parent?.name || "Other";

  return (
    <>
    <dialog ref={dialog} className="dialog personal-categories" aria-labelledby="personal-categories-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
      <div className="dialog-card">
        <header className="dialog-header">
          <div><h2 id="personal-categories-title">Expense categories</h2><p>Group expenses your way. Add subcategories for more detail.</p></div>
          <button className="icon-button" type="button" aria-label="Close categories" disabled={busy} onClick={onClose}><X size={20} /></button>
        </header>
        <div className="form-body personal-categories__body">
          {error ? <div role="alert" className="inline-notice expense-error">{error} <button type="button" className="text-link" onClick={refresh}>Retry</button></div> : (
            <button className="button button--secondary" type="button" disabled={loading || busy} onClick={() => edit()}><Plus size={17} /> Add category</button>
          )}
          {loading && <p role="status">Loading categories…</p>}
          {draft && (
            <form onSubmit={submit} className="personal-categories__editor">
              <label className="field">
                <span>{draft.group ? `New subcategory in ${draft.group}` : draft.isNew ? "New category name" : "Category name"}</span>
                <input ref={editor} value={draft.name} maxLength={60} disabled={busy} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              </label>
              <div className="personal-categories__actions">
                <button className="button button--ghost button--sm" type="button" disabled={busy} onClick={() => { setDraft(null); setMessage({ text: "" }); }}>Cancel</button>
                <button className="button button--primary button--sm" type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
              </div>
            </form>
          )}
          {message.text && <p className={`inline-notice${message.error ? " expense-error" : ""}`} role={message.error ? "alert" : "status"}>{message.text}</p>}
          {!loading && !error && (
            <div className="personal-categories__list">
              {tree.groups.filter((group) => group.id && !group.archived).map(groupRow)}
              {tree.groups.filter((group) => !group.id).map(groupRow)}
              {tree.groups.some((group) => group.archived) && <details className="personal-categories__archive"><summary>Archived categories</summary>{tree.groups.filter((group) => group.archived).map(groupRow)}</details>}
            </div>
          )}
        </div>
      </div>
    </dialog>
    <ConfirmDialog open={Boolean(pendingDelete)} busy={busy} error={deleteError}
      title={"Delete this " + deleteKind + "?"}
      description={<><strong>{pendingDelete?.name}</strong> {parent ? "will be permanently removed." : "and its subcategories will be permanently removed."}
        {" Associated expenses will stay in your records under "}<strong>{destination}</strong>.</>}
      confirmLabel={"Delete " + deleteKind} onConfirm={confirmDelete} onCancel={() => setPendingDelete(null)} />
    </>
  );
}
