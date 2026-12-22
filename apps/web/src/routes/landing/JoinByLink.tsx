import { type FormEvent, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { spaceIdFromLink } from "../../lib/desktop";
import { t } from "../../lib/i18n";

/** For the desktop app, which has no address bar to paste an invite link into. */
export function JoinByLink() {
  const navigate = useNavigate();
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const inputId = useId();
  const errorId = useId();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const id = spaceIdFromLink(link);
    if (id) navigate(`/s/${id}`);
    else setError(t("That is not a link to a space here."));
  };

  return (
    <form className="join-link" onSubmit={onSubmit} noValidate>
      <label htmlFor={inputId}>{t("Got an invite link?")}</label>
      <input
        id={inputId}
        value={link}
        onChange={(event) => {
          setLink(event.target.value);
          setError("");
        }}
        placeholder={`${location.origin}/s/...`}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      <button type="submit" className="btn" disabled={!link.trim()}>
        {t("Open")}
      </button>
      {error ? (
        <p className="start-error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
