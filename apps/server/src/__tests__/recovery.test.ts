import {
  type ChatMessage,
  chatArray,
  listTools,
  metaMap,
  putTool,
  type ToolRecord,
} from "@sofa/shared";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { INTERRUPTED_TEXT, recoverInterrupted } from "../recovery";
import { type Client, connect, createSpace, type Running, startServer, waitFor } from "./helpers";

const running: Running[] = [];
const clients: Client[] = [];

async function start(dataDir?: string) {
  const s = await startServer(dataDir);
  running.push(s);
  return s;
}

afterEach(async () => {
  for (const client of clients.splice(0)) client.destroy();
  for (const s of running.splice(0)) await s.server.close();
});

function tool(id: string, fields: Partial<ToolRecord>): ToolRecord {
  return {
    id,
    title: id,
    description: "",
    kind: "html",
    html: "",
    status: "ready",
    version: 1,
    order: 1,
    span: 1,
    createdBy: "u1",
    createdAt: 1,
    updatedAt: 1,
    ...fields,
  };
}

const pending: ChatMessage = {
  id: "m1",
  role: "assistant",
  text: "Building a new tool...",
  status: "pending",
  createdAt: 1,
};

function interrupt(doc: Y.Doc) {
  chatArray(doc).push([pending]);
  putTool(doc, tool("empty", { status: "generating" }));
  putTool(doc, tool("page", { status: "generating", html: "<p>hi</p>" }), { "a:1": 1 });
  putTool(doc, tool("poll", { status: "generating", kind: "widget", widgetType: "poll" }));
  putTool(doc, tool("broken", { status: "error", error: "boom", html: "<p></p>" }));
}

describe("interrupted generations", () => {
  it("settles messages and tools, and leaves everything else alone", () => {
    const doc = new Y.Doc();
    expect(recoverInterrupted(doc)).toBe(false);
    doc.transact(() => interrupt(doc));
    expect(recoverInterrupted(doc)).toBe(true);
    expect(chatArray(doc).toArray()).toEqual([
      { ...pending, status: "error", text: INTERRUPTED_TEXT },
    ]);
    expect(
      listTools(doc)
        .map((t) => `${t.id}:${t.status}`)
        .sort(),
    ).toEqual(["broken:error", "page:ready", "poll:ready"]);
    expect(recoverInterrupted(doc)).toBe(false);
  });

  it("runs on the first load after a restart, not while this process is generating", async () => {
    const first = await start();
    const space = await createSpace(first.base);
    await first.server.docs.transact(space.id, interrupt);
    // reloading in the same process must not touch a running request
    await new Promise((resolve) => setTimeout(resolve, 400));
    await first.server.docs.transact(space.id, () => {});
    const during = await first.server.docs.read(space.id, (doc) => chatArray(doc).toArray());
    expect(during[0]?.status).toBe("pending");
    await first.server.close();
    running.length = 0;

    const second = await start(first.dataDir);
    const client = connect(second.port, space.id);
    clients.push(client);
    expect(await client.ready).toBe("synced");
    expect(chatArray(client.doc).get(0)).toMatchObject({ status: "error", text: INTERRUPTED_TEXT });
    expect(listTools(client.doc).some((t) => t.status === "generating")).toBe(false);
  });
});

describe("space title", () => {
  it("follows a rename made in the document", async () => {
    const s = await start();
    const space = await createSpace(s.base, "Old name");
    const client = connect(s.port, space.id);
    clients.push(client);
    expect(await client.ready).toBe("synced");
    metaMap(client.doc).set("title", "  New name ");
    await waitFor(() => s.server.db.getSpace(space.id)?.title === "New name");
    const info = (await (await fetch(`${s.base}/api/spaces/${space.id}`)).json()) as {
      title: string;
    };
    expect(info.title).toBe("New name");
  });
});
