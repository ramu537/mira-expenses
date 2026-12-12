import { BarChart3, ChartNoAxesCombined, Landmark, List, Plus, Target } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import AccountMenu from "./AccountMenu";
import MonthControl from "./MonthControl";

const navigation = [
  { to: "/", label: "Overview", icon: BarChart3, end: true },
  { to: "/entries", label: "Entries", icon: List },
  { to: "/reports", label: "Reports", icon: ChartNoAxesCombined },
  { to: "/budget", label: "Budget", icon: Target },
  { to: "/investments", label: "Investments", icon: Landmark },
];

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

function Navigation({ mobile = false }) {
  return (
    <nav className={mobile ? "bottom-nav" : "side-nav"} aria-label={mobile ? "Sections" : "Expense manager"}>
      {navigation.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className="nav-link">
          <Icon size={mobile ? 20 : 18} strokeWidth={2} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
      {/* The assistant launcher docks into this slot so it never covers content. */}
      {mobile && <span className="bottom-nav__assistant-slot" aria-hidden="true" />}
    </nav>
  );
}

export default function AppShell({ month, onMonthChange, onAdd, onAddInvestment, onOpenCategories, onOpenIntelligence, onOpenAiSearch, loading, user, onLogout, children }) {
  const location = useLocation();
  const isInvestments = location.pathname.startsWith("/investments");

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="sidebar">
        <div className="brand">
          <BrandMark />
          <span className="brand__copy"><strong>Mira</strong><small>{isInvestments ? "Investments" : "Expenses"}</small></span>
        </div>
        <Navigation />
      </aside>

      <div className="app-column">
        <header className="topbar">
          <span className="topbar__brand"><BrandMark /></span>
          {isInvestments ? (
            <span className="topbar__portfolio-pill" aria-label="Portfolio snapshot workspace">
              <span className="topbar__portfolio-dot" aria-hidden="true" />
              <span>Portfolio snapshot</span>
            </span>
          ) : (
            <MonthControl month={month} onChange={onMonthChange} />
          )}
          <div className="topbar__actions">
            {isInvestments ? (
              <button className="button button--primary topbar__add" type="button" onClick={onAddInvestment} aria-label="Add investment">
                <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
                <span className="topbar__add-label">Add investment</span><span className="topbar__add-short" aria-hidden="true">Add</span>
              </button>
            ) : (
              <button className="button button--primary topbar__add" type="button" onClick={onAdd} aria-label="Log expense">
                <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
                <span className="topbar__add-label">Log expense</span><span className="topbar__add-short" aria-hidden="true">Log</span>
              </button>
            )}
            <AccountMenu user={user} onOpenCategories={onOpenCategories} onOpenIntelligence={onOpenIntelligence} onOpenAiSearch={onOpenAiSearch} onLogout={onLogout} />
          </div>
          {loading && !isInvestments && <span className="route-progress" role="progressbar" aria-label="Loading selected month" />}
        </header>
        <main className="main-content" id="main-content" tabIndex={-1}>{children}</main>
      </div>
      <Navigation mobile />
    </div>
  );
}
