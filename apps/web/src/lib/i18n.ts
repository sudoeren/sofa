import type { Lang } from "@sofa/shared";
import { localizeText } from "@sofa/widgets";
import { createElement, Fragment, type ReactNode, useSyncExternalStore } from "react";
import { type LanguagePreference, loadStoredLanguage, saveLanguage } from "./storage";
import { TR } from "./tr";

/**
 * The English text is the key: `t("Add tool")`. A Turkish entry in tr.ts replaces it, and
 * i18n.test.ts fails when one is missing. Text defined outside a component goes through
 * msg(), so that check finds it, and through t() where it is shown.
 */

type Vars = Record<string, string | number>;

const listeners = new Set<() => void>();
let preference: LanguagePreference | null = null;

/** Turkish for people whose first system language is Turkish, English for everyone else. */
export function systemLanguage(): Lang {
  const first = navigator.languages?.[0] ?? navigator.language ?? "";
  return /^tr\b/i.test(first) ? "tr" : "en";
}

function getPreference(): LanguagePreference {
  preference ??= loadStoredLanguage() ?? "system";
  return preference;
}

export function lang(): Lang {
  const pick = getPreference();
  return pick === "system" ? systemLanguage() : pick;
}

/** Locale for dates and numbers. English keeps the reader's own regional format. */
export function locale(): string | undefined {
  return lang() === "tr" ? "tr" : /^en\b/i.test(navigator.language ?? "") ? undefined : "en";
}

/** Tells the page, and the desktop app around it, which language is shown. */
export function applyLanguage(): void {
  document.documentElement.lang = lang();
  window.sofaDesktop?.setLanguage?.(lang());
}

export function setLanguagePreference(pick: LanguagePreference): void {
  preference = pick;
  saveLanguage(pick);
  applyLanguage();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("languagechange", onSystemChange);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("languagechange", onSystemChange);
  };
}

function onSystemChange(): void {
  if (getPreference() !== "system") return;
  applyLanguage();
  for (const listener of listeners) listener();
}

export function useLanguage(): { lang: Lang; preference: LanguagePreference } {
  return {
    lang: useSyncExternalStore(subscribe, lang),
    preference: useSyncExternalStore(subscribe, getPreference),
  };
}

function translate(text: string): string {
  if (lang() === "en") return text;
  return TR[text] ?? localizeText(text, lang());
}

/** Marks text that is defined before the language is known. */
export function msg<T extends string>(text: T): T {
  return text;
}

export function t(text: string, vars?: Vars): string {
  const out = translate(text);
  if (!vars) return out;
  return out.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}

/** Like t(), for sentences with elements inside them. */
export function rich(text: string, vars: Record<string, ReactNode>): ReactNode[] {
  return translate(text)
    .split(/(\{\w+\})/)
    .map((part, index) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1];
      const node = name && name in vars ? vars[name] : part;
      return createPart(index, node);
    });
}

function createPart(key: number, node: ReactNode): ReactNode {
  return createElement(Fragment, { key }, node);
}

/** Test helper. */
export function resetLanguageForTests(): void {
  preference = null;
}
