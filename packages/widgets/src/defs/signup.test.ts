import { describe, expect, it } from "vitest";
import { signup } from "./signup";

describe("signup definition", () => {
  it("accepts its starter config unchanged and applies defaults", () => {
    expect(signup.configSchema.parse(signup.starter.config)).toEqual(signup.starter.config);
    expect(signup.configSchema.parse({})).toEqual({ slots: [], allowAdd: true });
  });

  it("rejects malformed input", () => {
    const slot = { id: "a", label: "A" };
    const bad = [
      { slots: "a" },
      { slots: [slot, slot] },
      { slots: [{ id: "has:colon", label: "A" }] },
      { slots: [{ id: "a", label: " " }] },
      { slots: [{ ...slot, capacity: 0 }] },
      { slots: [{ ...slot, capacity: 1.5 }] },
      { slots: [slot], maxPerMember: 0 },
      { slots: [], allowAdd: false },
    ];
    for (const input of bad)
      expect(signup.configSchema.safeParse(input).success, JSON.stringify(input)).toBe(false);
  });

  it("has a guide and lower-case keywords", () => {
    expect(signup.guide.split("\n").length).toBeLessThanOrEqual(12);
    for (const word of signup.keywords) expect(word).toBe(word.toLowerCase());
  });
});
