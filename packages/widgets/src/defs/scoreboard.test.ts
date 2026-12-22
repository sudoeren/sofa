import { describe, expect, it } from "vitest";
import { scoreboard } from "./scoreboard";

describe("scoreboard definition", () => {
  it("accepts its starter config unchanged and applies defaults", () => {
    expect(scoreboard.configSchema.parse(scoreboard.starter.config)).toEqual(
      scoreboard.starter.config,
    );
    expect(scoreboard.configSchema.parse({})).toEqual({
      entries: [],
      step: 1,
      lowestWins: false,
      allowAdd: true,
    });
  });

  it("rejects malformed input", () => {
    const entry = { id: "a", name: "A" };
    const bad = [
      { entries: "a" },
      { entries: [entry, entry] },
      { entries: [{ id: "has:colon", name: "A" }] },
      { entries: [{ id: "a", name: "" }] },
      { entries: [entry], step: 0 },
      { entries: [entry], step: 0.5 },
      { entries: [entry], target: 0 },
      { entries: [], allowAdd: false },
    ];
    for (const input of bad)
      expect(scoreboard.configSchema.safeParse(input).success, JSON.stringify(input)).toBe(false);
  });

  it("has a guide and lower-case keywords", () => {
    expect(scoreboard.guide.split("\n").length).toBeLessThanOrEqual(12);
    for (const word of scoreboard.keywords) expect(word).toBe(word.toLowerCase());
  });
});
