import type { MemberInfo, ServerConfig, UserAi } from "@sofa/shared";
import { Check, Download, Eye, EyeOff, Server } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { Avatar } from "../components/Avatar";
import { Credit } from "../components/Credit";
import { Dialog } from "../components/Dialog";
import { Spinner } from "../components/Spinner";
import { msg, t } from "../lib/i18n";
import {
  cleanName,
  clearAiSettings,
  loadAiSettings,
  NAME_MAX,
  saveAiSettings,
} from "../lib/storage";

type Props = {
  me: MemberInfo;
  config: ServerConfig | null;
  onRename: (name: string) => void;
  onClose: () => void;
  /** downloads the space as a .sofa.json file */
  onDownload?: () => void;
  downloadBusy?: boolean;
  downloadError?: string;
};

const MODEL_HINT: Record<UserAi["provider"], string> = {
  anthropic: msg("Leave empty for the server default"),
  openai: msg("Leave empty for the server default"),
  openrouter: msg("For example anthropic/claude-haiku-5.5; empty for the default"),
};

const PROVIDER_LABELS: Record<UserAi["provider"], string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  openrouter: "OpenRouter",
};

const KEY_PLACEHOLDERS: Record<UserAi["provider"], string> = {
  anthropic: "sk-ant-...",
  openai: "sk-...",
  openrouter: "sk-or-...",
};

export function SettingsDialog({
  me,
  config,
  onRename,
  onClose,
  onDownload,
  downloadBusy,
  downloadError,
}: Props) {
  const stored = loadAiSettings();
  const [name, setName] = useState(me.name);
  const [provider, setProvider] = useState<UserAi["provider"]>(stored?.provider ?? "anthropic");
  const [apiKey, setApiKey] = useState(stored?.apiKey ?? "");
  const [model, setModel] = useState(stored?.model ?? "");
  const [showKey, setShowKey] = useState(false);
  const [hasStored, setHasStored] = useState(stored !== null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const nameId = useId();
  const keyId = useId();
  const modelId = useId();
  const honestId = useId();

  const saveName = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = cleanName(name);
    if (!cleaned || cleaned === me.name) return;
    onRename(cleaned);
    setNotice(t("Name updated."));
  };

  const saveKey = (event: FormEvent) => {
    event.preventDefault();
    const key = apiKey.trim();
    if (key.length < 8) {
      setError(t("That key looks too short."));
      setNotice("");
      return;
    }
    saveAiSettings({ provider, apiKey: key, ...(model.trim() ? { model: model.trim() } : {}) });
    setHasStored(true);
    setError("");
    setNotice(t("Key saved in this browser."));
  };

  const clearKey = () => {
    clearAiSettings();
    setApiKey("");
    setModel("");
    setHasStored(false);
    setError("");
    setNotice(t("Key removed from this browser."));
  };

  return (
    <Dialog title={t("Settings")} onClose={onClose}>
      <form className="settings-section" onSubmit={saveName}>
        <h3 className="settings-heading">{t("You")}</h3>
        <label className="field-label" htmlFor={nameId}>
          {t("Display name")}
        </label>
        <div className="settings-row">
          <Avatar member={{ name: name || me.name, color: me.color }} />
          <input
            id={nameId}
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={NAME_MAX}
            autoComplete="nickname"
          />
          <button
            type="submit"
            className="btn"
            disabled={!cleanName(name) || cleanName(name) === me.name}
          >
            {t("Save")}
          </button>
        </div>
      </form>

      <form className="settings-section" onSubmit={saveKey}>
        <h3 className="settings-heading">{t("Your AI key")}</h3>
        <p className="settings-server">
          <Server size={15} aria-hidden="true" />
          <span>
            {config === null
              ? t("Checking whether this server has its own AI provider.")
              : config.aiEnabled
                ? t(
                    "This server has its own AI provider{details}, so a key of your own is optional. If you save one, it is used for your requests instead.",
                    {
                      details: config.provider
                        ? ` (${[config.provider, config.model].filter(Boolean).join(", ")})`
                        : "",
                    },
                  )
                : t(
                    "This server has no AI provider configured. Without a key, requests are matched to starter tools by keyword.",
                  )}
          </span>
        </p>

        <fieldset className="segmented">
          <legend className="field-label">{t("Provider")}</legend>
          <div className="segmented-options">
            {(["anthropic", "openai", "openrouter"] as const).map((option) => (
              <label key={option} className="segmented-option">
                <input
                  type="radio"
                  name="provider"
                  value={option}
                  checked={provider === option}
                  onChange={() => setProvider(option)}
                />
                <span>{PROVIDER_LABELS[option]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field-label" htmlFor={keyId}>
          {t("API key")}
        </label>
        <div className="input-with-action">
          <input
            id={keyId}
            className="input input-mono"
            type={showKey ? "text" : "password"}
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={KEY_PLACEHOLDERS[provider]}
            autoComplete="off"
            spellCheck={false}
            maxLength={400}
            aria-describedby={honestId}
            aria-invalid={error ? true : undefined}
          />
          <button
            type="button"
            className="icon-btn"
            aria-label={showKey ? t("Hide key") : t("Show key")}
            aria-pressed={showKey}
            onClick={() => setShowKey((value) => !value)}
          >
            {showKey ? (
              <EyeOff size={16} aria-hidden="true" />
            ) : (
              <Eye size={16} aria-hidden="true" />
            )}
          </button>
        </div>

        <label className="field-label" htmlFor={modelId}>
          {t("Model")} <span className="field-optional">{t("optional")}</span>
        </label>
        <input
          id={modelId}
          className="input input-mono"
          value={model}
          onChange={(event) => setModel(event.target.value)}
          placeholder={t(MODEL_HINT[provider])}
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
        />

        <p id={honestId} className="settings-honest">
          {t(
            "The key is kept only in this browser. It is sent with each request to this Sofa server, which uses it for that request and does not store it.",
          )}
        </p>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="settings-actions">
          <button
            type="button"
            className="btn btn-ghost btn-danger-text"
            onClick={clearKey}
            disabled={!hasStored}
          >
            {t("Clear key")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={!apiKey.trim()}>
            {t("Save key")}
          </button>
        </div>
      </form>

      {onDownload ? (
        <section className="settings-section">
          <h3 className="settings-heading">{t("This space")}</h3>
          <p className="settings-honest">
            {t(
              "Download the tools, their data, notes and links as a .sofa.json file. Uploaded files are not included. Import the file on any Sofa server to keep going there.",
            )}
          </p>
          {downloadError ? (
            <p className="form-error" role="alert">
              {downloadError}
            </p>
          ) : null}
          <div className="settings-actions settings-actions-start">
            <button type="button" className="btn" onClick={onDownload} disabled={downloadBusy}>
              {downloadBusy ? <Spinner /> : <Download size={15} aria-hidden="true" />}
              <span>{t("Download space")}</span>
            </button>
          </div>
        </section>
      ) : null}

      <p className="settings-credit">
        <Credit /> ·{" "}
        <a href="https://github.com/sudoeren/sofa" target="_blank" rel="noreferrer">
          {t("Source on GitHub")}
        </a>
      </p>

      <p className="settings-notice" role="status" aria-live="polite">
        {notice ? (
          <>
            <Check size={14} aria-hidden="true" />
            <span>{notice}</span>
          </>
        ) : null}
      </p>
    </Dialog>
  );
}
