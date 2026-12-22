import { Contrast, Languages } from "lucide-react";
import { setLanguagePreference, t, useLanguage } from "../lib/i18n";
import type { LanguagePreference, ThemePreference } from "../lib/storage";
import { useTheme } from "../lib/theme";

/** Theme and language, at the bottom of a page. Both follow the system until changed. */
export function Preferences() {
  const { preference: theme, setPreference } = useTheme();
  const { preference: language } = useLanguage();
  return (
    <div className="prefs">
      <label className="pref">
        <Contrast size={14} aria-hidden="true" />
        <span className="sr-only">{t("Theme")}</span>
        <select
          value={theme}
          onChange={(event) => setPreference(event.target.value as ThemePreference)}
        >
          <option value="system">{t("System")}</option>
          <option value="light">{t("Light")}</option>
          <option value="dark">{t("Dark")}</option>
        </select>
      </label>
      <label className="pref">
        <Languages size={14} aria-hidden="true" />
        <span className="sr-only">{t("Language")}</span>
        <select
          value={language}
          onChange={(event) => setLanguagePreference(event.target.value as LanguagePreference)}
        >
          <option value="system">{t("System")}</option>
          <option value="tr" lang="tr">
            Türkçe
          </option>
          <option value="en" lang="en">
            English
          </option>
        </select>
      </label>
    </div>
  );
}
