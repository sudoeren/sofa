import { describe, expect, it } from "vitest";
import { CONTENT_TR } from "./content.tr";
import { EXAMPLES, localizeContent, localizeText, WIDGET_DEFS } from "./index";

/** Names of people and places that are written the same in both languages. */
const SAME = new Set([
  ..."Ada Deniz Mert Selin Elif Can Zeynep Emre Burak Defne Kaan Leyla Ece Melis Tolga".split(" "),
  ..."Jonas Sofia Kerem Tomas Priya Kenji Lea Sam Nora Omar Ines Felix Mei Jonah Amara".split(" "),
  ..."Luca Alfama Belem Alcantara EUR".split(" "),
  "Mesa de Frades",
  "Mercado da Ribeira",
]);

function texts(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    if (/^[A-Z]/.test(value)) out.add(value);
  } else if (value && typeof value === "object") {
    for (const inner of Object.values(value)) texts(inner, out);
  }
  return out;
}

describe("Turkish content", () => {
  it("covers every tool, starter and example", () => {
    const shown = texts([
      WIDGET_DEFS.map((def) => [def.title, def.description, def.starter]),
      EXAMPLES,
    ]);
    expect([...shown].filter((text) => !SAME.has(text) && !(text in CONTENT_TR))).toEqual([]);
    expect(Object.keys(CONTENT_TR).filter((text) => !shown.has(text))).toEqual([]);
  });

  it("keeps starters valid and their ids unchanged", () => {
    for (const def of WIDGET_DEFS) {
      const starter = localizeContent(def.starter, "tr");
      expect(def.configSchema.safeParse(starter.config).success, def.type).toBe(true);
      const ids = (value: unknown) => JSON.stringify(value).match(/"id":"[^"]*"/g);
      expect(ids(starter)).toEqual(ids(def.starter));
      expect(Object.keys(starter.initialState ?? {})).toEqual(
        Object.keys(def.starter.initialState ?? {}),
      );
    }
    for (const example of EXAMPLES) {
      for (const tool of localizeContent(example, "tr").tools) {
        const def = WIDGET_DEFS.find((item) => item.type === tool.widgetType);
        expect(def?.configSchema.safeParse(tool.config).success, tool.title).toBe(true);
      }
    }
  });

  it("leaves English and unknown text alone", () => {
    expect(localizeText("Poll", "en")).toBe("Poll");
    expect(localizeText("Poll", undefined)).toBe("Poll");
    expect(localizeText("Poll", "tr")).toBe("Anket");
    expect(localizeText("Something new", "tr")).toBe("Something new");
  });
});
