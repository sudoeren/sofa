import { expect, it } from "vitest";
import { spaceIdFromLink, visitorPlatform } from "./desktop";

const ID = "abcdefghij_klmnopq-12";
const ORIGIN = "https://sofa.example.com";

it("reads the space from an invite link of this server only", () => {
  expect(spaceIdFromLink(` ${ORIGIN}/s/${ID} `, ORIGIN)).toBe(ID);
  expect(spaceIdFromLink(`${ORIGIN}/s/${ID}?x=1`, ORIGIN)).toBe(ID);
  expect(spaceIdFromLink(ID, ORIGIN)).toBe(ID);
  expect(spaceIdFromLink(`https://elsewhere.example/s/${ID}`, ORIGIN)).toBeNull();
  expect(spaceIdFromLink(`${ORIGIN}/s/short`, ORIGIN)).toBeNull();
  expect(spaceIdFromLink("", ORIGIN)).toBeNull();
});

it("offers desktop apps to desktops only", () => {
  expect(visitorPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("windows");
  expect(visitorPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe("mac");
  expect(visitorPlatform("Mozilla/5.0 (X11; Linux x86_64)")).toBe("linux");
  expect(visitorPlatform("Mozilla/5.0 (Linux; Android 16) Mobile")).toBeNull();
  expect(visitorPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 26_0)")).toBeNull();
});
