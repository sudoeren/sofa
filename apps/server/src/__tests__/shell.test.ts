import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildServer, type SofaServer } from "../server";
import { fakeAi, pollDef, tempDir, testConfig } from "./helpers";

const servers: SofaServer[] = [];
const webDir = tempDir();

async function start(publicUrl: string | null): Promise<string> {
  const server = buildServer(
    { ...testConfig(tempDir(), webDir), publicUrl },
    { createAi: () => fakeAi(), widgets: [pollDef] },
  );
  servers.push(server);
  return `http://127.0.0.1:${await server.listen(0, "127.0.0.1")}`;
}

beforeAll(() => {
  fs.writeFileSync(path.join(webDir, "index.html"), "<!doctype html><head></head>");
});
afterAll(async () => {
  for (const server of servers) await server.close();
});

const image = (html: string) => /og:image" content="([^"]*)"/.exec(html)?.[1];

describe("app shell", () => {
  it("names the preview image by the configured address or the requested one", async () => {
    const configured = await start("https://sofa.example.com");
    expect(image(await (await fetch(configured)).text())).toBe("https://sofa.example.com/og.png");

    const plain = await start(null);
    expect(image(await (await fetch(plain)).text())).toBe(`${plain}/og.png`);
    const proxied = await fetch(plain, { headers: { "X-Forwarded-Proto": "https" } });
    expect(image(await proxied.text())).toBe(`${plain.replace("http:", "https:")}/og.png`);
  });

  it("keeps spaces, but not the start page, out of search engines", async () => {
    const base = await start(null);
    const space = await fetch(`${base}/s/${"a".repeat(21)}`);
    expect(space.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect((await fetch(base)).headers.get("x-robots-tag")).toBeNull();
  });
});
