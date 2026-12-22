import type { Lang } from "@sofa/shared";
import { CONTENT_TR } from "./content.tr";

/** Names, descriptions and starter content of the built-in tools and examples. */
export function localizeText(text: string, lang: Lang | undefined): string {
  return lang === "tr" ? (CONTENT_TR[text] ?? text) : text;
}

/** The same value with every known text translated; ids and keys stay as they are. */
export function localizeContent<T>(value: T, lang: Lang | undefined): T {
  if (lang !== "tr") return value;
  const walk = (node: unknown): unknown => {
    if (typeof node === "string") return localizeText(node, lang);
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === "object")
      return Object.fromEntries(Object.entries(node).map(([key, inner]) => [key, walk(inner)]));
    return node;
  };
  return walk(value) as T;
}
