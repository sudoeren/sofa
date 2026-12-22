import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { t } from "../lib/i18n";

type Props = {
  text: string;
  actionLabel: string;
  onAction: () => void;
  onClose: () => void;
  /** how long it stays, unless the pointer or focus is on it */
  durationMs?: number;
};

/** A short message with one action at the bottom of the screen. */
export function Toast({ text, actionLabel, onAction, onClose, durationMs = 10_000 }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const timer = useRef<number | undefined>(undefined);

  const stop = () => window.clearTimeout(timer.current);
  const start = () => {
    stop();
    timer.current = window.setTimeout(() => closeRef.current(), durationMs);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new message starts a new countdown
  useEffect(() => {
    start();
    return stop;
  }, [text, durationMs]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hovering only pauses the countdown
    <div className="toast" onMouseEnter={stop} onMouseLeave={start} onFocus={stop} onBlur={start}>
      <span className="toast-text" role="status">
        {text}
      </span>
      <button type="button" className="btn btn-sm" onClick={onAction}>
        {actionLabel}
      </button>
      <button
        type="button"
        className="icon-btn icon-btn-sm"
        aria-label={t("Dismiss message")}
        onClick={onClose}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
