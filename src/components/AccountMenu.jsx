import { LogOut, Search, Sparkles, Tags } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import ThemeControl from "./ThemeControl";

function Avatar({ user, size = "md" }) {
  const initial = (user?.displayName || user?.email || "U").charAt(0).toUpperCase();
  return user?.photoURL
    ? <img className={`avatar avatar--${size}`} src={user.photoURL} alt="" referrerPolicy="no-referrer" />
    : <span className={`avatar avatar--${size} avatar--fallback`} aria-hidden="true">{initial}</span>;
}

/** Account menu: appearance, insights, search and sign out in one predictable place. */
export default function AccountMenu({ user, onOpenCategories, onOpenIntelligence, onOpenAiSearch, onLogout }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const menuId = useId();
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || "");

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    const frame = window.requestAnimationFrame(() => root.current?.querySelector("[role=menuitem]")?.focus());
    return () => { document.removeEventListener("pointerdown", outside); window.cancelAnimationFrame(frame); };
  }, [open]);

  function run(action) {
    setOpen(false);
    trigger.current?.focus();
    action();
  }

  function onKeyDown(event) {
    if (!open) return;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); return; }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const items = Array.from(root.current.querySelectorAll("[role=menuitem]"));
      const index = items.indexOf(document.activeElement);
      const next = event.key === "ArrowDown" ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
      event.preventDefault();
      items[next]?.focus();
    }
  }

  return (
    <div className="account-menu" ref={root} onKeyDown={onKeyDown}>
      <button
        ref={trigger}
        type="button"
        className="account-menu__trigger"
        aria-label={`Account and settings for ${user?.displayName || user?.email || "you"}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar user={user} />
      </button>
      {open && (
        <div id={menuId} className="menu account-menu__panel">
          <div className="account-menu__identity">
            <Avatar user={user} size="lg" />
            <span>
              <strong>{user?.displayName || "Signed in"}</strong>
              <small>{user?.email}</small>
            </span>
          </div>
          <div className="account-menu__section">
            <span className="account-menu__label" id={`${menuId}-appearance`}>Appearance</span>
            <ThemeControl />
          </div>
          <div className="account-menu__section" role="menu" aria-label="Account actions">
            <button type="button" role="menuitem" className="menu__item" onClick={() => run(onOpenCategories)}>
              <Tags size={17} aria-hidden="true" /> <span>Categories</span>
            </button>
            <button type="button" role="menuitem" className="menu__item" onClick={() => run(onOpenIntelligence)}>
              <Sparkles size={17} aria-hidden="true" /> <span>Spending insights</span>
            </button>
            <button type="button" role="menuitem" className="menu__item" onClick={() => run(onOpenAiSearch)}>
              <Search size={17} aria-hidden="true" /> <span>Search memory</span>
              <kbd>{isMac ? "⌘" : "Ctrl"} K</kbd>
            </button>
            <button type="button" role="menuitem" className="menu__item menu__item--danger" onClick={() => run(onLogout)}>
              <LogOut size={17} aria-hidden="true" /> <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
