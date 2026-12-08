import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { categories, currency } from "../lib/spending";
import CategoryIcon from "./CategoryIcon";

function rowTone(used) {
  if (used === null) return "share";
  if (used > 100) return "danger";
  if (used >= 85) return "warning";
  return "good";
}

/** Each category's spend, share of the month and progress against its optional limit. */
export default function CategoryProgress({ rows }) {
  return (
    <section className="card category-card" aria-labelledby="category-card-title">
      <header className="card__header">
        <h2 id="category-card-title">Where it went</h2>
        <Link className="text-link" to="/budget">Limits <ArrowRight size={15} aria-hidden="true" /></Link>
      </header>
      {rows.length ? (
        <ul className="category-list">
          {rows.map((row) => {
            const tone = rowTone(row.used);
            const width = row.used === null ? row.share : Math.min(row.used, 100);
            return (
              <li className="category-item" key={row.key}>
                <CategoryIcon category={row.key} size="small" />
                <div className="category-item__body">
                  <div className="category-item__top">
                    <span className="category-item__name">{row.label}</span>
                    <strong className="category-item__amount">{currency.format(row.spent)}</strong>
                  </div>
                  <div
                    className={`meter meter--${tone}`}
                    style={{ "--meter-value": `${width}%`, "--category-color": categories[row.key].color }}
                    role="progressbar"
                    aria-label={row.limit ? `${row.label} limit used` : `${row.label} share of spending`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={width}
                  ><span /></div>
                  <small className={`category-item__note category-item__note--${tone}`}>
                    {row.limit
                      ? row.spent > row.limit
                        ? `${currency.format(row.spent - row.limit)} over the ${currency.format(row.limit)} limit`
                        : `${currency.format(row.limit - row.spent)} left of ${currency.format(row.limit)}`
                      : `${row.share}% of spending`}
                  </small>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="card__empty">Categories appear as you log expenses. Mira picks the category for you.</p>
      )}
    </section>
  );
}
