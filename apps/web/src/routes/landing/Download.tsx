import { Download as DownloadIcon } from "lucide-react";
import { DESKTOP_FILES, visitorPlatform } from "../../lib/desktop";
import { t } from "../../lib/i18n";

/** The desktop apps, with the visitor's own system first. */
export function Download() {
  const platform = visitorPlatform();
  const own = DESKTOP_FILES.filter((file) => file.platform === platform);
  const others = DESKTOP_FILES.filter((file) => file.platform !== platform);
  return (
    <section className="lp-section" id="download">
      <h2 className="lp-h2">{t("On your desktop, too")}</h2>
      <p className="lp-sub">
        {t(
          "The same spaces in a window of their own, for Windows, macOS and Linux. On a phone, just open the link in the browser.",
        )}
      </p>
      <ul className="lp-downloads">
        {[...own, ...others].map((file) => (
          <li key={file.url}>
            <a
              className={own.includes(file) ? "lp-download is-own" : "lp-download"}
              href={file.url}
            >
              <DownloadIcon size={15} aria-hidden="true" />
              <span>{file.label}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="lp-note">
        {t(
          "The apps are not signed with a paid certificate yet, so your system asks once. On Windows choose More info, then Run anyway. On macOS open System Settings, Privacy & Security, and choose Open Anyway.",
        )}
      </p>
    </section>
  );
}
