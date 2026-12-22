import { localizeText } from "@sofa/widgets";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lang, resetLanguageForTests, rich, setLanguagePreference, t } from "./i18n";
import { serverText } from "./serverText";
import { TR } from "./tr";

const sources = import.meta.glob<string>("../**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** The first argument of every t(), msg() and rich() call. */
function keysInSource(): Set<string> {
  const keys = new Set<string>(["Final", "Semifinals", "Quarterfinals"]);
  const call = /\b(?:t|msg|rich)\(\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g;
  for (const [file, source] of Object.entries(sources)) {
    if (/\.test\.|testing/.test(file)) continue;
    for (const [, literal = ""] of source.matchAll(call)) {
      keys.add(literal.slice(1, -1).replace(/\\(.)/g, "$1"));
    }
  }
  return keys;
}

function speak(...languages: string[]) {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  resetLanguageForTests();
});

describe("Turkish interface", () => {
  it("translates every text and has no leftovers", () => {
    const keys = keysInSource();
    expect(keys.size).toBeGreaterThan(500);
    expect([...keys].filter((key) => !(key in TR) && localizeText(key, "tr") === key)).toEqual([]);
    expect(Object.keys(TR).filter((key) => !keys.has(key))).toEqual([]);
  });

  it("leaves no text between tags without t()", () => {
    // the formatter puts longer text on lines of its own, possibly after a self-closing icon
    const bare = /(?:^\s*|\/>\s+|<\w[^<>]*>)([A-Z][A-Za-z']+(?: [A-Za-z',.]+)*)(?:\s*$|<\/)/gm;
    const names = ["GitHub", "English"];
    const found = Object.entries(sources)
      .filter(([file]) => file.endsWith(".tsx") && !file.includes(".test."))
      .flatMap(([file, source]) =>
        [...source.matchAll(bare)].map(([, text = ""]) => `${file}: ${text}`),
      );
    expect(found.filter((line) => !names.some((name) => line.endsWith(`: ${name}`)))).toEqual([]);
  });

  it("keeps the placeholders of every text", () => {
    const names = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
    for (const [english, turkish] of Object.entries(TR)) {
      expect(names(turkish), english).toEqual(names(english));
    }
  });
});

describe("language", () => {
  it("is Turkish on a Turkish system and English on any other", () => {
    speak("tr-TR", "en");
    expect(lang()).toBe("tr");
    speak("tr");
    expect(lang()).toBe("tr");
    for (const other of ["en-GB", "de-DE", "fr", "trv"]) {
      speak(other, "tr-TR");
      expect(lang(), other).toBe("en");
    }
  });

  it("can be picked, and is remembered", () => {
    speak("de-DE");
    setLanguagePreference("tr");
    expect(t("Add tool")).toBe("Araç ekle");
    expect(document.documentElement.lang).toBe("tr");
    resetLanguageForTests();
    expect(lang()).toBe("tr");
    setLanguagePreference("system");
    expect(lang()).toBe("en");
  });

  it("fills in values and elements", () => {
    setLanguagePreference("tr");
    expect(t("{minutes} min ago", { minutes: 5 })).toBe("5 dk önce");
    expect(rich("Changing: {tool}", { tool: "X" })).toHaveLength(3);
  });

  it("translates messages the server wrote into the conversation", () => {
    setLanguagePreference("tr");
    expect(serverText('Done: I created "A", updated "B".')).toBe(
      'Tamam: "A" oluşturuldu, "B" güncellendi.',
    );
    expect(serverText('Stopped before it finished. Before that I created "A".')).toBe(
      'Bitmeden durduruldu. Öncesinde şunlar yapıldı: "A" oluşturuldu.',
    );
    expect(serverText("A reply by the AI.")).toBe("A reply by the AI.");
    setLanguagePreference("en");
    expect(serverText('Done: I created "A".')).toBe('Done: I created "A".');
  });
});
