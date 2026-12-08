import { AlertCircle, RefreshCw } from "lucide-react";

/** Skeleton that mirrors the overview layout so the page doesn't jump when data arrives. */
export function LoadingState({ label = "Loading expenses" }) {
  return (
    <div className="page-skeleton" role="status" aria-live="polite">
      <span className="sr-only">{label}…</span>
      <div className="card skeleton-card skeleton-card--hero">
        <span className="skeleton skeleton--line skeleton--short" />
        <span className="skeleton skeleton--title" />
        <span className="skeleton skeleton--line skeleton--medium" />
      </div>
      <div className="card skeleton-card skeleton-card--bar"><span className="skeleton skeleton--line" /></div>
      <div className="page-skeleton__grid">
        {[0, 1].map((card) => (
          <div className="card skeleton-card" key={card}>
            {[0, 1, 2, 3].map((row) => (
              <div className="skeleton-row" key={row}>
                <span className="skeleton skeleton--avatar" />
                <span className="skeleton skeleton--line" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="page-state card" role="alert">
      <span className="empty-state__icon empty-state__icon--danger" aria-hidden="true"><AlertCircle size={22} /></span>
      <h2>We couldn’t load this month</h2>
      <p>{message}</p>
      <button className="button button--secondary" type="button" onClick={onRetry}>
        <RefreshCw size={17} aria-hidden="true" /> Try again
      </button>
    </div>
  );
}

/** Small placeholder for lazily loaded cards. */
export function CardSkeleton({ height = "16rem" }) {
  return <div className="card skeleton-card" style={{ minHeight: height }} aria-hidden="true"><span className="skeleton skeleton--line skeleton--short" /><span className="skeleton skeleton--block" /></div>;
}
