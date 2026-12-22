import type { ServerConfig } from "@sofa/shared";
import { X } from "lucide-react";
import { useState } from "react";
import { duration } from "../lib/format";
import { t } from "../lib/i18n";
import { hideDemoNotice, isDemoNoticeHidden } from "../lib/storage";

export const REPO_URL = "https://github.com/sudoeren/sofa";

type Props = {
  /** null while the config is loading: nothing is rendered and no space is reserved */
  config: ServerConfig | null;
  /** inside a space: offers to download it */
  onDownload?: () => void;
  downloadBusy?: boolean;
  downloadError?: string;
};

/** A quiet strip at the top of the page on a public demo server. */
export function DemoNotice({ config, onDownload, downloadBusy, downloadError }: Props) {
  const [hidden, setHidden] = useState(isDemoNoticeHidden);
  if (!config?.demo || hidden) return null;
  const ttl = config.spaceTtlHours > 0 ? duration(config.spaceTtlHours) : "";

  return (
    <aside className="demo-notice" aria-label={t("About this demo")}>
      <p className="demo-notice-text">
        <span>
          {t("This is a demo.")}
          {ttl ? ` ${t("Spaces are deleted after {ttl} without changes.", { ttl })}` : ""}
        </span>
        <span className="demo-notice-links">
          {onDownload ? (
            <button
              type="button"
              className="demo-notice-link"
              onClick={onDownload}
              disabled={downloadBusy}
            >
              {downloadBusy ? t("Preparing download") : t("Download this space")}
            </button>
          ) : null}
          <a className="demo-notice-link" href={REPO_URL} target="_blank" rel="noreferrer">
            {t("Host your own")}
          </a>
        </span>
        {downloadError ? (
          <span className="demo-notice-error" role="alert">
            {downloadError}
          </span>
        ) : null}
      </p>
      <button
        type="button"
        className="demo-notice-close"
        aria-label={t("Dismiss demo notice")}
        onClick={() => {
          hideDemoNotice();
          setHidden(true);
        }}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </aside>
  );
}
