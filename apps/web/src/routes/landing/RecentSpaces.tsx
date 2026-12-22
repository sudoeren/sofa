import { X } from "lucide-react";
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { relativeTime } from "../../lib/format";
import { t } from "../../lib/i18n";
import { forgetSpace, loadRecentSpaces } from "../../lib/storage";

/** Spaces opened in this browser. Without accounts, a lost link would be a lost space. */
export function RecentSpaces() {
  const [spaces, setSpaces] = useState(loadRecentSpaces);
  const headingId = useId();
  if (spaces.length === 0) return null;

  return (
    <section className="examples" aria-labelledby={headingId}>
      <h2 id={headingId} className="examples-heading">
        {t("Your recent spaces")}
      </h2>
      <ul className="recent-list">
        {spaces.map((space) => (
          <li key={space.id} className="recent">
            <Link className="recent-link" to={`/s/${space.id}`}>
              <span className="recent-title">{space.title}</span>
              <span className="recent-time">{relativeTime(space.openedAt)}</span>
            </Link>
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              aria-label={t("Remove {title} from this list", { title: space.title })}
              title={t("Remove from this list")}
              onClick={() => {
                forgetSpace(space.id);
                setSpaces(loadRecentSpaces());
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <p className="recent-note">{t("Kept in this browser only.")}</p>
    </section>
  );
}
